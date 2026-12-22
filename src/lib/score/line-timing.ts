import type { SilenceRun } from "@/lib/audio-trim";
import { bareWord, endsClause, isPunctuationToken } from "./lexicon";
import { endsSentence } from "./speech-units";
import type { Score, ScoreGroup } from "./types";

/**
 * When each score line starts inside one clip of continuous playback, so the
 * page can show which line the voice is speaking. No runtime recognition: the
 * clip's length, the silences in it (`analyzeSpeech`) and the text give an
 * estimate.
 *
 * Method.
 * 1. Speech clock. Every measured silence is cut out of the clip, and what is
 *    left is shared among the lines in proportion to their estimated syllables.
 *    The voice's pauses then cost the estimate nothing, because they were
 *    measured; only the speaking rate varies between lines.
 * 2. Snapping. A line break that follows punctuation is where the voice
 *    pauses (breath boundaries 85% of the time, micro 50%: concordance M1), so
 *    each such break is matched to a measured silence near its expected place.
 *    The match is a monotone alignment (dynamic programming) of the punctuated
 *    breaks to the silences, so a silence inside a line can stay unmatched and
 *    a break whose comma the voice ignored can stay unmatched. A matched line
 *    starts where its silence ends.
 * 3. Refinement. Between matched neighbours the speech clock is shared again
 *    (a local speaking rate), which narrows the search window of the next pass.
 *    Breaks without punctuation, and breaks with no silence, fall where the
 *    clock puts them.
 * Without any silence (a clip with no pauses, or no decoded audio) the
 * estimate is `proportionalLineStarts`: syllables plus the voice's typical
 * silence after punctuation.
 */

export interface LineTimingParams {
  /** Silence before the first word of the clip: the trimmer's lead pad. */
  leadSeconds: number;
  /** Silence after the last word of the clip: the trimmer's trail pad. */
  tailSeconds: number;
  /** Typical silence after a line that ends a sentence, a clause, or neither. */
  gapSentence: number;
  gapClause: number;
  gapNone: number;
  /** Search half-widths in speech-clock seconds, one per snapping pass, widest first. */
  windows: number[];
  /** Added to the end of a matched silence: the voice's first word starts after the energy returns. */
  onsetBias: number;
  /** Cost of leaving a break after a sentence, or after a clause mark, unmatched, in window widths. */
  skipSentence: number;
  skipClause: number;
  /** Extra cost, in window widths, of a silence much shorter than the break expects. */
  shortPenalty: number;
}

export const DEFAULT_LINE_TIMING: LineTimingParams = {
  leadSeconds: 0.05,
  tailSeconds: 0.08,
  gapSentence: 0.6,
  gapClause: 0.3,
  gapNone: 0.04,
  windows: [3, 1.5, 0.8, 0.5],
  onsetBias: -0.03,
  skipSentence: 1,
  skipClause: 0.3,
  shortPenalty: 0.5,
};

/** Spoken syllables of one score token (0 for bare punctuation). A heuristic, good to about a syllable. */
export function estimateSyllables(token: string): number {
  if (isPunctuationToken(token)) return 0;
  const total = token
    .split(/[-‐–—/]+/u)
    .reduce((sum, part) => sum + partSyllables(part), 0);
  return Math.max(1, total);
}

function partSyllables(part: string): number {
  const bare = bareWord(part);
  if (!bare) return 0;
  const digits = bare.replace(/\D/g, "").length;
  // "30" is "thirty", "2024" is "twenty twenty-four", "100" is "one hundred".
  if (digits) return Math.ceil(digits * 1.25);
  // An acronym is read letter by letter.
  if (/^\p{Lu}{2,5}$/u.test(part.replace(/[^\p{L}]/gu, ""))) return bare.replace(/[^a-z]/g, "").length;
  const letters = bare.replace(/[^a-z]/g, "");
  if (!letters) return 1;
  let count = (letters.match(/[aeiouy]+/g) ?? []).length;
  if (count > 1 && /[^aeiouy]e$/.test(letters) && !/[^aeiouy]le$/.test(letters)) count -= 1;
  return Math.max(1, count);
}

type Closing = "sentence" | "clause" | "none";

function closing(group: ScoreGroup): Closing {
  if (endsSentence(group)) return "sentence";
  const last = group.tokens[group.tokens.length - 1]?.text ?? "";
  return endsClause(last) ? "clause" : "none";
}

