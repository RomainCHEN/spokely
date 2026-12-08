import type { Accent, ParagraphScore, Pause, Score, ScoreStats, ScoreGroup } from "./types";
import { PAUSE_LABELS } from "./types";

export const PAUSE_SECONDS: Record<Pause, number> = {
  none: 0,
  micro: 0.22,
  breath: 0.65,
  beat: 1.5,
};

export function estimateSeconds(groups: ScoreGroup[]): number {
  const words = groups.reduce(
    (sum, g) => sum + g.tokens.filter((t) => /[\p{L}\p{N}]/u.test(t.text)).length,
    0,
  );
  const pauses = groups.reduce((sum, g) => sum + PAUSE_SECONDS[g.pause], 0);
  return Math.round((words / 2.45 + pauses) * 10) / 10;
}

/** Chunks are annotation units, not source paragraphs. Merge them back. */
export function mergeParagraphs(paragraphs: ParagraphScore[]): ParagraphScore[] {
  const groups = new Map<number, ParagraphScore[]>();
  for (const paragraph of paragraphs) {
    const key = paragraph.paragraph ?? paragraph.index;
    const list = groups.get(key) ?? [];
    list.push(paragraph);
    groups.set(key, list);
  }
  return Array.from(groups.entries())
    .sort(([a], [b]) => a - b)
    .map(([key, list]) => ({
      index: key,
      paragraph: key,
      text: list.map((paragraph) => paragraph.text).join(" "),
      groups: list.flatMap((paragraph) => paragraph.groups),
      source: list.some((paragraph) => paragraph.source === "fallback") ? "fallback" : "ai",
      warning: list.map((paragraph) => paragraph.warning).filter(Boolean).join("; ") || undefined,
    }));
}

export function buildStats(paragraphs: ParagraphScore[]): ScoreStats {
  const groups = paragraphs.flatMap((p) => p.groups);
  const words = groups.reduce(
    (sum, g) => sum + g.tokens.filter((t) => /[\p{L}\p{N}]/u.test(t.text)).length,
    0,
  );
  return {
    words,
    groups: groups.length,
    paragraphs: paragraphs.length,
    estimatedSeconds: Math.round((words / 2.45 + groups.reduce((s, g) => s + PAUSE_SECONDS[g.pause], 0)) * 10) / 10,
  };
}

export function buildScore(
  paragraphs: ParagraphScore[],
  preset: string,
  accent: Accent,
): Score {
  const merged = mergeParagraphs(paragraphs);
  return {
    version: 1,
    preset,
    accent,
    createdAt: new Date().toISOString(),
    paragraphs: merged,
    stats: buildStats(merged),
  };
}

export function describePause(pause: string): string {
  return PAUSE_LABELS[pause as keyof typeof PAUSE_LABELS] ?? pause;
}
