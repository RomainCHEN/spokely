"use client";

import { Check } from "lucide-react";
import { STUDIO_STEPS, type StudioStep } from "@/lib/studio-steps";
import { cn } from "@/lib/cn";
import { useLang } from "@/lib/i18n";

/**
 * The four-step strip above the studio. It only reports where the session is;
 * the step's own action lives next to the content it acts on.
 */
export function StepBar({ current }: { current: StudioStep }) {
  const { t } = useLang();
  const c = t.studio;
  const currentIndex = STUDIO_STEPS.indexOf(current);
  return (
    <div className="no-print mb-6">
      <ol aria-label={c.stepsLabel} className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {STUDIO_STEPS.map((step, index) => {
          const done = index < currentIndex;
          const active = index === currentIndex;
          return (
            <li
              key={step}
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-center transition sm:min-h-12 sm:flex-row sm:justify-start sm:gap-2 sm:px-3 sm:text-left",
                active
                  ? "border-ink bg-ink text-paper"
                  : done
                    ? "border-rule bg-paper-raise text-ink"
                    : "border-rule/70 bg-transparent text-muted",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px]",
                  active ? "bg-accent text-white" : done ? "bg-ink text-paper" : "border border-rule",
                )}
              >
                {done ? <Check size={11} strokeWidth={3} /> : index + 1}
              </span>
              <span className="min-w-0 text-[12px] font-medium leading-tight sm:truncate sm:text-[13px]">{c.steps[step]}</span>
              {done ? <span className="sr-only">{c.stepDone}</span> : null}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">{c.stepHints[current]}</p>
    </div>
  );
}
