"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";
import { ArrowLeft, Menu, X } from "lucide-react";
import { GitHubMark } from "./icons";
import { buttonClass } from "./ui";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/cn";

export function SiteHeader({ className, showNav = true, studio = false }: { className?: string; showNav?: boolean; studio?: boolean }) {
  const { t, toggle, lang } = useLang();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);

  const links = [
    { href: "/#method", label: t.nav.method },
    { href: "/#presets", label: t.nav.presets },
    { href: "/#science", label: t.nav.science },
    { href: "/research", label: t.nav.research },
    { href: "/privacy", label: t.nav.privacy },
  ];

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    firstLinkRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target as Element | null)?.closest("[data-mobile-menu]")) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen]);

  return (
    <header
      ref={headerRef}
      className={cn(
        "sticky top-0 z-40 border-b border-rule/70 bg-paper/85 backdrop-blur-xl supports-[backdrop-filter]:bg-paper/70",
        className,
      )}
    >
      <div className="container-page flex h-[68px] items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-8">
          <Logo />
          {showNav ? (
            <nav className="hidden items-center gap-6 lg:flex" aria-label={lang === "zh" ? "主导航" : "Primary"}>
              {links.map((link) => {
                const current = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "text-[13px] font-medium transition-colors hover:text-ink",
                      current ? "text-ink" : "text-muted",
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {showNav ? (
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((value) => !value)}
              aria-label={menuOpen ? t.header.close : t.header.menu}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              data-mobile-menu
              className="flex h-10 w-10 items-center justify-center rounded-full text-muted transition hover:bg-paper-deep hover:text-ink lg:hidden"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          ) : null}
          <a
            href="https://github.com/RomainCHEN/spokely"
            target="_blank"
            rel="noreferrer"
            className="hidden h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-paper-deep hover:text-ink sm:inline-flex"
            aria-label={t.header.github}
          >
            <GitHubMark className="h-[17px] w-[17px]" />
          </a>
          <button
            type="button"
            onClick={toggle}
            aria-label={lang === "en" ? `${t.header.switchLabel} — Switch to Chinese` : `${t.header.switchLabel} — 切换到英文`}
            className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full border border-rule px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-muted transition hover:border-ink hover:text-ink"
          >
            {t.header.switchLabel}
          </button>
          {studio ? (
            <Link href="/" className={buttonClass("secondary", "sm", "h-10 shrink-0 gap-1.5 whitespace-nowrap px-4")}>
              <ArrowLeft size={13} />
              <span className="sm:hidden">{t.header.backHomeShort}</span>
              <span className="hidden sm:inline">{t.header.backHome}</span>
            </Link>
          ) : (
            <Link
              href="/studio"
              className={buttonClass("primary", "sm", "h-10 shrink-0 whitespace-nowrap px-3 sm:px-4")}
            >
              <span className="sm:hidden">{t.header.openStudioShort}</span>
              <span className="hidden sm:inline">{t.header.openStudio}</span>
            </Link>
          )}
        </div>
      </div>
      {menuOpen && showNav ? (
        <div
          id="mobile-nav"
          data-mobile-menu
          className="absolute inset-x-0 top-full border-b border-rule bg-paper px-5 pb-5 pt-3 shadow-paper lg:hidden"
        >
          <nav aria-label={lang === "zh" ? "移动导航" : "Mobile"} className="flex flex-col">
            {links.map((link, index) => (
              <Link
                key={link.href}
                ref={index === 0 ? firstLinkRef : undefined}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                aria-current={pathname === link.href ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center border-b border-rule/60 text-[15px] font-medium transition-colors last:border-0",
                  pathname === link.href ? "text-ink" : "text-muted",
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
