import { GEIST_ADVANCES, GEIST_WEIGHTS } from "@/lib/export/geist-metrics";
import { isUncertain, tokenCues, type TokenCues } from "@/lib/score/cues";
import { DEFAULT_LAYERS, type ScoreLayers } from "@/lib/score/layers";
import type { Pause, Score, ScoreGroup, ScoreToken, Tone } from "@/lib/score/types";

/**
 * A self-contained prosody score: paper, type, marks and, when clips are
 * given, the reference reading itself. No external fonts, images or scripts:
 * the optional site fonts arrive inlined as data URLs.
 *
 * Fonts, all licensed under the SIL Open Font License, Version 1.1
 * (https://openfontlicense.org), whose copyright notices stay with the
 * embedded font data:
 * - Instrument Serif, Copyright 2022 The Instrument Serif Project Authors
 *   (https://github.com/Instrument/instrument-serif)
 * - Geist, Copyright 2024 The Geist Project Authors
 *   (https://github.com/vercel/geist-font)
 * - Geist Mono, Copyright 2024 The Geist Project Authors
 *   (https://github.com/vercel/geist-font)
 *
 * The audio is embedded as data URLs and decoded by a small inline script, in
 * the spirit of Qwen-SVG's `<cosine>` + decoder pair.
 */

export interface ScoreSvgClip {
  /** `data:audio/...;base64,...` — never an external URL. */
  dataUrl: string;
  /** Playing time of the data URL, in seconds. */
  seconds: number;
  /** Score line ids (`${paragraphIndex}-${groupIndex}`) this clip speaks. */
  lineIds: string[];
  /** Silence to leave after this clip before the next one starts. */
  gapMs: number;
}

export interface ScoreSvgAudio {
  clips: ScoreSvgClip[];
  /** Lines whose reference audio failed verification; drawn with `!`. */
  unavailableLineIds?: string[];
}

export interface ScoreSvgOptions {
  /** Heading in the SVG. Defaults to the printed score header. */
  title?: string;
  /** Voice name in the metadata, e.g. "Mia". */
  voice?: string;
  /** Timestamp shown in the metadata. */
  generatedAt?: Date | string;
  layers?: ScoreLayers;
  lang?: "en" | "zh";
  audio?: ScoreSvgAudio;
  /**
   * `@font-face` rules for the site fonts with the font files inlined as data
   * URLs (see `loadExportFontCss`). When given, the words are set in Geist,
   * the title and the italic note in Instrument Serif and the small print in
   * Geist Mono, each falling back to the system stack, and lines wrap by the
   * measured Geist widths. Without it the file uses system fonts only.
   */
  fontFaceCss?: string;
}

const PAGE_WIDTH = 820;
const MARGIN_X = 56;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const GUTTER_X = MARGIN_X - 20;
const BODY_SIZE = 21;
const LINE_HEIGHT = 34;
const SPACE_WIDTH = BODY_SIZE * 0.36;
const JOIN_GAP = 9;

const COLORS = {
  paper: "#f4ede0",
  page: "#faf6ee",
  ink: "#191510",
  inkSoft: "#554c3f",
  muted: "#5e5446",
  rule: "#d9cdb9",
  accent: "#d8462a",
  accentInk: "#a63a22",
  moss: "#2e5b4e",
  ochre: "#8f5a12",
  sky: "#2f5f80",
} as const;

const FONT_SERIF =
  "Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Times New Roman', serif";
const FONT_MONO = "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";

/** Mirrors `TONE_PATHS` in components/score/tone-contour.tsx. */
const TONE_PATHS: Record<Tone, string> = {
  fall: "M2 4 C 28 4, 58 17, 98 17",
  rise: "M2 17 C 40 17, 66 4, 98 4",
  "fall-rise": "M2 4 C 28 17, 54 17, 72 11 S 88 4, 98 4",
  "rise-fall": "M2 17 C 28 4, 54 4, 72 9 S 88 17, 98 17",
  level: "M2 10 L 98 10",
};

const TONE_COLORS: Record<Tone, string> = {
  fall: COLORS.accentInk,
  rise: COLORS.moss,
  "fall-rise": COLORS.ochre,
  "rise-fall": COLORS.sky,
  level: COLORS.muted,
};

const PAUSE_GAP: Record<Pause, number> = {
  none: 0,
  micro: 9,
  breath: 20,
  beat: 32,
};

