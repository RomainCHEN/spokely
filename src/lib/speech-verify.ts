/**
 * Word-level comparison between the text sent to the voice and what a speech
 * recognizer heard in the returned clip. Pure, so it can be tested against
 * real recorded transcripts (tests/speech-verify.test.ts).
 *
 * Calibrated on 2026-12-01 against 22 real MiMo transcripts. On clips that
 * were spoken correctly, the recognizer still produced near-miss spellings
 * ("Prossity" for "prosody"), informal forms ("gonna" for "going to") and an
 * added "'s" ("It's" for "it"), so ordinary words get those allowances. A
 * garbled initialism is often just one wrong word ("N1U", "N Y Y U" for
 * N.Y.U.), so initialisms get no allowance at all. Inserted, dropped or
 * repeated words always count.
 */

export interface ComparableWord {
  word: string;
  /** Initialisms must match exactly; see the module comment. */
  strict: boolean;
}

const INFORMAL: Record<string, string[]> = {
  gonna: ["going", "to"],
  wanna: ["want", "to"],
  gotta: ["got", "to"],
  ok: ["okay"],
};

const TOKEN = /\p{L}(?:\.\p{L})+\.?(?:['’]s)?|[\p{L}\p{N}'’]+/gu;
const DOTTED = /^\p{L}(?:\.\p{L})+\.?(?:'s)?$/u;

/**
 * Words for comparison. Lowercased, punctuation and hyphens are word breaks,
 * dotted initialisms are joined (N.Y.U. → nyu), runs of single letters are
 * joined (a recognizer may hear "N Y U"), and informal forms are expanded.
 */
export function comparableWords(text: string): ComparableWord[] {
  const raw = (text.toLowerCase().match(TOKEN) ?? [])
    .map((token) => token.replace(/’/g, "'").replace(/^'+|'+$/g, ""))
    .filter(Boolean);
  const words: ComparableWord[] = [];
  let letters = "";
  const flush = () => {
    if (letters) words.push({ word: letters, strict: false });
    letters = "";
  };
  for (const token of raw) {
    if (DOTTED.test(token)) {
      flush();
      words.push({ word: token.replace(/\./g, ""), strict: true });
    } else if (/^\p{L}$/u.test(token) && token !== "a" && token !== "i") {
      letters += token;
    } else {
      flush();
      for (const word of INFORMAL[token] ?? [token]) words.push({ word, strict: false });
    }
  }
  flush();
  return words;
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

export function compareTranscript(expectedText: string, heardText: string): TranscriptMatch {
  const expected = comparableWords(expectedText);
  const heard = comparableWords(heardText).map((word) => word.word);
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
