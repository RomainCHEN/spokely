import type { ScoreLayers } from "./layers";
import { bareWord, isWeakable } from "./lexicon";
import type { LinkType, ScoreGroup, ScoreToken } from "./types";

/**
 * What the page draws on each word. The renderer reads this module, so the
 * rules have one implementation.
 */

/** A line shows the "?" mark when the model's confidence is below this. */
export const UNCERTAIN_BELOW = 0.55;

/** Most visual dimensions one word carries at once. */
export const MAX_DIMENSIONS = 2;

/**
 * Visual dimensions, strongest evidence first. A word that would carry more
 * than MAX_DIMENSIONS keeps the first ones; the rest are not drawn.
 *
 * - focus: bold nucleus or contrast word, with its underline or tone contour
 * - anchor: bold word with a hollow dot
 * - link: arc leaving the word
 * - weak: smaller, lighter word
 * - join: tie that attaches the word to the previous one
 * - peak: tinted stressed syllable
 */
export const DIMENSIONS = ["focus", "anchor", "link", "weak", "join", "peak"] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export interface TokenCues {
  /** Bold weight: the nucleus or a contrast word (focus layer). */
  emphasis: boolean;
  /** The group's nucleus, with its underline (focus layer). */
  nucleus: boolean;
  /** Tone contour under the nucleus (tones layer). */
  contour: boolean;
  anchor: boolean;
  weak: boolean;
  link: LinkType | null;
  join: boolean;
  peak: boolean;
}

const MODALS = new Set(["will", "would", "shall", "should", "can", "could", "may", "might", "must"]);
const NEGATIONS = new Set([
  "not", "no", "never", "nor", "without", "none", "nothing", "nobody", "nowhere", "neither", "cannot",
]);

