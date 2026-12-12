"use client";

import type { ScoreLayers } from "@/lib/score/layers";
import { cn } from "@/lib/cn";
import { useLang } from "@/lib/i18n";

export function LayerToggles({
  value,
  onChange,
  disabled,
}: {
  value: ScoreLayers;
  onChange: (layers: ScoreLayers) => void;
  disabled?: boolean;
}) {
  const { t } = useLang();
  const layers: { key: keyof ScoreLayers; label: string; glyph: string; title: string }[] = [
    { key: "focus", label: t.legend.focus, glyph: "B", title: t.studio.layerTips.focus },
    { key: "weak", label: t.legend.weak, glyph: "·", title: t.studio.layerTips.weak },
    { key: "chunks", label: t.studio.chunkLayer, glyph: "‿", title: t.studio.layerTips.chunks },
    { key: "links", label: t.legend.linking, glyph: "⌒", title: t.studio.layerTips.links },
    { key: "tones", label: t.legend.tone, glyph: "↗", title: t.studio.layerTips.tones },
    { key: "pauses", label: t.legend.pause, glyph: "··", title: t.studio.layerTips.pauses },
  ];
  return (
    <div
      role="group"
      className="flex w-full min-w-0 flex-wrap items-center gap-1 pb-1"
      aria-label={t.studio.layerGroup}
    >
      {layers.map((layer) => {
        const active = value[layer.key];
        return (
          <button
            key={layer.key}
            type="button"
            title={layer.title}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange({ ...value, [layer.key]: !active })}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-2.5 font-mono text-[10px] uppercase tracking-[0.08em] transition",
              active
                ? "border-ink/20 bg-ink text-paper"
                : "border-rule bg-transparent text-muted hover:border-muted hover:text-ink",
              disabled && "cursor-not-allowed opacity-40",
            )}
          >
            <span className="text-[11px] leading-none" aria-hidden="true">
              {layer.glyph}
            </span>
            {layer.label}
          </button>
        );
      })}
    </div>
  );
}
