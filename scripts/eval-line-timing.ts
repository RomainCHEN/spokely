/**
 * Offline accuracy of line following: how well `estimateLineStarts`
 * (src/lib/score/line-timing.ts) says which score line the voice is speaking,
 * measured on real paragraph clips against Groq word timestamps.
 *
 * Truth: the start of the first aligned word of each group, from the Groq
 * transcript of the clip, aligned to the score's tokens with the same
 * Needleman-Wunsch alignment as scripts/eval-concordance.ts. Times are
 * measured from the start of the trimmed clip, which is what the browser plays.
 *
 * Input: the exact silences the browser computes. The clip is decoded to 24 kHz
 * mono with ffmpeg (the browser decodes at 24 kHz too) and passed to
 * `analyzeSpeech` from src/lib/audio-trim.ts, the function `trimSpeechSilence`
 * runs on every clip. No second implementation of the threshold logic exists.
 *
 * Reported per clip and overall, for the proportional baseline (syllables plus
 * the voice's typical silence at punctuation, no audio input) and for the
 * snapped estimate:
 * - boundary error: |estimated start - true start| of every group but the
 *   first, in seconds (median, 90th percentile, max);
 * - time correct: the share of the clip's duration in which the line the
 *   estimate highlights is the line being spoken. The line being spoken at a
 *   time t is the last group whose first word starts at or before t, so a
 *   pause belongs to the line before it.
 *
 * Run from the repo root (no provider calls; needs ffmpeg on the PATH and the
 * clips with their .groq.json files from scripts/eval-concordance.ts):
 *
 *   nice -n 10 node --import tsx scripts/eval-line-timing.ts \
 *       --scores .tmp/v2/scores-baseline.json --label baseline \
 *       [--out .tmp/v2/line-timing-baseline.json] \
 *       [--set onsetBias=0.05,gapClause=0.25] [--windows 1.5,0.8,0.5] \
 *       [--cv] \
 *       [--fixture tests/fixtures/line-timing.json --clips launch-0.t1,talk-0.t2]
 *
 * --set overrides fields of LineTimingParams. --cv also reports a
 * leave-one-paragraph-out check: for each paragraph, the parameters that score
 * best on the other paragraphs (a small grid) are applied to it.
 * --fixture writes the named clips (groups' words, clip length, silences,
 * true starts) for tests/line-timing.test.ts.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyzeSpeech } from "../src/lib/audio-trim";
import {
  DEFAULT_LINE_TIMING,
  estimateLineStarts,
  lineIndexAt,
  proportionalLineStarts,
  type LineTimingParams,
} from "../src/lib/score/line-timing";
import type { ScoreGroup } from "../src/lib/score/types";
import { alignClip, type GroqResult, type ScoresFile } from "./eval-concordance";

const SAMPLE_RATE = 24_000;

interface ClipCase {
  id: string;
  paragraph: string;
  groups: ScoreGroup[];
  /** Length of the trimmed clip in seconds. */
  duration: number;
  silences: { start: number; end: number }[];
  /** True start of each group in the trimmed clip, null when none of its words aligned. */
  truth: (number | null)[];
}

function parseArgs(argv: string[]): Map<string, string> {
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith("--")) throw new Error(`unexpected argument ${argv[i]}`);
    const name = argv[i].slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) flags.set(name, "true");
    else {
      flags.set(name, next);
      i += 1;
    }
  }
  return flags;
}

function decode(path: string): Float32Array {
  const run = spawnSync("ffmpeg", ["-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", String(SAMPLE_RATE), "-"], {
    maxBuffer: 256 * 1024 * 1024,
  });
  if (run.status !== 0) throw new Error(`ffmpeg failed for ${path}: ${run.stderr.toString().slice(0, 300)}`);
  const bytes = run.stdout;
  const copy = new ArrayBuffer(bytes.length);
  new Uint8Array(copy).set(bytes);
  return new Float32Array(copy);
}