const LINK_DASH: Record<string, string> = {
  elision: "2.5 2.2",
  assimilation: "3.5 1.8",
};

interface Labels {
  eyebrow: string;
  title: string;
  generated: string;
  voice: string;
  words: string;
  lines: string;
  estimated: string;
  legend: string;
  legendMore: string;
  play: string;
  pause: string;
  resume: string;
  unavailable: (count: number) => string;
  audioNote: string;
}

const LABELS: Record<"en" | "zh", Labels> = {
  en: {
    eyebrow: "SPOKELY · PROSODY SCORE",
    title: "A prosody score for reading aloud",
    generated: "Generated",
    voice: "Reference voice",
    words: "words",
    lines: "lines",
    estimated: "est.",
    legend:
      "Bold + contour = nucleus · hollow dot = anchor · small, light = weak · arcs = links",
    legendMore: "‿ = read as one unit · space = pause · ? = another reading",
    play: "PLAY REFERENCE",
    pause: "PAUSE",
    resume: "RESUME",
    unavailable: (count) =>
      `Reference audio could not be verified for ${count} ${count === 1 ? "line" : "lines"}. ${count === 1 ? "It is" : "They are"} marked ! and read from the score alone.`,
    audioNote: "This score carries its reference reading. Press play to listen line by line.",
  },
  zh: {
    eyebrow: "SPOKELY · 韵律谱",
    title: "一页可以照着读的标注稿",
    generated: "生成于",
    voice: "示范音色",
    words: "词",
    lines: "行",
    estimated: "约",
    legend:
      "粗体 + 语调线 = 调核 · 空心点 = 次峰 · 偏小偏细 = 读轻 · 弧线 = 连读",
    legendMore: "‿ = 连着读 · 留白 = 停顿 · ? = 另一种读法",
    play: "播放示范",
    pause: "暂停",
    resume: "继续",
    unavailable: (count) =>
      `有 ${count} 行示范音未通过识别校验，已用 ! 标出，靠谱面来读。`,
    audioNote: "这份谱自带示范音。按播放，逐行听。",
  },
};

