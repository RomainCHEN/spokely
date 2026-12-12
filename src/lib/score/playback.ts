import type { Pause, ScoreGroup } from "./types";
import { ABBREVIATIONS, bareWord } from "./lexicon";
import { prosodyFromGroup, type TtsProsody } from "./tts-prosody";
import { ttsLinkHints } from "./tts";
import { splitSpeechText, TTS_REQUEST_MAX } from "@/lib/speech";
import { PAUSE_SECONDS } from "./assemble";
import { endsSentence } from "./speech-units";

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
 * Breath-group chunks. Consecutive groups joined by a `none` or `micro` pause
 * share one TTS request; a `breath` or `beat` pause ends the chunk, so the gap
 * after it is inserted deterministically at playback time. Playback itself
 * uses `passageChunks`; this is its fallback for a sentence longer than
 * `TTS_REQUEST_MAX`, where the score's own pauses are the only place left to cut.
 *
 * A merged chunk sends only its LAST group's prosody (tone, nucleus, anchor,
 * weak words). This is a deliberate simplification: prosody is a best-effort
 * nudge even for a single group, and tone is clause-final anyway, so several
 * groups' word-level stress is not encoded in one instruction. Link hints are
 * computed across every group in the chunk, since they apply to its whole text.
 *
 * `TTS_REQUEST_MAX` is a hard cap on the text the request sends, voice-facing
 * commas included: a chunk that would exceed it ends early at the last group
 * boundary, and a single group that alone exceeds it is split as a defensive
 * fallback (prosody on its first piece, pause on its last).
 *
 * `firstGroupIndex` is the index of `groups[0]` within its paragraph (non-zero
 * for a sentence group), so each chunk's `lineIds` name the right score lines.
 * Line ids are only set when `paragraphIndex` is given.
 */
export function groupChunks(groups: ScoreGroup[], paragraphIndex?: number, firstGroupIndex = 0): PlaybackChunk[] {
  const chunks: PlaybackChunk[] = [];
  let pending: ScoreGroup[] = [];
  let pendingIds: string[] = [];
  const lineId = (offset: number) =>
    paragraphIndex === undefined ? [] : [`${paragraphIndex}-${firstGroupIndex + offset}`];

  const flush = () => {
    if (!pending.length) return;
    const last = pending[pending.length - 1];
    chunks.push({
      text: requestText(pending),
      paragraphIndex,
      prosody: prosodyFromGroup(last),
      pause: last.pause,
      hints: ttsLinkHints(pending),
      lineIds: pendingIds,
    });
    pending = [];
    pendingIds = [];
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
    if (pending.length && requestText([...pending, group]).length > TTS_REQUEST_MAX) flush();
    pending.push(group);
    pendingIds.push(...lineId(offset));
    if (isSalientPause(group.pause)) flush();
  });
  flush();
  return chunks;
}

