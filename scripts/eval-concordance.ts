/**
 * Concordance between a score (the page's reading marks) and its reference
 * audio. Measures M1 (pause), M2 (nucleus) and M3 (tone) of
 * docs/plans/annotation-v2.md on real paragraph clips.
 *
 * Pipeline, one subcommand per stage, all sharing `--label` (a run name; clips,
 * caches and the call ledger live in .tmp/v2/audio/<label>/):
 *
 *   1. scores   Real captured model plans -> normalizePlan -> passageChunks.
 *               Writes the scores file: groups per paragraph plus the exact TTS
 *               requests the app would send. Any scores file with this shape
 *               works for the later stages (see ScoresFile).
 *   2. synth    N fresh takes per request, straight against the MiMo API,
 *               mirroring the app's synthesizeUpstream (length check, MiMo
 *               recognition check, 3 attempts, 50 s budget). Never touches the
 *               in-process cache. Hard cap on provider calls (synthesis +
 *               recognition), counted in the ledger across runs.
 *   3. words    Groq hosted Whisper word timestamps per verified clip, cached
 *               next to the clip as <clip>.groq.json. Hard cap on calls.
 *   4. analyze  Aligns Groq words to score tokens, runs scripts/prosody_features.py
 *               (numpy: energy, F0, silence) and scores M1-M3 per take, with the
 *               take-to-take ceiling. Writes the JSON with every row, prints the
 *               tables.
 *   5. check-silence  Compares the measured silence at 10 boundaries with ffmpeg
 *               silencedetect on the same clip.
 *
 * Baseline run (from the repo root; the machine is small, so everything runs
 * one process at a time under nice and no local ASR is involved):
 *
 *   nice -n 10 node --import tsx scripts/eval-concordance.ts scores \
 *       --corpus .tmp/raw-corpus.json --out .tmp/v2/scores-baseline.json
 *   nice -n 10 node --env-file=.env.local --import tsx scripts/eval-concordance.ts synth \
 *       --scores .tmp/v2/scores-baseline.json --label baseline --takes 3 --cap 80 \
 *       [--reuse interview-0:1=.tmp/ab/v2/interview-P-0.mp3]
 *   nice -n 10 node --env-file=.env.local --import tsx scripts/eval-concordance.ts words \
 *       --scores .tmp/v2/scores-baseline.json --label baseline --cap 40
 *   nice -n 10 node --import tsx scripts/eval-concordance.ts analyze \
 *       --scores .tmp/v2/scores-baseline.json --label baseline \
 *       --out .tmp/v2/concordance-baseline.json
 *   nice -n 10 node --import tsx scripts/eval-concordance.ts check-silence \
 *       --label baseline --concordance .tmp/v2/concordance-baseline.json
 *
 * Needs MIMO_API_KEY (synth) and GROQ_API_KEY (words) from .env.local, ffmpeg on
 * the PATH, and a Python with numpy (default .tmp/asr-venv/bin/python, override
 * with CONCORDANCE_PYTHON). A later iteration changes the score or the request
 * code, reruns `scores --out .tmp/v2/scores-<name>.json` and the same stages
 * with `--label <name>`; the baseline file stays fixed.
 *
 * Definitions (all thresholds are constants below):
 * - Voice pause: the longest run of frames under the energy threshold between
 *   the midpoints of two adjacent words, >= 0.25 s (also reported at 0.15 s).
 *   The threshold is the clip's 95th-percentile frame level minus 30 dB. Whisper
 *   word edges are not used for the length of a pause.
 * - M2 prominence per word: F0 peak in semitones above the clip's median voiced
 *   F0, mean RMS dB over the word's active frames, and active duration; F0 and
 *   RMS are z-scored within the clip, duration per syllable-count bucket across
 *   all clips of the run. Combined = mean of the three z-scores.
 * - M3 tone: F0 slope in semitones over the last voiced 250 ms of the group,
 *   fall < -2, rise > +2, else level; and the semitone change from the nucleus's
 *   F0 peak to the median F0 of the group's last 5 voiced frames.
 * - Every number is computed per take index (take 1, 2, 3 of every paragraph)
 *   and reported as mean [min-max] across takes.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseRawPlan } from "../src/lib/score/schema";
import { normalizePlan } from "../src/lib/score/normalize";
import { passageChunks } from "../src/lib/score/playback";
import { buildProsodyClause, type TtsProsody } from "../src/lib/score/tts-prosody";
import { bareWord, isContentWord, isFunctionWord, isPunctuationToken, findNucleus } from "../src/lib/score/lexicon";
import type { Pause, ScoreGroup, Tone } from "../src/lib/score/types";
import {
  MAX_SYNTHESIS_ATTEMPTS,
  SYNTHESIS_BUDGET_MS,
  canStartAttempt,
  ttsStyleForPreset,
} from "../src/lib/ai/mimo";
import { transcribeSpeech } from "../src/lib/ai/mimo-asr";
import { normalizeTtsText } from "../src/lib/speech";
import { comparableWords, compareTranscript, maxClipSeconds } from "../src/lib/speech-verify";

// ---------------------------------------------------------------- constants

const DEFAULT_PRESET = "clear"; // studio-client's default preset
const PAUSE_THRESHOLDS_S = [0.25, 0.15] as const;
const MAIN_PAUSE_S = 0.25;
const TONE_FALL_ST = -2;
const TONE_RISE_ST = 2;
const FEATURE_PYTHON = process.env.CONCORDANCE_PYTHON ?? ".tmp/asr-venv/bin/python";
const FEATURES_SCRIPT = join(dirname(process.argv[1]), "prosody_features.py");
const UPSTREAM_TIMEOUT_MS = 20_000;
const GROQ_MODEL = process.env.GROQ_ASR_MODEL || "whisper-large-v3-turbo";

// ---------------------------------------------------------------- file formats

export interface ScoreRequest {
  id: string;
  /** Text as the app sends it (before normalizeTtsText). */
  text: string;
  hints: string[];
  prosody?: TtsProsody;
  pause?: Pause;
  lineIds: string[];
  /** Groups [groupFrom, groupTo) of the paragraph that this request reads. */
  groupFrom: number;
  groupTo: number;
  /** Optional: send exactly this style instruction instead of the app's. */
  style?: string;
}

export interface ScoreParagraph {
  id: string;
  sample: string;
  chunk: number;
  tokens: string[];
  warnings: string[];
  groups: ScoreGroup[];
  requests: ScoreRequest[];
}

export interface ScoresFile {
  version: 1;
  preset: string;
  source: string;
  paragraphs: ScoreParagraph[];
}

interface CorpusEntry {
  sample: string;
  chunk: number;
  tokens: string[];
  content: string;
}

interface Ledger {
  mimo: number;
  groq: number;
}

interface TakeRecord {
  request: string;
  take: number;
  status: "verified" | "withheld" | "budget";
  file?: string;
  providerCalls: number;
  reusedFrom?: string;
  seconds?: number;
  attempts: Record<string, unknown>[];
}

// ---------------------------------------------------------------- cli helpers

function parseArgs(argv: string[]): { command: string; flags: Map<string, string[]> } {
  const [command = "", ...rest] = argv;
  const flags = new Map<string, string[]>();
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith("--")) throw new Error(`unexpected argument ${arg}`);
    const value = rest[i + 1];
    if (value === undefined || value.startsWith("--")) throw new Error(`${arg} needs a value`);
    flags.set(arg.slice(2), [...(flags.get(arg.slice(2)) ?? []), value]);
    i += 1;
  }
  return { command, flags };
}

function flag(flags: Map<string, string[]>, name: string, fallback?: string): string {
  const value = flags.get(name)?.[0] ?? fallback;
  if (value === undefined) throw new Error(`--${name} is required`);
  return value;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2));
}

function audioDir(label: string): string {
  return join(".tmp/v2/audio", label);
}

function clipPath(label: string, request: string, take: number): string {
  return join(audioDir(label), `${request}.t${take}.mp3`);
}

function loadLedger(label: string): Ledger {
  const path = join(audioDir(label), "ledger.json");
  return existsSync(path) ? readJson<Ledger>(path) : { mimo: 0, groq: 0 };
}

function saveLedger(label: string, ledger: Ledger): void {
  writeJson(join(audioDir(label), "ledger.json"), ledger);
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message.slice(0, 240) : String(error).slice(0, 240));

// ---------------------------------------------------------------- stage 1: scores

function buildScores(corpusPath: string): ScoresFile {
  const corpus = readJson<CorpusEntry[]>(corpusPath);
  const paragraphs: ScoreParagraph[] = corpus.map((entry) => {
    const raw = parseRawPlan(entry.content);
    const { groups, warnings } = normalizePlan(raw.groups, entry.tokens);
    const chunks = passageChunks(groups, entry.chunk);
    const base = `${entry.sample}-${entry.chunk}`;
    const requests = chunks.map((chunk, index): ScoreRequest => {
      const ids = (chunk.lineIds ?? []).map((id) => Number(id.split("-")[1]));
      return {
        id: chunks.length > 1 ? `${base}-r${index}` : base,
        text: chunk.text,
        hints: chunk.hints ?? [],
        prosody: chunk.prosody,
        pause: chunk.pause,
        lineIds: chunk.lineIds ?? [],
        groupFrom: Math.min(...ids),
        groupTo: Math.max(...ids) + 1,
      };
    });
    return { id: base, sample: entry.sample, chunk: entry.chunk, tokens: entry.tokens, warnings, groups, requests };
  });
  return { version: 1, preset: DEFAULT_PRESET, source: corpusPath, paragraphs };
}

