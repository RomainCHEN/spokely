/**
 * Word-level comparison between the text sent to the voice and what a speech
 * recognizer heard in the returned clip. Pure, so it can be tested against
 * real recorded transcripts.
 *
 * Calibrated on 2026-12-01 against 22 real MiMo transcripts. On clips that
 * were spoken correctly, the recognizer still produced near-miss spellings
 * ("Prossity" for "prosody"), informal forms ("gonna" for "going to") and an
 * added "'s" ("It's" for "it"), so ordinary words get those allowances. A
 * garbled initialism is often just one wrong word ("N1U", "N Y Y U" for
 * N.Y.U.), so initialisms get no allowance at all. Inserted, dropped or
 * repeated words always count. A clip that says its whole text twice reaches
 * the recognizer as one reading, so its transcript matches; maxClipSeconds
 * catches it by length instead.
 *
 * Numbers are written as digits on both sides before the comparison, so a
 * script that says `3rd`, `200` or `30%` matches a transcript that says
 * "third", "two hundred" or "thirty percent". A number is then compared
 * exactly: one digit off is a different number, not a near-miss spelling.
 */

export interface ComparableWord {
  word: string;
  /** Initialisms and numbers must match exactly; see the module comment. */
  strict: boolean;
}

const INFORMAL: Record<string, string[]> = {
  gonna: ["going", "to"],
  wanna: ["want", "to"],
  gotta: ["got", "to"],
  ok: ["okay"],
};