export function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function timestamp(value: Date | string | undefined): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  const date = value instanceof Date ? value : new Date();
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function formatClock(seconds: number): string {
  const rounded = Math.max(0, Math.round(seconds));
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}`;
}

/**
 * Approximate advance width in em. SVG cannot measure text before it is laid
 * out, and a self-contained score may not load a measuring tool, so wrapping
 * uses per-glyph factors generous enough that a line does not run past the
 * page.
 */
function glyphWidth(char: string): number {
  if (char === " ") return 0.3;
  if (/[iljtfrI.,;:!'|()[\]{}]/.test(char)) return 0.34;
  if (/[mwMW@]/.test(char)) return 0.92;
  if (/[A-Z]/.test(char)) return 0.72;
  if (/[0-9]/.test(char)) return 0.6;
  if (/[—–…“”‘’"']/.test(char)) return 0.4;
  return 0.56;
}

/** `letter-spacing` of the body text on the site (`.score`), in em. */
const BRAND_BODY_TRACKING = -0.012;

/**
 * Width of `text` in px. With the embedded fonts it sums Geist's measured
 * advances at the token's weight; `weight` is one of GEIST_WEIGHTS. A
 * character outside the table is drawn by a fallback font, so it keeps the
 * generic estimate. Without them it is the system serif estimate.
 */
function textWidth(
  text: string,
  size: number,
  weight: number,
  letterSpacing: number,
  brandFont: boolean,
): number {
  if (brandFont) {
    const column = GEIST_WEIGHTS.indexOf(weight as (typeof GEIST_WEIGHTS)[number]);
    if (column < 0) throw new Error(`no Geist metrics for weight ${weight}`);
    let width = 0;
    let count = 0;
    for (const char of text) {
      width += (GEIST_ADVANCES[char]?.[column] ?? glyphWidth(char)) * size;
      count += 1;
    }
    return width + count * letterSpacing;
  }
  let width = 0;
  for (const char of text) width += glyphWidth(char);
  return width * size * (weight >= 600 ? 1.16 : 1);
}

interface PeakSegment {
  text: string;
  peak: boolean;
}

function peakSegments(token: ScoreToken, showPeak: boolean): PeakSegment[] {
  if (!showPeak || !token.peak) return [{ text: token.text, peak: false }];
  const at = token.text.toLowerCase().indexOf(token.peak.toLowerCase());
  if (at < 0) return [{ text: token.text, peak: false }];
  const segments: PeakSegment[] = [];
  if (at > 0) segments.push({ text: token.text.slice(0, at), peak: false });
  segments.push({ text: token.text.slice(at, at + token.peak.length), peak: true });
  if (at + token.peak.length < token.text.length) {
    segments.push({ text: token.text.slice(at + token.peak.length), peak: false });
  }
  return segments;
}

interface PlacedToken {
  token: ScoreToken;
  cue: TokenCues;
  x: number;
  y: number;
  width: number;
  size: number;
  weight: number;
  letterSpacing: number;
  fill: string;
  row: number;
}

interface LineLayout {
  placed: PlacedToken[];
  rows: number;
  markers: { text: string; x: number; y: number; color: string }[];
}

function tokenStyle(
  cue: TokenCues,
  brandFont: boolean,
): { size: number; weight: number; fill: string; letterSpacing: number } {
  if (!brandFont) {
    // System serif: weights and tracking as before the embedded fonts existed.
    if (cue.weak) return { size: BODY_SIZE * 0.86, weight: 400, fill: COLORS.muted, letterSpacing: -0.2 };
    if (cue.emphasis || cue.anchor) return { size: BODY_SIZE, weight: 700, fill: COLORS.ink, letterSpacing: -0.2 };
    return { size: BODY_SIZE, weight: 400, fill: COLORS.inkSoft, letterSpacing: -0.2 };
  }
  // Same precedence, weights, sizes and tracking as `.score-token` in
  // globals.css: stress 2 is 660, and the later anchor rule sets 600.
  const tracking = BRAND_BODY_TRACKING * BODY_SIZE;
  if (cue.anchor) return { size: BODY_SIZE, weight: 600, fill: COLORS.ink, letterSpacing: tracking };
  if (cue.emphasis) return { size: BODY_SIZE, weight: 660, fill: COLORS.ink, letterSpacing: tracking };
  if (cue.weak) return { size: BODY_SIZE * 0.86, weight: 390, fill: COLORS.muted, letterSpacing: 0 };
  return { size: BODY_SIZE, weight: 440, fill: COLORS.inkSoft, letterSpacing: tracking };
}

function layOutGroup(
  group: ScoreGroup,
  cues: TokenCues[],
  top: number,
  unavailable: boolean,
  brandFont: boolean,
): LineLayout {
  const placed: PlacedToken[] = [];
  let x = MARGIN_X;
  let baseline = top + BODY_SIZE;
  let row = 0;
  const rightEdge = MARGIN_X + CONTENT_WIDTH;

  for (let index = 0; index < group.tokens.length; index += 1) {
    const token = group.tokens[index];
    const cue = cues[index];
    const style = tokenStyle(cue, brandFont);
    const width = textWidth(token.text, style.size, style.weight, style.letterSpacing, brandFont);
    const gap = index === 0 ? 0 : cue.join ? JOIN_GAP : SPACE_WIDTH;
    if (index > 0 && x + gap + width > rightEdge) {
      row += 1;
      baseline += LINE_HEIGHT;
      x = MARGIN_X;
    } else {
      x += gap;
    }
    placed.push({
      token,
      cue,
      x,
      y: baseline,
      width,
      size: style.size,
      weight: style.weight,
      letterSpacing: style.letterSpacing,
      fill: style.fill,
      row,
    });
    x += width;
  }

  const last = placed[placed.length - 1];
  const markers: LineLayout["markers"] = [];
  if (last) {
    if (isUncertain(group)) {
      markers.push({
        text: "?",
        x: last.x + last.width + 4,
        y: last.y - 4,
        color: COLORS.ochre,
      });
    }
    if (unavailable) {
      markers.push({
        text: "!",
        x: last.x + last.width + (isUncertain(group) ? 13 : 4),
        y: last.y - 4,
        color: COLORS.ochre,
      });
    }
  }

  return { placed, rows: row + 1, markers };
}

function renderContour(tone: Tone, placed: PlacedToken): string {
  const width = Math.max(10, placed.width);
  const y = placed.y + 3;
  return `<path class="contour" data-tone="${tone}" d="${TONE_PATHS[tone]}" transform="translate(${rounded(placed.x)} ${rounded(y)}) scale(${rounded(width / 100, 3)} 0.5)" fill="none" stroke="${TONE_COLORS[tone]}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
}

