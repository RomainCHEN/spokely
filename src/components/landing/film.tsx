"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Play } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { buttonClass } from "@/components/ui";

export function Film() {
  const { t, lang } = useLang();
  const c = t.film;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  // The `default` attribute is only honoured when a track is first processed,
  // so after a language switch the browser keeps the old track's mode. Correct
  // it here instead of remounting the video (which would stop playback and
  // reset currentTime). The track list may also change once loading starts,
  // hence the loadstart/addtrack re-application.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const apply = () => {
      for (const track of Array.from(video.textTracks)) {
        const trackLang = track.language.toLowerCase().split("-")[0];
        track.mode = trackLang === lang ? "showing" : "disabled";
      }
    };

    apply();
    video.addEventListener("loadstart", apply);
    video.textTracks.addEventListener("addtrack", apply);
    return () => {
      video.removeEventListener("loadstart", apply);
      video.textTracks.removeEventListener("addtrack", apply);
    };
  }, [lang]);

  return (
    <section id="film" aria-labelledby="film-heading" className="border-y border-rule/70 bg-paper-deep/25">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-ink">{c.eyebrow}</p>
            <h2 id="film-heading" className="mt-3 font-serif text-4xl leading-[1.02] tracking-[-0.025em] sm:text-5xl">
              {c.title}
            </h2>
          </div>
          <p className="pb-1 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">{c.note}</p>
        </div>

        <figure className="mt-7">
          <div className="relative overflow-hidden rounded-2xl border border-ink/15 bg-ink shadow-lift">
            <video
              ref={videoRef}
              onPlay={() => setStarted(true)}
              className="aspect-video h-auto w-full bg-ink"
              controls
              playsInline
              preload="none"
              poster="/media/spokely-promo-poster.webp"
              aria-label={c.aria}
              aria-describedby="film-description"
            >
              <source src="/media/spokely-promo.mp4" type="video/mp4" />
              <track
                kind="captions"
                src="/media/spokely-promo-en.vtt"
                srcLang="en"
                label="English"
                default={lang === "en"}
              />
              <track
                kind="captions"
                src="/media/spokely-promo-zh.vtt"
                srcLang="zh"
                label="中文"
                default={lang === "zh"}
              />
              <a href="/media/spokely-promo.mp4">{c.aria}</a>
            </video>
            {!started ? (
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <button
                  type="button"
                  onClick={() => void videoRef.current?.play()}
                  aria-label={c.play}
                  className="pointer-events-auto grid h-16 w-16 place-items-center rounded-full border border-paper/30 bg-ink/80 text-paper shadow-[0_18px_40px_-14px_rgba(0,0,0,.6)] backdrop-blur-sm transition hover:scale-105 focus-visible:outline-paper sm:h-20 sm:w-20"
                >
                  <Play size={26} strokeWidth={1.6} className="ml-1" />
                </button>
              </div>
            ) : null}
          </div>
          <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p id="film-description" className="max-w-xl text-[13px] leading-relaxed text-muted">
              {c.description}
            </p>
            <Link href="/studio" className={buttonClass("secondary", "sm", "gap-2")}>
              {c.cta} <ArrowRight size={14} />
            </Link>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