const TOKEN = /\p{L}(?:\.\p{L})+\.?(?:['’]s)?|[\p{L}\p{N}'’]+/gu;

/**
 * The same tokens with what belongs to a number kept on it: a minus sign
 * (`-5`, `−5`), a decimal point (`3.5`) and a percent sign (`30%`, or on
 * its own in `30 %`). A hyphen between two numbers (`5-10`) still breaks
 * them, and a number that continues into letters or an apostrophe (`3rd`,
 * `100k`, `1990's`) stays one plain token.
 */
const NUMBER_TOKEN =
  /\p{L}(?:\.\p{L})+\.?(?:['’]s)?|(?<![\p{L}\p{N}])[-−]?\p{N}+(?:\.\p{N}+)*%?(?![\p{L}\p{N}'’])|[\p{L}\p{N}'’]+|%/gu;
const DOTTED = /^\p{L}(?:\.\p{L})+\.?(?:'s)?$/u;

function tokenize(text: string, token: RegExp): ComparableWord[] {
  const raw = (text.toLowerCase().match(token) ?? [])
    .map((word) => word.replace(/’/g, "'").replace(/^'+|'+$/g, ""))
    .filter(Boolean);
  const words: ComparableWord[] = [];
  let letters = "";
  const flush = () => {
    if (letters) words.push({ word: letters, strict: false });
    letters = "";
  };
  for (const word of raw) {
    if (DOTTED.test(word)) {
      flush();
      words.push({ word: word.replace(/\./g, ""), strict: true });
    } else if (/^\p{L}$/u.test(word) && word !== "a" && word !== "i") {
      letters += word;
    } else {
      flush();
      for (const expanded of INFORMAL[word] ?? [word]) words.push({ word: expanded, strict: false });
    }
  }
  flush();
  return words;
}

/**
 * The words of a text. Lowercased, punctuation and hyphens are word breaks,
 * dotted initialisms are joined (N.Y.U. → nyu), runs of single letters are
 * joined (a recognizer may hear "N Y U"), and informal forms are expanded.
 * The count is what maxClipSeconds is given, so a number is split here as
 * it always was; the transcript check compares normalizedWords instead.
 */
export function comparableWords(text: string): ComparableWord[] {
  return tokenize(text, TOKEN);
}

const CARDINALS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
  thousand: 1_000,
  million: 1_000_000,
};

const ORDINALS: Record<string, number> = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
  eighth: 8,
  ninth: 9,
  tenth: 10,
  eleventh: 11,
  twelfth: 12,
  thirteenth: 13,
  fourteenth: 14,
  fifteenth: 15,
  sixteenth: 16,
  seventeenth: 17,
  eighteenth: 18,
  nineteenth: 19,
  twentieth: 20,
  thirtieth: 30,
  fortieth: 40,
  fiftieth: 50,
  sixtieth: 60,
  seventieth: 70,
  eightieth: 80,
  ninetieth: 90,
  hundredth: 100,
  thousandth: 1_000,
  millionth: 1_000_000,
};

function valueOf(table: Record<string, number>, word: string): number | undefined {
  return Object.hasOwn(table, word) ? table[word] : undefined;
}

/** Where a number word sits in its phrase, which fixes the words that may follow it. */
type NumberKind = "unit" | "tens" | "hundred" | "thousand" | "million";

function numberKind(value: number): NumberKind {
  if (value < 20) return "unit";
  if (value < 100) return "tens";
  if (value === 100) return "hundred";
  return value === 1_000 ? "thousand" : "million";
}

interface NumberPhrase {
  value: number;
  ordinal: boolean;
  /** How many words the phrase spans. */
  length: number;
}

/**
 * The number phrase that starts at a word, or null when the word is not a
 * number word. The phrase takes words for as long as they make one number
 * in the order English says it: a unit may follow a tens word ("twenty
 * one"), a hundred may follow a unit or a tens word ("two hundred", "twenty
 * hundred"), and a thousand or a million may follow any of them. Anything
 * else starts a new phrase, so "nineteen ninety nine" is 19 and 99. An
 * ordinal ends its phrase: it follows a tens word or a scale word ("twenty
 * first", "one hundred first"), and after a unit it starts its own, so "one
 * third" stays two numbers. Words outside the two tables ("dozen", "score",
 * "and") end the phrase and stay words.
 */
function parseNumber(words: ComparableWord[], start: number): NumberPhrase | null {
  let total = 0; // thousands and millions already settled
  let group = 0; // the units, tens and hundreds being read
  let previous: NumberKind | null = null;
  let length = 0;
  for (let index = start; index < words.length; index += 1) {
    const word = words[index].word;
    const ordinal = valueOf(ORDINALS, word);
    const value = ordinal ?? valueOf(CARDINALS, word);
    if (value === undefined) break;
    if (value === 0) {
      // "zero" is a whole number: "zero five" is two numbers.
      return length > 0 ? { value: total + group, ordinal: false, length } : { value: 0, ordinal: false, length: 1 };
    }
    const kind = numberKind(value);
    if (kind === "unit") {
      if (previous === "unit") break;
      group += value;
    } else if (kind === "tens") {
      if (previous === "unit" || previous === "tens") break;
      group += value;
    } else if (kind === "hundred") {
      if (previous === "hundred" || previous === "thousand" || previous === "million") break;
      group = (group || 1) * 100;
    } else {
      if (previous === "thousand" || previous === "million") break;
      total += (group || 1) * value;
      group = 0;
    }
    length += 1;
    previous = kind;
    if (ordinal !== undefined) return { value: total + group, ordinal: true, length };
  }
  return length > 0 ? { value: total + group, ordinal: false, length } : null;
}

function ordinalSuffix(value: number): string {
  const lastTwo = value % 100;
  if (lastTwo > 10 && lastTwo < 14) return "th";
  const last = value % 10;
  if (last === 1) return "st";
  if (last === 2) return "nd";
  if (last === 3) return "rd";
  return "th";
}

/**
 * Every number written as digits. Number words are merged by place value
 * ("two hundred" → "200", "twenty one" → "21"), ordinals get their suffix
 * ("third" → "3rd", "twenty first" → "21st", "hundredth" → "100th"), and a
 * percent sign or the word "percent" is joined to the number before it
 * ("thirty percent", "30 %" → "30%"). Digits are left as written, so a sign
 * and a decimal point still tell numbers apart. A word that holds a digit
 * and every number this produces are strict: they match exactly.
 */
export function normalizedWords(text: string): ComparableWord[] {
  const words = tokenize(text, NUMBER_TOKEN);
  const normalized: ComparableWord[] = [];
  for (let index = 0; index < words.length; index += 1) {
    const { word, strict } = words[index];
    const phrase = parseNumber(words, index);
    if (phrase) {
      const { value } = phrase;
      normalized.push({ word: phrase.ordinal ? `${value}${ordinalSuffix(value)}` : String(value), strict: true });
      index += phrase.length - 1;
    } else if (word === "percent") {
      normalized.push({ word: "%", strict: true });
    } else {
      // A number may carry the Unicode minus sign, which is the same sign as the hyphen-minus.
      const number = word.startsWith("−") ? `-${word.slice(1)}` : word;
      normalized.push({ word: number, strict: strict || number === "%" || /\p{N}/u.test(number) });
    }
  }
  const merged: ComparableWord[] = [];
  for (const entry of normalized) {
    const before = merged[merged.length - 1];
    if (entry.word === "%" && before && !before.word.endsWith("%") && /\p{N}/u.test(before.word)) {
      merged[merged.length - 1] = { word: `${before.word}%`, strict: true };
    } else {
      merged.push(entry);
    }
  }
  return merged;
}

function charDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length];
}