function renderToken(placed: PlacedToken, tone: Tone, brandFont: boolean): string {
  const { token, cue } = placed;
  const segments = peakSegments(token, cue.peak);
  const parts: string[] = [];
  let cursor = placed.x;
  for (const segment of segments) {
    const width = textWidth(segment.text, placed.size, placed.weight, placed.letterSpacing, brandFont);
    if (segment.peak) {
      parts.push(
        `<rect class="peak" x="${rounded(cursor)}" y="${rounded(placed.y - placed.size * 0.42)}" width="${rounded(width)}" height="${rounded(placed.size * 0.48)}" rx="2" fill="${COLORS.accent}" fill-opacity="0.18"/>`,
      );
    }
    cursor += width;
  }

  const tspans =
    segments.length === 1
      ? escapeXml(segments[0].text)
      : segments
          .map(
            (segment) =>
              `<tspan${segment.peak ? ' class="peak-text"' : ""}>${escapeXml(segment.text)}</tspan>`,
          )
          .join("");
  parts.push(
    `<text x="${rounded(placed.x)}" y="${rounded(placed.y)}" font-family="${FONT_SERIF}" font-size="${rounded(placed.size, 2)}" font-weight="${placed.weight}" fill="${placed.fill}" letter-spacing="${rounded(placed.letterSpacing, 3)}">${tspans}</text>`,
  );

  if (cue.nucleus && cue.contour) {
    parts.push(renderContour(tone, placed));
  } else if (cue.nucleus) {
    parts.push(
      `<line class="nucleus-rule" x1="${rounded(placed.x)}" y1="${rounded(placed.y + 5)}" x2="${rounded(placed.x + placed.width)}" y2="${rounded(placed.y + 5)}" stroke="${COLORS.accent}" stroke-width="1.6" stroke-linecap="round"/>`,
    );
  }

  if (cue.anchor) {
    parts.push(
      `<circle class="anchor" cx="${rounded(placed.x + placed.width / 2)}" cy="${rounded(placed.y + 10)}" r="3.1" fill="none" stroke="${COLORS.inkSoft}" stroke-width="1.4" opacity="0.72"/>`,
    );
  }

  return parts.join("");
}

function renderLinks(placed: PlacedToken[]): string {
  const parts: string[] = [];
  for (let index = 0; index < placed.length - 1; index += 1) {
    const current = placed[index];
    const next = placed[index + 1];
    if (!current.cue.link) continue;
    if (current.row !== next.row) continue;
    const x1 = current.x + current.width + 1;
    const x2 = next.x - 1;
    if (x2 - x1 < 3) continue;
    const y = current.y + 7;
    const dash = LINK_DASH[current.cue.link];
    const color =
      current.cue.link === "coalescence" || current.cue.link === "gemination"
        ? COLORS.ochre
        : COLORS.moss;
    parts.push(
      `<path class="link" data-kind="${current.cue.link}" d="M${rounded(x1)} ${rounded(y)} C ${rounded(x1 + (x2 - x1) * 0.25)} ${rounded(y + 8)}, ${rounded(x2 - (x2 - x1) * 0.25)} ${rounded(y + 8)}, ${rounded(x2)} ${rounded(y)}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ""}${current.cue.link === "elision" ? ' opacity="0.7"' : ""}/>`,
    );
  }
  return parts.join("");
}

function renderJoins(placed: PlacedToken[]): string {
  const parts: string[] = [];
  for (let index = 1; index < placed.length; index += 1) {
    const current = placed[index];
    if (!current.cue.join) continue;
    const previous = placed[index - 1];
    if (!previous || previous.row !== current.row) continue;
    const x1 = previous.x + previous.width + 1;
    const x2 = current.x - 1;
    const y = current.y - 2;
    parts.push(
      `<path class="join" d="M${rounded(x1)} ${rounded(y)} C ${rounded(x1 + 2)} ${rounded(y + 4)}, ${rounded(x2 - 2)} ${rounded(y + 4)}, ${rounded(x2)} ${rounded(y)}" fill="none" stroke="${COLORS.moss}" stroke-width="1.4" stroke-linecap="round"/>`,
    );
  }
  return parts.join("");
}

interface RenderedLine {
  svg: string;
  nextTop: number;
  lineId: string;
  characters: number;
}

