"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/cn";

export function Marquee() {
  const { t } = useLang();
  const [paused, setPaused] = useState(false);
  const row = (
    <div className="flex shrink-0 items-center">
      {t.marquee.map((item, index) => (
        <span key={`${item}-${index}`} className="flex items-center">
          <span className="px-5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{item}</span>
          <span className="h-1 w-1 rounded-full bg-accent/60" />
        </span>
      ))}
    </div>
  );
  return (
    <div className="relative overflow-hidden border-y border-rule bg-paper-raise/45 py-3">
      <div className={cn("marquee", paused && "marquee--paused")}>
        {row}
        <div aria-hidden="true">{row}</div>
      </div>
      <button
        type="button"
        onClick={() => setPaused((value) => !value)}
        aria-label={paused ? t.header.playMarquee : t.header.pauseMarquee}
        className="marquee-control absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-rule bg-paper/90 text-muted backdrop-blur transition hover:border-ink hover:text-ink"
      >
        {paused ? <Play size={12} /> : <Pause size={12} />}
      </button>
    </div>
  );
}