function loadClips(scoresPath: string, label: string): ClipCase[] {
  const scores = JSON.parse(readFileSync(scoresPath, "utf8")) as ScoresFile;
  const dir = join(".tmp/v2/audio", label);
  const clips: ClipCase[] = [];
  for (const paragraph of scores.paragraphs) {
    for (const request of paragraph.requests) {
      for (let take = 1; take <= 9; take += 1) {
        const file = join(dir, `${request.id}.t${take}.mp3`);
        const cache = `${file}.groq.json`;
        if (!existsSync(file) || !existsSync(cache)) continue;
        const groq = (JSON.parse(readFileSync(cache, "utf8")) as GroqResult).words ?? [];
        const groups = paragraph.groups.slice(request.groupFrom, request.groupTo);
        const analysis = analyzeSpeech([decode(file)], SAMPLE_RATE);
        if (!analysis) throw new Error(`${file} is silent`);
        const offset = analysis.bounds.start / SAMPLE_RATE;
        const alignment = alignClip(groups, request.groupFrom, groq);
        const truth = groups.map((_, local) => {
          const first = alignment.words.find((word) => word.group === request.groupFrom + local && word.start !== undefined);
          return first?.start === undefined ? null : Math.max(0, first.start - offset);
        });
        clips.push({
          id: `${request.id}.t${take}`,
          paragraph: paragraph.id,
          groups,
          duration: (analysis.bounds.end - analysis.bounds.start) / SAMPLE_RATE,
          silences: analysis.silences,
          truth,
        });
      }
    }
  }
  return clips;
}

// ---------------------------------------------------------------- metrics

function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return NaN;
  const position = (sorted.length - 1) * q;
  const low = Math.floor(position);
  const high = Math.ceil(position);
  return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

interface ClipScore {
  id: string;
  groups: number;
  duration: number;
  errors: number[];
  signed: number[];
  correctSeconds: number;
}

/** Seconds of the clip in which the estimate and the truth name the same line. */
function correctSeconds(estimate: number[], truth: (number | null)[], duration: number): number {
  const known = truth.map((value, index) => ({ value, index })).filter((entry): entry is { value: number; index: number } => entry.value !== null);
  const truthLineAt = (time: number) => {
    let line = 0;
    for (const entry of known) if (entry.value <= time) line = entry.index;
    return line;
  };
  const points = [0, duration, ...estimate, ...known.map((entry) => entry.value)]
    .map((time) => Math.min(duration, Math.max(0, time)))
    .sort((a, b) => a - b);
  let correct = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const width = points[i + 1] - points[i];
    if (width <= 0) continue;
    const middle = (points[i] + points[i + 1]) / 2;
    if (lineIndexAt(estimate, middle) === truthLineAt(middle)) correct += width;
  }
  return correct;
}

function scoreClip(clip: ClipCase, estimate: number[]): ClipScore {
  const errors: number[] = [];
  const signed: number[] = [];
  clip.truth.forEach((truth, index) => {
    if (index === 0 || truth === null) return;
    signed.push(estimate[index] - truth);
    errors.push(Math.abs(estimate[index] - truth));
  });
  return {
    id: clip.id,
    groups: clip.groups.length,
    duration: clip.duration,
    errors,
    signed,
    correctSeconds: correctSeconds(estimate, clip.truth, clip.duration),
  };
}

interface Summary {
  boundaries: number;
  median: number;
  p90: number;
  max: number;
  biasMedian: number;
  timeCorrect: number;
  meanClipCorrect: number;
}

function summarize(scores: ClipScore[]): Summary {
  const errors = scores.flatMap((score) => score.errors).sort((a, b) => a - b);
  const signed = scores.flatMap((score) => score.signed).sort((a, b) => a - b);
  const seconds = scores.reduce((sum, score) => sum + score.duration, 0);
  const correct = scores.reduce((sum, score) => sum + score.correctSeconds, 0);
  const shares = scores.map((score) => score.correctSeconds / score.duration);
  return {
    boundaries: errors.length,
    median: quantile(errors, 0.5),
    p90: quantile(errors, 0.9),
    max: errors[errors.length - 1] ?? NaN,
    biasMedian: quantile(signed, 0.5),
    timeCorrect: correct / seconds,
    meanClipCorrect: shares.reduce((a, b) => a + b, 0) / shares.length,
  };
}