function renderGroup(
  group: ScoreGroup,
  groupIndex: number,
  paragraphIndex: number,
  previousText: string | undefined,
  top: number,
  layers: ScoreLayers,
  unavailable: boolean,
  brandFont: boolean,
): RenderedLine {
  const cues = tokenCues(group, layers, previousText);
  const layout = layOutGroup(group, cues, top, unavailable, brandFont);
  const lineId = `${paragraphIndex}-${groupIndex}`;
  const height = layout.rows * LINE_HEIGHT;
  const characters =
    group.tokens.reduce((sum, token) => sum + token.text.length, 0) +
    Math.max(0, group.tokens.length - 1);

  const parts: string[] = [];
  parts.push(
    `<g class="line" id="line-${lineId}" data-line-id="${lineId}" data-pause="${layers.pauses ? group.pause : "none"}">`,
  );
  parts.push(
    `<rect class="line-highlight" x="${MARGIN_X - 10}" y="${rounded(top - 4)}" width="${CONTENT_WIDTH + 20}" height="${rounded(height + 2)}" rx="6" fill="${COLORS.accent}" opacity="0"/>`,
  );
  parts.push(
    `<line class="gutter" x1="${GUTTER_X}" y1="${rounded(top + 8)}" x2="${GUTTER_X}" y2="${rounded(top + height - 8)}" stroke="${COLORS.rule}" stroke-width="1"/>`,
  );
  for (const placed of layout.placed) parts.push(renderToken(placed, group.tone, brandFont));
  parts.push(renderLinks(layout.placed));
  parts.push(renderJoins(layout.placed));
  for (const marker of layout.markers) {
    parts.push(
      `<text class="marker" x="${rounded(marker.x)}" y="${rounded(marker.y)}" font-family="${FONT_MONO}" font-size="11" font-weight="700" fill="${marker.color}">${marker.text}</text>`,
    );
  }
  parts.push("</g>");

  return {
    svg: parts.join(""),
    nextTop: top + height + (layers.pauses ? PAUSE_GAP[group.pause] : 0),
    lineId,
    characters,
  };
}

function renderHeader(
  title: string,
  voice: string,
  generated: string,
  score: Score,
  lang: "en" | "zh",
  hasAudio: boolean,
  labels: Labels,
): { svg: string; y: number } {
  const parts: string[] = [];
  let y = 58;
  parts.push(
    `<text x="${MARGIN_X}" y="${y}" font-family="${FONT_MONO}" font-size="10" letter-spacing="1.6" fill="${COLORS.accentInk}">${escapeXml(labels.eyebrow)}</text>`,
  );
  y += 40;
  parts.push(
    `<text x="${MARGIN_X}" y="${y}" font-family="${FONT_SERIF}" font-size="34" font-weight="600" letter-spacing="-0.8" fill="${COLORS.ink}">${escapeXml(title)}</text>`,
  );
  y += 28;
  const meta = `${escapeXml(labels.generated)} ${escapeXml(generated)} · ${escapeXml(labels.voice)}${lang === "zh" ? "：" : ": "}${escapeXml(voice)} · ${score.stats.words} ${escapeXml(labels.words)} · ${score.stats.groups} ${escapeXml(labels.lines)} · ${escapeXml(labels.estimated)} ${formatClock(score.stats.estimatedSeconds)}`;
  parts.push(
    `<text x="${MARGIN_X}" y="${y}" font-family="${FONT_MONO}" font-size="10" letter-spacing="0.4" fill="${COLORS.muted}">${meta}</text>`,
  );
  y += 20;
  parts.push(
    `<line x1="${MARGIN_X}" y1="${y}" x2="${MARGIN_X + CONTENT_WIDTH}" y2="${y}" stroke="${COLORS.rule}" stroke-width="1"/>`,
  );
  y += 24;

  if (hasAudio) {
    const buttonWidth = 176;
    const x = MARGIN_X + CONTENT_WIDTH - buttonWidth;
    parts.push(`<g id="spokely-play" class="play-control" role="button" tabindex="0" aria-label="${escapeXml(labels.play)}" aria-pressed="false">`);
    parts.push(
      `<rect class="play-ring" x="${x}" y="${y - 22}" width="${buttonWidth}" height="36" rx="18" fill="${COLORS.ink}"/>`,
    );
    parts.push(
      `<path id="spokely-icon-play" d="M${x + 16} ${y - 15} L${x + 16} ${y - 1} L${x + 27} ${y - 8} Z" fill="${COLORS.page}"/>`,
    );
    parts.push(
      `<g id="spokely-icon-pause" style="display:none"><rect x="${x + 16}" y="${y - 15}" width="3.6" height="14" rx="1" fill="${COLORS.page}"/><rect x="${x + 22}" y="${y - 15}" width="3.6" height="14" rx="1" fill="${COLORS.page}"/></g>`,
    );
    parts.push(
      `<text id="spokely-play-label" x="${x + 36}" y="${y - 2}" font-family="${FONT_MONO}" font-size="10" letter-spacing="1" fill="${COLORS.page}">${escapeXml(labels.play)}</text>`,
    );
    parts.push("</g>");
    parts.push(
      `<text x="${MARGIN_X}" y="${y - 4}" font-family="${FONT_SERIF}" font-size="13" font-style="italic" fill="${COLORS.muted}">${escapeXml(labels.audioNote)}</text>`,
    );
    y += 30;
  }

  return { svg: parts.join(""), y };
}

