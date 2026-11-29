"use client";

import { LinkArc } from "./link-arc";
import { ToneContour } from "./tone-contour";
import { useLang } from "@/lib/i18n";

function Cell({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{label}</span>
      <div className="flex h-6 items-center">{children}</div>
    </div>
  );
}

export function Legend({ compact = false }: { compact?: boolean }) {
  const { t } = useLang();
  return (
    <div
      className={
        compact
          ? "grid grid-cols-3 gap-x-5 gap-y-4 text-[12px] text-muted sm:grid-cols-6"
          : "grid grid-cols-3 gap-x-8 gap-y-5 text-[13px] text-muted sm:grid-cols-6"
      }
    >
      <Cell label={t.legend.focus}>
        <span className="text-[18px] font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4">
          word
        </span>
      </Cell>
      <Cell label={t.legend.weak}>
        <span className="text-[14px] font-normal text-muted">the</span>
      </Cell>
      <Cell label={t.legend.anchor}>
        <span className="relative inline-block text-[16px] font-semibold text-ink">
          word
          <span className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full border border-ink-soft" />
        </span>
      </Cell>
      <Cell label={t.legend.chunk}>
        <span className="flex items-baseline text-[16px] text-ink">
          I&apos;m
          <span className="score-join-mark" aria-hidden="true">
            <svg viewBox="0 0 16 10" fill="none">
              <path d="M1 2 C 5 9, 11 9, 15 2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </span>
          <span className="text-[13px] text-muted">a</span>
        </span>
      </Cell>
      {!compact ? (
        <Cell label={t.legend.peak}>
          <span className="text-[16px] font-medium text-ink">
            fi<span className="score-peak">nan</span>ce
          </span>
        </Cell>
      ) : null}
      <Cell label={t.legend.linking}>
        <span className="flex items-baseline text-[16px] text-ink-soft">
          name
          <LinkArc type="liaison" />
          is
        </span>
      </Cell>
      <Cell label={t.legend.tone}>
        <span className="score score--sm">
          <span className="score-token" data-nucleus="true" data-contour="true">
            word
            <ToneContour tone="fall" />
          </span>
        </span>
      </Cell>
    </div>
  );
}
