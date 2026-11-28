"use client";

import { ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import { ScoreView } from "@/components/score/score-view";
import { ButtonLink, Pill } from "@/components/ui";
import { DEMO_SCORE } from "@/lib/demo";
import { FLOW_LAYERS } from "@/lib/score/layers";
import { useLang } from "@/lib/i18n";

export function Hero() {
  const { t, lang } = useLang();
  const h = t.hero;
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-[0.55]">
        <div className="absolute inset-x-0 top-24 h-px bg-rule" />
        <div className="absolute inset-x-0 top-40 h-px bg-rule/80" />
        <div className="absolute inset-x-0 top-56 h-px bg-rule/60" />
        <div className="absolute inset-x-0 top-72 h-px bg-rule/50" />
        <div className="absolute inset-x-0 top-88 h-px bg-rule/40" />
      </div>

      <div className="container-page relative grid items-center gap-14 pb-20 pt-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10 lg:pb-28 lg:pt-20">
        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="h-px w-8 bg-accent" />
            <p className="eyebrow">{h.eyebrow}</p>
          </div>

          <h1 className="hero-title display mt-6 text-[clamp(3.55rem,8.6vw,7.9rem)] text-ink">
            {h.line1}
            <br />
            {h.line2}
            {lang === "en" ? " " : null}
            {lang === "en" ? <br className="sm:hidden" /> : null}
            <span className="relative inline-block italic text-accent-ink">
              {h.accent}
              <svg
                viewBox="0 0 220 24"
                className="absolute -bottom-2 left-0 h-5 w-full text-accent"
                fill="none"
                aria-hidden="true"
                preserveAspectRatio="none"
              >
                <path d="M3 17 C 45 8, 92 20, 128 12 S 188 5, 216 10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </span>
          </h1>

          <p className="mt-8 max-w-[34rem] text-[17px] leading-[1.7] text-ink-soft sm:text-lg">{h.subtitle}</p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <ButtonLink href="/studio" size="lg" className="group">
              {h.cta}
              <ArrowUpRight size={17} className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </ButtonLink>
            <a
              href="#method"
              className="inline-flex h-12 items-center gap-2 rounded-full px-5 text-sm font-medium text-ink-soft transition hover:bg-paper-deep/60 hover:text-ink"
            >
              {h.secondary} <ArrowRight size={15} />
            </a>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10px] uppercase tracking-[0.13em] text-muted">
            {h.notes.map((note) => (
              <span key={note} className="flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-accent" /> {note}
              </span>
            ))}
          </div>
        </div>

        <div className="relative z-10 lg:pl-4">
          <div className="pointer-events-none absolute -inset-8 rounded-[3rem] bg-[radial-gradient(ellipse_at_center,rgba(216,70,42,0.13),transparent_70%)] blur-2xl" />

          <div className="relative rounded-2xl border border-rule bg-paper-raise p-5 shadow-lift sm:p-6">
            <div className="flex items-center justify-between gap-3 border-b border-rule/80 pb-3">
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">{h.cardLabel}</span>
              <Pill className="border-ink/15 bg-ink text-paper">{h.cardPreset}</Pill>
            </div>

            <div className="pt-5">
              <ScoreView score={DEMO_SCORE} size="sm" layers={FLOW_LAYERS} />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-rule/80 pt-3 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
              <span>
                {DEMO_SCORE.stats.groups} {h.cardGroups}
              </span>
              <span>{h.cardFoot}</span>
            </div>
          </div>

          <div className="absolute -bottom-4 -right-1 flex items-center gap-1.5 rounded-full border border-rule bg-paper px-3 py-1.5 shadow-paper sm:-right-3">
            <Sparkles size={11} className="text-accent" />
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">{h.badge}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