function renderFooter(y: number, labels: Labels, unavailableCount: number): { svg: string; height: number } {
  const parts: string[] = [];
  y += 14;
  parts.push(
    `<line x1="${MARGIN_X}" y1="${rounded(y)}" x2="${MARGIN_X + CONTENT_WIDTH}" y2="${rounded(y)}" stroke="${COLORS.rule}" stroke-width="1" stroke-dasharray="4 4"/>`,
  );
  y += 20;
  parts.push(
    `<text x="${MARGIN_X}" y="${rounded(y)}" font-family="${FONT_MONO}" font-size="9.5" letter-spacing="0.2" fill="${COLORS.muted}">${escapeXml(labels.legend)}</text>`,
  );
  y += 15;
  parts.push(
    `<text x="${MARGIN_X}" y="${rounded(y)}" font-family="${FONT_MONO}" font-size="9.5" letter-spacing="0.2" fill="${COLORS.muted}">${escapeXml(labels.legendMore)}</text>`,
  );
  if (unavailableCount > 0) {
    y += 18;
    parts.push(
      `<text x="${MARGIN_X}" y="${rounded(y)}" font-family="${FONT_MONO}" font-size="9.5" letter-spacing="0.2" fill="${COLORS.ochre}">${escapeXml(labels.unavailable(unavailableCount))}</text>`,
    );
  }
  return { svg: parts.join(""), height: y + 34 };
}

function audioPayload(audio: ScoreSvgAudio, lineCharacters: Map<string, number>, labels: Labels): string | null {
  if (!audio.clips.length) return null;
  const clips = audio.clips.map((clip) => {
    if (!/^data:audio\/[a-z0-9.+-]+;base64,/i.test(clip.dataUrl)) {
      throw new Error("Speaking-score audio clips must be data URLs.");
    }
    if (!Number.isFinite(clip.seconds) || clip.seconds <= 0) {
      throw new Error("Speaking-score audio clips need a positive duration.");
    }
    if (!Number.isFinite(clip.gapMs) || clip.gapMs < 0) {
      throw new Error("Speaking-score audio clips need a non-negative pause.");
    }
    return {
      src: clip.dataUrl,
      seconds: clip.seconds,
      gapMs: Math.round(clip.gapMs),
      lines: clip.lineIds.map((id) => ({ id, weight: lineCharacters.get(id) ?? 1 })),
    };
  });
  return JSON.stringify({
    clips,
    strings: {
      play: labels.play,
      pause: labels.pause,
      resume: labels.resume,
    },
  });
}

