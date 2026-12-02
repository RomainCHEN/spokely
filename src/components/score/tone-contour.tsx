"use client";

import type { Tone } from "@/lib/score/types";
import { useLang } from "@/lib/i18n";

export const TONE_PATHS: Record<Tone, string> = {
  fall: "M2 4 C 28 4, 58 17, 98 17",
  rise: "M2 17 C 40 17, 66 4, 98 4",
  "fall-rise": "M2 4 C 28 17, 54 17, 72 11 S 88 4, 98 4",
  "rise-fall": "M2 17 C 28 4, 54 4, 72 9 S 88 17, 98 17",
  level: "M2 10 L 98 10",
};

export function ToneContour({ tone }: { tone: Tone }) {
  const { t } = useLang();
  const label = t.score.toneLabels[tone];
  return (
    <span
      className="score-contour"
      data-tone={tone}
      role="img"
      title={`${t.score.toneLabels[tone]}`}
      aria-label={`${t.score.toneLabels[tone]}`}
    >
      <svg viewBox="0 0 100 20" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <path
          d={TONE_PATHS[tone]}
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}
