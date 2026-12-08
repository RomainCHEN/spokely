/** Playback speed multipliers offered by the score's speed control, slowest first. */
export const PLAYBACK_SPEEDS = [0.85, 1, 1.15, 1.3, 1.5] as const;

export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export const DEFAULT_PLAYBACK_SPEED: PlaybackSpeed = 1;

export function isPlaybackSpeed(value: unknown): value is PlaybackSpeed {
  return typeof value === "number" && (PLAYBACK_SPEEDS as readonly number[]).includes(value);
}

/** The next speed in the cycle, wrapping from the fastest back to the slowest. */
export function nextPlaybackSpeed(current: PlaybackSpeed): PlaybackSpeed {
  const index = PLAYBACK_SPEEDS.indexOf(current);
  return PLAYBACK_SPEEDS[(index + 1) % PLAYBACK_SPEEDS.length];
}

/**
 * The inserted pause between two clips at a playback speed. Dividing by the
 * same multiplier as the speech keeps the ratio of speech to pause that the
 * score specifies.
 */
export function scaledGapMs(gapMs: number, speed: number): number {
  if (gapMs <= 0) return 0;
  return Math.round(gapMs / speed);
}

/** Short label for the speed control, e.g. "1.15×". */
export function formatPlaybackSpeed(speed: number): string {
  return `${speed}×`;
}