// ---------------------------------------------------------------- stage 2: synth

/** Mirror of styleForRequest in src/lib/ai/mimo.ts (module-private there). */
function styleForRequest(hints: string[], preset: string, prosody?: TtsProsody): string {
  const clean = hints
    .map((hint) => hint.replace(/\s+/g, " ").trim())
    .filter((hint) => hint.length > 0 && hint.length <= 48)
    .slice(0, 8);
  const parts = [ttsStyleForPreset(preset)];
  if (clean.length) parts.push(`In this line, connect these word pairs without a pause: ${clean.join("; ")}.`);
  const prosodyClause = buildProsodyClause(prosody);
  if (prosodyClause) parts.push(prosodyClause);
  return parts.join(" ");
}

async function mp3Seconds(audio: Uint8Array): Promise<number> {
  // Dynamic import: music-metadata is ESM-only and tsx's CommonJS output cannot require() it.
  const { parseBuffer } = await import("music-metadata");
  const { format } = await parseBuffer(audio, { mimeType: "audio/mpeg" });
  if (format.duration === undefined || !Number.isFinite(format.duration) || format.duration <= 0) {
    throw new Error("no readable duration");
  }
  return format.duration;
}

class BudgetError extends Error {}

interface MimoEnv {
  key: string;
  base: string;
  model: string;
  voice: string;
}

function mimoEnv(): MimoEnv {
  const key = process.env.MIMO_API_KEY;
  if (!key) throw new Error("MIMO_API_KEY is not configured (run with node --env-file=.env.local)");
  return {
    key,
    base: (process.env.MIMO_BASE_URL || "https://api.xiaomimimo.com/v1").replace(/\/$/, ""),
    model: process.env.TTS_MODEL || "mimo-v2.5-tts",
    voice: process.env.TTS_VOICE || "mimo_default",
  };
}

