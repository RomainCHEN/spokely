"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Pause, Play, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { ScoreView } from "@/components/score/score-view";
import { ButtonLink, Pill } from "@/components/ui";
import { HERO_SLIDES } from "@/lib/demo";
import { FLOW_LAYERS } from "@/lib/score/layers";
import { cn } from "@/lib/cn";
import { useLang } from "@/lib/i18n";

const HERO_PREFIXES = ["hero-a-", "hero-b-", "hero-c-"];
const HERO_SCORES = HERO_SLIDES.map((score, index) => ({
  idPrefix: HERO_PREFIXES[index] ?? `hero-${index}-`,
  score,
}));
const CYCLE_MS = 4500;

export function Hero() {
  const { t, lang } = useLang();
  const h = t.hero;
  const [activeScore, setActiveScore] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const reduceMotion = useReducedMotion();
  const autoCycling = !reduceMotion && !userPaused && !hovered && !focused && !tabHidden;

  useEffect(() => {
    const update = () => setTabHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (!autoCycling) return;
    const timer = window.setInterval(() => {
      setActiveScore((current) => (current + 1) % HERO_SCORES.length);
    }, CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [autoCycling]);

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
          <h1 className="hero-title display text-[clamp(3.55rem,8.6vw,7.9rem)] text-ink">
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

        </div>

        <div className="relative z-10 lg:pl-4">
          <div className="pointer-events-none absolute -inset-8 rounded-[3rem] bg-[radial-gradient(ellipse_at_center,rgba(216,70,42,0.13),transparent_70%)] blur-2xl" />

          <figure className="relative rounded-2xl border border-rule bg-paper-raise p-5 shadow-lift sm:p-6">
            <div className="flex items-center justify-between gap-3 border-b border-rule/80 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {HERO_SCORES.map((example, index) => (
                    <span
                      key={example.idPrefix}
                      className={cn(
                        "h-1.5 rounded-full transition-all duration-500",
                        index === activeScore ? "w-4 bg-ink/70" : "w-1.5 bg-ink/20",
                      )}
                    />
                  ))}
                </div>
                {!reduceMotion ? (
                  <button
                    type="button"
                    onClick={() => setUserPaused((value) => !value)}
                    aria-pressed={!userPaused}
                    aria-label={userPaused ? h.playExamples : h.pauseExamples}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span
                      className={cn(
                        "inline-flex h-7 w-7 items-center justify-center rounded-full border transition",
                        userPaused ? "border-ink bg-ink text-paper" : "border-rule bg-paper-raise",
                      )}
                    >
                      {userPaused ? <Play size={14} /> : <Pause size={14} />}
                    </span>
                  </button>
                ) : null}
              </div>
              <Pill className="border-ink/15 bg-ink text-[10px] text-paper">{h.cardPreset}</Pill>
            </div>

            <div
              className="grid items-center pt-5"
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              onFocus={() => setFocused(true)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
              }}
            >
              {HERO_SCORES.map((example, index) => (
                <motion.div
                  key={example.idPrefix}
                  className={cn("col-start-1 row-start-1", index !== activeScore && "pointer-events-none")}
                  initial={false}
                  animate={{ opacity: index === activeScore ? 1 : 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.65, ease: "easeInOut" }}
                  aria-hidden={index !== activeScore}
                >
                  <ScoreView score={example.score} idPrefix={example.idPrefix} size="sm" layers={FLOW_LAYERS} />
                </motion.div>
              ))}
            </div>

            <figcaption className="sr-only">
              {lang === "zh"
                ? "虚构的韵律谱示例，不是评分表，也不代表研究结论。"
                : "Fictional prosody score examples, not a grading sheet and not a research finding."}
            </figcaption>
          </figure>

        </div>
      </div>
    </section>
  );
}
