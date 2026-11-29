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
 * Initialisms that should be spoken as a word, not letter by letter.
 * Everything else that is an all-caps short token is expanded for the TTS
 * request only; the script and score always keep the original spelling.
 */
const ACRONYMS_AS_WORDS = new Set([
  "AIDS", "ANZAC", "GIF", "GUI", "JPEG", "LASER", "NATO", "NASA", "PIN",
  "RADAR", "SCUBA", "SQL", "STEM", "SWOT", "UNESCO", "UNICEF", "VAR",
]);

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

/**
 * Audio-only pronunciation normalization. It never changes the displayed
 * script. Acronyms such as LLM, PET and KET are letter names in professional
 * speech, so they are expanded to spaced letters for the TTS provider.
 */
export function normalizeTtsText(text: string): string {
  return text
    .replace(/\b([A-Z]{2,5})(s|['’]s)?\b/g, (match, letters: string, suffix: string | undefined) => {
      const whole = match.replace(/['’]s$/i, "").replace(/s$/i, "");
      if (letters === "OK") return `okay${suffix ? "s" : ""}`;
      if (CAPS_WORDS.has(match) || ACRONYMS_AS_WORDS.has(letters) || CAPS_WORDS.has(whole)) return match;
      return `${letters.split("").join(" ")}${suffix ? "'s" : ""}`;
    })
    .replace(/\s+/g, " ")
    .trim();
}
