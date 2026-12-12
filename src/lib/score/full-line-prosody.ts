import type { ScoreGroup } from "./types";

/**
 * The inline audio tag from the Round 4 B1 experiment: `(emphasized)`
 * immediately before a group's nucleus word, in the text sent to the voice.
 * It is never displayed, exported or included in the score. The experiment
 * builder inserted exactly this string plus one space; keep the same spelling
 * and placement so the measured behaviour carries over.
 */
export const FULL_LINE_TAG = "(emphasized)";
export const FULL_LINE_TAG_PREFIX = `${FULL_LINE_TAG} `;

/** One group's text with its nucleus carrying the inline tag. */
export function taggedGroupText(group: ScoreGroup): string {
  return group.tokens
    .map((token, index) => (index === group.nucleus ? `${FULL_LINE_TAG_PREFIX}${token.text}` : token.text))
    .join(" ");
}

/**
 * A request's text under B1: every group except the last carries the tag on
 * its nucleus. The last group's nucleus is already named in the prosody
 * clause sent next to the text, so tagging it too would only add length.
 */
export function fullLineText(groups: ScoreGroup[]): string {
  return groups
    .map((group, index) => (index < groups.length - 1 ? taggedGroupText(group) : groupText(group)))
    .join(" ");
}

function groupText(group: ScoreGroup): string {
  return group.tokens.map((token) => token.text).join(" ");
}

/** Characters the tag adds to a request with `groupCount` groups. */
export function fullLineOverhead(groupCount: number): number {
  return groupCount > 1 ? (groupCount - 1) * FULL_LINE_TAG_PREFIX.length : 0;
}

/**
 * The same text without the inline tags, for the transcript check. Only call
 * this on text built with `fullLineText`: a script may contain the literal
 * string `(emphasized)` as content.
 */
export function stripFullLineTags(text: string): string {
  return text.replace(/\(emphasized\)\s*/g, "");
}
