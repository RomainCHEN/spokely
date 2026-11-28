"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Check,
  Crown,
  Globe2,
  Mic,
  MonitorPlay,
  Printer,
  Sparkles,
  Waves,
} from "lucide-react";
import { ScoreView } from "@/components/score/score-view";
import { ButtonLink, Pill } from "@/components/ui";
import { DEMO_SCORE, GAP_PLAIN, GAP_SCORE } from "@/lib/demo";
import { PRESETS, PRESET_IDS } from "@/lib/score/presets";
import { FLOW_LAYERS } from "@/lib/score/layers";
import { cn } from "@/lib/cn";
import { useLang } from "@/lib/i18n";

export function Gap() {
  const { t } = useLang();
  const g = t.gap;
  return (
    <section className="border-y border-rule bg-paper-deep/45">
      <div className="container-page py-20 md:py-28">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <p className="eyebrow">{g.eyebrow}</p>
            <h2 className="mt-4 max-w-md font-serif text-4xl leading-[1.04] tracking-[-0.025em] sm:text-5xl">{g.title}</h2>
            {g.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-5 max-w-md text-[15px] leading-[1.75] text-ink-soft">
                {paragraph}
              </p>
            ))}
            <div className="mt-9 grid gap-3 border-t border-rule pt-5 text-[11px] text-muted sm:grid-cols-2">
              {g.facts.map((fact) => (
                <span key={fact} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                  {fact}
                </span>
              ))}
            </div>
          </div>

          <div className="relative">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-rule bg-paper/60 p-5">
                <div className="flex items-center justify-between border-b border-rule pb-3">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{g.plainLabel}</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{g.plainMeta}</span>
                </div>
                <p className="mt-6 font-serif text-[1.6rem] leading-[1.5] text-ink-soft">{GAP_PLAIN}</p>
                <p className="mt-6 text-[11px] leading-relaxed text-muted">{g.plainNote}</p>
              </div>

              <div className="relative rounded-2xl border border-ink/15 bg-paper-raise p-5 shadow-paper sm:translate-y-6">
                <div className="flex items-center justify-between border-b border-rule pb-3">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-accent-ink">{g.scoreLabel}</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{g.scoreMeta}</span>
                </div>
                <div className="mt-6">
                  <ScoreView score={GAP_SCORE} size="sm" layers={FLOW_LAYERS} />
                </div>
                <p className="mt-6 text-[11px] leading-relaxed text-muted">{g.scoreNote}</p>
              </div>
            </div>

            <div className="pointer-events-none absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 sm:block">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-rule bg-paper text-muted shadow-paper">
                <ArrowRight size={14} />
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Method() {
  const { t } = useLang();
  const icons = [Mic, Globe2, Waves, MonitorPlay];
  return (
    <section id="method" className="scroll-mt-20">
      <div className="container-page py-20 md:py-28">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">{t.method.eyebrow}</p>
            <h2 className="mt-4 max-w-xl font-serif text-4xl leading-[1.04] tracking-[-0.025em] sm:text-5xl">{t.method.title}</h2>
          </div>
          <p className="max-w-sm text-[14px] leading-relaxed text-muted">{t.method.intro}</p>
        </div>

        <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-rule bg-rule sm:grid-cols-2">
          {t.method.steps.map((step, index) => {
            const Icon = icons[index];
            return (
              <div key={step.n} className="group relative bg-paper-raise p-6 transition-colors hover:bg-paper sm:p-8">
                <div className="flex items-start justify-between">
                  <span className="font-serif text-[3.4rem] leading-none tracking-[-0.04em] text-rule transition-colors group-hover:text-accent/40">
                    {step.n}
                  </span>
                  <Icon size={19} className="mt-1 text-muted transition-colors group-hover:text-accent-ink" strokeWidth={1.6} />
                </div>
                <h3 className="mt-7 text-[17px] font-semibold tracking-[-0.015em] text-ink">{step.title}</h3>
                <p className="mt-2 max-w-sm text-[13px] leading-[1.7] text-muted">{step.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Dial({ preset }: { preset: (typeof PRESET_IDS)[number] }) {
  const rules = PRESETS[preset].rules;
  const bars = [
    rules.reduction === "full" ? 3 : rules.reduction === "balanced" ? 2 : 1,
    rules.linking === "rich" ? 3 : rules.linking === "moderate" ? 2 : 1,
    rules.tone === "lively" ? 3 : rules.tone === "authoritative" ? 3 : rules.tone === "warm" ? 2 : 1,
  ];
  return (
    <div className="flex items-end gap-1" aria-hidden="true">
      {bars.map((value, index) => (
        <span key={index} className="flex flex-col justify-end gap-1">
          {[3, 2, 1].map((level) => (
            <span key={level} className={cn("block h-1 w-3 rounded-sm", level <= value ? "bg-accent" : "bg-rule")} />
          ))}
        </span>
      ))}
    </div>
  );
}

const PRESET_ICONS = [Sparkles, Globe2, Crown, AudioLines];

export function Presets() {
  const { t, lang } = useLang();
  return (
    <section id="presets" className="scroll-mt-20 border-y border-rule bg-paper-deep/45">
      <div className="container-page py-20 md:py-28">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">{t.presets.eyebrow}</p>
            <h2 className="mt-4 max-w-2xl font-serif text-4xl leading-[1.04] tracking-[-0.025em] sm:text-5xl">{t.presets.title}</h2>
          </div>
          <p className="max-w-sm text-[14px] leading-relaxed text-muted">{t.presets.intro}</p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PRESET_IDS.map((id, index) => {
            const preset = PRESETS[id];
            const Icon = PRESET_ICONS[index];
            const name = lang === "zh" ? preset.nameZh : preset.name;
            const short = lang === "zh" ? preset.shortZh : preset.short;
            const bestFor = lang === "zh" ? preset.bestForZh : preset.bestFor;
            const evidenceNote = lang === "zh" ? preset.evidenceNoteZh : preset.evidenceNote;
            return (
              <Link
                key={id}
                href={`/studio?preset=${id}`}
                className="group flex min-h-[270px] flex-col justify-between rounded-2xl border border-rule bg-paper-raise p-5 transition duration-300 hover:-translate-y-1 hover:border-ink/30 hover:shadow-lift"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <Icon size={19} className="text-accent-ink" strokeWidth={1.6} />
                    <Dial preset={id} />
                  </div>
                  <h3 className="mt-7 font-serif text-[1.55rem] leading-tight tracking-[-0.02em] text-ink">{name}</h3>
                  <p className="mt-2 text-[12.5px] leading-[1.65] text-muted">{short}</p>
                </div>
                <div>
                  <div className="mt-5 flex flex-wrap items-center gap-1.5">
                    <span
                      title={evidenceNote}
                      className="rounded-full border border-ink/20 bg-ink px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-paper"
                    >
                      {t.presets.evidence} {preset.evidence}
                    </span>
                    {bestFor.slice(0, 2).map((tag) => (
                      <span key={tag} className="rounded-full border border-rule px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-rule/70 pt-3 text-[11px] font-medium text-ink-soft">
                    <span>{t.presets.open}</span>
                    <ArrowUpRight size={13} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
        <p className="mt-5 max-w-3xl text-[10px] leading-relaxed text-ink-soft">{t.studio.evidenceLegend}</p>
      </div>
    </section>
  );
}

export function Science() {
  const { t } = useLang();
  return (
    <section id="science" className="scroll-mt-20 bg-ink text-paper">
      <div className="container-page py-20 md:py-28">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">{t.science.eyebrow}</p>
            <h2 className="mt-4 max-w-2xl font-serif text-4xl leading-[1.04] tracking-[-0.025em] sm:text-5xl">{t.science.title}</h2>
          </div>
          <p className="max-w-md text-[14px] leading-relaxed text-paper/65">{t.science.intro}</p>
        </div>

        <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-paper/15 bg-paper/15 sm:grid-cols-2 lg:grid-cols-3">
          {t.science.cards.map((item) => (
            <a
              key={item.label}
              href={item.href}
              target={item.href.startsWith("http") ? "_blank" : undefined}
              rel={item.href.startsWith("http") ? "noreferrer" : undefined}
              className="group flex min-h-[235px] flex-col justify-between bg-[#1e1a15] p-6 transition-colors hover:bg-[#241f18]"
            >
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-accent/90">{item.label}</p>
                <h3 className="mt-5 font-serif text-[1.5rem] leading-[1.15] tracking-[-0.02em] text-paper">{item.title}</h3>
                <p className="mt-3 text-[12.5px] leading-[1.7] text-paper/70">{item.body}</p>
              </div>
              <div className="mt-5 flex items-center justify-between gap-2 border-t border-paper/20 pt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-paper/70">
                <span>{item.source}</span>
                <ArrowUpRight size={12} className="shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </div>
            </a>
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-4 rounded-xl border border-paper/20 bg-paper/[0.06] px-5 py-4 text-[12px] leading-relaxed text-paper/70 md:flex-row md:items-center md:justify-between">
          <p className="max-w-3xl">
            <span className="font-medium text-paper/80">{t.science.caveatTitle}</span> {t.science.caveat}
          </p>
          <Link href="/research" className="inline-flex shrink-0 items-center gap-1.5 font-medium text-accent transition hover:text-paper">
            {t.science.link} <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Rehearse() {
  const { t } = useLang();
  const icons = [MonitorPlay, AudioLines, Printer];
  return (
    <section id="rehearse" className="scroll-mt-20">
      <div className="container-page py-20 md:py-28">
        <div className="grid items-center gap-12 lg:grid-cols-[0.86fr_1.14fr] lg:gap-16">
          <div>
            <p className="eyebrow">{t.rehearse.eyebrow}</p>
            <h2 className="mt-4 max-w-md font-serif text-4xl leading-[1.04] tracking-[-0.025em] sm:text-5xl">{t.rehearse.title}</h2>
            <p className="mt-6 max-w-md text-[15px] leading-[1.75] text-ink-soft">{t.rehearse.body}</p>
            <ul className="mt-8 space-y-3">
              {t.rehearse.bullets.map((text, index) => {
                const Icon = icons[index];
                return (
                  <li key={text} className="flex items-center gap-3 text-[13px] text-ink-soft">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-rule bg-paper-raise">
                      <Icon size={14} className="text-accent-ink" />
                    </span>
                    {text}
                  </li>
                );
              })}
            </ul>
            <ButtonLink href="/studio" variant="secondary" size="md" className="mt-8 gap-2">
              {t.rehearse.cta} <ArrowRight size={14} />
            </ButtonLink>
          </div>

          <div className="relative">
            <div className="overflow-hidden rounded-2xl border border-[#2b261f] bg-[#0f0d0a] shadow-lift">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-white/15" />
                  <span className="h-2 w-2 rounded-full bg-white/15" />
                  <span className="h-2 w-2 rounded-full bg-white/15" />
                </div>
                <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-white/30">{t.rehearse.mockLabel}</span>
                <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-white/30">{t.rehearse.mockCues}</span>
              </div>
              <div className="teleprompter relative max-h-[420px] overflow-hidden px-5 py-8 sm:px-8">
                <ScoreView
                  score={DEMO_SCORE}
                  size="sm"
                  layers={{ focus: true, weak: true, chunks: true, links: true, tones: true, pauses: true }}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0f0d0a] to-transparent" />
              </div>
            </div>
            <div className="absolute -bottom-4 left-5 flex items-center gap-2 rounded-full border border-rule bg-paper px-3 py-1.5 shadow-paper">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-accent text-white">
                <Check size={9} strokeWidth={3} />
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{t.rehearse.mockNote}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Mission() {
  const { t } = useLang();
  return (
    <section className="border-y border-rule bg-paper-deep/45">
      <div className="container-page py-20 md:py-28">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
          <div>
            <p className="eyebrow">{t.mission.eyebrow}</p>
            <h2 className="mt-4 max-w-xl font-serif text-[2.8rem] leading-[1.02] tracking-[-0.03em] sm:text-6xl">{t.mission.title}</h2>
            {t.mission.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-6 max-w-xl text-[15px] leading-[1.8] text-ink-soft">
                {paragraph}
              </p>
            ))}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="https://doi.org/10.1016/j.jesp.2010.05.025"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted transition hover:text-ink"
              >
                {t.mission.citation} <ArrowUpRight size={12} />
              </a>
              <span className="h-3 w-px bg-rule" />
              <Link href="/research" className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted transition hover:text-ink">
                {t.mission.link} <ArrowRight size={12} />
              </Link>
            </div>
          </div>

          <div className="space-y-4">
            {t.mission.principles.map((item) => (
              <div key={item.title} className="rounded-2xl border border-rule bg-paper-raise p-5">
                <h3 className="font-serif text-[1.45rem] tracking-[-0.02em] text-ink">{item.title}</h3>
                <p className="mt-1.5 text-[13px] leading-[1.7] text-muted">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function PricingFaq() {
  const { t } = useLang();
  return (
    <section id="faq" className="scroll-mt-20 border-t border-rule">
      <div className="container-page py-20 md:py-28">
        <div className="grid gap-12 lg:grid-cols-[0.92fr_1.08fr] lg:gap-20">
          <div>
            <p className="eyebrow">{t.pricing.eyebrow}</p>
            <h2 className="mt-4 max-w-sm font-serif text-4xl leading-[1.04] tracking-[-0.025em] sm:text-5xl">{t.pricing.title}</h2>
            <p className="mt-5 max-w-md text-[15px] leading-[1.75] text-ink-soft">{t.pricing.body}</p>

            <div className="mt-8 rounded-2xl border border-ink/15 bg-paper-raise p-6 shadow-paper">
              <div className="flex items-baseline justify-between">
                <span className="font-serif text-[2.6rem] leading-none tracking-[-0.03em]">{t.pricing.price}</span>
                <Pill>{t.pricing.pill}</Pill>
              </div>
              <ul className="mt-6 space-y-2.5 text-[13px] text-ink-soft">
                {t.pricing.features.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check size={13} className="mt-0.5 shrink-0 text-accent-ink" strokeWidth={2.6} />
                    {item}
                  </li>
                ))}
              </ul>
              <ButtonLink href="/studio" className="mt-6 w-full justify-between">
                {t.pricing.cta} <ArrowRight size={15} />
              </ButtonLink>
              <p className="mt-3 text-center font-mono text-[9px] uppercase tracking-[0.12em] text-muted">{t.pricing.note}</p>
            </div>
          </div>

          <div>
            <p className="eyebrow">{t.faq.eyebrow}</p>
            <div className="mt-5 divide-y divide-rule border-y border-rule">
              {t.faq.items.map((item) => (
                <details key={item.q} className="group py-1">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[14px] font-medium text-ink transition hover:text-accent-ink">
                    {item.q}
                    <span className="relative h-3 w-3 shrink-0">
                      <span className="absolute left-0 top-1/2 h-px w-3 -translate-y-1/2 bg-current" />
                      <span className="absolute left-1/2 top-0 h-3 w-px -translate-x-1/2 bg-current transition-transform group-open:rotate-90 group-open:opacity-0" />
                    </span>
                  </summary>
                  <p className="max-w-2xl pb-5 pr-8 text-[13px] leading-[1.75] text-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Closing() {
  const { t } = useLang();
  return (
    <section className="bg-ink py-20 text-paper md:py-28">
      <div className="container-page">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-paper/40">{t.closing.label}</p>
        <h2 className="display mt-5 max-w-4xl text-[clamp(3rem,7vw,6.6rem)] text-paper">
          {t.closing.lineA} <span className="italic text-accent">{t.closing.accent}</span>
        </h2>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <ButtonLink href="/studio" size="lg" className="bg-paper text-ink hover:bg-accent hover:text-white">
            {t.closing.cta} <ArrowUpRight size={17} />
          </ButtonLink>
          <Link href="/research" className="text-sm text-paper/55 transition hover:text-paper">
            {t.closing.secondary}
          </Link>
        </div>
        <div className="mt-16 flex flex-wrap gap-x-8 gap-y-2 border-t border-paper/10 pt-5 font-mono text-[9px] uppercase tracking-[0.14em] text-paper/35">
          {t.closing.bottom.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
      </div>
    </section>
  );
}
