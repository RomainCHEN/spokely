/** A short silent clip used to unlock audio inside the play gesture. */
export const SILENT_AUDIO = "data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

/** MiMo's short-clip endpoint is reliable up to about 400 characters. */
export const TTS_REQUEST_MAX = 400;

/** Client chunks stay smaller so the first chunk can start sooner. */
export const PLAY_CHUNK_CHARS = 200;

function safeCut(text: string, cut: number): number {
  if (cut <= 0 || cut >= text.length) return Math.max(0, cut);
  const before = text.charCodeAt(cut - 1);
  const after = text.charCodeAt(cut);
  const splitsPair =
    before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff;
  return splitsPair ? cut - 1 : cut;
}

function splitLongPiece(piece: string, max: number): string[] {
  const parts: string[] = [];
  let rest = piece;
  while (rest.length > max) {
    let cut = rest.lastIndexOf(" ", max);
    if (cut < max * 0.5) cut = max;
    cut = safeCut(rest, cut);
    if (cut <= 0) cut = Math.min(max, rest.length);
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

/** Split at sentence boundaries where possible, then at spaces for long sentences. */
export function splitSpeechText(text: string, max = PLAY_CHUNK_CHARS): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= max) return [clean];

  const sentences = clean.split(/(?<=[.!?…。！？])\s+/);
  const pieces = sentences.flatMap((sentence) =>
    sentence.length > max ? splitLongPiece(sentence, max) : [sentence],
  );

  const chunks: string[] = [];
  let current = "";
  for (const piece of pieces) {
    if (!current) {
      current = piece;
      continue;
    }
    if (current.length + 1 + piece.length <= max) {
      current = `${current} ${piece}`;
    } else {
      chunks.push(current);
      current = piece;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Initialisms with a conventional spoken form. The displayed script never
 * changes; this table only shapes the TTS request.
 */
const PRONOUNCED_AS_WORD: Record<string, string> = {
  AIDS: "aids",
  ANZAC: "anzac",
  GIF: "gif",
  GUI: "gooey",
  JPEG: "jay-peg",
  KET: "ket",
  LASER: "laser",
  NATO: "NATO",
  NASA: "NASA",
  PET: "pet",
  PIN: "pin",
  RADAR: "radar",
  SCUBA: "scuba",
  SQL: "sequel",
  STEM: "stem",
  SWOT: "swot",
  UNESCO: "you-nes-koh",
  UNICEF: "you-ni-sef",
  VAR: "var",
};

/** Common all-caps words that are not initialisms (usually emphasis). */
const CAPS_WORDS = new Set([
  "ALL", "AND", "ARE", "BUT", "CAN", "FOR", "FROM", "HAD", "HAS", "HAVE",
  "HER", "HIS", "HOW", "INTO", "ITS", "NOT", "NOW", "ONLY", "OUR", "OUT",
  "SHE", "THAN", "THAT", "THE", "THEIR", "THEM", "THEN", "THERE", "THESE",
  "THEY", "THIS", "THOSE", "TOO", "WAS", "WERE", "WHAT", "WHEN", "WHERE",
  "WHICH", "WHO", "WHY", "WILL", "WITH", "YOU", "YOUR",
  "TO", "OF", "ON", "IN", "IS", "IT", "AS", "AT", "BY", "DO", "GO", "NO",
  "SO", "UP", "WE", "HE", "ME", "MY", "OR", "AN", "BE", "IF", "WORK", "MAKE",
  "TAKE", "TIME", "LIFE", "REAL", "GOOD", "GREAT", "NEED", "MORE", "MOST",
  "JUST", "LIKE", "WELL",
]);

const LETTER_NAMES: Record<string, string> = {
  A: "ay", B: "bee", C: "see", D: "dee", E: "ee", F: "eff", G: "gee",
  H: "aitch", I: "eye", J: "jay", K: "kay", L: "ell", M: "em", N: "en",
  O: "oh", P: "pee", Q: "cue", R: "ar", S: "ess", T: "tee", U: "you",
  V: "vee", W: "double-you", X: "ex", Y: "why", Z: "zee",
};

/**
 * Audio-only pronunciation normalization. It never changes the displayed
 * script. Initialisms become a smoothly linked letter-name phrase (LLM →
 * ell-ell-em), while terms with a conventional word reading keep that reading
 * (PET → pet, KET → ket, SQL → sequel). Hyphens keep letter names in one
 * phrase instead of producing long letter-by-letter pauses.
 */
export function normalizeTtsText(text: string): string {
  return text
    .replace(/\b([A-Z]{2,5})(s|['’]s)?\b/g, (match, letters: string, suffix: string | undefined) => {
      const whole = match.replace(/['’]s$/i, "").replace(/s$/i, "");
      if (letters === "OK") return `okay${suffix ? "s" : ""}`;
      if (CAPS_WORDS.has(match) || CAPS_WORDS.has(whole)) return match;
      const word = PRONOUNCED_AS_WORD[letters];
      if (word) return `${word}${suffix ? "s" : ""}`;
      const spoken = letters
        .split("")
        .map((letter) => LETTER_NAMES[letter] ?? letter.toLowerCase())
        .join("-");
      return `${spoken}${suffix ? "s" : ""}`;
    })
    .replace(/\s+/g, " ")
    .trim();
}
