"use client";

import type { LinkType } from "@/lib/score/types";
import { useLang } from "@/lib/i18n";

const DASH: Partial<Record<LinkType, string>> = {
  elision: "2.5 2.2",
  assimilation: "3.5 1.8",
};

export function LinkArc({ type, hint }: { type: LinkType; hint?: string }) {
  const { t } = useLang();
  const base = t.score.linkLabels[type];
  const label = hint ? `${base} · ${hint}` : base;
  return (
    <span className="score-link" data-kind={type} title={label} aria-label={label} role="img">
      <svg viewBox="0 0 40 16" fill="none" aria-hidden="true">
        <path
          d="M2 3.5 C 10 15, 30 15, 38 3.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray={DASH[type]}
          opacity={type === "elision" ? 0.7 : 1}
        />
        {type === "gemination" ? (
          <path d="M18.5 9.6 L18.5 14.4 M21.5 9.6 L21.5 14.4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        ) : null}
        {type === "coalescence" ? <circle cx="20" cy="12.2" r="1.5" fill="currentColor" /> : null}
      </svg>
    </span>
  );
}
