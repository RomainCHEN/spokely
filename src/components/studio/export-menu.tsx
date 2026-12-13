"use client";

import { ChevronDown, Copy, Download, FileText, Loader2, Printer, Volume2 } from "lucide-react";
import { buttonClass } from "@/components/ui";
import { useViewportBoundMenu } from "@/components/studio/use-viewport-bound-menu";
import { useLang } from "@/lib/i18n";

const ITEM =
  "flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-ink-soft transition hover:bg-paper disabled:opacity-40";

export interface ExportMenuProps {
  disabled: boolean;
  copied: "score" | "original" | null;
  exportingScore: boolean;
  exportProgress: { done: number; total: number } | null;
  onPrint: () => void;
  onCopyOriginal: () => void;
  onCopyScore: () => void;
  onDownloadJson: () => void;
  onSpeakingScore: () => void;
}

/** The export menu. Esc closes it and returns focus to its button. */
export function ExportMenu(props: ExportMenuProps) {
  const { t } = useLang();
  const c = t.studio;
  const { disabled, copied, exportingScore, exportProgress } = props;
  const { detailsRef, panelRef } = useViewportBoundMenu();
  return (
    <details
      ref={detailsRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.currentTarget.removeAttribute("open");
        event.currentTarget.querySelector("summary")?.focus();
      }}
    >
      <summary
        className={buttonClass("secondary", "sm", "h-11 cursor-pointer list-none gap-2 whitespace-nowrap disabled:opacity-40")}
        aria-label={c.export}
        aria-disabled={disabled}
      >
        <Download size={14} /> <span className="hidden sm:inline">{c.export}</span>
        <ChevronDown size={11} className="hidden sm:inline" aria-hidden="true" />
      </summary>
      {/* The trigger can sit near either viewport edge depending on the
          toolbar wrap, so useViewportBoundMenu() clamps the 12rem panel's left
          edge on every width instead of anchoring it blindly. */}
      <div
        ref={panelRef}
        className="absolute right-0 z-20 mt-2 w-48 overflow-hidden rounded-xl border border-rule bg-paper-raise p-1 shadow-lift"
      >
        <button type="button" onClick={props.onPrint} disabled={disabled} className={ITEM}>
          <Printer size={14} /> {c.print}
        </button>
        <button type="button" onClick={props.onCopyOriginal} disabled={disabled} className={ITEM}>
          <Copy size={14} /> {copied === "original" ? c.copied : c.copyOriginal}
        </button>
        <button type="button" onClick={props.onCopyScore} disabled={disabled} className={ITEM}>
          <Copy size={14} /> {copied === "score" ? c.copied : c.copy}
        </button>
        <button type="button" onClick={props.onDownloadJson} disabled={disabled} className={ITEM}>
          <FileText size={14} /> {c.download}
        </button>
        <button type="button" onClick={props.onSpeakingScore} disabled={disabled || exportingScore} className={ITEM}>
          {exportingScore ? (
            <Loader2 size={14} className="shrink-0 animate-spin" />
          ) : (
            <Volume2 size={14} className="shrink-0" />
          )}
          <span>
            {exportingScore
              ? c.speakingPreparing
                  .replace("{done}", String(exportProgress?.done ?? 0))
                  .replace("{total}", String(exportProgress?.total ?? "…"))
              : c.speakingSvg}
          </span>
        </button>
      </div>
    </details>
  );
}
