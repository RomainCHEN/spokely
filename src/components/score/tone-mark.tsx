"use client";

import { clsx } from "clsx";
import type { Tone } from "@/lib/score/types";
import { useLang } from "@/lib/i18n";

const PATHS: Record<Tone, string> = {
  fall: "M4 5 C 9 5, 12 19, 21 19",
  rise: "M4 19 C 13 19, 15 5, 21 5",
  "fall-rise": "M4 5 C 8 19, 11.5 19, 14.5 13 S 18.5 5, 21 5",
  "rise-fall": "M4 19 C 7 5, 11.5 5, 14.5 11 S 18.5 19, 21 19",
  level: "M4 12 L 21 12",
};

const ARROW: Record<Tone, string> = {
  fall: "M21 19 L16.6 18.1 M21 19 L20.1 14.6",
  rise: "M21 5 L16.6 5.9 M21 5 L20.1 9.4",
  "fall-rise": "M21 5 L16.6 5.9 M21 5 L20.1 9.4",
  "rise-fall": "M21 19 L16.6 18.1 M21 19 L20.1 14.6",
  level: "M21 12 L16.6 10.1 M21 12 L16.6 13.9",
};

const START: Record<Tone, [number, number]> = {
  fall: [4, 5],
  rise: [4, 19],
  "fall-rise": [4, 5],
  "rise-fall": [4, 19],
  level: [4, 12],
};

export function ToneMark({ tone, className }: { tone: Tone; className?: string }) {
  const { t } = useLang();
  return (
    <span
      className={clsx("score-tone", className)}
      data-tone={tone}
      role="img"
      title={`${t.score.toneLabels[tone]}`}
      aria-label={`${t.score.toneLabels[tone]}`}
    >
      <svg viewBox="0 0 25 24" fill="none" aria-hidden="true">
        <path
          d={PATHS[tone]}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d={ARROW[tone]} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx={START[tone][0]} cy={START[tone][1]} r="1.6" fill="currentColor" opacity="0.55" />
      </svg>
    </span>
  );
}