const SCRIPT = `(function () {
  var root = document.documentElement;
  var data;
  try {
    data = JSON.parse(document.getElementById("spokely-audio-data").textContent);
  } catch (error) {
    return;
  }
  var clips = data.clips || [];
  var strings = data.strings || {};
  var button = document.getElementById("spokely-play");
  var label = document.getElementById("spokely-play-label");
  var playIcon = document.getElementById("spokely-icon-play");
  var pauseIcon = document.getElementById("spokely-icon-pause");
  var index = 0;
  var audio = null;
  var timer = null;
  var currentLine = null;
  var sequence = false;
  var paused = false;

  function setLabel(text) {
    if (label) label.textContent = text;
    if (button) button.setAttribute("aria-label", text);
  }

  function showIcons() {
    if (playIcon) playIcon.style.display = sequence && !paused ? "none" : "";
    if (pauseIcon) pauseIcon.style.display = sequence && !paused ? "" : "none";
    if (button) button.setAttribute("aria-pressed", sequence && !paused ? "true" : "false");
  }

  function highlight(id) {
    if (currentLine === id) return;
    if (currentLine) {
      var previous = document.getElementById("line-" + currentLine);
      if (previous) previous.classList.remove("is-current");
    }
    currentLine = id;
    var next = document.getElementById("line-" + id);
    if (next) next.classList.add("is-current");
  }

  function clearHighlight() {
    if (!currentLine) return;
    var previous = document.getElementById("line-" + currentLine);
    if (previous) previous.classList.remove("is-current");
    currentLine = null;
  }

  function stop() {
    sequence = false;
    paused = false;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (audio) {
      audio.onended = null;
      audio.pause();
      audio = null;
    }
    clearHighlight();
    index = 0;
    setLabel(strings.play);
    showIcons();
  }

  function lineAt(time, duration, lines) {
    var values = lines || [];
    if (!values.length) return null;
    var total = 0;
    var i;
    for (i = 0; i < values.length; i += 1) total += values[i].weight || 1;
    var progress = duration > 0 ? time / duration : 0;
    var seen = 0;
    for (i = 0; i < values.length; i += 1) {
      seen += (values[i].weight || 1) / total;
      if (progress <= seen + 1e-6) return values[i].id;
    }
    return values[values.length - 1].id;
  }

  function playAt(at) {
    if (!sequence) return;
    if (at >= clips.length) {
      stop();
      return;
    }
    index = at;
    paused = false;
    var clip = clips[at];
    audio = new Audio(clip.src);
    audio.preload = "auto";
    if (clip.lines && clip.lines.length) highlight(clip.lines[0].id);
    audio.addEventListener("timeupdate", function () {
      if (!audio) return;
      var id = lineAt(audio.currentTime, audio.duration || clip.seconds, clip.lines);
      if (id) highlight(id);
    });
    audio.addEventListener("ended", function () {
      if (!sequence) return;
      clearHighlight();
      audio = null;
      if (clip.gapMs > 0) {
        timer = setTimeout(function () {
          timer = null;
          playAt(at + 1);
        }, clip.gapMs);
      } else {
        playAt(at + 1);
      }
    });
    audio.addEventListener("error", function () {
      stop();
      setLabel(strings.play);
    });
    var promise = audio.play();
    if (promise && promise.catch) {
      promise.catch(function () {
        stop();
      });
    }
    setLabel(strings.pause);
    showIcons();
  }

  function toggle() {
    if (!sequence) {
      sequence = true;
      paused = false;
      index = 0;
      playAt(0);
      return;
    }
    if (!audio) {
      stop();
      return;
    }
    if (paused) {
      paused = false;
      audio.play();
      setLabel(strings.pause);
      showIcons();
      return;
    }
    paused = true;
    audio.pause();
    setLabel(strings.resume);
    showIcons();
  }

  if (button) {
    button.addEventListener("click", toggle);
    button.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      toggle();
    });
  }
  root.setAttribute("data-audio-ready", "true");
})();`;

function styleBlock(fontFaceCss?: string): string {
  // `]]>` is the only byte sequence that can close a CDATA section early.
  // A CSS rule beats a presentation attribute, so these rules switch fonts
  // without touching the markup: the title and the italic note are the display
  // face (Instrument Serif, as the site's headings; it has no bold, so the
  // title is set at 400), the rest of the serif text is the body face (Geist),
  // and the small monospace text is Geist Mono. More specific selectors win.
  const fontRules = fontFaceCss
    ? `${fontFaceCss.replace(/]]>/g, "]]\\u003e")}
text[font-family="${FONT_SERIF}"] { font-family: 'Geist', ${FONT_SERIF}; }
text[font-family="${FONT_SERIF}"][font-size="34"] { font-family: 'Instrument Serif', ${FONT_SERIF}; font-weight: 400; }
text[font-family="${FONT_SERIF}"][font-style="italic"] { font-family: 'Instrument Serif', ${FONT_SERIF}; }
text[font-family="${FONT_MONO}"] { font-family: 'Geist Mono', ${FONT_MONO}; }
`
    : "";
  return `<style><![CDATA[
${fontRules}text { white-space: pre; }
.line-highlight { transition: opacity 140ms ease; }
.line.is-current .line-highlight { opacity: 0.16; }
.line.is-current .gutter { stroke: ${COLORS.ink}; stroke-width: 3; }
.play-control { cursor: pointer; }
.play-control:focus-visible .play-ring { stroke: ${COLORS.accent}; stroke-width: 3; }
@media (prefers-reduced-motion: reduce) {
  .line-highlight { transition: none; }
}
]]></style>`;
}