const LINE_CLAUSE_END = /[;:]["'”’)\]]*$/u;

/** The group closes a sentence line (see `sentenceLines`): it ends a sentence, or ends with `;` or `:`. */
function closesLine(group: ScoreGroup, kind: Closing): boolean {
  return kind === "sentence" || LINE_CLAUSE_END.test(group.tokens[group.tokens.length - 1]?.text ?? "");
}

function gapAfter(kind: Closing, params: LineTimingParams): number {
  return kind === "sentence" ? params.gapSentence : kind === "clause" ? params.gapClause : params.gapNone;
}

function checkDuration(duration: number): void {
  if (!(duration > 0) || !Number.isFinite(duration)) {
    throw new RangeError(`line timing needs a positive clip length, got ${duration}`);
  }
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

function syllablesOf(groups: ScoreGroup[]): number[] {
  return groups.map((group) => sum(group.tokens.map((token) => estimateSyllables(token.text))) || 1);
}

/**
 * The estimate with no measured silence: lines share the clip in proportion to
 * their syllables plus the voice's typical silence after their closing
 * punctuation. Also the baseline the snapping must beat.
 */
export function proportionalLineStarts(
  groups: ScoreGroup[],
  duration: number,
  params: LineTimingParams = DEFAULT_LINE_TIMING,
): number[] {
  checkDuration(duration);
  const count = groups.length;
  if (count === 0) return [];
  if (count === 1) return [0];
  const syllables = syllablesOf(groups);
  const rawGaps = groups.map((group, i) => (i === count - 1 ? 0 : gapAfter(closing(group), params)));
  const room = Math.max(0.01, duration - params.leadSeconds - params.tailSeconds);
  const rawTotal = sum(rawGaps);
  // A clip too short for its expected silences (a fast voice) shrinks them first.
  const scale = rawTotal > 0 ? Math.min(1, (0.6 * room) / rawTotal) : 1;
  const gaps = rawGaps.map((gap) => gap * scale);
  const seconds = Math.max(1e-3, (room - sum(gaps)) / sum(syllables));
  const starts = [0];
  let at = params.leadSeconds;
  for (let k = 1; k < count; k += 1) {
    at += syllables[k - 1] * seconds + gaps[k - 1];
    starts.push(Math.min(duration, at));
  }
  return starts;
}

/**
 * Start time in seconds of every group inside a clip that reads `groups` in
 * order, `duration` seconds long (the trimmed clip). The first group starts at
 * 0, and the starts never decrease and stay inside the clip.
 * `silences` are the clip's interior silences from `analyzeSpeech`, sorted and
 * apart. With none, the estimate is `proportionalLineStarts`.
 * Throws when `duration` is not a positive number.
 */
export function estimateLineStarts(
  groups: ScoreGroup[],
  silences: SilenceRun[],
  duration: number,
  params: LineTimingParams = DEFAULT_LINE_TIMING,
): number[] {
  checkDuration(duration);
  const count = groups.length;
  if (count <= 1) return count ? [0] : [];
  const runs = silences.filter((run) => run.end > run.start && run.start >= 0 && run.end <= duration);
  if (!runs.length) return proportionalLineStarts(groups, duration, params);

  // Speech clock: the clip with every silence cut out. `clock[i]` is where run i sits on it.
  const lengths = runs.map((run) => run.end - run.start);
  const clock: number[] = [];
  let removed = 0;
  runs.forEach((run, i) => {
    clock.push(run.start - removed);
    removed += lengths[i];
  });
  const speech = duration - removed;

  const kinds = groups.map(closing);
  const syllables = syllablesOf(groups);
  const total = sum(syllables);
  const first = Math.min(params.leadSeconds, speech / 2);
  const last = Math.max(first, speech - params.tailSeconds);
  // Cumulative syllables before group k, as a share of all of them.
  const before = new Array<number>(count + 1).fill(0);
  for (let k = 0; k < count; k += 1) before[k + 1] = before[k] + syllables[k] / total;

  /** Clock position of every group start, sharing each stretch between anchors by syllables. */
  const place = (anchors: Map<number, number>): number[] => {
    const fixed = [0, ...[...anchors.keys()].sort((a, b) => a - b), count];
    const at = (k: number) => (k === 0 ? first : k === count ? last : anchors.get(k)!);
    const out = new Array<number>(count).fill(0);
    for (let s = 0; s < fixed.length - 1; s += 1) {
      const a = fixed[s];
      const b = fixed[s + 1];
      for (let k = a; k < b; k += 1) {
        const share = before[b] === before[a] ? 0 : (before[k] - before[a]) / (before[b] - before[a]);
        out[k] = at(a) + share * (at(b) - at(a));
      }
    }
    return out;
  };

  // Breaks the page shows: the group before them closes a sentence line.
  const breaks: number[] = [];
  for (let k = 1; k < count; k += 1) if (closesLine(groups[k - 1], kinds[k - 1])) breaks.push(k);

  let anchors = new Map<number, { clock: number; run: number }>();
  let expected = place(new Map());
  for (const window of params.windows) {
    anchors = matchBreaks(breaks, kinds, runs, lengths, clock, expected, window, params);
    expected = place(new Map([...anchors].map(([k, anchor]) => [k, anchor.clock])));
  }

  const starts = new Array<number>(count).fill(0);
  for (let k = 1; k < count; k += 1) {
    const anchor = anchors.get(k);
    if (anchor) {
      starts[k] = runs[anchor.run].end + params.onsetBias;
      continue;
    }
    // Back to clip time: the silences that sit before this place on the clock come back in.
    let time = expected[k];
    for (let i = 0; i < runs.length && clock[i] <= expected[k]; i += 1) time += lengths[i];
    starts[k] = time;
  }
  for (let k = 1; k < count; k += 1) starts[k] = Math.min(duration, Math.max(starts[k - 1], starts[k]));
  return starts;
}

/** Monotone alignment of punctuated breaks to silences; returns break (group index) -> the matched run. */
function matchBreaks(
  breaks: number[],
  kinds: Closing[],
  runs: SilenceRun[],
  lengths: number[],
  clock: number[],
  expected: number[],
  window: number,
  params: LineTimingParams,
): Map<number, { clock: number; run: number }> {
  const rows = breaks.length;
  const cols = runs.length;
  const skip = (row: number) => (kinds[breaks[row] - 1] === "sentence" ? params.skipSentence : params.skipClause);
  const cost = Array.from({ length: rows + 1 }, () => new Float64Array(cols + 1));
  // 0: matched, 1: break skipped, 2: silence skipped.
  const move = Array.from({ length: rows + 1 }, () => new Uint8Array(cols + 1));
  const matchCost = (row: number, col: number): number => {
    const kind = kinds[breaks[row] - 1];
    const distance = Math.abs(clock[col] - expected[breaks[row]]);
    if (distance > window) return Infinity;
    const wanted = gapAfter(kind, params);
    const shortfall = Math.max(0, 1 - lengths[col] / wanted);
    return distance / window + params.shortPenalty * shortfall;
  };
  for (let j = 1; j <= cols; j += 1) move[0][j] = 2;
  for (let i = 1; i <= rows; i += 1) {
    cost[i][0] = cost[i - 1][0] + skip(i - 1);
    move[i][0] = 1;
    for (let j = 1; j <= cols; j += 1) {
      let best = cost[i - 1][j] + skip(i - 1);
      let choice = 1;
      if (cost[i][j - 1] < best) {
        best = cost[i][j - 1];
        choice = 2;
      }
      const matched = cost[i - 1][j - 1] + matchCost(i - 1, j - 1);
      if (matched < best) {
        best = matched;
        choice = 0;
      }
      cost[i][j] = best;
      move[i][j] = choice;
    }
  }
  const anchors = new Map<number, { clock: number; run: number }>();
  let i = rows;
  let j = cols;
  while (i > 0 || j > 0) {
    const choice = i === 0 ? 2 : j === 0 ? 1 : move[i][j];
    if (choice === 0) {
      anchors.set(breaks[i - 1], { clock: clock[j - 1], run: j - 1 });
      i -= 1;
      j -= 1;
    } else if (choice === 1) i -= 1;
    else j -= 1;
  }
  return anchors;
}

/** Index of the line being spoken at `time` seconds into the clip. */
export function lineIndexAt(starts: readonly number[], time: number): number {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (starts[middle] <= time) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** The score groups behind a chunk's line ids (`${paragraphIndex}-${groupIndex}`), or null when an id names no group. */
export function groupsForLines(score: Score, lineIds: readonly string[]): ScoreGroup[] | null {
  const groups: ScoreGroup[] = [];
  for (const id of lineIds) {
    const [paragraphIndex, groupIndex] = id.split("-").map(Number);
    const group = score.paragraphs.find((paragraph) => paragraph.index === paragraphIndex)?.groups[groupIndex];
    if (!group) return null;
    groups.push(group);
  }
  return groups;
}