function endsSentence(text: string): boolean {
  return /[.!?…]["”’')\]]*$/.test(text);
}

/**
 * Words that carry meaning a listener must not lose: negation, modals, numbers,
 * acronyms and proper nouns. They are never drawn as weak forms, whatever the
 * model or the closed-class word list says. `previousText` is the token before
 * this one, used to tell a capitalised mid-sentence word (a name) from the
 * first word of a sentence.
 */
export function neverWeak(text: string, previousText?: string): boolean {
  const word = bareWord(text);
  if (!word) return false;
  if (MODALS.has(word) || /['’](ll|d)$/.test(word)) return true;
  if (NEGATIONS.has(word) || /n't$/.test(word)) return true;
  if (/\d/.test(text)) return true;
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (letters.length >= 2 && letters === letters.toUpperCase()) return true;
  const stripped = text.replace(/^[^\p{L}\p{N}]+/u, "");
  const capitalised = /^\p{Lu}/u.test(stripped) && !/^I($|['’])/.test(stripped);
  return capitalised && previousText !== undefined && !endsSentence(previousText);
}

/** True when the page draws this token as a weak form under `layers`. */
export function isShownWeak(token: ScoreToken, layers: ScoreLayers, previousText?: string): boolean {
  return layers.weak && token.stress === 0 && isWeakable(token.text) && !neverWeak(token.text, previousText);
}

function peakFound(token: ScoreToken): boolean {
  return Boolean(token.peak) && token.text.toLowerCase().includes((token.peak ?? "").toLowerCase());
}

/** The dimensions a word carries, strongest first. */
export function dimensionsOf(cues: TokenCues): Dimension[] {
  const present: Record<Dimension, boolean> = {
    focus: cues.emphasis || cues.contour,
    anchor: cues.anchor,
    link: cues.link !== null,
    weak: cues.weak,
    join: cues.join,
    peak: cues.peak,
  };
  return DIMENSIONS.filter((dimension) => present[dimension]);
}

/**
 * Cues for every token of a group under `layers`, with the dimension cap
 * applied. `previousText` is the last token of the group before this one.
 */
export function tokenCues(group: ScoreGroup, layers: ScoreLayers, previousText?: string): TokenCues[] {
  return group.tokens.map((token, index) => {
    const isNucleus = index === group.nucleus;
    const isAnchor = layers.focus && index === group.anchor && !isNucleus;
    const cues: TokenCues = {
      emphasis: layers.focus && (isNucleus || (token.stress === 2 && index !== group.anchor)),
      nucleus: layers.focus && isNucleus,
      contour: layers.tones && isNucleus,
      anchor: isAnchor,
      weak: isShownWeak(token, layers, index === 0 ? previousText : group.tokens[index - 1].text),
      link: layers.links && token.link ? token.link : null,
      join: layers.chunks && token.join === true,
      peak: layers.focus && peakFound(token),
    };
    const kept = new Set(dimensionsOf(cues).slice(0, MAX_DIMENSIONS));
    if (!kept.has("focus")) {
      cues.emphasis = false;
      cues.nucleus = false;
      cues.contour = false;
    }
    if (!kept.has("anchor")) cues.anchor = false;
    if (!kept.has("link")) cues.link = null;
    if (!kept.has("weak")) cues.weak = false;
    if (!kept.has("join")) cues.join = false;
    if (!kept.has("peak")) cues.peak = false;
    return cues;
  });
}

export function isUncertain(group: ScoreGroup): boolean {
  return group.confidence !== undefined && group.confidence < UNCERTAIN_BELOW;
}

export interface PrintKeyText {
  nucleus: string;
  nucleusUnderline: string;
  contour: string;
  anchor: string;
  peak: string;
  weak: string;
  links: string;
  joins: string;
  pauses: string;
  uncertain: string;
}

/** Which optional marks this particular score actually draws. */
export interface PrintKeyMarks {
  anchor?: boolean;
  peak?: boolean;
  weak?: boolean;
  link?: boolean;
  join?: boolean;
  pause?: boolean;
}

/**
 * The one-line key printed above the score: exactly the marks `layers` draws.
 * `marks` narrows that to the marks this sheet draws — a score with no
 * dictionary-validated peak, no link, or no pause should not promise a mark
 * the reader cannot find. The "?" is always listed because a low-confidence
 * line is marked in every view.
 */
export function printKey(text: PrintKeyText, layers: ScoreLayers, marks?: PrintKeyMarks): string {
  const drawn = (mark: keyof PrintKeyMarks) => marks?.[mark] !== false;
  const parts: string[] = [];
  if (layers.focus) parts.push(layers.tones ? text.nucleus : text.nucleusUnderline);
  else if (layers.tones) parts.push(text.contour);
  if (layers.focus) {
    if (drawn("anchor")) parts.push(text.anchor);
    if (drawn("peak")) parts.push(text.peak);
  }
  if (layers.weak && drawn("weak")) parts.push(text.weak);
  if (layers.links && drawn("link")) parts.push(text.links);
  if (layers.chunks && drawn("join")) parts.push(text.joins);
  if (layers.pauses && drawn("pause")) parts.push(text.pauses);
  parts.push(text.uncertain);
  return parts.join(" · ");
}

/** The optional marks a run of groups actually draws under `layers`. */
export function drawnMarks(groups: ScoreGroup[], layers: ScoreLayers): Required<PrintKeyMarks> {
  const tally = tallyCues(groups, layers);
  return {
    anchor: tally.byKind.anchor > 0,
    peak: tally.byKind.peak > 0,
    weak: tally.byKind.weak > 0,
    link: tally.byKind.link > 0,
    join: tally.byKind.join > 0,
    pause: groups.some((group) => group.pause !== "none"),
  };
}

export interface LineMarks {
  nucleus: number;
  contour: number;
  anchor: number;
  uncertain: number;
}

/** How many of the once-per-line marks a group draws. */
export function lineMarks(group: ScoreGroup, layers: ScoreLayers, previousText?: string): LineMarks {
  const cues = tokenCues(group, layers, previousText);
  return {
    nucleus: cues.filter((cue) => cue.nucleus).length,
    contour: cues.filter((cue) => cue.contour).length,
    anchor: cues.filter((cue) => cue.anchor).length,
    uncertain: isUncertain(group) ? 1 : 0,
  };
}

export interface CueTally {
  words: number;
  cues: number;
  byKind: Record<"emphasis" | "contour" | "anchor" | "weak" | "link" | "join" | "peak" | "uncertain", number>;
}

/**
 * Drawn marks over a run of groups: one per bold word, tone contour, anchor
 * dot, weak form, link arc, join tie, tinted syllable and "?". Line breaks and
 * pause spacing are structure, not cues. `words` counts tokens that contain a
 * letter or a digit.
 */
export function tallyCues(groups: ScoreGroup[], layers: ScoreLayers): CueTally {
  const byKind: CueTally["byKind"] = { emphasis: 0, contour: 0, anchor: 0, weak: 0, link: 0, join: 0, peak: 0, uncertain: 0 };
  let words = 0;
  groups.forEach((group, index) => {
    const previousText = index > 0 ? groups[index - 1].tokens.at(-1)?.text : undefined;
    for (const cue of tokenCues(group, layers, previousText)) {
      if (cue.emphasis) byKind.emphasis += 1;
      if (cue.contour) byKind.contour += 1;
      if (cue.anchor) byKind.anchor += 1;
      if (cue.weak) byKind.weak += 1;
      if (cue.link) byKind.link += 1;
      if (cue.join) byKind.join += 1;
      if (cue.peak) byKind.peak += 1;
    }
    if (isUncertain(group)) byKind.uncertain += 1;
    words += group.tokens.filter((token) => /[\p{L}\p{N}]/u.test(token.text)).length;
  });
  const cues = Object.values(byKind).reduce((sum, n) => sum + n, 0);
  return { words, cues, byKind };
}

/** Cues per 100 words. */
export function cuesPerHundredWords(tally: CueTally): number {
  return tally.words === 0 ? 0 : (tally.cues / tally.words) * 100;
}

/** The legend's entries, in the order it draws them. */
export const LEGEND_ENTRIES = [
  "focus",
  "weak",
  "anchor",
  "chunk",
  "peak",
  "linking",
  "tone",
  "pause",
  "uncertain",
  "withheld",
] as const;
export type LegendEntry = (typeof LEGEND_ENTRIES)[number];

/**
 * The legend entries a page draws: one for each mark that appears at least
 * once under `layers`, so the key never promises a mark the reader cannot find.
 * `withheld` is true when a line shows the "skipped" mark after playback.
 */
export function drawnLegendEntries(groups: ScoreGroup[], layers: ScoreLayers, withheld: boolean): LegendEntry[] {
  const tally = tallyCues(groups, layers);
  const drawn: Record<LegendEntry, boolean> = {
    focus: tally.byKind.emphasis > 0,
    weak: tally.byKind.weak > 0,
    anchor: tally.byKind.anchor > 0,
    chunk: tally.byKind.join > 0,
    peak: tally.byKind.peak > 0,
    linking: tally.byKind.link > 0,
    tone: tally.byKind.contour > 0,
    pause: layers.pauses && groups.some((group) => group.pause !== "none"),
    uncertain: tally.byKind.uncertain > 0,
    withheld,
  };
  return LEGEND_ENTRIES.filter((entry) => drawn[entry]);
}
