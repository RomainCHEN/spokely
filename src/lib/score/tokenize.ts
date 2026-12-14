export const MAX_CHUNK_TOKENS = 100;
const MIN_CHUNK_TOKENS = 12;

export interface ScriptChunk {
  index: number;
  /** Chunk text reconstructed from tokens, single-spaced. */
  text: string;
  tokens: string[];
  /** Last words of the previous chunk, for discourse context. */
  contextBefore: string;
  /** First words of the next chunk, for discourse context. */
  contextAfter: string;
  position: "opening" | "middle" | "closing";
  paragraph: number;
  firstOfParagraph: boolean;
  lastOfParagraph: boolean;
}

export interface TokenizedScript {
  chunks: ScriptChunk[];
  words: number;
  paragraphs: number;
}

function normalise(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
}

const FALLBACK_SENTENCE = /(?<=[.!?…])["'”’)\]]*\s+(?=[A-Z0-9"'“¿¡])/;

export function splitSentences(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
    return Array.from(segmenter.segment(text), (s) => s.segment.trim()).filter(Boolean);
  }
  return text.split(FALLBACK_SENTENCE).map((s) => s.trim()).filter(Boolean);
}

function splitLongSentence(sentence: string, max: number): string[] {
  const tokens = sentence.split(/\s+/).filter(Boolean);
  if (tokens.length <= max) return [sentence];

  const clauses = sentence.split(/(?<=[,;:—])\s+/).map((c) => c.trim()).filter(Boolean);
  if (clauses.length > 1) {
    const out: string[] = [];
    let current: string[] = [];
    for (const clause of clauses) {
      const clauseTokens = clause.split(/\s+/).filter(Boolean);
      if (clauseTokens.length > max) {
        if (current.length) {
          out.push(current.join(" "));
          current = [];
        }
        for (let i = 0; i < clauseTokens.length; i += max) {
          out.push(clauseTokens.slice(i, i + max).join(" "));
        }
        continue;
      }
      if (current.length + clauseTokens.length > max && current.length) {
        out.push(current.join(" "));
        current = [];
      }
      current.push(clause);
    }
    if (current.length) out.push(current.join(" "));
    return out;
  }

  const out: string[] = [];
  for (let i = 0; i < tokens.length; i += max) {
    out.push(tokens.slice(i, i + max).join(" "));
  }
  return out;
}

function packSentences(sentences: string[], max: number): string[] {
  const packed: string[] = [];
  let current: string[] = [];
  let currentTokens = 0;
  for (const sentence of sentences) {
    for (const piece of splitLongSentence(sentence, max)) {
      const count = piece.split(/\s+/).filter(Boolean).length;
      if (currentTokens + count > max && current.length) {
        packed.push(current.join(" "));
        current = [];
        currentTokens = 0;
      }
      current.push(piece);
      currentTokens += count;
    }
  }
  if (current.length) packed.push(current.join(" "));
  return packed;
}

function mergeTinyChunks(pieces: string[]): string[] {
  const out: string[] = [];
  for (const piece of pieces) {
    const count = piece.split(/\s+/).filter(Boolean).length;
    if (out.length && count < MIN_CHUNK_TOKENS) {
      const prevCount = out[out.length - 1].split(/\s+/).filter(Boolean).length;
      if (prevCount + count <= MAX_CHUNK_TOKENS) {
        out[out.length - 1] = `${out[out.length - 1]} ${piece}`;
        continue;
      }
    }
    out.push(piece);
  }
  return out;
}

const PURE_PUNCTUATION = /^[^\p{L}\p{N}]+$/u;

export function countWords(tokens: string[]): number {
  return tokens.filter((t) => !PURE_PUNCTUATION.test(t)).length;
}

/**
 * Split a script into independent annotation chunks. Chunks never cross a
 * paragraph boundary; long paragraphs are split at sentence then clause
 * boundaries. Whitespace is normalised, words and punctuation are untouched.
 */
export function tokenizeScript(script: string): TokenizedScript {
  const cleaned = normalise(script);
  if (!cleaned) return { chunks: [], words: 0, paragraphs: 0 };

  const paragraphs = cleaned
    .split(/\n\s*\n+/)
    .map((p) => p.replace(/\n+/g, " ").trim())
    .filter(Boolean);

  const chunks: ScriptChunk[] = [];
  let totalWords = 0;

  paragraphs.forEach((paragraph, paragraphIndex) => {
    const sentences = splitSentences(paragraph);
    const pieces = mergeTinyChunks(packSentences(sentences, MAX_CHUNK_TOKENS));
    pieces.forEach((piece, pieceIndex) => {
      const tokens = piece.split(/\s+/).filter(Boolean);
      if (!tokens.length) return;
      totalWords += countWords(tokens);
      chunks.push({
        index: chunks.length,
        text: tokens.join(" "),
        tokens,
        contextBefore: "",
        contextAfter: "",
        position: "middle",
        paragraph: paragraphIndex,
        firstOfParagraph: pieceIndex === 0,
        lastOfParagraph: pieceIndex === pieces.length - 1,
      });
    });
  });

  chunks.forEach((chunk, i) => {
    const prev = chunks[i - 1];
    const next = chunks[i + 1];
    chunk.contextBefore = prev ? prev.tokens.slice(-28).join(" ") : "";
    chunk.contextAfter = next ? next.tokens.slice(0, 18).join(" ") : "";
    chunk.position = i === 0 ? "opening" : i === chunks.length - 1 ? "closing" : "middle";
  });

  return { chunks, words: totalWords, paragraphs: paragraphs.length };
}
