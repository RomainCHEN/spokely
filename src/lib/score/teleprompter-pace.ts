/** Reading duration and pace for the teleprompter. */

export const MIN_TARGET_SECONDS = 10;
export const MAX_TARGET_SECONDS = 30 * 60;

/** Keeps a duration between 10 seconds and 30 minutes. Fractions are kept so a typed pace reads back exactly. */
export function clampSeconds(seconds: number): number {
  return Math.min(MAX_TARGET_SECONDS, Math.max(MIN_TARGET_SECONDS, seconds));
}

/** "m:ss", e.g. 90 → "1:30". */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * Parses a typed duration: "1:30" (minutes:seconds) or "90" (seconds).
 * Returns null for anything else, including seconds of 60 or more after a
 * colon ("99:99"). The caller clamps the result to the allowed range.
 */
export function parseDuration(input: string): number | null {
  const text = input.trim();
  const clock = /^(\d{1,3}):([0-5]\d)$/.exec(text);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  if (/^\d{1,5}$/.test(text)) return Number(text);
  return null;
}

/** Whole words per minute for `words` read in `seconds`. */
export function wordsPerMinute(words: number, seconds: number): number {
  return Math.round((words * 60) / Math.max(1, seconds));
}

/** Seconds needed to read `words` at `wpm`, clamped to the allowed range. */
export function secondsForPace(words: number, wpm: number): number {
  return clampSeconds((words * 60) / Math.max(1, wpm));
}

/** Parses a typed pace in words per minute; null unless it is a positive whole number. */
export function parsePace(input: string): number | null {
  const text = input.trim();
  if (!/^\d{1,4}$/.test(text)) return null;
  const value = Number(text);
  return value > 0 ? value : null;
}