async function requestAudio(env: MimoEnv, style: string, text: string, timeoutMs: number) {
  const body = {
    model: env.model,
    messages: [
      { role: "user", content: style },
      { role: "assistant", content: text },
    ],
    audio: { format: "mp3", voice: env.voice },
  };
  const response = await fetch(`${env.base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`MiMo ${response.status}: ${detail.slice(0, 240)}`);
  }
  const data = (await response.json()) as { choices?: { message?: { audio?: { data?: string } } }[] };
  const dataUrl = data.choices?.[0]?.message?.audio?.data;
  if (!dataUrl) throw new Error("MiMo returned no audio");
  const audio = Buffer.from(dataUrl, "base64");
  if (!audio.byteLength) throw new Error("MiMo returned empty audio");
  const seconds = await mp3Seconds(audio).catch((error: unknown) => {
    throw new Error(`MiMo returned audio that is not a readable MP3: ${messageOf(error)}`);
  });
  return { audio, contentType: "audio/mpeg", seconds };
}

/** Same attempt loop as synthesizeUpstream, with a provider-call cap checked before every call. */
async function synthesize(
  env: MimoEnv,
  style: string,
  text: string,
  spend: () => void,
): Promise<{ audio: Buffer | null; seconds?: number; providerCalls: number; attempts: Record<string, unknown>[] }> {
  const started = Date.now();
  const deadline = started + SYNTHESIS_BUDGET_MS;
  const timeLeft = () => Math.max(1, Math.min(UPSTREAM_TIMEOUT_MS, deadline - Date.now()));
  const attempts: Record<string, unknown>[] = [];
  let providerCalls = 0;
  let slowest = 0;
  const maxSeconds = maxClipSeconds(comparableWords(text).length);

  for (let attempt = 0; attempt < MAX_SYNTHESIS_ATTEMPTS; attempt += 1) {
    if (attempt > 0 && !canStartAttempt(Date.now() - started, slowest)) break;
    const attemptStarted = Date.now();
    const finish = () => {
      slowest = Math.max(slowest, Date.now() - attemptStarted);
    };
    spend();
    providerCalls += 1;
    let speech: Awaited<ReturnType<typeof requestAudio>>;
    try {
      speech = await requestAudio(env, style, text, timeLeft());
    } catch (error) {
      attempts.push({ outcome: "tts-failed", error: messageOf(error) });
      finish();
      if (attempt < MAX_SYNTHESIS_ATTEMPTS - 1) await new Promise((resolve) => setTimeout(resolve, 600));
      continue;
    }
    if (speech.seconds > maxSeconds) {
      attempts.push({ outcome: "too-long", seconds: speech.seconds, maxSeconds });
      finish();
      continue;
    }
    spend();
    providerCalls += 1;
    let heard: string;
    try {
      heard = await transcribeSpeech({
        apiKey: env.key,
        base: env.base,
        audio: speech.audio,
        contentType: speech.contentType,
        timeoutMs: timeLeft(),
      });
    } catch (error) {
      attempts.push({ outcome: "asr-failed", error: messageOf(error) });
      finish();
      continue;
    }
    finish();
    const match = compareTranscript(text, heard);
    attempts.push({
      outcome: match.ok ? "verified" : "mismatch",
      seconds: speech.seconds,
      maxSeconds,
      errors: match.errors,
      similarity: match.similarity,
      heard,
    });
    if (match.ok) return { audio: speech.audio, seconds: speech.seconds, providerCalls, attempts };
  }
  return { audio: null, providerCalls, attempts };
}

async function runSynth(flags: Map<string, string[]>): Promise<void> {
  const scores = readJson<ScoresFile>(flag(flags, "scores"));
  const label = flag(flags, "label");
  const takes = Number(flag(flags, "takes", "3"));
  const cap = Number(flag(flags, "cap", "80"));
  const dir = audioDir(label);
  mkdirSync(dir, { recursive: true });
  const ledger = loadLedger(label);
  const resultsPath = join(dir, "synth.json");
  const results: TakeRecord[] = existsSync(resultsPath) ? readJson<TakeRecord[]>(resultsPath) : [];
  const requests = scores.paragraphs.flatMap((p) => p.requests);
  const env = mimoEnv();

  // --reuse <request>:<take>=<mp3>: an already verified clip whose request is identical.
  for (const spec of flags.get("reuse") ?? []) {
    const match = /^([^:]+):(\d+)=(.+)$/.exec(spec);
    if (!match) throw new Error(`bad --reuse ${spec}`);
    const [, request, takeText, source] = match;
    const take = Number(takeText);
    if (results.some((r) => r.request === request && r.take === take && r.status === "verified")) continue;
    const target = clipPath(label, request, take);
    copyFileSync(source, target);
    results.push({ request, take, status: "verified", file: target, providerCalls: 0, reusedFrom: source, attempts: [] });
    writeJson(resultsPath, results);
  }

  const spend = () => {
    if (ledger.mimo >= cap) throw new BudgetError(`MiMo provider-call cap ${cap} reached`);
    ledger.mimo += 1;
    saveLedger(label, ledger);
  };

  try {
    for (let take = 1; take <= takes; take += 1) {
      for (const request of requests) {
        if (results.some((r) => r.request === request.id && r.take === take && r.status === "verified")) continue;
        const text = normalizeTtsText(request.text);
        const style = request.style ?? styleForRequest(request.hints, scores.preset, request.prosody);
        const started = Date.now();
        const result = await synthesize(env, style, text, spend);
        const record: TakeRecord = {
          request: request.id,
          take,
          status: result.audio ? "verified" : "withheld",
          providerCalls: result.providerCalls,
          seconds: result.seconds,
          attempts: result.attempts,
        };
        if (result.audio) {
          record.file = clipPath(label, request.id, take);
          writeFileSync(record.file, result.audio);
        }
        const index = results.findIndex((r) => r.request === request.id && r.take === take);
        if (index >= 0) results[index] = record;
        else results.push(record);
        writeJson(resultsPath, results);
        console.log(
          `${request.id} take ${take} ${record.status} calls=${record.providerCalls} ledger=${ledger.mimo}/${cap} ${((Date.now() - started) / 1000).toFixed(1)}s`,
        );
      }
    }
  } catch (error) {
    if (!(error instanceof BudgetError)) throw error;
    console.log(`STOPPED: ${error.message}`);
  }
  const verified = results.filter((r) => r.status === "verified").length;
  console.log(`verified clips=${verified} withheld=${results.filter((r) => r.status === "withheld").length} mimoCalls=${ledger.mimo}`);
}

// ---------------------------------------------------------------- stage 3: words (Groq)

export interface GroqWord {
  word: string;
  start: number;
  end: number;
}

export interface GroqResult {
  text?: string;
  words?: GroqWord[];
}

async function groqTranscribe(path: string, key: string, spend: () => void): Promise<boolean> {
  const cachePath = `${path}.groq.json`;
  if (existsSync(cachePath)) return false;
  for (let attempt = 0; ; attempt += 1) {
    spend();
    const form = new FormData();
    form.append("file", new Blob([readFileSync(path)], { type: "audio/mpeg" }), basename(path));
    form.append("model", GROQ_MODEL);
    form.append("language", "en");
    form.append("temperature", "0");
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "word");
    const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(60_000),
    });
    if (response.status === 429 && attempt < 3) {
      const wait = Number(response.headers.get("retry-after") ?? "5");
      await new Promise((resolve) => setTimeout(resolve, Math.min(30, wait) * 1000));
      continue;
    }
    if (!response.ok) throw new Error(`Groq ${response.status}: ${(await response.text()).slice(0, 300)}`);
    writeFileSync(cachePath, JSON.stringify(await response.json()));
    return true;
  }
}

async function runWords(flags: Map<string, string[]>): Promise<void> {
  const label = flag(flags, "label");
  const cap = Number(flag(flags, "cap", "40"));
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY is not set (run with node --env-file=.env.local)");
  const ledger = loadLedger(label);
  const results = readJson<TakeRecord[]>(join(audioDir(label), "synth.json"));
  const spend = () => {
    if (ledger.groq >= cap) throw new BudgetError(`Groq call cap ${cap} reached`);
    ledger.groq += 1;
    saveLedger(label, ledger);
  };
  let fresh = 0;
  try {
    for (const record of results) {
      if (record.status !== "verified" || !record.file) continue;
      if (await groqTranscribe(record.file, key, spend)) fresh += 1;
    }
  } catch (error) {
    if (!(error instanceof BudgetError)) throw error;
    console.log(`STOPPED: ${error.message}`);
  }
  console.log(`groq calls this run=${fresh} ledger=${ledger.groq}/${cap}`);
}

// ---------------------------------------------------------------- stage 4: alignment

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function numberWords(n: number): string[] {
  if (n < 20) return [ONES[n]];
  if (n < 100) return [TENS[Math.floor(n / 10)], ...(n % 10 ? [ONES[n % 10]] : [])];
  if (n < 1000) return [ONES[Math.floor(n / 100)], "hundred", ...(n % 100 ? numberWords(n % 100) : [])];
  if (n < 1_000_000) return [...numberWords(Math.floor(n / 1000)), "thousand", ...(n % 1000 ? numberWords(n % 1000) : [])];
  return [String(n)];
}

/** Comparable lower-case units of a written word: hyphen parts, digits spoken out, no punctuation. */
function unitsOf(text: string): string[] {
  const out: string[] = [];
  const cleaned = text.replace(/(?<=\d),(?=\d)/g, "");
  for (const part of cleaned.split(/[-‐–—/]+/)) {
    const word = part.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!word) continue;
    if (/^\d+$/.test(word)) out.push(...numberWords(Number(word)));
    else out.push(word);
  }
  return out;
}

function levenshtein(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length];
}

function similarity(a: string, b: string): number {
  if (a === b) return 3;
  const shorter = Math.min(a.length, b.length);
  const longer = Math.max(a.length, b.length);
  if (shorter >= 2 && longer - shorter <= 3 && (a.startsWith(b) || b.startsWith(a))) return 1.5;
  if (shorter >= 3 && 1 - levenshtein(a, b) / longer >= 0.7) return 1.5;
  return -2;
}

interface Unit {
  text: string;
  owner: number;
}

/** Needleman-Wunsch over units; returns matched (scoreUnit, groqUnit) index pairs with positive similarity. */
function alignUnits(a: Unit[], b: Unit[]): [number, number][] {
  const GAP = -1.5;
  const n = a.length;
  const m = b.length;
  const score = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  const back = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i += 1) {
    score[i][0] = i * GAP;
    back[i][0] = 1;
  }
  for (let j = 1; j <= m; j += 1) {
    score[0][j] = j * GAP;
    back[0][j] = 2;
  }
  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const diagonal = score[i - 1][j - 1] + similarity(a[i - 1].text, b[j - 1].text);
      const up = score[i - 1][j] + GAP;
      const left = score[i][j - 1] + GAP;
      if (diagonal >= up && diagonal >= left) {
        score[i][j] = diagonal;
        back[i][j] = 0;
      } else if (up >= left) {
        score[i][j] = up;
        back[i][j] = 1;
      } else {
        score[i][j] = left;
        back[i][j] = 2;
      }
    }
  }
  const pairs: [number, number][] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const step = back[i][j];
    if (i > 0 && j > 0 && step === 0) {
      if (similarity(a[i - 1].text, b[j - 1].text) > 0) pairs.push([i - 1, j - 1]);
      i -= 1;
      j -= 1;
    } else if (i > 0 && (step === 1 || j === 0)) i -= 1;
    else j -= 1;
  }
  return pairs.reverse();
}

export interface WordToken {
  /** Position in the clip's word-token sequence. */
  pos: number;
  group: number;
  /** Index of the token inside the group. */
  index: number;
  text: string;
  /** Aligned Groq word indices (min..max), when aligned. */
  groq?: [number, number];
  start?: number;
  end?: number;
}

export interface ClipAlignment {
  words: WordToken[];
  groqWords: number;
  groqAligned: number;
}

export function alignClip(groups: ScoreGroup[], groupFrom: number, groq: GroqWord[]): ClipAlignment {
  const words: WordToken[] = [];
  for (let g = groupFrom; g < groupFrom + groups.length; g += 1) {
    groups[g - groupFrom].tokens.forEach((token, index) => {
      if (isPunctuationToken(token.text)) return;
      words.push({ pos: words.length, group: g, index, text: token.text });
    });
  }
  const scoreUnits: Unit[] = words.flatMap((w) => unitsOf(w.text).map((text) => ({ text, owner: w.pos })));
  const groqUnits: Unit[] = groq.flatMap((w, i) => unitsOf(w.word).map((text) => ({ text, owner: i })));
  const pairs = alignUnits(scoreUnits, groqUnits);
  const matchedGroq = new Set<number>();
  for (const [si, gi] of pairs) {
    const word = words[scoreUnits[si].owner];
    const groqIndex = groqUnits[gi].owner;
    matchedGroq.add(groqIndex);
    word.groq = word.groq ? [Math.min(word.groq[0], groqIndex), Math.max(word.groq[1], groqIndex)] : [groqIndex, groqIndex];
  }
  for (const word of words) {
    if (!word.groq) continue;
    word.start = Math.min(...Array.from({ length: word.groq[1] - word.groq[0] + 1 }, (_, k) => groq[word.groq![0] + k].start));
    word.end = Math.max(...Array.from({ length: word.groq[1] - word.groq[0] + 1 }, (_, k) => groq[word.groq![0] + k].end));
  }
  return { words, groqWords: groq.length, groqAligned: matchedGroq.size };
}

function syllables(text: string): number {
  const word = bareWord(text).replace(/[^a-z]/g, "");
  if (!word) return 1;
  let count = (word.match(/[aeiouy]+/g) ?? []).length;
  if (count > 1 && /[^aeiouy]e$/.test(word) && !/[^aeiouy]le$/.test(word)) count -= 1;
  return Math.max(1, count);
}

// ---------------------------------------------------------------- stats helpers

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function sd(values: number[]): number {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
}

function quantile(values: number[], q: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function share(num: number, den: number): number | null {
  return den === 0 ? null : num / den;
}

interface Range {
  mean: number | null;
  min: number | null;
  max: number | null;
  perTake: (number | null)[];
}

function acrossTakes(perTake: (number | null)[]): Range {
  const values = perTake.filter((v): v is number => v !== null && Number.isFinite(v));
  if (!values.length) return { mean: null, min: null, max: null, perTake };
  return { mean: mean(values), min: Math.min(...values), max: Math.max(...values), perTake };
}

function fmt(range: Range | null, digits = 2): string {
  if (!range || range.mean === null || range.min === null || range.max === null) return "n/a";
  return `${range.mean.toFixed(digits)} [${range.min.toFixed(digits)}–${range.max.toFixed(digits)}]`;
}

// ---------------------------------------------------------------- stage 4: analysis types

interface PyFeatures {
  clip: { duration_s: number; median_f0_hz: number; voiced_frac: number; threshold_db: number; p95_db: number };
  words: Record<string, { start: number; end: number; active_dur: number; rms_db: number | null; rms_peak_db: number | null; f0_peak_st: number | null; f0_resid_st: number | null; voiced_frac: number }>;
  gaps: { a: number; b: number; silence_s: number; silence_start: number | null; whisper_gap_s: number; min_db: number | null }[];
  groups: { g: number; tail_slope_st: number | null; tail_frames: number; nucleus_to_end_st: number | null; end_f0_st: number | null }[];
}

type PunctClass = "sentence" | "clause" | "none";

interface BoundaryRow {
  take: number;
  request: string;
  paragraph: string;
  kind: "group" | "inside";
  /** The score's pause after the left word's group; "inside" for two words of one line. */
  pause: Pause | "inside";
  group: number;
  tokenIndex: number;
  left: string;
  right: string;
  punct: PunctClass;
  silenceS: number;
  whisperGapS: number;
  voice25: boolean;
  voice15: boolean;
  context: string;
  clip: string;
  thresholdDb: number;
  windowStart: number;
  windowEnd: number;
  silenceStart: number | null;
  /** Whisper's end of the left word and start of the right word. */
  aEnd: number;
  bStart: number;
}

/**
 * Prominence components. f0 = F0 peak above the clip median; f0d = F0 peak above the
 * group's own declination line; rms = mean RMS dB over the word's active frames;
 * rmspk = peak RMS dB; dur = active duration per syllable-count bucket.
 * combinedAll = mean of f0, rms, dur (the three the plan names). kept = mean of the
 * base components that pass the sanity rule (see componentSanity).
 */
type BaseComponent = "f0" | "f0d" | "rms" | "rmspk" | "dur";
type ComponentName = BaseComponent | "combinedAll" | "kept";
const BASE_COMPONENTS: BaseComponent[] = ["f0", "f0d", "rms", "rmspk", "dur"];
const COMPONENTS: ComponentName[] = [...BASE_COMPONENTS, "combinedAll", "kept"];

interface WordProm {
  pos: number;
  text: string;
  content: boolean;
  z: Record<ComponentName, number>;
}

interface GroupRow {
  take: number;
  request: string;
  paragraph: string;
  group: number;
  text: string;
  nucleus: string;
  anchor: string | null;
  lastContent: string | null;
  markedTone: Tone;
  markedPause: Pause;
  punct: PunctClass;
  alignedWords: number;
  /** M2 eligibility: nucleus aligned and at least two aligned candidate words. */
  eligible: boolean;
  chance: number | null;
  /** Mean rank of a random pick among the candidates: (n + 1) / 2. */
  chanceRank: number | null;
  markedIsLastContent: boolean | null;
  top: Record<ComponentName, string | null>;
  topIsFunction: Record<ComponentName, boolean | null>;
  nucleusRank: Record<ComponentName, number | null>;
  nucleusHit: Record<ComponentName, boolean | null>;
  nucleusOrAnchorHit: Record<ComponentName, boolean | null>;
  topIsLastContent: Record<ComponentName, boolean | null>;
  tailSlopeSt: number | null;
  tailClass: "fall" | "level" | "rise" | null;
  nucleusToEndSt: number | null;
  nucleusToEndClass: "fall" | "level" | "rise" | null;
  words: { text: string; z: Record<ComponentName, number> }[];
}

function classify(st: number | null): "fall" | "level" | "rise" | null {
  if (st === null) return null;
  if (st < TONE_FALL_ST) return "fall";
  if (st > TONE_RISE_ST) return "rise";
  return "level";
}

function punctClass(text: string): PunctClass {
  const stripped = text.replace(/[”"’')\]]+$/u, "");
  if (/[.!?…]$/u.test(stripped)) return "sentence";
  if (/[,;:—]$/u.test(stripped)) return "clause";
  return "none";
}

function zscores(values: (number | null)[]): number[] {
  const finite = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (finite.length < 2) return values.map(() => 0);
  const floor = Math.min(...finite);
  const filled = values.map((v) => (v === null || !Number.isFinite(v) ? floor : v));
  const m = mean(filled);
  const s = sd(filled) || 1;
  return filled.map((v) => (v - m) / s);
}

interface ClipData {
  take: number;
  request: ScoreRequest;
  paragraph: ScoreParagraph;
  file: string;
  alignment: ClipAlignment;
  features: PyFeatures;
}

function runFeatures(clip: string, id: string, alignment: ClipAlignment, groups: ScoreGroup[], groupFrom: number): PyFeatures | null {
  const aligned = alignment.words.filter((w) => w.start !== undefined);
  if (!aligned.length) return null;
  const gaps: { a: number; b: number }[] = [];
  for (let i = 0; i + 1 < alignment.words.length; i += 1) {
    const a = alignment.words[i];
    const b = alignment.words[i + 1];
    if (a.groq && b.groq && a.groq[1] + 1 === b.groq[0]) gaps.push({ a: a.pos, b: b.pos });
  }
  const specGroups = groups.map((group, offset) => {
    const g = groupFrom + offset;
    const members = alignment.words.filter((w) => w.group === g && w.start !== undefined);
    const nucleusToken = group.tokens[group.nucleus];
    const nucleusWord = alignment.words.find((w) => w.group === g && w.index === group.nucleus && w.start !== undefined);
    void nucleusToken;
    return { g, words: members.map((w) => w.pos), nucleus: nucleusWord?.pos ?? null };
  }).filter((g) => g.words.length > 0);
  const spec = {
    words: aligned.map((w) => ({ k: w.pos, start: w.start, end: w.end, label: w.text })),
    gaps,
    groups: specGroups,
  };
  mkdirSync(".tmp/v2/work", { recursive: true });
  const specPath = `.tmp/v2/work/${id}.spec.json`;
  const outPath = `.tmp/v2/work/${id}.features.json`;
  const trackPath = `.tmp/v2/work/${id}.track.json`;
  writeJson(specPath, spec);
  const run = spawnSync(FEATURE_PYTHON, [FEATURES_SCRIPT, "analyze", "--audio", clip, "--spec", specPath, "--out", outPath, "--track", trackPath], {
    encoding: "utf8",
  });
  if (run.status !== 0) throw new Error(`prosody_features.py failed for ${clip}: ${run.stderr.slice(0, 400)}`);
  return readJson<PyFeatures>(outPath);
}

interface Analysis {
  boundaries: BoundaryRow[];
  groupRows: GroupRow[];
  alignment: { clips: number; tokens: number; alignedTokens: number; groqWords: number; groqAligned: number; perClip: Record<string, unknown>[] };
  clips: { id: string; take: number; thresholdDb: number; medianF0Hz: number; voicedFrac: number; durationS: number }[];
  /** Clips left out because no Groq word timings exist for them. */
  skipped: string[];
  kept: BaseComponent[];
  sanity: ComponentSanity[];
}

function analyzeAll(scores: ScoresFile, label: string): Analysis {
  const records = readJson<TakeRecord[]>(join(audioDir(label), "synth.json")).filter((r) => r.status === "verified" && r.file);
  const clipsData: ClipData[] = [];
  const skipped: string[] = [];
  const alignmentSummary: Analysis["alignment"] = { clips: 0, tokens: 0, alignedTokens: 0, groqWords: 0, groqAligned: 0, perClip: [] };
  for (const record of records) {
    const paragraph = scores.paragraphs.find((p) => p.requests.some((r) => r.id === record.request));
    const request = paragraph?.requests.find((r) => r.id === record.request);
    if (!paragraph || !request || !record.file) throw new Error(`no request ${record.request} in the scores file`);
    const cache = `${record.file}.groq.json`;
    if (!existsSync(cache)) {
      // The Groq call cap ran out before this clip got word timings: leave it out and say so.
      skipped.push(`${request.id}.t${record.take}`);
      continue;
    }
    const groq = (readJson<GroqResult>(cache).words ?? []);
    const groups = paragraph.groups.slice(request.groupFrom, request.groupTo);
    const alignment = alignClip(groups, request.groupFrom, groq);
    const id = `${label}-${request.id}.t${record.take}`;
    const features = runFeatures(record.file, id, alignment, groups, request.groupFrom);
    alignmentSummary.clips += 1;
    alignmentSummary.tokens += alignment.words.length;
    const alignedTokens = alignment.words.filter((w) => w.start !== undefined).length;
    alignmentSummary.alignedTokens += alignedTokens;
    alignmentSummary.groqWords += alignment.groqWords;
    alignmentSummary.groqAligned += alignment.groqAligned;
    alignmentSummary.perClip.push({
      clip: id,
      tokens: alignment.words.length,
      aligned: alignedTokens,
      groqWords: alignment.groqWords,
      groqAligned: alignment.groqAligned,
      unalignedTokens: alignment.words.filter((w) => w.start === undefined).map((w) => w.text),
    });
    if (!features) continue;
    clipsData.push({ take: record.take, request, paragraph, file: record.file, alignment, features });
  }

  // Duration z-scores per syllable-count bucket, pooled over every clip of the run.
  const bucketOf = (text: string) => Math.min(4, syllables(text));
  const bucketValues = new Map<number, number[]>();
  for (const clip of clipsData) {
    for (const word of clip.alignment.words) {
      const f = clip.features.words[String(word.pos)];
      if (!f) continue;
      const bucket = bucketOf(word.text);
      bucketValues.set(bucket, [...(bucketValues.get(bucket) ?? []), f.active_dur]);
    }
  }
  const bucketStats = new Map<number, { m: number; s: number }>();
  for (const [bucket, values] of bucketValues) bucketStats.set(bucket, { m: mean(values), s: sd(values) || 1 });

  const build = (kept: BaseComponent[]) => {
  const boundaries: BoundaryRow[] = [];
  const groupRows: GroupRow[] = [];
  const clipsOut: Analysis["clips"] = [];
  for (const clip of clipsData) {
    const { alignment, features, request, paragraph } = clip;
    const groups = paragraph.groups;
    const aligned = alignment.words.filter((w) => features.words[String(w.pos)]);
    const zOf = (pick: (f: PyFeatures["words"][string]) => number | null) =>
      zscores(aligned.map((w) => pick(features.words[String(w.pos)])));
    const f0z = zOf((f) => f.f0_peak_st);
    const f0dz = zOf((f) => f.f0_resid_st);
    const rmsz = zOf((f) => f.rms_db);
    const rmspkz = zOf((f) => f.rms_peak_db);
    const prom = new Map<number, WordProm>();
    aligned.forEach((w, i) => {
      const stats = bucketStats.get(bucketOf(w.text)) ?? { m: 0, s: 1 };
      const durz = (features.words[String(w.pos)].active_dur - stats.m) / stats.s;
      const base: Record<BaseComponent, number> = { f0: f0z[i], f0d: f0dz[i], rms: rmsz[i], rmspk: rmspkz[i], dur: durz };
      const combinedAll = (base.f0 + base.rms + base.dur) / 3;
      prom.set(w.pos, {
        pos: w.pos,
        text: w.text,
        content: isContentWord(w.text),
        z: { ...base, combinedAll, kept: kept.length ? mean(kept.map((k) => base[k])) : combinedAll },
      });
    });
    const clipId = `${request.id}.t${clip.take}`;
    clipsOut.push({
      id: clipId,
      take: clip.take,
      thresholdDb: features.clip.threshold_db,
      medianF0Hz: features.clip.median_f0_hz,
      voicedFrac: features.clip.voiced_frac,
      durationS: features.clip.duration_s,
    });

    // M1 rows: adjacent measurable word pairs.
    for (const gap of features.gaps) {
      const a = alignment.words[gap.a];
      const b = alignment.words[gap.b];
      const wa = features.words[String(a.pos)];
      const wb = features.words[String(b.pos)];
      const group = groups[a.group];
      const sameGroup = a.group === b.group;
      const leftToken = group.tokens[a.index].text;
      // A stand-alone dash opening the next group ("answer | — not") is punctuation after the left word.
      const lead = sameGroup ? undefined : groups[b.group].tokens[0]?.text;
      const leftPunct = lead !== undefined && isPunctuationToken(lead) ? leftToken + lead : leftToken;
      const lo = Math.max(0, a.pos - 3);
      const hi = Math.min(alignment.words.length, b.pos + 4);
      const context = alignment.words
        .slice(lo, hi)
        .map((w, i) => (lo + i === b.pos ? `| ${w.text}` : w.text))
        .join(" ");
      boundaries.push({
        take: clip.take,
        request: request.id,
        paragraph: paragraph.id,
        kind: sameGroup ? "inside" : "group",
        pause: sameGroup ? "inside" : group.pause,
        group: a.group,
        tokenIndex: a.index,
        left: leftToken,
        right: b.text,
        punct: punctClass(leftPunct),
        silenceS: gap.silence_s,
        whisperGapS: gap.whisper_gap_s,
        voice25: gap.silence_s >= PAUSE_THRESHOLDS_S[0],
        voice15: gap.silence_s >= PAUSE_THRESHOLDS_S[1],
        context,
        clip: clip.file,
        thresholdDb: features.clip.threshold_db,
        windowStart: (wa.start + wa.end) / 2,
        windowEnd: (wb.start + wb.end) / 2,
        silenceStart: gap.silence_start,
        aEnd: wa.end,
        bStart: wb.start,
      });
    }

    // M2 / M3 rows: groups.
    for (const featureGroup of features.groups) {
      const group = groups[featureGroup.g];
      const words = alignment.words.filter((w) => w.group === featureGroup.g && prom.has(w.pos));
      const nucleusWord = alignment.words.find((w) => w.group === featureGroup.g && w.index === group.nucleus);
      const anchorWord = group.anchor !== undefined ? alignment.words.find((w) => w.group === featureGroup.g && w.index === group.anchor) : undefined;
      const nucleusProm = nucleusWord ? prom.get(nucleusWord.pos) : undefined;
      const candidates = words.map((w) => prom.get(w.pos)!).filter((p) => p.content);
      const candidateSet = new Map<number, WordProm>(candidates.map((p) => [p.pos, p]));
      if (nucleusProm) candidateSet.set(nucleusProm.pos, nucleusProm);
      const pool = [...candidateSet.values()];
      const eligible = Boolean(nucleusProm) && pool.length >= 2;
      const lastContentIndex = findNucleus(group.tokens, 0, group.tokens.length - 1);
      const lastContentWord = alignment.words.find((w) => w.group === featureGroup.g && w.index === lastContentIndex);
      const top = {} as GroupRow["top"];
      const topIsFunction = {} as GroupRow["topIsFunction"];
      const nucleusRank = {} as GroupRow["nucleusRank"];
      const nucleusHit = {} as GroupRow["nucleusHit"];
      const nucleusOrAnchorHit = {} as GroupRow["nucleusOrAnchorHit"];
      const topIsLastContent = {} as GroupRow["topIsLastContent"];
      for (const name of COMPONENTS) {
        if (!eligible || !nucleusProm) {
          top[name] = null;
          topIsFunction[name] = null;
          nucleusRank[name] = null;
          nucleusHit[name] = null;
          nucleusOrAnchorHit[name] = null;
          topIsLastContent[name] = null;
          continue;
        }
        const best = pool.reduce((x, y) => (y.z[name] > x.z[name] ? y : x));
        top[name] = best.text;
        nucleusHit[name] = best.pos === nucleusProm.pos;
        nucleusOrAnchorHit[name] = best.pos === nucleusProm.pos || (anchorWord !== undefined && best.pos === anchorWord.pos);
        nucleusRank[name] = 1 + pool.filter((p) => p.z[name] > nucleusProm.z[name]).length;
        const bestAll = words.map((w) => prom.get(w.pos)!).reduce((x, y) => (y.z[name] > x.z[name] ? y : x));
        topIsFunction[name] = isFunctionWord(bestAll.text);
        topIsLastContent[name] = lastContentWord ? best.pos === lastContentWord.pos : null;
      }
      const lastToken = group.tokens[group.tokens.length - 1].text;
      groupRows.push({
        take: clip.take,
        request: request.id,
        paragraph: paragraph.id,
        group: featureGroup.g,
        text: group.tokens.map((t) => t.text).join(" "),
        nucleus: group.tokens[group.nucleus].text,
        anchor: group.anchor !== undefined ? group.tokens[group.anchor].text : null,
        lastContent: group.tokens[lastContentIndex]?.text ?? null,
        markedTone: group.tone,
        markedPause: group.pause,
        punct: punctClass(lastToken),
        alignedWords: words.length,
        eligible,
        chance: eligible ? 1 / pool.length : null,
        chanceRank: eligible ? (pool.length + 1) / 2 : null,
        markedIsLastContent: eligible ? group.nucleus === lastContentIndex : null,
        top,
        topIsFunction,
        nucleusRank,
        nucleusHit,
        nucleusOrAnchorHit,
        topIsLastContent,
        tailSlopeSt: featureGroup.tail_slope_st,
        tailClass: classify(featureGroup.tail_slope_st),
        nucleusToEndSt: featureGroup.nucleus_to_end_st,
        nucleusToEndClass: classify(featureGroup.nucleus_to_end_st),
        words: words.map((w) => ({ text: w.text, z: prom.get(w.pos)!.z })),
      });
    }
  }
  return { boundaries, groupRows, clipsOut };
  };

  // Pass 1 with no kept set finds which components pass the sanity rule; pass 2 builds `kept` from them.
  const kept = keptComponents(componentSanity(build([]).groupRows));
  const final = build(kept);
  return {
    boundaries: final.boundaries,
    groupRows: final.groupRows,
    alignment: alignmentSummary,
    clips: final.clipsOut,
    skipped,
    kept,
    sanity: componentSanity(final.groupRows),
  };
}

interface ComponentSanity {
  component: BaseComponent;
  topIsFunction: number;
  functionChance: number;
  meanRank: number;
  randomRank: number;
  passes: boolean;
}

/**
 * Detector sanity, per base component, pooled over every eligible group of every take:
 * a component is kept only if the word it ranks first is a function word less often
 * than a random word of the group would be, and the marked nucleus ranks better than
 * a random candidate would. This tests the detector against the language, not against
 * the score's agreement with the voice, which is what is being measured.
 */
function componentSanity(rows: GroupRow[]): ComponentSanity[] {
  const eligible = rows.filter((r) => r.eligible);
  const functionChance = mean(eligible.map((x) => x.words.filter((w) => isFunctionWord(w.text)).length / Math.max(1, x.words.length)));
  const randomRank = mean(eligible.map((x) => x.chanceRank as number));
  return BASE_COMPONENTS.map((component) => {
    const topIsFunction = share(eligible.filter((x) => x.topIsFunction[component]).length, eligible.length) ?? 0;
    const meanRank = mean(eligible.map((x) => x.nucleusRank[component] as number));
    return { component, topIsFunction, functionChance, meanRank, randomRank, passes: topIsFunction < functionChance && meanRank < randomRank };
  });
}

function keptComponents(sanity: ComponentSanity[]): BaseComponent[] {
  return sanity.filter((s) => s.passes).map((s) => s.component);
}

// ---------------------------------------------------------------- stage 4: measures

const MARKED: (Pause | "inside")[] = ["micro", "breath", "beat"];
const isMarked = (pause: Pause | "inside") => MARKED.includes(pause);

function takesOf(rows: { take: number }[]): number[] {
  return [...new Set(rows.map((r) => r.take))].sort((a, b) => a - b);
}

function perTake<T extends { take: number }>(rows: T[], takes: number[], fn: (rows: T[]) => number | null): Range {
  return acrossTakes(takes.map((take) => fn(rows.filter((r) => r.take === take))));
}

function silenceStats(values: number[]) {
  if (!values.length) return null;
  return {
    n: values.length,
    mean: mean(values),
    median: quantile(values, 0.5),
    p90: quantile(values, 0.9),
    max: Math.max(...values),
    over25: values.filter((v) => v >= 0.25).length / values.length,
    over15: values.filter((v) => v >= 0.15).length / values.length,
  };
}

function summarizeM1(rows: BoundaryRow[], takes: number[]) {
  const voice = (row: BoundaryRow, thr: number) => (thr === 0.25 ? row.voice25 : row.voice15);
  const out: Record<string, unknown> = {};
  for (const thr of PAUSE_THRESHOLDS_S) {
    const key = `thr${thr}`;
    const v = (row: BoundaryRow) => voice(row, thr);
    const recallOf = (pred: (r: BoundaryRow) => boolean) => perTake(rows, takes, (r) => {
      const set = r.filter(pred);
      return share(set.filter(v).length, set.length);
    });
    const group = (r: BoundaryRow) => r.kind === "group";
    out[key] = {
      recallMarked: recallOf((r) => group(r) && isMarked(r.pause)),
      recallMicro: recallOf((r) => r.pause === "micro"),
      recallBreath: recallOf((r) => r.pause === "breath"),
      recallBeat: recallOf((r) => r.pause === "beat"),
      recallBreathBeat: recallOf((r) => r.pause === "breath" || r.pause === "beat"),
      recallMarkedWithPunct: recallOf((r) => group(r) && isMarked(r.pause) && r.punct !== "none"),
      recallMarkedNoPunct: recallOf((r) => group(r) && isMarked(r.pause) && r.punct === "none"),
      nonePaused: recallOf((r) => r.pause === "none"),
      precision: perTake(rows, takes, (r) => {
        const pauses = r.filter(v);
        return share(pauses.filter((x) => group(x) && isMarked(x.pause)).length, pauses.length);
      }),
      voicePausesPerTake: perTake(rows, takes, (r) => r.filter(v).length),
      voicePausesAtMarked: perTake(rows, takes, (r) => r.filter((x) => v(x) && group(x) && isMarked(x.pause)).length),
      voicePausesAtNone: perTake(rows, takes, (r) => r.filter((x) => v(x) && x.pause === "none").length),
      voicePausesInside: perTake(rows, takes, (r) => r.filter((x) => v(x) && x.kind === "inside").length),
      insidePairs: perTake(rows, takes, (r) => r.filter((x) => x.kind === "inside").length),
      insideRate: recallOf((r) => r.kind === "inside"),
      accuracy: perTake(rows, takes, (r) =>
        share(r.filter((x) => (group(x) && isMarked(x.pause) ? v(x) : !v(x))).length, r.length),
      ),
    };
  }
  const silence: Record<string, unknown> = {};
  for (const type of ["none", "micro", "breath", "beat", "inside"] as const) {
    const per = takes.map((take) => silenceStats(rows.filter((r) => r.take === take && r.pause === type).map((r) => r.silenceS)));
    silence[type] = {
      n: acrossTakes(per.map((s) => (s ? s.n : null))),
      median: acrossTakes(per.map((s) => (s ? s.median : null))),
      mean: acrossTakes(per.map((s) => (s ? s.mean : null))),
      p90: acrossTakes(per.map((s) => (s ? s.p90 : null))),
      over25: acrossTakes(per.map((s) => (s ? s.over25 : null))),
      over15: acrossTakes(per.map((s) => (s ? s.over15 : null))),
    };
  }
  const counts = takes.map((take) => rows.filter((r) => r.take === take).length);
  return { ...out, silence, measuredPairs: acrossTakes(counts) };
}

function summarizeM2(rows: GroupRow[], takes: number[]) {
  const out: Record<string, unknown> = {};
  const eligible = (r: GroupRow[]) => r.filter((x) => x.eligible);
  out.eligibleGroups = perTake(rows, takes, (r) => eligible(r).length);
  out.allGroups = perTake(rows, takes, (r) => r.length);
  out.chance = perTake(rows, takes, (r) => (eligible(r).length ? mean(eligible(r).map((x) => x.chance as number)) : null));
  out.markedIsLastContent = perTake(rows, takes, (r) => share(eligible(r).filter((x) => x.markedIsLastContent).length, eligible(r).length));
  for (const name of COMPONENTS) {
    out[name] = {
      agreement: perTake(rows, takes, (r) => share(eligible(r).filter((x) => x.nucleusHit[name]).length, eligible(r).length)),
      nucleusOrAnchor: perTake(rows, takes, (r) => share(eligible(r).filter((x) => x.nucleusOrAnchorHit[name]).length, eligible(r).length)),
      meanRank: perTake(rows, takes, (r) => (eligible(r).length ? mean(eligible(r).map((x) => x.nucleusRank[name] as number)) : null)),
      rankAtMost2: perTake(rows, takes, (r) => share(eligible(r).filter((x) => (x.nucleusRank[name] as number) <= 2).length, eligible(r).length)),
      topIsLastContent: perTake(rows, takes, (r) => share(eligible(r).filter((x) => x.topIsLastContent[name]).length, eligible(r).length)),
      topIsFunction: perTake(rows, takes, (r) => share(eligible(r).filter((x) => x.topIsFunction[name]).length, eligible(r).length)),
    };
  }
  // Chance level of the function-word sanity check: a random word of the group is a function word.
  out.functionWordChance = perTake(rows, takes, (r) => {
    const set = eligible(r);
    return set.length ? mean(set.map((x) => x.words.filter((w) => isFunctionWord(w.text)).length / Math.max(1, x.words.length))) : null;
  });
  return out;
}

function summarizeM3(rows: GroupRow[], takes: number[]) {
  const scored = (r: GroupRow) => r.markedTone === "fall" || r.markedTone === "rise" || r.markedTone === "level";
  const out: Record<string, unknown> = {};
  for (const [name, key] of [["tail250", "tailClass"], ["nucleusToEnd", "nucleusToEndClass"]] as const) {
    const measurable = (r: GroupRow) => r[key] !== null;
    const agree = (r: GroupRow) => r[key] === r.markedTone;
    out[name] = {
      measurable: perTake(rows, takes, (r) => share(r.filter(measurable).length, r.length)),
      agreement: perTake(rows, takes, (r) => {
        const set = r.filter((x) => scored(x) && measurable(x));
        return share(set.filter(agree).length, set.length);
      }),
      agreementFall: perTake(rows, takes, (r) => {
        const set = r.filter((x) => x.markedTone === "fall" && measurable(x));
        return share(set.filter(agree).length, set.length);
      }),
      agreementRise: perTake(rows, takes, (r) => {
        const set = r.filter((x) => x.markedTone === "rise" && measurable(x));
        return share(set.filter(agree).length, set.length);
      }),
      agreementLevel: perTake(rows, takes, (r) => {
        const set = r.filter((x) => x.markedTone === "level" && measurable(x));
        return share(set.filter(agree).length, set.length);
      }),
      measuredFall: perTake(rows, takes, (r) => share(r.filter((x) => x[key] === "fall").length, r.filter(measurable).length)),
      measuredLevel: perTake(rows, takes, (r) => share(r.filter((x) => x[key] === "level").length, r.filter(measurable).length)),
      measuredRise: perTake(rows, takes, (r) => share(r.filter((x) => x[key] === "rise").length, r.filter(measurable).length)),
      /** Share of the scored groups carrying the commonest marked tone (how skewed the score is). */
      markedMajorityShare: perTake(rows, takes, (r) => {
        const set = r.filter((x) => scored(x) && measurable(x));
        if (!set.length) return null;
        const counts: Record<string, number> = {};
        for (const x of set) counts[x.markedTone] = (counts[x.markedTone] ?? 0) + 1;
        return Math.max(...Object.values(counts)) / set.length;
      }),
      /** Agreement a score would reach by marking every scored group "fall". */
      alwaysFall: perTake(rows, takes, (r) => {
        const set = r.filter((x) => scored(x) && measurable(x));
        return share(set.filter((x) => x[key] === "fall").length, set.length);
      }),
      confusion: confusion(rows, takes, key),
      byPunct: Object.fromEntries(
        (["sentence", "clause", "none"] as const).map((p) => [
          p,
          perTake(rows, takes, (r) => {
            const set = r.filter((x) => scored(x) && measurable(x) && x.punct === p);
            return share(set.filter(agree).length, set.length);
          }),
        ]),
      ),
    };
  }
  return out;
}

function confusion(rows: GroupRow[], takes: number[], key: "tailClass" | "nucleusToEndClass") {
  const tones: Tone[] = ["fall", "rise", "level", "fall-rise", "rise-fall"];
  const classes = ["fall", "level", "rise"] as const;
  const table: Record<string, Record<string, Range>> = {};
  for (const tone of tones) {
    table[tone] = {};
    for (const cls of classes) {
      table[tone][cls] = perTake(rows, takes, (r) => r.filter((x) => x.markedTone === tone && x[key] === cls).length);
    }
  }
  return table;
}

// ---------------------------------------------------------------- stage 4: take-to-take ceiling

function summarizeCeiling(boundaries: BoundaryRow[], groupRows: GroupRow[], takes: number[]) {
  // Pause: a boundary measured in every take.
  const byBoundary = new Map<string, BoundaryRow[]>();
  for (const row of boundaries) {
    const key = `${row.request}|${row.group}|${row.tokenIndex}|${row.kind}`;
    byBoundary.set(key, [...(byBoundary.get(key) ?? []), row]);
  }
  const full = [...byBoundary.values()].filter((rows) => rows.length === takes.length);
  const pairAgree = (flags: boolean[]) => {
    let agree = 0;
    let pairs = 0;
    for (let i = 0; i < flags.length; i += 1) {
      for (let j = i + 1; j < flags.length; j += 1) {
        pairs += 1;
        if (flags[i] === flags[j]) agree += 1;
      }
    }
    return { agree, pairs };
  };
  const pause: Record<string, unknown> = {};
  for (const thr of PAUSE_THRESHOLDS_S) {
    const key = `thr${thr}`;
    const flagsOf = (rows: BoundaryRow[]) => rows.map((r) => (thr === 0.25 ? r.voice25 : r.voice15));
    let agree = 0;
    let pairs = 0;
    const ceilings: number[] = [];
    let always = 0;
    let never = 0;
    let mixed = 0;
    let scoreAccuracy = 0;
    for (const rows of full) {
      const flags = flagsOf(rows);
      const p = pairAgree(flags);
      agree += p.agree;
      pairs += p.pairs;
      const frac = flags.filter(Boolean).length / flags.length;
      ceilings.push(Math.max(frac, 1 - frac));
      if (frac === 1) always += 1;
      else if (frac === 0) never += 1;
      else mixed += 1;
      const marked = rows[0].kind === "group" && isMarked(rows[0].pause);
      scoreAccuracy += mean(flags.map((f) => (f === marked ? 1 : 0)));
    }
    pause[key] = {
      boundaries: full.length,
      pairAgreement: share(agree, pairs),
      ceilingAccuracy: ceilings.length ? mean(ceilings) : null,
      scoreAccuracyOnSameBoundaries: full.length ? scoreAccuracy / full.length : null,
      pausedInAllTakes: share(always, full.length),
      pausedInNoTake: share(never, full.length),
      mixed: share(mixed, full.length),
    };
  }

  // Peak word: the top word of a group by each prominence component, measured in every take.
  const byGroup = new Map<string, GroupRow[]>();
  for (const row of groupRows) {
    const key = `${row.request}|${row.group}`;
    byGroup.set(key, [...(byGroup.get(key) ?? []), row]);
  }
  const peak: Record<string, unknown> = {};
  for (const name of COMPONENTS) {
    const complete = [...byGroup.values()].filter((rows) => rows.length === takes.length && rows.every((r) => r.eligible));
    let agree = 0;
    let pairs = 0;
    const ceilings: number[] = [];
    let nucleusAccuracy = 0;
    for (const rows of complete) {
      const tops = rows.map((r) => r.top[name]);
      for (let i = 0; i < tops.length; i += 1) {
        for (let j = i + 1; j < tops.length; j += 1) {
          pairs += 1;
          if (tops[i] === tops[j]) agree += 1;
        }
      }
      const counts = new Map<string | null, number>();
      for (const t of tops) counts.set(t, (counts.get(t) ?? 0) + 1);
      ceilings.push(Math.max(...counts.values()) / tops.length);
      nucleusAccuracy += rows.filter((r) => r.nucleusHit[name]).length / rows.length;
    }
    peak[name] = {
      groups: complete.length,
      pairAgreement: share(agree, pairs),
      ceilingAgreement: ceilings.length ? mean(ceilings) : null,
      scoreAgreementOnSameGroups: complete.length ? nucleusAccuracy / complete.length : null,
    };
  }

  // Tone class (last 250 ms).
  const completeTone = [...byGroup.values()].filter((rows) => rows.length === takes.length && rows.every((r) => r.tailClass !== null));
  let agree = 0;
  let pairs = 0;
  const ceilings: number[] = [];
  for (const rows of completeTone) {
    const classes = rows.map((r) => r.tailClass);
    for (let i = 0; i < classes.length; i += 1) {
      for (let j = i + 1; j < classes.length; j += 1) {
        pairs += 1;
        if (classes[i] === classes[j]) agree += 1;
      }
    }
    const counts = new Map<string | null, number>();
    for (const c of classes) counts.set(c, (counts.get(c) ?? 0) + 1);
    ceilings.push(Math.max(...counts.values()) / classes.length);
  }
  const tone = {
    groups: completeTone.length,
    pairAgreement: share(agree, pairs),
    ceilingAgreement: ceilings.length ? mean(ceilings) : null,
  };
  return { pause, peak, tone };
}

// ---------------------------------------------------------------- stage 4: disagreements

interface Disagreement {
  kind: string;
  paragraph: string;
  group: number;
  text: string;
  detail: string;
  takesAgreeing: number;
  magnitude: number;
}

function findDisagreements(boundaries: BoundaryRow[], groupRows: GroupRow[], takes: number[]): Disagreement[] {
  const out: Disagreement[] = [];
  const byBoundary = new Map<string, BoundaryRow[]>();
  for (const row of boundaries) {
    const key = `${row.request}|${row.group}|${row.tokenIndex}|${row.kind}`;
    byBoundary.set(key, [...(byBoundary.get(key) ?? []), row]);
  }
  for (const rows of byBoundary.values()) {
    const first = rows[0];
    const pausedTakes = rows.filter((r) => r.voice25).length;
    const meanSilence = mean(rows.map((r) => r.silenceS));
    if (first.kind === "inside" && pausedTakes >= 2) {
      out.push({
        kind: "voice pause inside a line",
        paragraph: first.paragraph,
        group: first.group,
        text: first.context,
        detail: `silence ${rows.map((r) => r.silenceS.toFixed(2)).join(" / ")} s in takes ${rows.map((r) => r.take).join("/")}; the page draws no boundary here`,
        takesAgreeing: pausedTakes,
        magnitude: meanSilence,
      });
    }
    if (first.kind === "group" && (first.pause === "breath" || first.pause === "beat") && rows.filter((r) => !r.voice15).length >= 2) {
      out.push({
        kind: `marked ${first.pause} without a voice pause`,
        paragraph: first.paragraph,
        group: first.group,
        text: first.context,
        detail: `silence ${rows.map((r) => r.silenceS.toFixed(2)).join(" / ")} s; whisper gap ${rows.map((r) => r.whisperGapS.toFixed(2)).join(" / ")} s`,
        takesAgreeing: rows.filter((r) => !r.voice15).length,
        magnitude: 1 - meanSilence,
      });
    }
    if (first.kind === "group" && first.pause === "none" && pausedTakes >= 2) {
      out.push({
        kind: "voice pause at a boundary marked none",
        paragraph: first.paragraph,
        group: first.group,
        text: first.context,
        detail: `silence ${rows.map((r) => r.silenceS.toFixed(2)).join(" / ")} s`,
        takesAgreeing: pausedTakes,
        magnitude: meanSilence,
      });
    }
  }
  const byGroup = new Map<string, GroupRow[]>();
  for (const row of groupRows) byGroup.set(`${row.request}|${row.group}`, [...(byGroup.get(`${row.request}|${row.group}`) ?? []), row]);
  for (const rows of byGroup.values()) {
    const first = rows[0];
    const tops = rows.filter((r) => r.eligible && r.top.kept);
    const topCounts = new Map<string, number>();
    for (const r of tops) topCounts.set(r.top.kept as string, (topCounts.get(r.top.kept as string) ?? 0) + 1);
    const best = [...topCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] >= 2 && best[0] !== first.nucleus && first.eligible) {
      const rank = mean(tops.map((r) => r.nucleusRank.kept as number));
      out.push({
        kind: "peak on another word than the marked nucleus",
        paragraph: first.paragraph,
        group: first.group,
        text: first.text,
        detail: `marked nucleus "${first.nucleus}" (mean rank ${rank.toFixed(1)}), voice peak "${best[0]}" in ${best[1]} of ${tops.length} takes`,
        takesAgreeing: best[1],
        magnitude: rank,
      });
    }
    const tones = rows.filter((r) => r.tailClass !== null);
    const bad = tones.filter((r) => r.tailClass !== first.markedTone && (first.markedTone === "fall" || first.markedTone === "rise" || first.markedTone === "level"));
    if (tones.length && bad.length >= 2) {
      const slopes = bad.map((r) => r.tailSlopeSt as number);
      out.push({
        kind: `marked ${first.markedTone}, voice ${bad[0].tailClass}`,
        paragraph: first.paragraph,
        group: first.group,
        text: first.text,
        detail: `last 250 ms slope ${tones.map((r) => (r.tailSlopeSt as number).toFixed(1)).join(" / ")} st`,
        takesAgreeing: bad.length,
        magnitude: Math.abs(mean(slopes)),
      });
    }
  }
  void takes;
  return out.sort((a, b) => b.takesAgreeing - a.takesAgreeing || b.magnitude - a.magnitude);
}

// ---------------------------------------------------------------- stage 4: report

function printReport(result: Record<string, unknown>): void {
  const m1 = result.m1 as Record<string, Record<string, Range> & { silence?: never }> & { silence: Record<string, Record<string, Range>>; measuredPairs: Range };
  const log = (line = "") => console.log(line);
  const alignment = result.alignment as Analysis["alignment"];
  log(`ALIGNMENT tokens ${alignment.alignedTokens}/${alignment.tokens} (${((100 * alignment.alignedTokens) / alignment.tokens).toFixed(1)}%), groq words ${alignment.groqAligned}/${alignment.groqWords} (${((100 * alignment.groqAligned) / alignment.groqWords).toFixed(1)}%)`);
  log(`measured adjacent pairs per take: ${fmt(m1.measuredPairs, 0)}`);
  for (const thr of PAUSE_THRESHOLDS_S) {
    const s = m1[`thr${thr}`] as unknown as Record<string, Range>;
    log(`\nM1 voice pause >= ${thr} s`);
    for (const key of ["recallMarked", "recallMicro", "recallBreath", "recallBeat", "recallBreathBeat", "recallMarkedWithPunct", "recallMarkedNoPunct", "nonePaused", "precision", "insideRate", "accuracy"]) log(`  ${key.padEnd(24)} ${fmt(s[key], 3)}`);
    for (const key of ["voicePausesPerTake", "voicePausesAtMarked", "voicePausesAtNone", "voicePausesInside", "insidePairs"]) log(`  ${key.padEnd(24)} ${fmt(s[key], 1)}`);
  }
  log("\nM1 silence by score pause type (s): n | median | mean | p90 | share>=0.25 | share>=0.15");
  for (const [type, s] of Object.entries(m1.silence)) log(`  ${type.padEnd(7)} ${fmt(s.n, 0)} | ${fmt(s.median)} | ${fmt(s.mean)} | ${fmt(s.p90)} | ${fmt(s.over25)} | ${fmt(s.over15)}`);
  const m2 = result.m2 as Record<string, unknown>;
  log(`\nM2 eligible groups per take ${fmt(m2.eligibleGroups as Range, 0)} of ${fmt(m2.allGroups as Range, 0)}; chance ${fmt(m2.chance as Range)}; marked nucleus is the last content word ${fmt(m2.markedIsLastContent as Range)}; function-word chance ${fmt(m2.functionWordChance as Range)}`);
  for (const s of m2.sanity as ComponentSanity[]) {
    log(`  sanity ${s.component.padEnd(6)} top is function ${s.topIsFunction.toFixed(2)} (random ${s.functionChance.toFixed(2)}), marked nucleus mean rank ${s.meanRank.toFixed(2)} (random ${s.randomRank.toFixed(2)}) -> ${s.passes ? "kept" : "dropped"}`);
  }
  for (const name of COMPONENTS) {
    const c = m2[name] as Record<string, Range>;
    log(`  ${name.padEnd(11)} agree ${fmt(c.agreement)} | nucleus-or-anchor ${fmt(c.nucleusOrAnchor)} | mean rank ${fmt(c.meanRank)} | rank<=2 ${fmt(c.rankAtMost2)} | top=last content ${fmt(c.topIsLastContent)} | top is function ${fmt(c.topIsFunction)}`);
  }
  const m3 = result.m3 as Record<string, Record<string, unknown>>;
  for (const [name, s] of Object.entries(m3)) {
    log(`\nM3 ${name}: measurable ${fmt(s.measurable as Range)}; agreement ${fmt(s.agreement as Range)} (marking every group fall would give ${fmt(s.alwaysFall as Range)}; ${fmt(s.markedMajorityShare as Range)} of scored groups are marked with the commonest tone); fall ${fmt(s.agreementFall as Range)} rise ${fmt(s.agreementRise as Range)} level ${fmt(s.agreementLevel as Range)}; measured fall/level/rise ${fmt(s.measuredFall as Range)} / ${fmt(s.measuredLevel as Range)} / ${fmt(s.measuredRise as Range)}`);
    const table = s.confusion as Record<string, Record<string, Range>>;
    for (const [tone, row] of Object.entries(table)) log(`    marked ${tone.padEnd(9)} -> fall ${fmt(row.fall, 1)} level ${fmt(row.level, 1)} rise ${fmt(row.rise, 1)}`);
    const byPunct = s.byPunct as Record<string, Range>;
    log(`    by final punctuation: sentence ${fmt(byPunct.sentence)} clause ${fmt(byPunct.clause)} none ${fmt(byPunct.none)}`);
  }
  log(`\nCEILING ${JSON.stringify(result.ceiling, null, 1)}`);
}

function runAnalyze(flags: Map<string, string[]>): void {
  const scores = readJson<ScoresFile>(flag(flags, "scores"));
  const label = flag(flags, "label");
  const outPath = flag(flags, "out");
  const analysis = analyzeAll(scores, label);
  const takes = takesOf([...analysis.boundaries, ...analysis.groupRows]);
  const result = {
    meta: { scores: flag(flags, "scores"), label, takes, ledger: loadLedger(label), skippedClips: analysis.skipped, keptComponents: analysis.kept, thresholds: { pauseS: PAUSE_THRESHOLDS_S, toneSt: [TONE_FALL_ST, TONE_RISE_ST] } },
    alignment: analysis.alignment,
    clips: analysis.clips,
    m1: summarizeM1(analysis.boundaries, takes),
    m2: { ...summarizeM2(analysis.groupRows, takes), sanity: analysis.sanity },
    m3: summarizeM3(analysis.groupRows, takes),
    ceiling: summarizeCeiling(analysis.boundaries, analysis.groupRows, takes),
    disagreements: findDisagreements(analysis.boundaries, analysis.groupRows, takes),
    rows: { boundaries: analysis.boundaries, groups: analysis.groupRows },
  };
  writeJson(outPath, result);
  printReport(result);
  console.log(`\nwrote ${outPath}`);
}

// ---------------------------------------------------------------- stage 5: ffmpeg silencedetect check

function runCheckSilence(flags: Map<string, string[]>): void {
  const concordance = readJson<{ rows: { boundaries: BoundaryRow[] } }>(flag(flags, "concordance"));
  const rows = concordance.rows.boundaries.filter((r) => r.take === 1);
  const pick = (pred: (r: BoundaryRow) => boolean, count: number) => {
    const chosen: BoundaryRow[] = [];
    const seen = new Set<string>();
    for (const row of rows.filter(pred)) {
      if (seen.has(row.clip) && chosen.length < count - 1) continue;
      seen.add(row.clip);
      chosen.push(row);
      if (chosen.length === count) break;
    }
    return chosen;
  };
  const chosen = [
    ...pick((r) => r.silenceS >= 0.4, 4),
    ...pick((r) => r.silenceS >= 0.15 && r.silenceS < 0.4, 3),
    ...pick((r) => r.silenceS < 0.1, 3),
  ];
  const detected = new Map<string, { start: number; end: number }[]>();
  const silences = (row: BoundaryRow) => {
    const key = `${row.clip}|${row.thresholdDb.toFixed(1)}`;
    if (!detected.has(key)) {
      const run = spawnSync("ffmpeg", ["-hide_banner", "-i", row.clip, "-af", `silencedetect=noise=${row.thresholdDb.toFixed(1)}dB:d=0.04`, "-f", "null", "-"], { encoding: "utf8" });
      const intervals: { start: number; end: number }[] = [];
      let open: number | null = null;
      for (const line of run.stderr.split("\n")) {
        const s = /silence_start: (-?[\d.]+)/.exec(line);
        const e = /silence_end: ([\d.]+)/.exec(line);
        if (s) open = Number(s[1]);
        if (e && open !== null) {
          intervals.push({ start: open, end: Number(e[1]) });
          open = null;
        }
      }
      detected.set(key, intervals);
    }
    return detected.get(key) ?? [];
  };
  console.log("clip | window | mine (s) | whisper gap (s) | ffmpeg longest silence in window (s) | diff");
  const diffs: number[] = [];
  const whisperDiffs: number[] = [];
  const table: Record<string, unknown>[] = [];
  for (const row of chosen) {
    const inside = silences(row)
      .map((i) => ({ start: Math.max(i.start, row.windowStart), end: Math.min(i.end, row.windowEnd) }))
      .filter((i) => i.end > i.start)
      .map((i) => i.end - i.start);
    const ffmpeg = inside.length ? Math.max(...inside) : 0;
    diffs.push(row.silenceS - ffmpeg);
    whisperDiffs.push(row.whisperGapS - ffmpeg);
    const entry = { clip: basename(row.clip), words: `${row.left} | ${row.right}`, window: `${row.windowStart.toFixed(2)}–${row.windowEnd.toFixed(2)}`, mine: Number(row.silenceS.toFixed(3)), whisperGap: Number(row.whisperGapS.toFixed(3)), ffmpeg: Number(ffmpeg.toFixed(3)), diff: Number((row.silenceS - ffmpeg).toFixed(3)) };
    table.push(entry);
    console.log(`${entry.clip} | ${entry.words} | ${entry.window} | ${entry.mine} | ${entry.whisperGap} | ${entry.ffmpeg} | ${entry.diff}`);
  }
  console.log(`mean |mine - ffmpeg| = ${mean(diffs.map(Math.abs)).toFixed(3)} s, max ${Math.max(...diffs.map(Math.abs)).toFixed(3)} s; mean (whisper gap - ffmpeg) = ${mean(whisperDiffs).toFixed(3)} s`);
  writeJson(join(".tmp/v2", `check-silence-${flag(flags, "label")}.json`), { table, meanAbsDiff: mean(diffs.map(Math.abs)), meanWhisperExcess: mean(whisperDiffs) });
}

// ---------------------------------------------------------------- main

async function main(): Promise<void> {
  const { command, flags } = parseArgs(process.argv.slice(2));
  if (command === "scores") {
    const scores = buildScores(flag(flags, "corpus", ".tmp/raw-corpus.json"));
    writeJson(flag(flags, "out"), scores);
    const requests = scores.paragraphs.flatMap((p) => p.requests);
    console.log(`paragraphs=${scores.paragraphs.length} requests=${requests.length}`);
    for (const request of requests) console.log(`${request.id}: «${request.text}» pause=${request.pause} groups=${request.groupFrom}..${request.groupTo}`);
  } else if (command === "synth") await runSynth(flags);
  else if (command === "words") await runWords(flags);
  else if (command === "analyze") runAnalyze(flags);
  else if (command === "check-silence") runCheckSilence(flags);
  else throw new Error("usage: eval-concordance.ts scores|synth|words|analyze|check-silence (see the header)");
}

// Other scripts import the alignment from this file; only a direct run starts the CLI.
if (/eval-concordance\.[cm]?[jt]s$/.test(process.argv[1] ?? "")) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
