/**
 * Closed-class English words. Used for defaults, nucleus repair, and for
 * checking that an AI plan did not reduce a content word.
 */
export const FUNCTION_WORDS = new Set(
  [
    "a", "an", "the",
    "at", "by", "for", "from", "of", "on", "to", "in", "into", "with", "without",
    "about", "after", "before", "as", "than", "upon", "over", "under", "between",
    "through", "during", "per", "via", "across", "against", "among", "around",
    "and", "or", "but", "so", "yet", "nor", "because", "if", "when", "while",
    "though", "although", "that", "whether", "since", "until", "unless", "whereas",
    "i", "you", "he", "she", "it", "we", "they", "me", "him", "her", "us", "them",
    "my", "your", "his", "its", "our", "their", "myself", "yourself", "himself",
    "herself", "itself", "ourselves", "themselves", "this", "these", "those",
    "who", "whom", "whose", "which", "what", "where", "why", "how",
    "am", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "do", "does", "did",
    "will", "would", "shall", "should", "can", "could", "may", "might", "must",
    "some", "any", "no", "every", "each", "both", "all", "few", "many", "much",
    "more", "most", "other", "another", "such", "own", "same",
    "i'm", "you're", "he's", "she's", "it's", "we're", "they're",
    "i've", "you've", "we've", "they've", "i'll", "you'll", "he'll", "she'll",
    "we'll", "they'll", "i'd", "you'd", "he'd", "she'd", "we'd", "they'd",
    "isn't", "aren't", "wasn't", "weren't", "haven't", "hasn't", "hadn't",
    "don't", "doesn't", "didn't", "won't", "wouldn't", "can't", "couldn't",
    "shouldn't", "mustn't", "that's", "there's", "here's", "what's", "let's",
  ].map((w) => w.toLowerCase()),
);

/** Function words that usually keep lexical stress: negation and wh-focus. */
export const STRESSED_FUNCTION_WORDS = new Set([
  "not", "no", "never", "can't", "won't", "don't", "doesn't", "didn't",
  "isn't", "aren't", "wasn't", "weren't", "haven't", "hasn't", "hadn't",
  "couldn't", "shouldn't", "wouldn't", "mustn't", "this", "that", "these",
  "those", "who", "what", "when", "where", "why", "how",
]);

