import { bareWord, isPunctuationToken } from "./lexicon";
import type { TtsProsody } from "./tts-prosody";
import type { ScoreGroup } from "./types";

const MAX_HINTS = 8;
const MAX_PAIR = 48;

/**
 * The pairs the score actually marks as connected speech, in the order they
 * appear. These are sent with the TTS request so the audio gets the same
 * joining instructions as the page. They are audio hints, not displayed text.
 */
export function ttsLinkHints(groups: ScoreGroup[], limit = MAX_HINTS): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const group of groups) {
    for (let i = 0; i < group.tokens.length - 1; i += 1) {
      const left = group.tokens[i];
      const right = group.tokens[i + 1];
      if (!left.link) continue;
      if (isPunctuationToken(left.text) || isPunctuationToken(right.text)) continue;
      const a = bareWord(left.text);
      const b = bareWord(right.text);
      if (!a || !b) continue;
      const pair = `${a} ${b}`;
      if (pair.length > MAX_PAIR || seen.has(pair)) continue;
      seen.add(pair);
      out.push(pair);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

/**
 * The client-side clip cache key. The text is part of it, so turning the
 * full-line tag on or off never reuses a clip read from the other text shape.
 */
export function ttsCacheKey(
  chunk: { text: string; hints?: string[]; prosody?: TtsProsody },
  hints: string[] | undefined,
  preset: string,
  voice: string,
): string {
  const chunkHints = chunk.hints ?? hints;
  return `${chunk.text}\u0000${(chunkHints ?? []).join("\u0000")}\u0000${preset}\u0000${voice}\u0000${JSON.stringify(chunk.prosody ?? null)}`;
}