/** Whether a heard word counts as the expected word. */
export function wordsMatch(expected: ComparableWord, heard: string): boolean {
  if (expected.word === heard) return true;
  if (expected.strict) return false;
  const stem = (word: string) => word.replace(/'s$/, "").replace(/'/g, "");
  const a = stem(expected.word);
  const b = stem(heard);
  if (a === b) return true;
  // A near-miss spelling of an ordinary word ("prossity" for "prosody").
  return Math.min(a.length, b.length) >= 4 && charDistance(a, b) / Math.max(a.length, b.length) <= 0.4;
}

/** Levenshtein distance over words: substitutions, insertions and deletions each cost 1. */
export function wordErrors(expected: ComparableWord[], heard: string[]): number {
  let previous = Array.from({ length: heard.length + 1 }, (_, j) => j);
  for (let i = 1; i <= expected.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= heard.length; j += 1) {
      const cost = wordsMatch(expected[i - 1], heard[j - 1]) ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[heard.length];
}

export interface TranscriptMatch {
  /** Word errors after the allowances above. */
  errors: number;
  /** 1 − errors / max(expected words, heard words); 1 is a full match. */
  similarity: number;
  expectedWords: number;
  heardWords: number;
  /** A clip is accepted only with zero word errors. */
  ok: boolean;
}

const CLIP_SECONDS_BASE = 3.9;
const CLIP_SECONDS_PER_WORD = 0.48;

/**
 * The longest clip, in seconds, that a text of this many comparable words may
 * produce: 3.90 + 0.48 × words. A longer clip is a double read, and
 * recognition would still report the text once, so the transcript check alone
 * passes it.
 *
 * Fitted on 2026-12-02 to 131 distinct real MiMo clips (24 kHz MP3, durations
 * from music-metadata). The 93 clips that read the text once and passed the
 * transcript check all fall under the limit, and the 6 clips that say the
 * text two or three times (4, 4, 7, 8, 9 and 18 words) all fall over it; the
 * closest of each is 0.32 s from the limit. A linear form with a constant
 * suits short texts, whose 0.3–0.6 s of edge silence and slow readings
 * (5 words in 5.98 s) make seconds per word unstable. Slow readings are the
 * tightest side for short texts: 4 words allow 5.82 s, a double read of
 * 4 words ran 6.14 s. A wrongly rejected clip costs one more attempt.
 */
export function maxClipSeconds(words: number): number {
  return CLIP_SECONDS_BASE + CLIP_SECONDS_PER_WORD * words;
}

export function compareTranscript(expectedText: string, heardText: string): TranscriptMatch {
  const expected = normalizedWords(expectedText);
  const heard = normalizedWords(heardText).map((word) => word.word);
  const errors = wordErrors(expected, heard);
  const longest = Math.max(expected.length, heard.length, 1);
  return {
    errors,
    similarity: 1 - errors / longest,
    expectedWords: expected.length,
    heardWords: heard.length,
    ok: errors === 0 && expected.length > 0,
  };
}
