"use client";

import { useRef } from "react";
import { Check } from "lucide-react";
import { PRESETS, PRESET_IDS, type PresetId } from "@/lib/score/presets";
import { cn } from "@/lib/cn";
import { useLang } from "@/lib/i18n";

export function PresetPicker({ value, onChange, disabled }: { value: PresetId; onChange: (id: PresetId) => void; disabled?: boolean }) {
  const { t, lang } = useLang();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const current = PRESET_IDS.indexOf(value);
    let next = current;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % PRESET_IDS.length;
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (current - 1 + PRESET_IDS.length) % PRESET_IDS.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = PRESET_IDS.length - 1;
    onChange(PRESET_IDS[next]);
    refs.current[next]?.focus();
  };
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t.studio.presetGroup} onKeyDown={onKeyDown}>
      {PRESET_IDS.map((id, index) => {
        const preset = PRESETS[id];
        const selected = value === id;
        const name = lang === "zh" ? preset.nameZh : preset.name;
        const short = lang === "zh" ? preset.shortZh : preset.short;
        const description = lang === "zh" ? preset.descriptionZh : preset.description;
        const evidenceNote = lang === "zh" ? preset.evidenceNoteZh : preset.evidenceNote;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            title={`${description} — ${preset.evidence}: ${evidenceNote}`}
            onClick={() => onChange(id)}
            ref={(element) => {
              refs.current[index] = element;
            }}
            disabled={disabled}
            className={cn(
              "group relative rounded-xl border p-3 text-left transition duration-200 disabled:cursor-not-allowed disabled:opacity-60",
              selected
                ? "border-ink bg-paper shadow-[0_1px_0_rgba(25,21,16,0.06)]"
                : "border-rule bg-paper-raise/40 hover:border-muted/60 hover:bg-paper-raise",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{name}</span>
              {selected ? (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-accent text-white">
                  <Check size={10} strokeWidth={3} />
                </span>
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-rule transition group-hover:bg-muted" />
              )}
            </span>
            <span className="mt-1.5 block text-[11px] leading-[1.45] text-muted">{short}</span>
            <span className="mt-2 inline-block font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
              {lang === "zh" ? "证据" : "Evidence"} {preset.evidence}
            </span>
          </button>
        );
      })}
    </div>
  );
}
