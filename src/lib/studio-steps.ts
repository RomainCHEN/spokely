/** The four stages of a studio session, in the order a first-time learner meets them. */
export const STUDIO_STEPS = ["paste", "mark", "listen", "rehearse"] as const;
export type StudioStep = (typeof STUDIO_STEPS)[number];

export interface StudioProgress {
  /** Words in the script box. */
  words: number;
  /** An annotation request is running. */
  scoring: boolean;
  /** A finished score is on the page. */
  hasScore: boolean;
  /** A clip has started playing for the current score. */
  played: boolean;
  /** The teleprompter is open. */
  rehearsing: boolean;
}

/** Fewest words the annotator accepts; mirrors the studio's own gate. */
export const MIN_SCORE_WORDS = 4;

/**
 * The step the page should foreground. A score on the page wins over the
 * script box, so editing the script after scoring does not send the learner
 * back to step one.
 */
export function studioStep(progress: StudioProgress): StudioStep {
  if (progress.scoring) return "mark";
  if (progress.hasScore) return progress.played || progress.rehearsing ? "rehearse" : "listen";
  return progress.words >= MIN_SCORE_WORDS ? "mark" : "paste";
}