export function bareWord(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/^[^\p{L}\p{N}']+/u, "")
    .replace(/[^\p{L}\p{N}']+$/u, "");
}

export function isPunctuationToken(text: string): boolean {
  return !/[\p{L}\p{N}]/u.test(text);
}

export function isFunctionWord(text: string): boolean {
  const w = bareWord(text);
  if (!w) return false;
  return FUNCTION_WORDS.has(w) && !STRESSED_FUNCTION_WORDS.has(w);
}

/** True when a word is a plausible candidate for vowel reduction. */
export function isWeakable(text: string): boolean {
  const w = bareWord(text);
  if (!w) return false;
  if (STRESSED_FUNCTION_WORDS.has(w)) return false;
  return FUNCTION_WORDS.has(w);
}

export function isContentWord(text: string): boolean {
  if (isPunctuationToken(text)) return false;
  return !isFunctionWord(text);
}

/** Last token that can plausibly carry the nucleus. */
export function findNucleus(tokens: { text: string }[], start: number, end: number): number {
  for (let i = end; i >= start; i -= 1) {
    if (isContentWord(tokens[i].text)) return i;
  }
  for (let i = end; i >= start; i -= 1) {
    if (!isPunctuationToken(tokens[i].text)) return i;
  }
  return end;
}

/**
 * Closed-class words that should never END a thought group, even when they
 * can carry stress in another position (e.g. demonstrative "that").
 */
const BOUNDARY_FUNCTION_WORDS = new Set([
  ...FUNCTION_WORDS,
  "that", "this", "these", "those", "who", "whom", "whose", "which", "what",
  "when", "where", "why", "how", "not", "to", "than",
]);

export function isBoundaryWord(text: string): boolean {
  const word = bareWord(text);
  if (!word) return false;
  return BOUNDARY_FUNCTION_WORDS.has(word);
}

export const MOVEABLE_DETERMINERS = new Set([
  "a", "an", "the", "this", "that", "these", "those", "which", "who", "whom", "whose",
  "my", "your", "his", "her", "its", "our", "their", "another", "each", "every", "some", "any",
]);

export const ABBREVIATIONS = new Set([
  "dr", "mr", "mrs", "ms", "prof", "st", "jr", "sr", "vs", "etc", "e.g", "i.e",
]);

export function isAbbreviation(text: string): boolean {
  const word = bareWord(text);
  return ABBREVIATIONS.has(word) || /^\p{Lu}$/u.test(word);
}

export const OBJECT_PRONOUNS = new Set(["me", "you", "him", "her", "us", "them", "it"]);

export const WH_WORDS = new Set(["how", "why", "when", "where", "what", "who", "whom", "whose", "whether", "which"]);

export const ATTRIBUTIVE_ADJECTIVES = new Set([
  "small", "large", "big", "little", "real", "fake", "better", "best", "good",
  "bad", "new", "old", "hard", "easy", "main", "other", "great", "important",
  "clear", "simple", "different", "same", "first", "last", "next", "public",
  "private", "strong", "weak", "high", "low", "long", "short", "young", "early",
  "late", "clean", "steady", "whole", "own", "red", "blue", "green", "black",
  "white", "yellow", "orange", "purple", "pink", "gray", "grey", "brown", "golden",
  "dark", "light", "bright", "quiet", "loud", "fast", "slow", "warm", "cold",
  "open", "closed", "full", "empty", "free", "busy", "ready", "complex",
]);

const VOWEL = /[aeiou]/;
const ACRONYM_VOWEL_ONSET = /^[AEFHILMNORSX]/;

function startsWithVowelSound(text: string): boolean {
  const word = text.toLowerCase().replace(/^[^a-z0-9]+/, "");
  if (!word) return false;
  if (/^(hour|honest|honor|honour|heir)/.test(word)) return true;
  if (/^[A-Z]{2,}/.test(text) && ACRONYM_VOWEL_ONSET.test(text)) return true;
  return VOWEL.test(word[0]);
}

function endsWithConsonantSound(text: string): boolean {
  const word = text.toLowerCase().replace(/[^a-z']+$/, "");
  if (!word) return false;
  const last = word.at(-1) ?? "";
  if (last === "e" && word.length > 2) {
    // Silent e usually leaves a consonant sound: "name", "time", "make".
    return !/[aeiou]e$/.test(word);
  }
  return !VOWEL.test(last);
}

/**
 * Orthographic sanity check for a model-proposed connected-speech link.
 * It cannot replace a pronunciation dictionary, but it catches the most
 * common LLM error: decorating any two adjacent words as a "liaison".
 */
export function isPlausibleLink(type: string, left: string, right: string): boolean {
  const a = left.toLowerCase().replace(/[^a-z']+$/, "");
  const b = right.toLowerCase().replace(/^[^a-z0-9]+/, "");
  if (!a || !b) return false;
  if (/[,.;:!?…—]$/.test(left)) return false;
  const last = a.at(-1) ?? "";
  const first = b[0] ?? "";
  const rightVowel = startsWithVowelSound(right);
  const leftVowel = !endsWithConsonantSound(left);

  switch (type) {
    case "liaison":
      return !leftVowel && rightVowel;
    case "rlink":
      return /r$/.test(a) && rightVowel;
    case "glide":
      return /[iuw]$/.test(a) && rightVowel;
    case "coalescence":
      return /[tdsz]$/.test(a) && /^y/.test(b);
    case "gemination":
      // Orthography is a weak proxy for phonemes. Require the same consonant
      // letter and exclude vowel-final words and digraph onsets (the, this,
      // should, cheese...) where the surface letters do not identify the sound.
      if (last !== first) return false;
      if (VOWEL.test(last)) return false;
      if (/^(th|sh|ch|ph|wh)/.test(b)) return false;
      // A final -s is usually /z/ after a voiced sound; before a voiceless
      // consonant or /ʃ/ this is not gemination.
      if (last === "s" && /^(s|t|p|k|f|th|sh|ch)/.test(b)) return false;
      return true;
    case "elision":
      return /[td]$/.test(last) && !rightVowel;
    case "assimilation":
      return /[tdszn]$/.test(last) && /[pbkgm]/.test(first);
    default:
      return false;
  }
}
