import { dictionary } from "cmu-pronouncing-dictionary";

/**
 * The `peak` field is the letters of a word's primary-stressed syllable. CMU
 * marks stress on vowel phonemes, so the dictionary supplies the stress
 * position and the spelling supplies the letters around it. A peak that cannot
 * be placed on a stressed syllable is dropped rather than guessed at.
 */

const VOWEL_GROUP =
  /eau|igh|io|ai|ay|au|aw|ea|ee|ei|ey|ie|oa|oe|oi|oo|ou|ow|ue|ui|oy|[aeiouy]/gi;

interface Nucleus {
  start: number;
  end: number;
  text: string;
}

interface Analysis {
  /** Vowel phonemes, one per syllable. */
  syllables: number;
  /** Zero-based syllable carrying primary stress, or -1 when the entry has none. */
  stressed: number;
}

function nucleiOf(spelling: string): Nucleus[] {
  const word = spelling.toLowerCase();
  const spans: Nucleus[] = [];
  for (const match of word.matchAll(VOWEL_GROUP)) {
    const start = match.index;
    const end = start + match[0].length;
    if (spans.length && start < spans[spans.length - 1].end) continue;
    spans.push({ start, end, text: match[0] });
  }
  // A y between two vowels is the consonant /j/ (beyond, layer, royal).
  const withoutGlide = spans.filter(
    (span) =>
      !(
        span.text === "y" &&
        span.start > 0 &&
        span.end < word.length &&
        /[aeiouy]/.test(word[span.start - 1]) &&
        /[aeiouy]/.test(word[span.end])
      ),
  );
  // A word-initial y before a vowel is a consonant (years, yes).
  if (
    withoutGlide.length > 1 &&
    withoutGlide[0].start === 0 &&
    word[0] === "y" &&
    /[aeiouy]/.test(word[1] ?? "")
  ) {
    withoutGlide.shift();
  }
  return withoutGlide;
}

/** True when the last nucleus is an inflectional or silent final e. */
function endsInSilentE(word: string, last: Nucleus): boolean {
  if (last.text !== "e") return false;
  if (last.end === word.length) return /[b-df-hj-np-tv-z]e$/i.test(word);
  if (last.end !== word.length - 1) return false;
  const ending = word.slice(-2);
  const before = word[word.length - 3] ?? "";
  if (ending === "ed") return !/[td]/.test(before);
  if (ending === "es") return !/[sxzcg]/.test(before) && !/(ch|sh)es$/i.test(word);
  return false;
}

/**
 * Two readings of the spelling: the surface nuclei, and the same without a
 * silent final e. Which one is right depends on the word (hundred keeps its
 * written e; discovered does not), so the caller matches counts against the
 * dictionary rather than picking one up front.
 */
function nucleiReadings(spelling: string): Nucleus[][] {
  const spans = nucleiOf(spelling);
  const last = spans[spans.length - 1];
  if (spans.length > 1 && last && endsInSilentE(spelling.toLowerCase(), last)) {
    return [spans.slice(0, -1), spans];
  }
  return [spans];
}

function analysesOf(pronunciation: string): Analysis | null {
  const vowels = pronunciation
    .trim()
    .split(/\s+/)
    .filter((phone) => /[012]$/.test(phone));
  if (!vowels.length) return null;
  return { syllables: vowels.length, stressed: vowels.findIndex((phone) => phone.endsWith("1")) };
}

/** Every CMU pronunciation of `word`; alternates are keyed `word(1)`, `word(2)`, and so on. */
function pronunciationsOf(word: string): Analysis[] {
  const out: Analysis[] = [];
  const seen = new Set<string>();
  for (const key of [word, ...Array.from({ length: 20 }, (_, i) => `${word}(${i + 1})`)]) {
    const pronunciation = dictionary[key];
    if (!pronunciation || seen.has(pronunciation)) continue;
    seen.add(pronunciation);
    const analysis = analysesOf(pronunciation);
    if (analysis) out.push(analysis);
  }
  return out;
}

function analysesFor(spelling: string): Analysis[] {
  const word = spelling.toLowerCase();
  const candidates = word.includes("'") ? [word, word.replace(/'/g, "")] : [word];
  for (const candidate of candidates) {
    const analyses = pronunciationsOf(candidate);
    if (analyses.length) return analyses;
  }
  return [];
}

function checkWord(spelling: string, peak: string): boolean {
  const word = spelling.toLowerCase().replace(/'/g, "");
  if (!word || !peak) return false;
  const at = word.indexOf(peak);
  if (at === -1) return false;

  const analyses = analysesFor(spelling);
  // Words outside the dictionary, and words with no primary stress at all,
  // have no verifiable position to keep.
  if (!analyses.length || analyses.every((analysis) => analysis.stressed < 0)) return false;
  // Only multisyllabic words carry a peak, so a monosyllable never draws one.
  if (analyses.every((analysis) => analysis.syllables === 1)) return false;

  for (const nuclei of nucleiReadings(word)) {
    const placed = analyses.filter(
      (analysis) => analysis.stressed >= 0 && analysis.syllables === nuclei.length,
    );
    if (!placed.length) continue;
    const touched = nuclei.filter((nucleus) => nucleus.start < at + peak.length && at < nucleus.end);
    if (touched.length !== 1) continue;
    const index = nuclei.indexOf(touched[0]);
    if (placed.some((analysis) => analysis.stressed === index)) return true;
  }
  return false;
}

/**
 * True when `peak` is the letters of `text`'s primary-stressed syllable.
 * Uncovered words, monosyllables, and peaks that touch a different syllable or
 * more than one syllable all return false.
 */
export function isStressedPeak(text: string, peak: string): boolean {
  const needle = peak.toLowerCase();
  if (!/^[a-z]+$/.test(needle)) return false;
  const spelling = text.replace(/[^\p{L}-]/gu, "").toLowerCase();
  if (!spelling) return false;

  const parts = spelling.split(/-+/).filter(Boolean);
  if (parts.length <= 1) return checkWord(spelling, needle);

  // A hyphenated token is read as its parts; the peak belongs to one part.
  const at = spelling.indexOf(needle);
  if (at === -1) return false;
  let offset = 0;
  for (const part of parts) {
    const start = spelling.indexOf(part, offset);
    if (at >= start && at + needle.length <= start + part.length) {
      return checkWord(part, needle.slice(at - start));
    }
    offset = start + part.length;
  }
  return false;
}