function rounded(value: number, digits = 2): string {
  const factor = 10 ** digits;
  return String(Math.round(value * factor) / factor);
}

export function renderScoreSvg(score: Score, options: ScoreSvgOptions = {}): string {
  const lang = options.lang === "zh" ? "zh" : "en";
  const labels = LABELS[lang];
  const layers = options.layers ?? DEFAULT_LAYERS;
  const title = options.title?.trim() || labels.title;
  const generated = timestamp(options.generatedAt);
  const voice =
    options.voice?.trim() || (lang === "zh" ? "MiMo 合成语音" : "MiMo synthetic voice");
  const audio = options.audio;
  const unavailable = new Set(audio?.unavailableLineIds ?? []);
  const hasAudio = Boolean(audio?.clips.length);

  const header = renderHeader(title, voice, generated, score, lang, hasAudio, labels);
  let y = header.y;
  const body: string[] = [];
  const lineCharacters = new Map<string, number>();
  let unavailableCount = 0;

  score.paragraphs.forEach((paragraph, paragraphIndex) => {
    if (paragraphIndex > 0) {
      y += 10;
      body.push(
        `<line x1="${MARGIN_X}" y1="${rounded(y)}" x2="${MARGIN_X + CONTENT_WIDTH}" y2="${rounded(y)}" stroke="${COLORS.rule}" stroke-width="1" stroke-dasharray="4 4"/>`,
      );
      y += 18;
    }
    paragraph.groups.forEach((group, groupIndex) => {
      const previousText =
        groupIndex > 0 ? paragraph.groups[groupIndex - 1].tokens.at(-1)?.text : undefined;
      const lineId = `${paragraph.index}-${groupIndex}`;
      const lineUnavailable = unavailable.has(lineId);
      if (lineUnavailable) unavailableCount += 1;
      const rendered = renderGroup(
        group,
        groupIndex,
        paragraph.index,
        previousText,
        y,
        layers,
        lineUnavailable,
        Boolean(options.fontFaceCss),
      );
      body.push(rendered.svg);
      lineCharacters.set(rendered.lineId, rendered.characters);
      y = rendered.nextTop;
    });
  });

  const footer = renderFooter(y, labels, unavailableCount);

  const payload = audio ? audioPayload(audio, lineCharacters, labels) : null;
  const audioBlocks: string[] = [];
  if (payload) {
    // `]]>` is the only byte sequence that can close a CDATA section early.
    const safeJson = payload.replace(/]]>/g, "]]\\u003e");
    audioBlocks.push(`<script type="application/json" id="spokely-audio-data"><![CDATA[${safeJson}]]></script>`);
    audioBlocks.push(`<script><![CDATA[\n${SCRIPT}\n]]></script>`);
  }

  const descriptionParts = [
    title,
    `${score.stats.words} ${labels.words}`,
    `${score.stats.groups} ${labels.lines}`,
    `${labels.estimated} ${formatClock(score.stats.estimatedSeconds)}`,
    `${labels.voice} ${voice}`,
  ];
  if (audio?.clips.length) {
    descriptionParts.push(
      `Reference audio: ${formatClock(audio.clips.reduce((sum, clip) => sum + clip.seconds, 0))}.`,
    );
  } else {
    descriptionParts.push("Static score without audio.");
  }

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_WIDTH}" height="${rounded(footer.height)}" viewBox="0 0 ${PAGE_WIDTH} ${rounded(footer.height)}" style="max-width:100%;height:auto" role="${hasAudio ? "group" : "img"}" aria-labelledby="spokely-title spokely-desc" data-lang="${lang}"${payload ? ' data-audio-ready="false"' : ""}>`,
    `<title id="spokely-title">${escapeXml(title)}</title>`,
    `<desc id="spokely-desc">${escapeXml(descriptionParts.join(". "))}</desc>`,
    styleBlock(options.fontFaceCss),
    `<rect width="${PAGE_WIDTH}" height="${rounded(footer.height)}" fill="${COLORS.paper}"/>`,
    `<rect x="0" y="0" width="${PAGE_WIDTH}" height="${rounded(footer.height)}" fill="${COLORS.page}" fill-opacity="0.55"/>`,
    header.svg,
    body.join(""),
    footer.svg,
    audioBlocks.join(""),
    `</svg>`,
    ``,
  ].join("\n");
}