type Estimator = (clip: ClipCase) => number[];

function evaluate(clips: ClipCase[], estimator: Estimator): ClipScore[] {
  return clips.map((clip) => scoreClip(clip, estimator(clip)));
}

const withParams = (params: LineTimingParams): Estimator => (clip) =>
  estimateLineStarts(clip.groups, clip.silences, clip.duration, params);
const proportional: Estimator = (clip) => proportionalLineStarts(clip.groups, clip.duration);
const syllablesOnly: Estimator = (clip) =>
  proportionalLineStarts(clip.groups, clip.duration, { ...DEFAULT_LINE_TIMING, gapSentence: 0, gapClause: 0, gapNone: 0 });

// ---------------------------------------------------------------- parameters

function applyOverrides(base: LineTimingParams, flags: Map<string, string>): LineTimingParams {
  const params = { ...base };
  const set = flags.get("set");
  if (set) {
    for (const pair of set.split(",")) {
      const [name, raw] = pair.split("=");
      if (!(name in params) || name === "windows") throw new Error(`unknown parameter ${name}`);
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new Error(`${name} needs a number`);
      (params as unknown as Record<string, number>)[name] = value;
    }
  }
  const windows = flags.get("windows");
  if (windows) params.windows = windows.split(",").map(Number);
  return params;
}

/** Small grid over the parameters of the snapping pass. */
function grid(base: LineTimingParams): LineTimingParams[] {
  const out: LineTimingParams[] = [];
  for (const skipClause of [0.2, 0.3, 0.5, 1]) {
    for (const skipSentence of [0.5, 1, 2]) {
      for (const onsetBias of [-0.05, -0.03, 0, 0.03]) {
        for (const shortPenalty of [0, 0.5, 1]) out.push({ ...base, skipClause, skipSentence, onsetBias, shortPenalty });
      }
    }
  }
  return out;
}

function leaveOneParagraphOut(clips: ClipCase[], base: LineTimingParams): ClipScore[] {
  const candidates = grid(base);
  const paragraphs = [...new Set(clips.map((clip) => clip.paragraph))];
  const scores: ClipScore[] = [];
  for (const paragraph of paragraphs) {
    const train = clips.filter((clip) => clip.paragraph !== paragraph);
    const test = clips.filter((clip) => clip.paragraph === paragraph);
    let best = candidates[0];
    let bestScore = -Infinity;
    for (const candidate of candidates) {
      const summary = summarize(evaluate(train, withParams(candidate)));
      // Time correct first; the 90th percentile error breaks ties.
      const value = summary.timeCorrect - summary.p90 * 0.1;
      if (value > bestScore) {
        bestScore = value;
        best = candidate;
      }
    }
    scores.push(...evaluate(test, withParams(best)));
  }
  return scores;
}

// ---------------------------------------------------------------- report

const s = (value: number) => (Number.isFinite(value) ? value.toFixed(2) : "n/a");
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;

function printTable(clips: ClipCase[], rows: { name: string; scores: ClipScore[] }[]): void {
  const header = ["clip", "lines", "sec", ...rows.flatMap((row) => [`${row.name} med`, "p90", "max", "time ok"])];
  console.log(header.join("\t"));
  clips.forEach((clip, index) => {
    const cells = [clip.id, String(clip.groups.length), clip.duration.toFixed(1)];
    for (const row of rows) {
      const score = row.scores[index];
      const sorted = score.errors.slice().sort((a, b) => a - b);
      cells.push(s(quantile(sorted, 0.5)), s(quantile(sorted, 0.9)), s(sorted[sorted.length - 1] ?? NaN), pct(score.correctSeconds / score.duration));
    }
    console.log(cells.join("\t"));
  });
  console.log("");
  console.log(["method", "boundaries", "median s", "p90 s", "max s", "median signed s", "time correct", "mean clip share"].join("\t"));
  for (const row of rows) {
    const summary = summarize(row.scores);
    console.log(
      [row.name, summary.boundaries, s(summary.median), s(summary.p90), s(summary.max), s(summary.biasMedian), pct(summary.timeCorrect), pct(summary.meanClipCorrect)].join("\t"),
    );
  }
}

