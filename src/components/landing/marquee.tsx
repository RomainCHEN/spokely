"use client";

import { useLang } from "@/lib/i18n";

export function Marquee() {
  const { t } = useLang();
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
    <div className="overflow-hidden border-y border-rule bg-paper-raise/45 py-3">
      <div className="marquee">
        {row}
        {row}
      </div>
    </div>
  );
}
