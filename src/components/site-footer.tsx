"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "./logo";
import { GitHubMark } from "./icons";
import { ButtonLink } from "./ui";
import { useLang } from "@/lib/i18n";

export function SiteFooter() {
  const { t } = useLang();
  const f = t.footer;
  return (
    <footer className="border-t border-rule bg-ink text-paper">
      <div className="container-page py-16 md:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <div className="[&_span:last-child]:text-paper">
              <Logo />
            </div>
            <p className="mt-7 max-w-md font-serif text-3xl leading-[1.12] tracking-[-0.02em] text-paper/90 md:text-4xl">
              {f.taglineA}
              <br />
              {f.taglineB}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href="/studio" className="bg-paper text-ink hover:bg-accent hover:text-white">
                {f.open} <ArrowUpRight size={16} />
              </ButtonLink>
              <a
                href="https://github.com/RomainCHEN/spokely"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-paper/20 px-5 text-sm text-paper/80 transition hover:border-paper/50 hover:text-paper"
              >
                <GitHubMark className="h-4 w-4" /> {f.star}
              </a>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {f.columns.map((column) => (
              <div key={column.title}>
                <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper/40">{column.title}</h3>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) =>
                    link.href.startsWith("http") ? (
                      <li key={link.href}>
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[13px] text-paper/65 transition hover:text-paper"
                        >
                          {link.label}
                        </a>
                      </li>
                    ) : (
                      <li key={link.href}>
                        <Link href={link.href} className="text-[13px] text-paper/65 transition hover:text-paper">
                          {link.label}
                        </Link>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-16 flex flex-col gap-4 border-t border-paper/10 pt-6 text-[11px] text-paper/40 sm:flex-row sm:items-center sm:justify-between">
          <p>{f.copyright}</p>
          <p className="font-mono tracking-[0.08em]">{f.grounded}</p>
        </div>
      </div>
    </footer>
  );
}
