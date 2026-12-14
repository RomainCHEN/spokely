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
    <div role="group" className="flex w-full min-w-0 flex-wrap items-center gap-2" aria-label={t.studio.layerGroup}>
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
              // Both states keep the same 1 px border, so toggling never changes the width.
              "layer-toggle inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 font-mono text-[11px] uppercase leading-none tracking-[0.08em] transition-colors",
              active
                ? "border-transparent bg-ink/90 text-paper"
                : "border-rule bg-transparent text-muted hover:border-muted hover:text-ink",
              disabled && "cursor-not-allowed opacity-40",
            )}
          >
            <span className="inline-flex w-[1.1em] shrink-0 justify-center" aria-hidden="true">
              {layer.glyph}
            </span>
            {layer.label}
          </button>
        );
      })}
    </div>
  );
}
