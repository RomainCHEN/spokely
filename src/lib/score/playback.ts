import type { ParagraphScore, Pause, ScoreGroup } from "./types";
import { prosodyFromGroup, type TtsProsody } from "./tts-prosody";
import { ttsLinkHints } from "./tts";
import { splitSpeechText, TTS_REQUEST_MAX } from "@/lib/speech";
import { comparableWords, maxClipSeconds } from "@/lib/speech-verify";
import { estimateSeconds, PAUSE_SECONDS } from "./assemble";
import { endsSentence, sentenceSpans, sentenceUnitSpans } from "./speech-units";
import { fullLineOverhead, fullLineText } from "./full-line-prosody";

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
 * `TTS_REQUEST_MAX` is a hard cap: a chunk that would exceed it ends early at
 * the last group boundary, and a single group that alone exceeds it is split as
 * a defensive fallback (prosody on its first piece, pause on its last).
 *
 * `firstGroupIndex` is the index of `groups[0]` within its paragraph (non-zero
 * for a sentence group), so each chunk's `lineIds` name the right score lines.
 * Line ids are only set when `paragraphIndex` is given.
 *
 * `fullLineProsody` adds the B1 inline tag to every non-final group's nucleus;
 * the tag's characters count toward the request cap.
 */
export function groupChunks(
  groups: ScoreGroup[],
  paragraphIndex?: number,
  firstGroupIndex = 0,
  fullLineProsody = false,
): PlaybackChunk[] {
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
      text: fullLineProsody ? fullLineText(pending) : pending.map(groupText).join(" "),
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
    const joinedLength = pending.length
      ? pendingLength + 1 + text.length + (fullLineProsody ? fullLineOverhead(pending.length + 1) : 0)
      : text.length;
    if (pending.length && joinedLength > TTS_REQUEST_MAX) flush();
    pendingLength = pending.length ? pendingLength + 1 + text.length : text.length;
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

/**
 * Passage chunks: the request shape playback uses. A passage (a paragraph, or
 * a run of sentences inside one) is one TTS request, so the voice reads it as
 * continuous speech and puts its own pauses at the punctuation. Measured against
 * one request per breath group, this sounded more natural and ran shorter.
 *
 * A chunk carries the text of all its groups, link hints across all of them,
 * the prosody of its LAST group (tone is clause-final, and word-level stress is
 * a best-effort nudge anyway) and that group's pause, which `pauseGapMs` turns
 * into the gap after the clip. Inside a chunk, `micro` and `breath` pauses are
 * left to the voice; only the gap after the chunk is deterministic.
 *
 * A chunk ends earlier than the end of the passage in two cases:
 * - A `beat` pause (the score's deliberate dramatic pause, which the voice
 *   never makes on its own) after a group whose last token ends in sentence or
 *   clause punctuation. The next clip then starts at a clause boundary; clips
 *   that start mid-phrase get misread. A beat after a bare word does not split.
 * - The text would exceed `TTS_REQUEST_MAX`. The cut falls only at a sentence
 *   end (`endsSentence`, which knows "Dr."), packing whole sentences greedily.
 *   A single sentence longer than the cap falls back to `groupChunks`.
 *
 * `firstGroupIndex` is the index of `groups[0]` within its paragraph (non-zero
 * for a sentence unit), so `lineIds` name the right score lines. Line ids are
 * only set when `paragraphIndex` is given. The paragraph button and the full
 * script call this with the same groups for a paragraph, so both produce the
 * same request and share one cached clip.
 *
 * `fullLineProsody` adds the B1 inline tag to every non-final group's nucleus.
 * The characters it adds count toward `TTS_REQUEST_MAX`, so a paragraph may
 * take one more request than it does with the option off.
 */
export function passageChunks(
  groups: ScoreGroup[],
  paragraphIndex?: number,
  firstGroupIndex = 0,
  fullLineProsody = false,
): PlaybackChunk[] {
  const chunks: PlaybackChunk[] = [];
  const texts = groups.map(groupText);
  const length = (from: number, to: number) =>
    texts.slice(from, to).reduce((sum, text) => sum + text.length, 0) +
    Math.max(0, to - from - 1) +
    (fullLineProsody ? fullLineOverhead(to - from) : 0);
  const build = (from: number, to: number): PlaybackChunk => {
    const slice = groups.slice(from, to);
    const last = slice[slice.length - 1];
    return {
      text: fullLineProsody ? fullLineText(slice) : texts.slice(from, to).join(" "),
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
          ...groupChunks(
            groups.slice(sentenceStart, sentenceEnd),
            paragraphIndex,
            firstGroupIndex + sentenceStart,
            fullLineProsody,
          ),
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

/**
 * Share of the longest clip the verifier accepts (`maxClipSeconds`) at which
 * a paragraph stops being read as one clip, and the length below which it is
 * never read in pieces; see `paragraphChunks`.
 */
const PASSAGE_CAP_SHARE = 0.85;
const PASSAGE_MIN_WORDS = 40;

/**
 * `groups` as sentence-group chunks: the same requests the page's
 * "Sentences 1–2" buttons make, so a clip fetched here is reused when that
 * button is played, and the other way round.
 *
 * `firstGroupIndex` is the index of `groups[0]` within its paragraph, as in
 * `passageChunks`.
 */
export function sentenceGroupChunks(
  groups: ScoreGroup[],
  paragraphIndex?: number,
  firstGroupIndex = 0,
  fullLineProsody = false,
): PlaybackChunk[] {
  const sentences = sentenceSpans({ index: paragraphIndex ?? 0, groups });
  return sentenceUnitSpans(sentences).flatMap((unit) =>
    passageChunks(
      groups.slice(unit.startGroup, unit.endGroup + 1),
      paragraphIndex,
      firstGroupIndex + unit.startGroup,
      fullLineProsody,
    ),
  );
}

/**
 * `groups` as one chunk per sentence, cut on the score's punctuation rather
 * than on its pause marks. Only a withheld sentence group uses this.
 */
export function sentenceChunks(
  groups: ScoreGroup[],
  paragraphIndex?: number,
  firstGroupIndex = 0,
  fullLineProsody = false,
): PlaybackChunk[] {
  return sentenceSpans({ index: paragraphIndex ?? 0, groups }).flatMap((span) =>
    passageChunks(
      groups.slice(span.start, span.end + 1),
      paragraphIndex,
      firstGroupIndex + span.start,
      fullLineProsody,
    ),
  );
}

/**
 * The chunks playback requests for a whole paragraph. The paragraph button
 * and the full script both call this, so they always share one set of clips.
 *
 * A paragraph of `PASSAGE_MIN_WORDS` words or more whose estimated reading
 * time reaches `PASSAGE_CAP_SHARE` of the longest clip the verifier accepts
 * is read as its sentence groups from the start. Any other paragraph stays a
 * single request.
 *
 * Why. The verifier rejects a clip longer than `maxClipSeconds` without
 * running speech recognition, and the voice is asked for the same text again
 * on every attempt, so a paragraph that runs long spends the server's whole
 * budget (three attempts, about 40 s) before the listener hears anything.
 * `estimateSeconds`, the same number the teleprompter shows, is what the
 * client can compare with the cap. At 85% of the cap a reading 18% slower
 * than estimated still fits. The two real paragraph clips in the verifier's
 * calibration set (36 words each) were estimated at 80% and 82% of their caps
 * and ran 6% and 9% shorter than estimated; the 71-word paragraph that failed
 * verification on 2026-12-12 was estimated at 91% of its cap. With the pauses
 * a real score carries, 85% falls at about 42 words.
 *
 * The word floor keeps a short paragraph in one request however many pauses
 * its score gives it: the estimate charges 0.65 s for every breath, which
 * the voice does not always take, so a few short sentences can push the
 * estimate to 85% of a cap that a 36-word clip was measured with 25% to spare.
 *
 * The price is one request per sentence group instead of one per paragraph
 * (the 71-word paragraph goes from 1 request to 4) and a clip boundary at
 * every second sentence, where the score's own pause is inserted.
 */
export function paragraphChunks(paragraph: ParagraphScore, fullLineProsody = false): PlaybackChunk[] {
  const groups = paragraph.groups;
  const words = comparableWords(groups.map(groupText).join(" ")).length;
  const estimated = estimateSeconds(groups);
  if (words < PASSAGE_MIN_WORDS || estimated < PASSAGE_CAP_SHARE * maxClipSeconds(words)) {
    return passageChunks(groups, paragraph.index, 0, fullLineProsody);
  }
  return sentenceGroupChunks(groups, paragraph.index, 0, fullLineProsody);
}

/**
 * The chunks to request in place of a clip the server withheld: its sentence
 * groups when they make more than one piece, else one chunk per sentence, and
 * only when the clip is a single sentence, its breath groups (`groupChunks`).
 * Empty when nothing smaller can be read, which is the case for a single line
 * and for a breath group that already merges several lines.
 *
 * The sentence split is cut on punctuation, not on the score's pause marks: a
 * score stored before sentence ends were promoted to `breath`, or one built by
 * hand, may give a two-sentence group no salient pause to cut at.
 */
export function fallbackChunks(
  chunk: PlaybackChunk,
  paragraph: ParagraphScore,
  fullLineProsody = false,
): PlaybackChunk[] {
  const lineIds = chunk.lineIds ?? [];
  if (lineIds.length < 2 || chunk.paragraphIndex !== paragraph.index) return [];
  const groupIndex = (id: string) => Number(id.slice(id.indexOf("-") + 1));
  const first = groupIndex(lineIds[0]);
  const last = groupIndex(lineIds[lineIds.length - 1]);
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 0 || last < first) return [];
  if (last >= paragraph.groups.length) return [];
  const groups = paragraph.groups.slice(first, last + 1);

  const byUnit = sentenceGroupChunks(groups, paragraph.index, first, fullLineProsody);
  const bySentence = sentenceChunks(groups, paragraph.index, first, fullLineProsody);
  const pieces =
    byUnit.length > 1
      ? byUnit
      : bySentence.length > 1
        ? bySentence
        : groupChunks(groups, paragraph.index, first, fullLineProsody);
  const smaller = pieces.filter((piece) => piece.text !== chunk.text);
  return smaller.length > 1 ? smaller : [];
}
