"use client";

import Link from "next/link";
import { Logo } from "./logo";
import { ArrowLeft } from "lucide-react";
import { GitHubMark } from "./icons";
import { buttonClass } from "./ui";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/cn";

export function SiteHeader({ className, showNav = true, studio = false }: { className?: string; showNav?: boolean; studio?: boolean }) {
  const { t, toggle, lang } = useLang();
  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-rule/70 bg-paper/85 backdrop-blur-xl supports-[backdrop-filter]:bg-paper/70",
        className,
      )}
    >
      <div className="container-page flex h-[68px] items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Logo />
          {showNav ? (
            <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary">
              {[
                { href: "/#method", label: t.nav.method },
                { href: "/#presets", label: t.nav.presets },
                { href: "/#science", label: t.nav.science },
                { href: "/research", label: t.nav.research },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-[13px] font-medium text-muted transition-colors hover:text-ink"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
        <div className="flex items-center gap-1.5 sm:gap-3">
          <a
            href="https://github.com/RomainCHEN/spokely"
            target="_blank"
            rel="noreferrer"
            className="hidden h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-paper-deep hover:text-ink sm:inline-flex"
            aria-label={t.header.github}
          >
            <GitHubMark className="h-[17px] w-[17px]" />
          </a>
          <button
            type="button"
            onClick={toggle}
            aria-label={lang === "en" ? "切换到中文" : "Switch to English"}
            className="inline-flex h-9 items-center rounded-full border border-rule px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-muted transition hover:border-ink hover:text-ink"
          >
            {t.header.switchLabel}
          </button>
          {studio ? (
            <Link href="/" className={buttonClass("secondary", "sm", "h-9 gap-1.5 px-4")}>
              <ArrowLeft size={13} /> {t.header.backHome}
            </Link>
          ) : (
            <Link href="/studio" className={buttonClass("primary", "sm", "h-9 px-4")}>
              {t.header.openStudio}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