/** Sentence or clause punctuation (plus closing quotes) at the end of a group. */
function endsClause(group: ScoreGroup): boolean {
  const last = group.tokens[group.tokens.length - 1]?.text ?? "";
  return /[,;:—.!?…]$/u.test(last.replace(/[”"’')\]]+$/u, ""));
}

/** Any punctuation the voice can pause at that ends a group, closing quotes included. */
function endsWithPunctuation(group: ScoreGroup): boolean {
  const last = group.tokens[group.tokens.length - 1]?.text ?? "";
  return /[,.;:!?…—–-]["'”’)\]]*$/u.test(last);
}

/**
 * Punctuation that opens the next group and already marks the pause there: a
 * dash, an ellipsis, a closing quote or bracket, or a mark standing alone. An
 * opening quote or bracket does not mark a pause. Both kinds of quote count as
 * closing ones here, as they do in `endsWithPunctuation`: a straight quote is
 * read as a closing quote, so a group that opens with one gets no comma.
 */
const PAUSE_MARK_FIRST = /^[,.;:!?…—–)\]}”’'"-]/u;

/**
 * Whether the voice is given a comma of its own after `group`, which is
 * followed by `next` in the same request. The score pauses here (micro or
 * breath) and the script has no punctuation at the boundary for the voice to
 * pause at, so the request gets one. A boundary the script punctuates on
 * either side gets nothing, and so does an abbreviation ("Dr", "etc"): a comma
 * after a title reads as a break inside a name. A `none` pause is not a pause,
 * and a `beat` is never left to the voice.
 */
function needsVoiceComma(group: ScoreGroup, next: ScoreGroup): boolean {
  if (group.pause !== "micro" && group.pause !== "breath") return false;
  if (endsWithPunctuation(group)) return false;
  const last = group.tokens[group.tokens.length - 1]?.text ?? "";
  if (ABBREVIATIONS.has(bareWord(last))) return false;
  return !PAUSE_MARK_FIRST.test(next.tokens[0]?.text ?? "");
}

/**
 * The text one request sends for `groups`: every group's words, with a comma
 * after each group `needsVoiceComma` accepts, except the last one. The last
 * group ends the request and the gap after it is inserted at playback time
 * (`pauseGapMs`), so it needs no comma.
 *
 * Voice-facing only. The page renders `group.tokens`, which are never touched,
 * and the check on the returned clip compares words (`comparableWords` in
 * `speech-verify.ts` ignores punctuation), so neither is affected.
 */
function requestText(groups: ScoreGroup[]): string {
  return groups
    .map((group, index) =>
      index < groups.length - 1 && needsVoiceComma(group, groups[index + 1]) ? `${groupText(group)},` : groupText(group),
    )
    .join(" ");
}

/**
 * Passage chunks: the request shape playback uses. A passage (a paragraph, or
 * a run of sentences inside one) is one TTS request, so the voice reads it as
 * continuous speech and puts its own pauses at the punctuation. Measured against
 * one request per breath group, this sounded more natural and ran shorter.
 *
 * A chunk carries the text of all its groups (`requestText`: a voice-facing
 * comma where the score pauses and the script has no punctuation), link hints
 * across all of them, the prosody of its LAST group (tone is clause-final, and
 * word-level stress is a best-effort nudge anyway) and that group's pause,
 * which `pauseGapMs` turns into the gap after the clip. Inside a chunk, `micro`
 * and `breath` pauses are left to the voice; only the gap after the chunk is
 * deterministic.
 *
 * A chunk ends earlier than the end of the passage in two cases:
 * - A `beat` pause (the score's deliberate dramatic pause, which the voice
 *   never makes on its own) after a group whose last token ends in sentence or
 *   clause punctuation. The next clip then starts at a clause boundary; clips
 *   that start mid-phrase get misread. A beat after a bare word does not split.
 * - The text would exceed `TTS_REQUEST_MAX`, voice-facing commas included. The
 *   cut falls only at a sentence end (`endsSentence`, which knows "Dr."),
 *   packing whole sentences greedily. A single sentence longer than the cap
 *   falls back to `groupChunks`.
 *
 * `firstGroupIndex` is the index of `groups[0]` within its paragraph (non-zero
 * for a sentence unit), so `lineIds` name the right score lines. Line ids are
 * only set when `paragraphIndex` is given. The paragraph button and the full
 * script call this with the same groups for a paragraph, so both produce the
 * same request and share one cached clip.
 */
export function passageChunks(groups: ScoreGroup[], paragraphIndex?: number, firstGroupIndex = 0): PlaybackChunk[] {
  const chunks: PlaybackChunk[] = [];
  const length = (from: number, to: number) => requestText(groups.slice(from, to)).length;
  const build = (from: number, to: number): PlaybackChunk => {
    const slice = groups.slice(from, to);
    const last = slice[slice.length - 1];
    return {
      text: requestText(slice),
      paragraphIndex,
      prosody: prosodyFromGroup(last),
      pause: last.pause,
      hints: ttsLinkHints(slice),
      lineIds:
        paragraphIndex === undefined
          ? []
          : slice.map((_, offset) => `${paragraphIndex}-${firstGroupIndex + from + offset}`),
    };
  };

  /** Chunks for `groups[start, end)`, which contains no splitting beat. */
  const run = (start: number, end: number) => {
    if (length(start, end) <= TTS_REQUEST_MAX) {
      chunks.push(build(start, end));
      return;
    }
    let chunkStart = start;
    let sentenceStart = start;
    const flush = (to: number) => {
      if (to > chunkStart) chunks.push(build(chunkStart, to));
      chunkStart = to;
    };
    for (let index = start; index < end; index += 1) {
      if (index !== end - 1 && !endsSentence(groups[index])) continue;
      const sentenceEnd = index + 1;
      if (length(sentenceStart, sentenceEnd) > TTS_REQUEST_MAX) {
        flush(sentenceStart);
        chunks.push(
          ...groupChunks(groups.slice(sentenceStart, sentenceEnd), paragraphIndex, firstGroupIndex + sentenceStart),
        );
        chunkStart = sentenceEnd;
      } else if (length(chunkStart, sentenceEnd) > TTS_REQUEST_MAX) {
        flush(sentenceStart);
      }
      sentenceStart = sentenceEnd;
    }
    flush(end);
  };

  let runStart = 0;
  groups.forEach((group, index) => {
    if (group.pause !== "beat" || !endsClause(group)) return;
    run(runStart, index + 1);
    runStart = index + 1;
  });
  if (runStart < groups.length) run(runStart, groups.length);
  return chunks;
}
