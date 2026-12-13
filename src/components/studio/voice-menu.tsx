"use client";

import { Check, ChevronDown, Mic } from "lucide-react";
import { buttonClass } from "@/components/ui";
import { useViewportBoundMenu } from "@/components/studio/use-viewport-bound-menu";
import { TTS_VOICES, type TtsVoice } from "@/lib/voices";
import { cn } from "@/lib/cn";
import { useLang } from "@/lib/i18n";

/** The reference-voice menu. Same pattern as the export menu: Esc closes it and returns focus to its button. */
export function VoiceMenu({ value, onChange }: { value: TtsVoice; onChange: (voice: TtsVoice) => void }) {
  const { t } = useLang();
  const c = t.studio;
  const { detailsRef, panelRef } = useViewportBoundMenu();
  return (
    <details
      ref={detailsRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.currentTarget.removeAttribute("open");
        event.currentTarget.querySelector("summary")?.focus();
      }}
    >
      <summary
        className={buttonClass("secondary", "sm", "h-12 cursor-pointer list-none gap-2 whitespace-nowrap sm:h-11")}
        aria-label={`${c.voiceModel}: ${c.voices[value]}`}
        title={c.voiceHint}
      >
        <Mic size={14} aria-hidden="true" /> {value}
        <ChevronDown size={11} aria-hidden="true" />
      </summary>
      <div
        ref={panelRef}
        role="group"
        aria-label={c.voiceModel}
        className="absolute right-0 z-20 mt-2 w-48 overflow-hidden rounded-xl border border-rule bg-paper-raise p-1 shadow-lift"
      >
        {TTS_VOICES.map(({ id }) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={(event) => {
              onChange(id);
              const menu = event.currentTarget.closest("details");
              menu?.removeAttribute("open");
              menu?.querySelector("summary")?.focus();
            }}
            className={cn(
              "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] transition hover:bg-paper",
              value === id ? "font-medium text-ink" : "text-ink-soft",
            )}
          >
            {c.voices[id]}
            {value === id ? <Check size={13} aria-hidden="true" /> : null}
          </button>
        ))}
      </div>
    </details>
  );
}
