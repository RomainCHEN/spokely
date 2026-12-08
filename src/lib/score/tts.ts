import { bareWord, isPunctuationToken } from "./lexicon";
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
