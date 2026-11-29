"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, BookOpen, FlaskConical, Quote } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ButtonLink, Pill } from "@/components/ui";
import { useLang } from "@/lib/i18n";
import { REFERENCES, RESEARCH } from "@/lib/research-content";

function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
  if (href.startsWith("http")) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted transition hover:text-ink">
        {children} <ArrowUpRight size={11} />
      </a>
    );
  }
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-muted transition hover:text-ink">
      {children} <ArrowUpRight size={11} />
    </Link>
  );
}

export default function ResearchPage() {
  const { t, lang } = useLang();
  const r = RESEARCH[lang];
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        <section className="border-b border-rule">
          <div className="container-page py-16 md:py-24">
            <Link href="/" className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted transition hover:text-ink">
              <ArrowLeft size={12} /> {t.header.backHome}
            </Link>
            <div className="mt-8 grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20">
              <div>
                <p className="eyebrow">{r.eyebrow}</p>
                <h1 className="display mt-4 max-w-3xl text-[clamp(3rem,6vw,5.8rem)] text-ink">{r.title}</h1>
              </div>
              <div className="flex flex-col justify-end">
                <p className="max-w-md text-[15px] leading-[1.8] text-ink-soft">{r.intro}</p>
                <p className="mt-4 max-w-md text-[10px] leading-relaxed text-muted">
                  {lang === "zh"
                    ? "证据等级：B = 有相邻的对照研究支持 · C = 语言学/理论基础（风格层，未直接验证）· D = 设计假设，尚未验证。"
                    : "Evidence: B = adjacent controlled evidence · C = style layer · D = design hypothesis."}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {r.stats.map((stat) => (
                    <Pill key={stat.label} className="normal-case tracking-normal">
                      <span className="font-mono text-[13px] text-ink">{stat.value}</span>
                      <span className="text-[10px]">{stat.label}</span>
                    </Pill>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="container-page py-16 md:py-24">
          <div className="grid gap-10 lg:grid-cols-[0.3fr_0.7fr]">
            <div>
              <p className="eyebrow">{lang === "zh" ? "01 / 摘要" : "01 / Summary"}</p>
              <h2 className="mt-3 font-serif text-3xl leading-tight tracking-[-0.02em]">{r.summaryTitle}</h2>
            </div>
            <ol className="space-y-5">
              {r.summary.map((item, index) => (
                <li key={item} className="flex gap-4 border-t border-rule pt-4 first:border-t-0 first:pt-0">
                  <span className="font-mono text-[10px] text-accent-ink">{String(index + 1).padStart(2, "0")}</span>
                  <p className="max-w-2xl text-[14px] leading-[1.8] text-ink-soft">{item}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-y border-rule bg-paper-deep/40">
          <div className="container-page py-16 md:py-24">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="eyebrow">{lang === "zh" ? "02 / 证据" : "02 / Evidence"}</p>
                <h2 className="mt-3 max-w-xl font-serif text-4xl leading-[1.05] tracking-[-0.025em]">{r.evidenceTitle}</h2>
              </div>
              <p className="max-w-md text-[13px] leading-relaxed text-muted">{r.evidenceIntro}</p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {r.evidence.map((item) => (
                <article key={item.title} className="flex flex-col justify-between rounded-2xl border border-rule bg-paper-raise p-5">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-accent-ink">{item.tag}</span>
                      <BookOpen size={14} className="text-muted" />
                    </div>
                    <h3 className="mt-4 font-serif text-[1.45rem] leading-tight tracking-[-0.02em]">{item.title}</h3>
                    <p className="mt-2 text-[12.5px] leading-[1.7] text-muted">{item.body}</p>
                  </div>
                  <div className="mt-5 border-t border-rule/70 pt-3 text-[10px]">
                    <SourceLink href={item.href}>{item.source}</SourceLink>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-ink text-paper">
          <div className="container-page py-16 md:py-24">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">{lang === "zh" ? "03 / 反证" : "03 / Counter-evidence"}</p>
                <h2 className="mt-3 max-w-2xl font-serif text-4xl leading-[1.05] tracking-[-0.025em]">{r.counterTitle}</h2>
              </div>
              <p className="max-w-md text-[13px] leading-relaxed text-paper/55">{r.counterIntro}</p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {r.counter.map((item) => (
                <article key={item.title} className="rounded-2xl border border-paper/15 bg-paper/[0.04] p-5">
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-accent">{item.tag}</span>
                  <h3 className="mt-4 font-serif text-[1.45rem] leading-tight">{item.title}</h3>
                  <p className="mt-2 text-[12.5px] leading-[1.7] text-paper/60">{item.body}</p>
                  <div className="mt-5 border-t border-paper/10 pt-3 text-[10px]">
                    <a href={item.href} target={item.href.startsWith("http") ? "_blank" : undefined} rel={item.href.startsWith("http") ? "noreferrer" : undefined} className="inline-flex items-center gap-1 text-paper/45 transition hover:text-paper">
                      {item.source} <ArrowUpRight size={11} />
                    </a>
                  </div>
                </article>
              ))}
            </div>
            <p className="mt-8 font-mono text-[9px] uppercase tracking-[0.14em] text-paper/40">
              {lang === "zh" ? "还有两条限制" : "Two further limits"}
            </p>
            <div className="mt-3 grid gap-3 text-[11px] leading-relaxed text-paper/70 sm:grid-cols-2">
              <p>
                {lang === "zh" ? "示范音是合成的通用美音，不是中立标准。" : "The reference audio is a synthetic General American voice, not a neutral standard."}{" "}
                <a className="underline decoration-paper/25 underline-offset-2 hover:text-paper" href="https://doi.org/10.1145/3715275.3732018" target="_blank" rel="noreferrer">
                  Michel et al., 2025
                </a>
                {lang === "zh"
                  ? " 发现合成语音也会复制口音等级；所以我们把模型说清楚，不把它叫作中立。"
                  : " show synthetic voices can reproduce accent hierarchies; we disclose the model instead of calling it neutral."}
              </p>
              <p>
                <a className="underline decoration-paper/25 underline-offset-2 hover:text-paper" href="https://doi.org/10.64899/2151-0407.1912" target="_blank" rel="noreferrer">
                  Greene &amp; Hopkins, 2026
                </a>
                {lang === "zh"
                  ? " 记录了口音矫正项目的伤害。Spokely 不测量口音，也不把消除口音当目标。"
                  : " document the harms of accent-reduction programs. Spokely does not measure, score, or target accent reduction."}
              </p>
            </div>
          </div>
        </section>

        <section id="principles" className="container-page py-16 md:py-24">
          <p className="eyebrow">{lang === "zh" ? "04 / 原则" : "04 / Principles"}</p>
          <h2 className="mt-3 max-w-xl font-serif text-4xl leading-[1.05] tracking-[-0.025em]">{r.principlesTitle}</h2>
          <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-rule bg-rule sm:grid-cols-2">
            {r.principles.map((item) => (
              <div key={item.n} className="bg-paper-raise p-6">
                <div className="flex items-start justify-between">
                  <span className="font-serif text-4xl leading-none tracking-[-0.04em] text-rule">{item.n}</span>
                  <FlaskConical size={15} className="mt-1 text-muted" />
                </div>
                <h3 className="mt-5 text-[15px] font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-[12.5px] leading-[1.7] text-muted">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y border-rule bg-paper-deep/40">
          <div className="container-page grid gap-12 py-16 md:py-24 lg:grid-cols-2 lg:gap-20">
            <div>
              <p className="eyebrow">{lang === "zh" ? "05 / 开放问题" : "05 / Open questions"}</p>
              <h2 className="mt-3 font-serif text-3xl leading-tight tracking-[-0.02em]">{r.questionsTitle}</h2>
              <ul className="mt-6 space-y-4">
                {r.questions.map((question) => (
                  <li key={question} className="flex gap-3 border-t border-rule pt-4 text-[13px] leading-[1.7] text-ink-soft">
                    <Quote size={13} className="mt-1 shrink-0 text-accent" />
                    {question}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="eyebrow">{lang === "zh" ? "06 / 评估" : "06 / Evaluation"}</p>
              <h2 className="mt-3 font-serif text-3xl leading-tight tracking-[-0.02em]">{r.evalTitle}</h2>
              <p className="mt-4 text-[13px] leading-[1.75] text-ink-soft">{r.evalBody}</p>
              <ol className="mt-6 space-y-4">
                {r.evalSteps.map((step, index) => (
                  <li key={step} className="flex gap-3 border-t border-rule pt-4 text-[12.5px] leading-[1.7] text-muted">
                    <span className="font-mono text-[10px] text-accent-ink">{String(index + 1).padStart(2, "0")}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="references" className="container-page py-16 md:py-24">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow">{lang === "zh" ? "07 / 参考文献" : "07 / References"}</p>
              <h2 className="mt-3 font-serif text-4xl leading-tight tracking-[-0.025em]">{r.refsTitle}</h2>
            </div>
            <p className="max-w-md text-[12px] leading-relaxed text-muted">{r.refsIntro}</p>
          </div>
          <div className="mt-8 grid gap-x-10 gap-y-4 border-t border-rule pt-6 sm:grid-cols-2">
            {REFERENCES.map((ref) => (
              <div key={`${ref.authors}-${ref.title}`} className="text-[11.5px] leading-[1.65] text-muted">
                <span className="text-ink-soft">{ref.authors}</span> ({ref.year}). <span className="italic">{ref.title}</span>. {ref.venue}.
                {ref.doi ? (
                  <>
                    {" "}
                    <a href={`https://doi.org/${ref.doi}`} target="_blank" rel="noreferrer" className="font-mono text-[9px] text-accent-ink underline decoration-accent/30 underline-offset-2 hover:decoration-current">
                      doi
                    </a>
                  </>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-rule bg-paper-deep/40">
          <div className="container-page py-16 md:py-24">
            <p className="eyebrow">{lang === "zh" ? "08 / 完整笔记" : "08 / Full notes"}</p>
            <h2 className="mt-3 font-serif text-4xl leading-tight tracking-[-0.025em]">{r.notesTitle}</h2>
            <p className="mt-4 max-w-2xl text-[13px] leading-[1.75] text-muted">{r.notesIntro}</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {r.notes.map((note) => (
                <a key={note.href} href={note.href} target="_blank" rel="noreferrer" className="group flex items-start justify-between gap-4 rounded-xl border border-rule bg-paper-raise p-4 transition hover:border-ink/30">
                  <div>
                    <p className="text-[13px] font-medium text-ink">{note.label}</p>
                    <p className="mt-1 text-[11px] text-muted">{note.note}</p>
                  </div>
                  <ArrowUpRight size={14} className="mt-1 shrink-0 text-muted transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </a>
              ))}
            </div>
            <div className="mt-10 flex flex-col gap-5 rounded-2xl border border-ink/15 bg-paper-raise p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-2xl text-[12px] leading-relaxed text-ink-soft">{r.caveat}</p>
              <ButtonLink href="/studio" className="shrink-0">
                {r.cta} <ArrowUpRight size={15} />
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
