import type { Pause, ScoreGroup } from "./types";
import { prosodyFromGroup, type TtsProsody } from "./tts-prosody";
import { ttsLinkHints } from "./tts";
import { splitSpeechText, TTS_REQUEST_MAX } from "@/lib/speech";
import { PAUSE_SECONDS } from "./assemble";

export interface PlaybackChunk {
  text: string;
  paragraphIndex?: number;
  prosody?: TtsProsody;
  pause?: Pause;
  hints?: string[];
  /** Score line ids (`${paragraphIndex}-${groupIndex}`) this chunk reads. */
  lineIds?: string[];
}

export function groupText(group: ScoreGroup): string {
  return group.tokens.map((token) => token.text).join(" ");
}

/**
 * The silent gap to insert after this group's clip during continuous playback.
 * Uses the same canonical durations as `estimatedSeconds`, so the teleprompter's
 * time estimate and the audible gaps share one source of truth.
 */
export function pauseGapMs(pause?: Pause): number {
  if (!pause || pause === "none") return 0;
  return Math.round(PAUSE_SECONDS[pause] * 1000);
}

/** Pauses a listener actually hears as a break; only these start a new clip. */
function isSalientPause(pause: Pause): boolean {
  return pause === "breath" || pause === "beat";
}

/**
 * Continuous-playback chunks. Consecutive groups joined by a `none` or `micro`
 * pause share one TTS request; a `breath` or `beat` pause ends the chunk, so
 * the gap after it is inserted deterministically at playback time. Splitting
 * at every group boundary measurably lengthened the audio (each short clip is
 * read as a complete utterance, with its own lead/trail silence), so clip
 * boundaries are spent only where the pause is perceptible.
 *
 * A merged chunk sends only its LAST group's prosody (tone, nucleus, anchor,
 * weak words). This is a deliberate simplification: prosody is a best-effort
 * nudge even for a single group, and tone is clause-final anyway, so several
 * groups' word-level stress is not encoded in one instruction. Link hints are
 * computed across every group in the chunk, since they apply to its whole text.
 *
 * `TTS_REQUEST_MAX` is a hard cap: a chunk that would exceed it ends early at
 * the last group boundary, and a single group that alone exceeds it is split as
 * a defensive fallback (prosody on its first piece, pause on its last).
 *
 * `firstGroupIndex` is the index of `groups[0]` within its paragraph (non-zero
 * for a sentence group), so each chunk's `lineIds` name the right score lines.
 * Line ids are only set when `paragraphIndex` is given.
 */
export function groupChunks(groups: ScoreGroup[], paragraphIndex?: number, firstGroupIndex = 0): PlaybackChunk[] {
  const chunks: PlaybackChunk[] = [];
  let pending: ScoreGroup[] = [];
  let pendingIds: string[] = [];
  let pendingLength = 0;
  const lineId = (offset: number) =>
    paragraphIndex === undefined ? [] : [`${paragraphIndex}-${firstGroupIndex + offset}`];

  const flush = () => {
    if (!pending.length) return;
    const last = pending[pending.length - 1];
    chunks.push({
      text: pending.map(groupText).join(" "),
      paragraphIndex,
      prosody: prosodyFromGroup(last),
      pause: last.pause,
      hints: ttsLinkHints(pending),
      lineIds: pendingIds,
    });
    pending = [];
    pendingIds = [];
    pendingLength = 0;
  };

  groups.forEach((group, offset) => {
    const text = groupText(group);
    if (text.length > TTS_REQUEST_MAX) {
      flush();
      const parts = splitSpeechText(text);
      const last = parts.length - 1;
      const prosody = prosodyFromGroup(group);
      const hints = ttsLinkHints([group]);
      parts.forEach((part, index) => {
        chunks.push({
          text: part,
          paragraphIndex,
          prosody: index === 0 ? prosody : undefined,
          pause: index === last ? group.pause : "none",
          hints: index === 0 ? hints : [],
          lineIds: lineId(offset),
        });
      });
      return;
    }
    const joinedLength = pending.length ? pendingLength + 1 + text.length : text.length;
    if (pending.length && joinedLength > TTS_REQUEST_MAX) flush();
    pendingLength = pending.length ? pendingLength + 1 + text.length : text.length;
    pending.push(group);
    pendingIds.push(...lineId(offset));
    if (isSalientPause(group.pause)) flush();
  });
  flush();
  return chunks;
}