/** One clip in detail: each group's closing token, true start, estimate, and the silences. */
function showClip(clip: ClipCase, params: LineTimingParams): void {
  const estimate = estimateLineStarts(clip.groups, clip.silences, clip.duration, params);
  const base = proportionalLineStarts(clip.groups, clip.duration);
  console.log(`\n${clip.id} duration=${clip.duration.toFixed(2)}`);
  console.log(`silences ${clip.silences.map((run) => `${run.start.toFixed(2)}-${run.end.toFixed(2)}`).join("  ")}`);
  clip.groups.forEach((group, index) => {
    const words = group.tokens.map((token) => token.text);
    const truth = clip.truth[index];
    console.log(
      [
        String(index),
        `truth=${truth === null ? "n/a" : truth.toFixed(2)}`,
        `snap=${estimate[index].toFixed(2)}`,
        `prop=${base[index].toFixed(2)}`,
        `${words.slice(0, 3).join(" ")} ... ${words.slice(-2).join(" ")}`,
      ].join("\t"),
    );
  });
}

function writeFixture(clips: ClipCase[], ids: string[], path: string): void {
  const picked = ids.map((id) => {
    const clip = clips.find((candidate) => candidate.id === id);
    if (!clip) throw new Error(`no clip ${id}`);
    return {
      id: clip.id,
      groups: clip.groups.map((group) => group.tokens.map((token) => token.text)),
      duration: Number(clip.duration.toFixed(3)),
      silences: clip.silences.map((run) => ({ start: Number(run.start.toFixed(3)), end: Number(run.end.toFixed(3)) })),
      truth: clip.truth.map((value) => (value === null ? null : Number(value.toFixed(3)))),
    };
  });
  writeFileSync(path, `${JSON.stringify(picked)}\n`);
  console.log(`wrote ${picked.length} clips to ${path}`);
}

function main(): void {
  const flags = parseArgs(process.argv.slice(2));
  const scoresPath = flags.get("scores") ?? ".tmp/v2/scores-baseline.json";
  const label = flags.get("label") ?? "baseline";
  const params = applyOverrides(DEFAULT_LINE_TIMING, flags);
  const clips = loadClips(scoresPath, label);
  if (!clips.length) throw new Error(`no clips with word timings in .tmp/v2/audio/${label}`);
  const missing = clips.reduce((sum, clip) => sum + clip.truth.filter((value) => value === null).length, 0);
  console.log(`clips=${clips.length} groups=${clips.reduce((sum, clip) => sum + clip.groups.length, 0)} groups without an aligned word=${missing}`);
  console.log(`params ${JSON.stringify(params)}\n`);

  const rows = [
    { name: "syllables", scores: evaluate(clips, syllablesOnly) },
    { name: "proportional", scores: evaluate(clips, proportional) },
    { name: "snapped", scores: evaluate(clips, withParams(params)) },
  ];
  if (flags.has("cv")) rows.push({ name: "snapped (leave-one-paragraph-out)", scores: leaveOneParagraphOut(clips, params) });
  printTable(clips, rows);

  const out = flags.get("out");
  if (out) {
    const report = rows.map((row) => ({ method: row.name, summary: summarize(row.scores), clips: row.scores }));
    writeFileSync(out, `${JSON.stringify({ params, report }, null, 1)}\n`);
  }
  const show = flags.get("show");
  if (show) for (const id of show.split(",")) showClip(clips.find((clip) => clip.id === id)!, params);
  const fixture = flags.get("fixture");
  if (fixture) writeFixture(clips, (flags.get("clips") ?? "").split(",").filter(Boolean), fixture);
}

main();
