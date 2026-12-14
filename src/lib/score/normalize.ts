import {
  ATTRIBUTIVE_ADJECTIVES,
  bareWord,
  COMPLEMENT_VERBS,
  endsSentence,
  findNucleus,
  isAbbreviation,
  isBoundaryWord,
  isContentWord,
  isPlausibleLink,
  isPunctuationToken,
  isVerbLike,
  isWeakable,
  MOVEABLE_DETERMINERS,
  OBJECT_PRONOUNS,
  SUBORDINATORS,
  takesPreposition,
  WH_WORDS,
} from "./lexicon";
import type { RawGroup } from "./schema";
import { LINK_TYPE_SET } from "./schema";
import { isStressedPeak } from "./peaks";
import type { Stress, ScoreGroup, ScoreToken, Tone, Pause } from "./types";
import { PAUSES, TONES } from "./types";
import type { LinkType } from "./types";

const MAX_GROUP_TOKENS = 14;
const SOFT_GROUP_TOKENS = 16;
const MIN_NEXT_FOR_MOVE = 10;
const MAX_SAY = 18;
const MAX_LINK_HINT = 16;
const STRONG_END = /[,.;:!?…]["'”’)\]]*$/;
const FUNCTION_ONSETS = new Set([
  "a", "an", "and", "are", "as", "at", "i", "in", "is", "it", "of", "on",
  "or", "our", "the", "us", "we", "you",
]);

export interface NormalizeResult {
  groups: ScoreGroup[];
  warnings: string[];
}

interface Range {
  start: number;
  end: number;
  raw?: RawGroup;
  /**
   * The raw group whose end is this range's end. Pause and tone describe the
   * boundary after a group, so only that group may supply them. Unset when the
   * model never drew the edge (a forced split).
   */
  boundary?: RawGroup;
  tone?: Tone;
  pause?: Pause;
  noSplit?: boolean;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function defaultStress(text: string): Stress {
  if (isPunctuationToken(text)) return 0;
  return isWeakable(text) ? 0 : 1;
}

/** "Dr." and "etc." end in a period without ending the sentence. */
function endsInAbbreviation(text: string): boolean {
  return /\.["'”’)\]]*$/.test(text) && isAbbreviation(text);
}

/** Index of the first token of the sentence that contains `index`. */
function sentenceStartOf(tokens: ScoreToken[], index: number): number {
  let start = index;
  while (start > 0 && !endsSentence(tokens[start - 1].text)) start -= 1;
  return start;
}

const QUESTION_OPENERS = new Set(["and", "so", "but", "or", "well", "now", "then"]);
const QUESTION_WORDS = new Set(["who", "whom", "whose", "what", "which", "when", "where", "why", "how"]);

/**
 * Default tone of a question's last token. A wh-question falls and a yes/no
 * question rises. Both are defaults: the tone follows the speaker's intent, so
 * a tone the model drew is kept.
 */
function questionTone(tokens: ScoreToken[], sentenceStart: number): Tone {
  let first = sentenceStart;
  while (first < tokens.length - 1 && QUESTION_OPENERS.has(bareWord(tokens[first].text))) first += 1;
  return QUESTION_WORDS.has(bareWord(tokens[first].text)) ? "fall" : "rise";
}

function defaultTone(tokens: ScoreToken[], index: number): Tone {
  const lastText = tokens[index].text;
  if (/\?["'”’)\]]*$/.test(lastText)) return questionTone(tokens, sentenceStartOf(tokens, index));
  if (/[,;]["'”’)\]]*$/.test(lastText)) return "fall-rise";
  if (/:["'”’)\]]*$/.test(lastText) || endsInAbbreviation(lastText)) return "level";
  return "fall";
}

function defaultPause(lastText: string): Pause {
  if (endsInAbbreviation(lastText)) return "none";
  if (/[.!?…]["'”’)\]]*$/.test(lastText)) return "breath";
  if (/[,;:—]["'”’)\]]*$/.test(lastText)) return "micro";
  return "none";
}

function buildRanges(rawGroups: RawGroup[], n: number, warnings: string[]): Range[] {
  const sorted = rawGroups
    .map((raw) => {
      const a = Math.round(raw.start);
      const b = Math.round(raw.end);
      return { raw, start: Math.min(a, b), end: Math.max(a, b) };
    })
    .sort((a, b) => a.start - b.start);

  const ranges: Range[] = [];
  let cursor = 0;
  for (const item of sorted) {
    if (!Number.isFinite(item.start) || !Number.isFinite(item.end)) continue;
    let start = clamp(item.start, 0, n - 1);
    let end = clamp(item.end, 0, n - 1);
    if (end < cursor) continue;
    start = Math.max(start, cursor);
    if (start > cursor) {
      if (ranges.length) {
        // The extended end was never drawn by the model.
        ranges[ranges.length - 1].end = start - 1;
        ranges[ranges.length - 1].boundary = undefined;
        warnings.push(`filled ${start - cursor} uncovered token(s)`);
      } else {
        start = 0;
      }
    }
    if (end < start) end = start;
    ranges.push({ start, end, raw: item.raw, boundary: item.raw });
    cursor = end + 1;
  }

  if (!ranges.length) {
    ranges.push({ start: 0, end: n - 1 });
    warnings.push("no usable ranges; used one full-width group");
    return ranges;
  }

  if (cursor < n) {
    // The extended end was never drawn by the model.
    ranges[ranges.length - 1].end = n - 1;
    ranges[ranges.length - 1].boundary = undefined;
    warnings.push(`extended the final group over ${n - cursor} token(s)`);
  }
  return ranges;
}

/** Split groups that swallow an internal sentence or clause boundary. */
function splitAtPunctuation(ranges: Range[], tokens: ScoreToken[]): { ranges: Range[]; splits: number } {
  const out: Range[] = [];
  let splits = 0;
  for (const range of ranges) {
    let start = range.start;
    for (let i = start + 1; i < range.end; i += 1) {
      const text = tokens[i].text;
      if (!/[.,;:—!?…]["'”’)\]]*$/.test(text)) continue;
      if (/[.!?…]/.test(text) && isAbbreviation(text)) continue;
      const left = i - start + 1;
      const right = range.end - i;
      if (left < 3 || right < 2) continue;
      if (range.end - range.start + 1 < 6) continue;
      const tone: Tone = /\?["'”’)\]]*$/.test(text)
        ? defaultTone(tokens, i)
        : /[,;]/.test(text)
          ? "fall-rise"
          : /:/.test(text)
            ? "level"
            : "fall";
      const pause: Pause = /[.!?…]/.test(text) ? "breath" : "micro";
      out.push({ ...range, start, end: i, tone, pause });
      start = i + 1;
      splits += 1;
    }
    out.push({ ...range, start, end: range.end });
  }
  return { ranges: out, splits };
}

/** True when a token carries no trailing punctuation (no clause edge after it). */
function isBare(text: string): boolean {
  return /[\p{L}\p{N}']$/u.test(text);
}

/**
 * Two adjacent bare content words where the first plausibly modifies the
 * second as a noun ("delivery time", "finance major"). There is no tagger, so
 * this stays conservative: any function word, known verb, adjective, adverb,
 * number, or -ly/-ed/-ing form on either side rules a compound out.
 */
function isNounCompound(current: string, next: string): boolean {
  if (!next || !isBare(current)) return false;
  const words = [bareWord(current), bareWord(next)];
  if (words.some((word) => !word || word.includes("'"))) return false;
  if (!isContentWord(current) || !isContentWord(next)) return false;
  if (ATTRIBUTIVE_ADJECTIVES.has(words[0])) return false;
  return words.every(
    (word) =>
      !isBoundaryWord(word) &&
      !COMPLEMENT_VERBS.has(word) &&
      !DEGREE_ADVERBS.has(word) &&
      !NUMBER_WORDS.has(word) &&
      !/(?:ly|ed|ing)$/.test(word),
  );
}

/** True when a token holds a digit or a currency sign: "12", "$4.5", "3:30". */
function isNumeric(text: string): boolean {
  return /\d/.test(text);
}

const ORDINAL_WORDS = new Set([
  "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth",
  "eleventh", "twelfth", "twentieth",
]);

function isOrdinal(word: string): boolean {
  return ORDINAL_WORDS.has(word) || /^\d+(?:st|nd|rd|th)$/.test(word);
}

/** Units and scale words that belong to the number before them. */
const UNIT_WORDS = new Set([
  "million", "billion", "trillion", "thousand", "hundred", "percent", "%", "dollars", "dollar",
  "euros", "euro", "pounds", "cents", "minutes", "minute", "hours", "hour", "seconds", "second",
  "days", "day", "weeks", "week", "months", "month", "years", "year", "people", "times",
  "p.m", "a.m", "pm", "am", "miles", "kilometers", "km", "kg",
]);

/** Verbs that take an infinitive "to" as one unit: "going to", "have to", "want to". */
const SEMI_MODALS = new Set([
  "going", "gonna", "have", "has", "had", "want", "wants", "wanted", "need", "needs", "needed",
  "ought", "used", "able", "about",
]);

function isAdverb(word: string): boolean {
  return DEGREE_ADVERBS.has(word) || word === "not" || /^[a-z]{3,}ly$/.test(word);
}

function chooseSplit(start: number, end: number, tokens: ScoreToken[]): number {
  const upper = Math.min(start + MAX_GROUP_TOKENS - 1, end - 3);
  let best = Math.min(start + 6, end - 3);
  let bestScore = -Infinity;
  for (let i = start + 1; i <= upper; i += 1) {
    const length = i - start + 1;
    const current = tokens[i].text;
    // A two-word piece is only a group when clause punctuation closes it and a
    // new clause follows ("nobody celebrated, | because ..."). "So today, |
    // I'm going" stays one thought.
    if (length < 3) {
      const nextClause = bareWord(tokens[i + 1]?.text ?? "");
      if (!/[,;:—]["'”’)\]]*$/.test(current) || !(SUBORDINATORS.has(nextClause) || RELATIVE.has(nextClause))) continue;
    }
    let score = 4 - Math.abs(length - 7) * 1.6;
    const next = tokens[i + 1]?.text ?? "";
    const previous = tokens[i - 1].text;
    const currentWord = bareWord(current);
    const nextWord = bareWord(next);
    // An object pronoun closes its verb's phrase ("teach it | in about ten
    // minutes"), so it is not a dangling boundary word there. "her" is left
    // out because it is just as often a possessive ("teach her | students").
    const closesVerbObject =
      currentWord !== "her" &&
      OBJECT_PRONOUNS.has(currentWord) &&
      isBare(previous) &&
      COMPLEMENT_VERBS.has(bareWord(previous));
    // A unit or scale word closes the number before it ("$4.5 million | in").
    const closesNumber = UNIT_WORDS.has(currentWord) && isNumeric(previous);
    if (STRONG_END.test(current)) {
      // "Dr." and "etc." close no sentence, so they earn no sentence-end bonus.
      if (!endsInAbbreviation(current)) score += 12;
    } else if (/[,;:—]$/.test(current)) score += 8;
    // A title stays with the name after it ("Dr. | Smith" splits one name).
    if (TITLE_ABBREVIATIONS.has(currentWord) && /^\p{Lu}/u.test(next)) score -= 9;
    if (isBoundaryWord(current) && !closesVerbObject) score -= 9;
    // An article or other determiner is the worst word to end a group on.
    if (isBare(current) && DETERMINERS.has(currentWord)) score -= 6;
    // Keep a verb with its object pronoun, as shouldMerge does for two groups.
    if (isBare(current) && COMPLEMENT_VERBS.has(currentWord) && OBJECT_PRONOUNS.has(nextWord)) score -= 9;
    // Keep a verb with the preposition or particle it governs ("talk | about"),
    // and "going", "have", "want" with their "to".
    // A verb cut from its preposition costs less than a group that ends on a
    // function word, so a whole phrase still beats a dangling "to".
    if (isBare(current) && isVerbLike(currentWord) && (PREPOSITIONS.has(nextWord) || PARTICLES.has(nextWord)) && !isInfinitiveTo(tokens, i + 1)) {
      score -= 7;
    }
    if (isBare(current) && SEMI_MODALS.has(currentWord) && nextWord === "to") score -= 6;
    // Keep a number with its unit or scale word, and an ordinal with its noun.
    if (isBare(current) && isNumeric(current) && UNIT_WORDS.has(nextWord)) score -= 9;
    if (isBare(current) && isOrdinal(currentWord) && nextWord) score -= 9;
    // Keep an auxiliary and an adverb after it with the verb ("will probably | need").
    if (isBare(current) && isAdverb(currentWord) && AUXILIARIES.has(bareWord(previous)) && nextWord) score -= 9;
    if (ATTRIBUTIVE_ADJECTIVES.has(currentWord)) score -= 12;
    if (AUXILIARIES.has(currentWord) || CONJUNCTIONS.has(currentWord)) score -= 9;
    if (NUMBER_WORDS.has(currentWord) && !closesNumber) score -= 9;
    if (WH_WORDS.has(currentWord)) score -= 9;
    if (DEGREE_ADVERBS.has(currentWord)) score -= 9;
    if (next && isBoundaryWord(next)) score -= 2;
    // "of" belongs to the noun before it ("kind | of work", "lot | of people").
    if (nextWord === "of" && isBare(current)) score -= 9;
    // A clause starts a group: cut before a relative or a subordinating
    // conjunction rather than at the length budget.
    if (RELATIVE.has(nextWord) || SUBORDINATORS.has(nextWord)) score += 8;
    // A compound is a weaker signal than the closed-class rules above, so it
    // costs less than they do.
    if (isNounCompound(current, next)) score -= 6;
    else if (isContentWord(current) && next && isContentWord(next)) score += 1;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

function repairShortGroups(ranges: Range[], tokens: ScoreToken[]): Range[] {
  const out: Range[] = [];
  for (const range of ranges) {
    const prev = out[out.length - 1];
    const length = range.end - range.start + 1;
    if (prev && length <= 2) {
      const prevLength = prev.end - prev.start + 1;
      const prevText = tokens[prev.end].text;
      if (!STRONG_END_ALL.test(prevText) && !SOFT_END_ALL.test(prevText) && prevLength + length <= SOFT_GROUP_TOKENS) {
        prev.end = range.end;
        prev.raw = range.raw;
        prev.boundary = range.boundary;
        prev.tone = range.tone;
        prev.pause = range.pause;
        continue;
      }
    }
    out.push({ ...range });
  }
  return out;
}

/** Pull a determiner/pronoun head from the next group when the current group
 * ends on an auxiliary/preposition/conjunction and the next group is too long
 * to merge wholesale. */
function pullNextHead(ranges: Range[], tokens: ScoreToken[]): number {
  let pulls = 0;
  for (let i = 0; i < ranges.length - 1; i += 1) {
    const current = ranges[i];
    const next = ranges[i + 1];
    const currentLength = current.end - current.start + 1;
    if (currentLength >= MAX_GROUP_TOKENS || next.end - next.start + 1 <= 2) continue;
    if (hasClauseEnd(tokens[current.end].text) || hasClauseEnd(tokens[next.start].text)) continue;
    const tail = bareWord(tokens[current.end].text);
    if (!AUXILIARIES.has(tail) && !PREPOSITIONS.has(tail) && !CONJUNCTIONS.has(tail)) continue;
    const head = bareWord(tokens[next.start].text);
    if (!DETERMINERS.has(head)) continue;
    current.end += 1;
    next.start += 1;
    pulls += 1;
  }
  return pulls;
}

/** If a short fragment leads into a longer phrase (e.g. "The hard" | "part..."), merge it forward. */
function mergeShortWithNext(ranges: Range[], tokens: ScoreToken[]): Range[] {
  const out: Range[] = [];
  for (let i = 0; i < ranges.length; i += 1) {
    const range = ranges[i];
    const next = ranges[i + 1];
    const length = range.end - range.start + 1;
    if (
      next &&
      length <= 2 &&
      !STRONG_END_ALL.test(tokens[range.end].text) &&
      !SOFT_END_ALL.test(tokens[range.end].text) &&
      range.end - range.start + 1 + (next.end - next.start + 1) <= SOFT_GROUP_TOKENS
    ) {
      out.push({
        ...range,
        end: next.end,
        raw: next.raw,
        boundary: next.boundary,
        tone: next.tone,
        pause: next.pause,
        noSplit: range.noSplit || next.noSplit,
      });
      i += 1;
      continue;
    }
    out.push({ ...range });
  }
  return out;
}

function splitOversized(
  ranges: Range[],
  tokens: ScoreToken[],
  warnings: string[],
  drawnEnds: Map<number, RawGroup>,
): Range[] {
  const out: Range[] = [];
  for (const range of ranges) {
    if (range.noSplit) {
      out.push({ ...range });
      continue;
    }
    let start = range.start;
    while (range.end - start + 1 > MAX_GROUP_TOKENS) {
      if (range.end - start + 1 <= SOFT_GROUP_TOKENS) {
        warnings.push(`kept a ${SOFT_GROUP_TOKENS}-word group to avoid a mid-phrase cut`);
        break;
      }
      if (RELATIVE.has(bareWord(tokens[start].text))) break;
      const limit = Math.min(start + MAX_GROUP_TOKENS - 1, range.end - 3);
      if (limit < start + 2) break;
      let split = -1;
      for (let i = limit; i > start + 3; i -= 1) {
        if (STRONG_END.test(tokens[i].text) && !endsInAbbreviation(tokens[i].text)) {
          split = i;
          break;
        }
      }
      if (split === -1) split = chooseSplit(start, range.end, tokens);
      // A cut is the splitter's unless it lands on an end the model drew
      // (a merged group cut again at the same edge). Otherwise the piece takes
      // its pause and tone from its own last token.
      out.push({ ...range, start, end: split, boundary: drawnEnds.get(split), tone: undefined, pause: undefined });
      start = split + 1;
    }
    out.push({ ...range, start, end: range.end });
  }
  if (out.length !== ranges.length) warnings.push("split an over-long thought group");
  return out;
}

function repairTiny(ranges: Range[]): Range[] {
  if (ranges.length < 2) return ranges;
  const out: Range[] = [];
  for (const range of ranges) {
    const length = range.end - range.start + 1;
    if (length <= 1 && out.length) {
      out[out.length - 1].end = range.end;
      out[out.length - 1].boundary = range.boundary;
    } else {
      out.push({ ...range });
    }
  }
  return out;
}

/** Move trailing function words into the next group so no group dies on "a", "that", etc. */
const STRONG_END_ALL = /[.!?…;:]["'”’)\]]*$/;
const SOFT_END_ALL = /[,—]["'”’)\]]*$/;
/** True when a token closes a sentence or clause, dashes included. */
function hasClauseEnd(text: string): boolean {
  return STRONG_END_ALL.test(text) || SOFT_END_ALL.test(text);
}
const PREPOSITIONS = new Set([
  "about", "above", "across", "after", "against", "along", "among", "around", "as", "at",
  "before", "behind", "below", "beneath", "beside", "between", "beyond", "by", "despite",
  "during", "for", "from", "in", "inside", "into", "like", "near", "of", "off", "on",
  "onto", "over", "past", "per", "through", "to", "toward", "towards", "under", "until", "up",
  "upon", "via", "with", "within", "without",
]);
const DETERMINERS = new Set([
  "a", "an", "the", "this", "that", "these", "those", "my", "your", "his", "her", "its",
  "our", "their", "another", "each", "every", "some", "any", "no",
]);
const RELATIVE = new Set(["that", "which", "who", "whom", "whose"]);
const TITLE_ABBREVIATIONS = new Set(["dr", "mr", "mrs", "ms", "prof"]);
const PARTICLES = new Set([
  "out", "up", "down", "off", "on", "in", "over", "through", "around", "back", "away",
  "forward", "along", "apart",
]);
const AUXILIARIES = new Set([
  "am", "is", "are", "was", "were", "be", "been", "being", "have", "has", "had",
  "do", "does", "did", "will", "would", "shall", "should", "can", "could", "may",
  "might", "must",
]);
const CONJUNCTIONS = new Set([
  "and", "but", "or", "so", "because", "if", "when", "while", "although", "though",
  "since", "until", "unless", "yet", "nor", "whereas",
]);
const NUMBER_WORDS = new Set([
  "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen",
  "eighteen", "nineteen", "twenty", "thirty", "forty", "fifty", "hundred",
  "thousand", "million", "half", "few", "several", "many", "much", "more", "most",
  "all", "both", "each", "every", "first", "last", "next",
]);
const DEGREE_ADVERBS = new Set([
  "more", "most", "less", "least", "very", "really", "quite", "rather", "too", "so",
  "enough", "as", "much", "far", "even", "still", "just", "only", "also", "almost",
  "nearly", "always", "often", "sometimes", "never", "already", "again",
]);

const SUBJECT_PRONOUNS = new Set(["i", "you", "he", "she", "it", "we", "they"]);

/**
 * True when the "to" at `index` opens an infinitive ("to talk", "to move").
 * Before a determiner, pronoun, number, currency amount or name it is a
 * preposition ("to the store", "to $4.5 million", "to Berlin").
 */
function isInfinitiveTo(tokens: ScoreToken[], index: number): boolean {
  if (bareWord(tokens[index]?.text ?? "") !== "to") return false;
  const following = tokens[index + 1]?.text;
  if (!following) return false;
  const word = bareWord(following);
  if (!word || !/^\p{Ll}[\p{L}']*$/u.test(following.replace(/[^\p{L}\p{N}']+$/u, ""))) return false;
  return !(
    DETERMINERS.has(word) ||
    OBJECT_PRONOUNS.has(word) ||
    SUBJECT_PRONOUNS.has(word) ||
    NUMBER_WORDS.has(word) ||
    isOrdinal(word)
  );
}

function shouldMerge(prev: Range, next: Range, tokens: ScoreToken[]): boolean {
  const prevLen = prev.end - prev.start + 1;
  const nextLen = next.end - next.start + 1;
  const prevText = tokens[prev.end].text;
  const tail = bareWord(prevText);
  const first = bareWord(tokens[next.start].text);
  const forced =
    AUXILIARIES.has(tail) ||
    PREPOSITIONS.has(tail) ||
    CONJUNCTIONS.has(tail) ||
    OBJECT_PRONOUNS.has(tail);
  // A verb cut from its preposition, particle, adverb or object pronoun is as
  // broken as a group that ends on a function word.
  const verbCut =
    isBare(prevText) &&
    takesPreposition(tail) &&
    ((PREPOSITIONS.has(first) && !isInfinitiveTo(tokens, next.start)) || PARTICLES.has(first));
  // A merge never makes a group longer than the cap. Only a broken boundary
  // may merge past it: the pair is then cut again by splitOversized, whose
  // cut rules keep the verb with its complement and cut at a clause edge.
  const strandedAdjective =
    isBare(prevText) && ATTRIBUTIVE_ADJECTIVES.has(tail) && isContentWord(tokens[next.start].text);
  const broken = forced || verbCut || strandedAdjective;
  if (prevLen + nextLen > (broken ? 20 : MAX_GROUP_TOKENS)) return false;
  if (STRONG_END_ALL.test(prevText)) return false;
  const soft = SOFT_END_ALL.test(prevText);
  if (soft) return false;
  const last = bareWord(tokens[prev.end].text);
  if (!first || !last) return false;
  if (broken) return true;
  if ((PREPOSITIONS.has(first) && !isInfinitiveTo(tokens, next.start)) || DETERMINERS.has(first)) return true;
  if (PARTICLES.has(last)) return true;
  if (COMPLEMENT_VERBS.has(last) && DEGREE_ADVERBS.has(first)) return true;
  if (COMPLEMENT_VERBS.has(last) && OBJECT_PRONOUNS.has(first)) return true;
  if (ATTRIBUTIVE_ADJECTIVES.has(last) && isContentWord(tokens[next.start].text)) return true;
  if (nextLen === 1 && prevLen <= 10) return true;
  if (prevLen <= 2) return true;
  return false;
}

/** Merge groups that split a prepositional phrase, phrasal verb, or complement. */
function mergeBadBoundaries(ranges: Range[], tokens: ScoreToken[]): { ranges: Range[]; merges: number } {
  const out: Range[] = [];
  let merges = 0;
  for (const range of ranges) {
    const prev = out[out.length - 1];
    if (prev && shouldMerge(prev, range, tokens)) {
      prev.end = range.end;
      prev.raw = range.raw;
      prev.boundary = range.boundary;
      prev.noSplit = prev.noSplit || range.noSplit;
      merges += 1;
    } else {
      out.push({ ...range });
    }
  }
  return { ranges: out, merges };
}

function moveEdges(ranges: Range[], tokens: ScoreToken[]): number {
  let moves = 0;
  for (let i = 0; i < ranges.length - 1; i += 1) {
    let guard = 0;
    while (guard < 4) {
      const current = ranges[i];
      const next = ranges[i + 1];
      const length = current.end - current.start + 1;
      if (length <= 2) break;
      if (STRONG_END_ALL.test(tokens[current.end].text) || SOFT_END_ALL.test(tokens[current.end].text)) break;
      const tail = bareWord(tokens[current.end].text);
      if (!MOVEABLE_DETERMINERS.has(tail) && !WH_WORDS.has(tail)) break;
      current.end -= 1;
      next.start -= 1;
      moves += 1;
      guard += 1;
    }
  }
  return moves;
}

function pickNucleus(
  range: Range,
  tokens: ScoreToken[],
  rawNucleus: number | undefined,
): number {
  const length = range.end - range.start + 1;
  if (typeof rawNucleus === "number" && Number.isFinite(rawNucleus)) {
    const idx = Math.round(rawNucleus);
    if (idx >= range.start && idx <= range.end) {
      const local = idx - range.start;
      if (!isPunctuationToken(tokens[idx].text) && isContentWord(tokens[idx].text)) {
        const nextToken = tokens[idx + 1];
        if (
          ATTRIBUTIVE_ADJECTIVES.has(bareWord(tokens[idx].text)) &&
          nextToken &&
          idx + 1 <= range.end &&
          isContentWord(nextToken.text)
        ) {
          return findNucleus(tokens, range.start, range.end) - range.start;
        }
        return local;
      }
      // A nucleus on a function word is only credible when there is no
      // content word to land on (e.g. a one-word "No." group).
      const fallback = findNucleus(tokens, range.start, range.end) - range.start;
      if (!isContentWord(tokens[idx].text) && fallback >= 0) return fallback;
    }
  }
  return findNucleus(tokens, range.start, range.end) - range.start;
}

/** Words that mark a focus or a contrast, so a repeated word may be accented on purpose. */
const CONTRAST_CUES = new Set(["only", "just", "not", "never", "also", "even", "instead", "rather", "but"]);

/**
 * Moves the nucleus off given material. `nucleus` and the result are token
 * indices in the whole token list.
 *
 * - A wh-word takes the nucleus when every other content word of its question
 *   repeats the previous sentence ("Somebody deleted it. WHO deleted it?").
 * - A final adverbial that repeats a word of the previous sentence is deaccented
 *   and the nucleus moves to the last other content word before it
 *   ("... ends on Friday. Send the FEEDBACK before Friday.").
 *
 * Only an exact repeat counts as given, and only inside the same chunk, so a
 * paraphrase ("told" for "tell") or a sentence in the previous chunk leaves the
 * model's choice alone. A focus or contrast cue in the sentence also leaves it
 * alone, because the repeat may be the contrast.
 */
function repairGivenNucleus(range: Range, nucleus: number, tokens: ScoreToken[]): number {
  if (!endsSentence(tokens[range.end].text)) return nucleus;
  const sentenceStart = sentenceStartOf(tokens, range.end);
  if (sentenceStart === 0 || range.start > sentenceStart) return nucleus;
  const previousStart = sentenceStartOf(tokens, sentenceStart - 1);
  const given = new Set<string>();
  for (let i = previousStart; i < sentenceStart; i += 1) {
    if (isContentWord(tokens[i].text)) given.add(bareWord(tokens[i].text));
  }
  const sentence = tokens.slice(sentenceStart, range.end + 1);
  if (sentence.some((token) => CONTRAST_CUES.has(bareWord(token.text)) || /n't$/.test(bareWord(token.text)))) {
    return nucleus;
  }

  let first = sentenceStart;
  while (first < range.end && QUESTION_OPENERS.has(bareWord(tokens[first].text))) first += 1;
  if (/\?["'”’)\]]*$/.test(tokens[range.end].text) && QUESTION_WORDS.has(bareWord(tokens[first].text))) {
    const rest = [];
    for (let i = first + 1; i <= range.end; i += 1) {
      if (isContentWord(tokens[i].text)) rest.push(bareWord(tokens[i].text));
    }
    if (rest.length > 0 && rest.every((word) => given.has(word))) return first;
    return nucleus;
  }

  let lastContent = range.end;
  while (lastContent > sentenceStart && !isContentWord(tokens[lastContent].text)) lastContent -= 1;
  if (nucleus !== lastContent || nucleus <= range.start) return nucleus;
  if (!PREPOSITIONS.has(bareWord(tokens[nucleus - 1].text)) || !given.has(bareWord(tokens[nucleus].text))) {
    return nucleus;
  }
  for (let i = nucleus - 2; i >= range.start; i -= 1) {
    if (isContentWord(tokens[i].text) && bareWord(tokens[i].text) !== bareWord(tokens[nucleus].text)) return i;
  }
  return nucleus;
}

export function normalizePlan(
  rawGroups: RawGroup[],
  texts: string[],
  /**
   * `fuse`: allow natural clitic fusions ("I'm a"). `paragraphContinues`: more
   * text of the same paragraph follows these tokens (the chunk is not the last
   * of its paragraph), so a sentence end in the last group is still followed.
   */
  options: { fuse?: boolean; paragraphContinues?: boolean } = {},
): NormalizeResult {
  const warnings: string[] = [];
  const n = texts.length;
  if (n === 0) return { groups: [], warnings: ["empty script"] };

  const stress: Stress[] = texts.map(defaultStress);
  const peaks = new Map<number, string>();
  const says = new Map<number, string>();
  const weakSet = new Set<number>();

  for (const raw of rawGroups) {
    const start = clamp(Math.round(raw.start), 0, n - 1);
    const end = clamp(Math.round(raw.end), 0, n - 1);
    for (let i = start; i <= end; i += 1) {
      const value = raw.stress?.[String(i)];
      if (value === 0 || value === 1 || value === 2) stress[i] = value;
    }
    for (const idx of raw.weak ?? []) {
      const i = Math.round(idx);
      if (i < 0 || i >= n) continue;
      if (!isWeakable(texts[i])) continue;
      weakSet.add(i);
      if (stress[i] !== 2) stress[i] = 0;
    }
    for (const [key, value] of Object.entries(raw.peaks ?? {})) {
      const i = Math.round(Number(key));
      if (!Number.isInteger(i) || i < 0 || i >= n) continue;
      const clean = value.trim();
      if (clean.length < 1 || clean.length > 6) continue;
      if (clean.toLowerCase() === texts[i].toLowerCase()) continue;
      if (!texts[i].toLowerCase().includes(clean.toLowerCase())) continue;
      if (!isStressedPeak(texts[i], clean)) continue;
      peaks.set(i, clean);
    }
    for (const [key, value] of Object.entries(raw.say ?? {})) {
      const i = Math.round(Number(key));
      if (!Number.isInteger(i) || i < 0 || i >= n) continue;
      const clean = value.trim().replace(/^\/|\/$/g, "");
      if (!clean || clean.length > MAX_SAY) continue;
      if (!isWeakable(texts[i]) && !weakSet.has(i) && stress[i] !== 0) continue;
      says.set(i, clean);
    }
  }

  let ranges = buildRanges(rawGroups, n, warnings);
  ranges = repairTiny(ranges);

  const baseTokens: ScoreToken[] = texts.map((text, i) => {
    const token: ScoreToken = { i, text, stress: stress[i] };
    if (peaks.has(i)) token.peak = peaks.get(i);
    if (says.has(i)) token.say = says.get(i);
    return token;
  });

  const moves = moveEdges(ranges, baseTokens);
  if (moves) warnings.push(`shifted ${moves} function word(s) across group edges`);
  const drawnEnds = new Map<number, RawGroup>();
  for (const range of ranges) {
    if (range.boundary) drawnEnds.set(range.end, range.boundary);
  }
  const merged = mergeBadBoundaries(ranges, baseTokens);
  ranges = merged.ranges;
  if (merged.merges) warnings.push(`repaired ${merged.merges} mid-phrase group break(s)`);
  ranges = repairShortGroups(ranges, baseTokens);
  const punctuated = splitAtPunctuation(ranges, baseTokens);
  ranges = punctuated.ranges;
  if (punctuated.splits) warnings.push(`split ${punctuated.splits} group(s) at punctuation`);
  ranges = splitOversized(ranges, baseTokens, warnings, drawnEnds);
  const repunctuated = splitAtPunctuation(ranges, baseTokens);
  ranges = repunctuated.ranges;
  if (repunctuated.splits) warnings.push(`split ${repunctuated.splits} more group(s) at punctuation`);
  ranges = repairShortGroups(ranges, baseTokens);
  ranges = mergeShortWithNext(ranges, baseTokens);
  const pulls = pullNextHead(ranges, baseTokens);
  if (pulls) warnings.push(`pulled ${pulls} head word(s) into the previous group`);

  // Group-level metadata comes from the raw group with the largest overlap.
  const groups: ScoreGroup[] = [];
  for (const range of ranges) {
    const raw = range.raw;
    const length = range.end - range.start + 1;
    if (length <= 0) continue;
    const slice = baseTokens.slice(range.start, range.end + 1).map((t, idx) => ({
      ...t,
      i: idx,
    }));

    let nucleus = pickNucleus(range, baseTokens, raw?.nucleus);
    if (nucleus < 0 || nucleus >= length) {
      warnings.push("nucleus fell outside its group");
    } else {
      const repaired = repairGivenNucleus(range, range.start + nucleus, baseTokens) - range.start;
      if (repaired !== nucleus) {
        // The word that lost the nucleus keeps ordinary stress, not the model's focus mark.
        slice[nucleus].stress = 1;
        nucleus = repaired;
        warnings.push(`moved the nucleus to “${slice[nucleus].text}” (given material)`);
      }
    }

    // Pause and tone belong to the boundary after the group. A boundary the
    // model drew (even one moved by a function word) keeps the model's call;
    // any other boundary is judged by its own last token.
    const drawn = range.boundary;
    let tone: Tone = range.tone ?? defaultTone(baseTokens, range.end);
    if (!range.tone && drawn?.tone && (TONES as readonly string[]).includes(drawn.tone)) tone = drawn.tone;

    let pause: Pause = range.pause ?? defaultPause(baseTokens[range.end].text);
    if (!range.pause && drawn?.pause && (PAUSES as readonly string[]).includes(drawn.pause)) pause = drawn.pause;

    if (tone === "fall" && /[,;]["'”’)\]]*$/.test(baseTokens[range.end].text)) {
      tone = "fall-rise";
    }

    slice[nucleus].stress = 2;

    let anchor: number | undefined;
    if (typeof raw?.anchor === "number" && Number.isFinite(raw.anchor)) {
      const local = Math.round(raw.anchor) - range.start;
      if (
        local >= 0 &&
        local < length &&
        local !== nucleus &&
        local < nucleus &&
        isContentWord(slice[local].text) &&
        !slice[local].join
      ) {
        anchor = local;
        slice[local].stress = 2;
      }
    }

    // Links are only kept when both words stay adjacent in the final group.
    for (let j = 0; j < slice.length - 1; j += 1) {
      const globalFrom = range.start + j;
      const link = raw?.links?.find((l) => Math.round(l.from) === globalFrom);
      if (!link) continue;
      const type = link.type && LINK_TYPE_SET.has(link.type) ? (link.type as LinkType) : null;
      if (!type) continue;
      if (STRONG_END.test(slice[j].text) || isPunctuationToken(slice[j + 1].text)) continue;
      if (!isPlausibleLink(type, slice[j].text, slice[j + 1].text)) {
        warnings.push(`dropped implausible ${type} link at “${slice[j].text} ${slice[j + 1].text}”`);
        continue;
      }
      slice[j].link = type;
      if (link.hint) {
        const hint = link.hint.trim().slice(0, MAX_LINK_HINT);
        if (hint) slice[j].linkHint = hint;
      }
    }

    const joined = new Set<number>();
    const NATURAL_FUSIONS = new Set([
      "i'ma", "it'sa", "that'sa", "there'sa", "here'sa", "he'sa", "she'sa", "what'sa",
    ]);
    const tryJoin = (local: number): boolean => {
      if (options.fuse === false) return false;
      if (local <= 0 || local >= length || joined.size >= 2) return false;
      const token = slice[local];
      const previous = slice[local - 1];
      if (isPunctuationToken(token.text) || isPunctuationToken(previous.text)) return false;
      if (STRONG_END.test(previous.text)) return false;
      if (!isWeakable(token.text) && token.stress !== 0) return false;
      const fused = `${previous.text.replace(/[.,;:!?…—"'”’)\]]+$/g, "")}${token.text}`;
      if (!NATURAL_FUSIONS.has(fused.toLowerCase())) return false;
      token.join = true;
      token.stress = token.stress === 2 ? 2 : 0;
      previous.link = undefined;
      const joinedText = `${previous.text.replace(/[.,;:!?…—"'”’)\]]+$/g, "")} ${token.text}`;
      if (joinedText.length <= 24) token.joinHint = joinedText;
      joined.add(local);
      return true;
    };

    for (const requested of raw?.join ?? []) {
      const local = Math.round(requested) - range.start;
      tryJoin(local);
    }

    // Canonical clitics we always want, even if the model forgets them.
    for (let local = 1; local < length && joined.size < 2; local += 1) {
      tryJoin(local);
    }

    const confidence = clamp(
      typeof raw?.confidence === "number" && Number.isFinite(raw.confidence)
        ? raw.confidence > 1
          ? raw.confidence / 100
          : raw.confidence
        : 0.82,
      0.05,
      0.99,
    );

    const safeNucleus = isPunctuationToken(slice[nucleus]?.text ?? "")
      ? Math.max(0, slice.findIndex((token) => !isPunctuationToken(token.text)))
      : nucleus;
    if (isPunctuationToken(slice[safeNucleus]?.text ?? "")) {
      slice[safeNucleus].stress = 0;
    }

    groups.push({
      tokens: slice,
      nucleus: clamp(safeNucleus, 0, length - 1),
      anchor: length > 5 ? anchor : undefined,
      tone,
      pause,
      confidence: Math.round(confidence * 100) / 100,
    });
  }

  // The model is allowed to miss, but a real consonant→vowel join into a
  // function word is a core reading cue. Fill those deterministically, up to
  // two links per group. This is what makes "control of" and "reword and"
  // visible even when the model returns no links.
  for (const group of groups) {
    let links = group.tokens.filter((token) => token.link).length;
    if (links >= 2) continue;
    for (let i = 0; i < group.tokens.length - 1 && links < 2; i += 1) {
      const left = group.tokens[i];
      const right = group.tokens[i + 1];
      if (left.link || left.join || right.join) continue;
      if (isPunctuationToken(left.text) || isPunctuationToken(right.text)) continue;
      if (STRONG_END.test(left.text)) continue;
      const rightWord = bareWord(right.text).toLowerCase();
      if (!FUNCTION_ONSETS.has(rightWord)) continue;
      const type = (["rlink", "glide", "coalescence", "gemination", "liaison"] as LinkType[]).find((candidate) =>
        isPlausibleLink(candidate, left.text, right.text),
      );
      if (!type) continue;
      left.link = type;
      links += 1;
    }
  }

  // Keep visual weight in check: one nucleus, plus at most one contrast per line.
  for (const group of groups) {
    if (group.tokens.length <= 5) {
      group.tokens.forEach((token, index) => {
        if (index !== group.nucleus && token.stress === 2) token.stress = 1;
      });
    } else {
      let extra = 0;
      group.tokens.forEach((token, index) => {
        if (index !== group.nucleus && token.stress === 2) {
          extra += 1;
          if (extra > 1) token.stress = 1;
        }
      });
    }
  }

  // At most one secondary peak: the anchor, if present; otherwise one contrast.
  for (const group of groups) {
    if (group.anchor === undefined) continue;
    group.tokens.forEach((token, index) => {
      if (index !== group.nucleus && index !== group.anchor && token.stress === 2) {
        token.stress = 1;
      }
    });
    group.tokens[group.anchor].stress = 2;
  }

  // A sentence end that another group follows gets at least a breath: the
  // voice paused 0.70 s there in every measured take, whatever the model drew.
  // The last group of a chunk is followed when the paragraph continues.
  groups.forEach((group, index) => {
    const followed = index < groups.length - 1 || options.paragraphContinues === true;
    if (!followed || !endsSentence(group.tokens[group.tokens.length - 1].text)) return;
    if (group.pause === "none" || group.pause === "micro") group.pause = "breath";
  });

  // A fall with no pause is usually a continuation, not a full stop.
  for (let i = 0; i < groups.length - 1; i += 1) {
    if (groups[i].tone === "fall" && groups[i].pause === "none") {
      groups[i].tone = "level";
    }
  }

  return { groups, warnings };
}
