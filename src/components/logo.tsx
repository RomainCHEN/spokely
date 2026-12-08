import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({ className, href = "/", inverted = false }: { className?: string; href?: string; inverted?: boolean }) {
  return (
    <Link href={href} className={cn("group inline-flex shrink-0 items-center gap-2.5", className)} aria-label="Spokely home">
      <span className={cn("flex h-8 w-8 items-center justify-center rounded-[10px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] transition-transform duration-300 group-hover:-rotate-3", inverted ? "bg-paper/15 text-paper" : "bg-ink text-paper")}>
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
          <path d="M4 22c4 0 5-12 10-12s6 10 10 10" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="14" cy="10" r="2.2" fill="var(--color-accent)" />
        </svg>
      </span>
      <span className={cn("font-serif text-[27px] leading-none tracking-[-0.02em]", inverted ? "text-paper" : "text-ink")}>spokely</span>
    </Link>
  );
}
