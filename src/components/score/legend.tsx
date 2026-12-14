"use client";

import { LinkArc } from "./link-arc";
import { ToneContour } from "./tone-contour";
import type { LegendEntry } from "@/lib/score/cues";
import { useLang } from "@/lib/i18n";

/** Each swatch uses the score's own classes, so the key cannot drift from the page. */
function Cell({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{label}</span>
      <div className="score score--sm flex h-6 items-center" aria-hidden="true">
        {children}
      </div>
    </div>
  );
}

/**
 * `entries` lists the marks the page draws; each swatch outside it is left
 * out. Without it, every mark is listed.
 */
export function Legend({ compact = false, entries }: { compact?: boolean; entries?: readonly LegendEntry[] }) {
  const { t } = useLang();
  const shown = (entry: LegendEntry) => entries === undefined || entries.includes(entry);
  return (
    <div
      className={
        compact
          ? "grid grid-cols-2 gap-x-5 gap-y-4 text-[12px] text-muted sm:grid-cols-5"
          : "grid grid-cols-2 gap-x-8 gap-y-5 text-[13px] text-muted sm:grid-cols-5"
      }
    >
      {shown("focus") ? (
        <Cell label={t.legend.focus}>
          <span className="score-token" data-stress="2" data-nucleus="true">
            word
          </span>
        </Cell>
      ) : null}
      {shown("weak") ? (
        <Cell label={t.legend.weak}>
          <span className="score-token" data-stress="0">
            the
          </span>
        </Cell>
      ) : null}
      {shown("anchor") ? (
        <Cell label={t.legend.anchor}>
          <span className="score-token" data-stress="2" data-anchor="true">
            word
          </span>
        </Cell>
      ) : null}
      {shown("chunk") ? (
        <Cell label={t.legend.chunk}>
          <span className="flex items-baseline">
            <span className="score-token" data-stress="1">
              I&apos;m
            </span>
            <span className="score-join-mark">
              <svg viewBox="0 0 16 10" fill="none">
                <path d="M1 2 C 5 9, 11 9, 15 2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </span>
            <span className="score-token" data-stress="0">
              a
            </span>
          </span>
        </Cell>
      ) : null}
      {shown("peak") ? (
        <Cell label={t.legend.peak}>
          <span className="score-token" data-stress="1">
            fi<span className="score-peak">nan</span>ce
          </span>
        </Cell>
      ) : null}
      {shown("linking") ? (
        <Cell label={t.legend.linking}>
          <span>
            <span className="score-token" data-stress="1">
              name
            </span>
            <LinkArc type="liaison" />{" "}
            <span className="score-token" data-stress="1">
              is
            </span>
          </span>
        </Cell>
      ) : null}
      {shown("tone") ? (
        <Cell label={t.legend.tone}>
          <span className="score-token" data-stress="2" data-nucleus="true" data-contour="true">
            word
            <ToneContour tone="fall" />
          </span>
        </Cell>
      ) : null}
      {shown("pause") ? (
        <Cell label={t.legend.pause}>
          {/* The same faint bar the score draws between two thought groups. */}
          <span>
            <span className="score-token" data-stress="1">
              word
            </span>
            <span className="score-gap" data-pause="micro" aria-hidden="true">
              <i />
            </span>
            <span className="score-token" data-stress="1">
              word
            </span>
          </span>
        </Cell>
      ) : null}
      {shown("uncertain") ? (
        <Cell label={t.legend.uncertain}>
          {/* One inline run: vertical-align does not apply to flex items. */}
          <span>
            <span className="score-token" data-stress="1">
              line
            </span>
            <span className="score-uncertain">?</span>
          </span>
        </Cell>
      ) : null}
      {shown("withheld") ? (
        <Cell label={t.legend.withheld}>
          {/* One inline run: vertical-align does not apply to flex items. */}
          <span>
            <span className="score-token" data-stress="1">
              line
            </span>
            <span className="score-uncertain">!</span>
          </span>
        </Cell>
      ) : null}
    </div>
  );
}
