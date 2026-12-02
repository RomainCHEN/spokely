/**
 * Hard-case evaluation for the annotator (measure M4, docs/plans/annotation-v2.md).
 *
 *   node --env-file=.env.local --import tsx scripts/eval-hardcases.ts --check
 *   node --env-file=.env.local --import tsx scripts/eval-hardcases.ts --run
 *   node --env-file=.env.local --import tsx scripts/eval-hardcases.ts --report
 *
 * --check   validate scripts/hardcases.ts and print the batch plan. No network.
 * --run     real DeepSeek calls through annotateScript; writes .tmp/v2/hardcases-baseline.json
 *           after every run. Resumes: runs already in the file are skipped.
 * --report  score the saved outputs and write .tmp/v2/hardcases-report.md (and the holdout
 *           failure list to .tmp/v2/hardcases-holdout-failures.md). No network.
 *
 * Budget: one fetch to /chat/completions is one provider call. Context, annotation, review and
 * retry calls all count. The wrapper refuses the call after CAP, and a run that hit the refusal
 * is marked so its numbers are not trusted.
 *
 * Cases are packed two per paragraph (one annotation chunk) and batched per preset, because one
 * annotateScript run per case costs at least two calls (context + annotation).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { annotateScript } from "../src/lib/score/annotate";
import { bareWord, isWeakable } from "../src/lib/score/lexicon";
import { normalizePlan } from "../src/lib/score/normalize";
import { parseRawPlan, type RawGroup } from "../src/lib/score/schema";
import { tokenizeScript } from "../src/lib/score/tokenize";
import type { ParagraphScore, ScoreGroup, Tone } from "../src/lib/score/types";
import { CATEGORIES, HARD_CASES, SPLIT_POLICY, type Category, type HardCase, type Split } from "./hardcases";

const OUT_DIR = ".tmp/v2";
const BASELINE_PATH = `${OUT_DIR}/hardcases-baseline.json`;
const ARGS = process.argv.slice(2);

function flagValue(name: string): string | undefined {
  const at = ARGS.indexOf(name);
  return at >= 0 ? ARGS[at + 1] : undefined;
}

/** --dev-only: run and score the dev split only. The holdout is never run, scored or written. */
const DEV_ONLY = ARGS.includes("--dev-only");
const CAP = Number(flagValue("--cap") ?? 70);
const JSON_PATH = flagValue("--file") ?? BASELINE_PATH;
const REPORT_PATH = flagValue("--report-file") ?? `${OUT_DIR}/hardcases-report.md`;
const HOLDOUT_PATH = `${OUT_DIR}/hardcases-holdout-failures.md`;
const VARIANCE_REPEATS = 3;

// ---------------------------------------------------------------- cases

function expandCases(): HardCase[] {
  const byId = new Map(HARD_CASES.map((c) => [c.id, c]));
  return HARD_CASES.map((c) => {
    if (!c.twinOf) return c;
    const base = byId.get(c.twinOf);
    if (!base) throw new Error(`twin ${c.id}: unknown base ${c.twinOf}`);
    return { ...base, id: c.id, preset: c.preset, twinOf: c.twinOf, variance: undefined };
  });
}

const CASES = expandCases();
const CASE_BY_ID = new Map(CASES.map((c) => [c.id, c]));

function caseTokens(c: HardCase): string[] {
  return c.text.split(/\s+/).filter(Boolean);
}

function parseRef(ref: string): { word: string; nth: number } {
  const match = /^(.*?)(?:#(\d+))?$/.exec(ref);
  if (!match) throw new Error(`bad ref ${ref}`);
  return { word: match[1].toLowerCase(), nth: match[2] ? Number(match[2]) : 1 };
}

function resolveRef(tokens: string[], ref: string): number {
  const { word, nth } = parseRef(ref);
  let seen = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    if (bareWord(tokens[i]) === word) {
      seen += 1;
      if (seen === nth) return i;
    }
  }
  throw new Error(`ref "${ref}" not found in: ${tokens.join(" ")}`);
}

type Kind = "noBreak" | "nucleus" | "notNucleus" | "tone";
type Strength = "hard" | "preferred";

interface Expectation {
  kind: Kind;
  strength: Strength;
  label: string;
  basis: string;
  /** Case-local token indexes. */
  a?: number;
  group?: number;
  words?: number[];
  oneOf?: Tone[];
  /** The tone is about a list item; only applicable when that item ends its group. */
  onItem?: boolean;
}

function resolveExpectations(c: HardCase): Expectation[] {
  const tokens = caseTokens(c);
  const out: Expectation[] = [];
  for (const e of c.noBreak ?? []) {
    const a = resolveRef(tokens, e.pair[0]);
    const b = resolveRef(tokens, e.pair[1]);
    if (b !== a + 1) throw new Error(`${c.id}: ${e.pair.join(" | ")} are not adjacent`);
    out.push({ kind: "noBreak", strength: "hard", label: `${tokens[a]} | ${tokens[b]}`, basis: e.basis, a });
  }
  for (const e of c.nucleus ?? []) {
    const words = (Array.isArray(e.word) ? e.word : [e.word]).map((w) => resolveRef(tokens, w));
    out.push({
      kind: "nucleus",
      strength: "hard",
      label: `group with "${e.group}" carries ${(Array.isArray(e.word) ? e.word : [e.word]).join(" or ")}`,
      basis: e.basis,
      group: resolveRef(tokens, e.group),
      words,
    });
  }
  for (const e of c.notNucleus ?? []) {
    out.push({
      kind: "notNucleus",
      strength: "hard",
      label: `group with "${e.group}" must not carry ${e.words.join(" or ")}`,
      basis: e.basis,
      group: resolveRef(tokens, e.group),
      words: e.words.map((w) => resolveRef(tokens, w)),
    });
  }
  for (const e of c.tone ?? []) {
    out.push({
      kind: "tone",
      strength: e.strength,
      label: `${e.onItem ? `item "${e.group}"` : `group with "${e.group}"`} tone in {${e.oneOf.join(", ")}}`,
      basis: e.basis,
      onItem: e.onItem,
      group: resolveRef(tokens, e.group),
      oneOf: e.oneOf,
    });
  }
  return out;
}

function validateCases(): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const real = CASES.filter((c) => !c.twinOf);
  for (const c of CASES) {
    if (ids.has(c.id)) problems.push(`duplicate id ${c.id}`);
    ids.add(c.id);
    if (!c.text.trim()) problems.push(`${c.id}: empty text`);
    if (c.openItem && c.split !== "dev") problems.push(`${c.id}: openItem must be dev`);
    try {
      const exps = resolveExpectations(c);
      for (const e of exps) if (!e.basis.trim()) problems.push(`${c.id}: expectation without basis`);
      if (!c.twinOf && !exps.length) problems.push(`${c.id}: no expectations`);
    } catch (error) {
      problems.push(`${c.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (c.text.split(/\s+/).length > 40) problems.push(`${c.id}: longer than 40 tokens`);
  }
  for (const category of CATEGORIES) {
    const inCategory = real.filter((c) => c.category === category);
    if (inCategory.length < 3) problems.push(`category ${category} has ${inCategory.length} cases`);
  }
  const variance = real.filter((c) => c.variance);
  if (variance.length !== 6) problems.push(`variance set has ${variance.length} cases, expected 6`);
  if (variance.some((c) => c.split !== "dev")) problems.push("variance cases must be dev");
  return problems;
}

// ---------------------------------------------------------------- batches

interface Batch {
  id: string;
  preset: string;
  variance: boolean;
  /** Case ids per paragraph (two per paragraph). */
  paragraphs: string[][];
  script: string;
  caseIds: string[];
}

function buildBatches(): Batch[] {
  const keyOf = (c: HardCase) => (c.twinOf ? "clear-twins" : c.variance ? "natural-var" : c.preset);
  const order = ["natural-var", "natural", "clear", "executive", "story", "clear-twins"];
  const groups = new Map<string, HardCase[]>();
  for (const c of CASES) {
    if (DEV_ONLY && (c.split !== "dev" || c.twinOf)) continue;
    const key = keyOf(c);
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  const batches: Batch[] = [];
  for (const id of order) {
    const list = groups.get(id);
    if (!list) continue;
    list.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || a.id.localeCompare(b.id));
    const half = Math.ceil(list.length / 2);
    const paragraphs: string[][] = [];
    for (let k = 0; k < half; k += 1) {
      const pair = [list[k], list[k + half]].filter(Boolean).map((c) => c.id);
      paragraphs.push(pair);
    }
    const script = paragraphs.map((p) => p.map((cid) => CASE_BY_ID.get(cid)!.text).join(" ")).join("\n\n");
    batches.push({
      id,
      preset: list[0].preset,
      variance: id === "natural-var",
      paragraphs,
      script,
      caseIds: paragraphs.flat(),
    });
  }
  return batches;
}

// ---------------------------------------------------------------- run records

type CallKind = "context" | "annotate" | "annotate-retry" | "review";

interface CallRecord {
  seq: number;
  kind: CallKind;
  status: number;
  ms: number;
  user: string;
  response: string;
  usage?: unknown;
}

interface RunRecord {
  runId: string;
  batchId: string;
  repeat: number;
  preset: string;
  script: string;
  cases: { id: string; start: number; count: number }[];
  paragraphs: ParagraphScore[];
  fallbacks: number;
  elapsedMs: number;
  calls: CallRecord[];
  refused: boolean;
  skipped?: string;
  error?: string;
}

interface Baseline {
  meta: { startedAt: string; model: string; cap: number; accent: string; note: string };
  runs: RunRecord[];
}

function loadBaseline(): Baseline | null {
  if (!existsSync(JSON_PATH)) return null;
  return JSON.parse(readFileSync(JSON_PATH, "utf8")) as Baseline;
}

function saveBaseline(baseline: Baseline) {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(JSON_PATH, JSON.stringify(baseline, null, 1));
}

function callsUsed(baseline: Baseline): number {
  return baseline.runs.reduce((sum, run) => sum + run.calls.length, 0);
}

// ---------------------------------------------------------------- instrumented fetch

let used = 0;
let currentCalls: CallRecord[] | null = null;
let refusedNow = false;

function installFetchCounter() {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.includes("/chat/completions")) return realFetch(input, init);
    if (used >= CAP) {
      refusedNow = true;
      throw new Error(`hard-case budget of ${CAP} provider calls exhausted`);
    }
    used += 1;
    const body = JSON.parse(String(init?.body)) as { messages: { role: string; content: string }[] };
    const system = body.messages[0].content;
    const user = body.messages[1].content;
    const kind: CallKind = system.includes("context reader")
      ? "context"
      : system.includes("review pass")
        ? "review"
        : user.includes("Return only the JSON object. Do not wrap")
          ? "annotate-retry"
          : "annotate";
    const record: CallRecord = { seq: used, kind, status: 0, ms: 0, user, response: "" };
    currentCalls?.push(record);
    const started = Date.now();
    try {
      const response = await realFetch(input, init);
      record.ms = Date.now() - started;
      record.status = response.status;
      const text = await response.clone().text();
      try {
        const parsed = JSON.parse(text) as { choices?: { message?: { content?: string } }[]; usage?: unknown };
        record.response = parsed.choices?.[0]?.message?.content ?? text.slice(0, 300);
        record.usage = parsed.usage;
      } catch {
        record.response = text.slice(0, 300);
      }
      return response;
    } catch (error) {
      record.ms = Date.now() - started;
      record.response = `fetch failed: ${error instanceof Error ? error.message : String(error)}`;
      throw error;
    }
  };
}

async function runBatch(batch: Batch, repeat: number): Promise<RunRecord> {
  const runId = `${batch.id}#${repeat}`;
  const cases: RunRecord["cases"] = [];
  let cursor = 0;
  for (const cid of batch.caseIds) {
    const count = caseTokens(CASE_BY_ID.get(cid)!).length;
    cases.push({ id: cid, start: cursor, count });
    cursor += count;
  }
  const record: RunRecord = {
    runId,
    batchId: batch.id,
    repeat,
    preset: batch.preset,
    script: batch.script,
    cases,
    paragraphs: [],
    fallbacks: 0,
    elapsedMs: 0,
    calls: [],
    refused: false,
  };
  const chunks = tokenizeScript(batch.script).chunks.length;
  if (CAP - used < chunks + 3) {
    record.skipped = `only ${CAP - used} calls left for ${chunks} chunks`;
    return record;
  }
  currentCalls = record.calls;
  refusedNow = false;
  const started = Date.now();
  try {
    for await (const event of annotateScript({ script: batch.script, preset: batch.preset, accent: "us" })) {
      if (event.type === "paragraph") {
        record.paragraphs.push({
          index: event.index,
          paragraph: event.paragraph,
          text: event.text,
          groups: event.groups,
          source: event.source,
          warning: event.warning,
        });
      } else if (event.type === "done") {
        record.fallbacks = event.fallbacks;
      } else if (event.type === "error") {
        record.error = event.message;
      }
    }
  } catch (error) {
    record.error = error instanceof Error ? error.message : String(error);
  }
  record.elapsedMs = Date.now() - started;
  record.refused = refusedNow;
  currentCalls = null;
  return record;
}

async function runAll() {
  const problems = validateCases();
  if (problems.length) throw new Error(`invalid cases:\n${problems.join("\n")}`);
  if (DEV_ONLY && JSON_PATH === BASELINE_PATH) throw new Error("--dev-only needs --file <new json>; the baseline file is never extended");
  const existing = loadBaseline();
  const baseline: Baseline = existing ?? {
    meta: {
      startedAt: new Date().toISOString(),
      model: process.env.ANNOTATION_MODEL || "deepseek-flash",
      cap: CAP,
      accent: "us",
      note: "Cases are packed two per paragraph and batched per preset (see scripts/eval-hardcases.ts).",
    },
    runs: [],
  };
  used = callsUsed(baseline);
  installFetchCounter();
  const batches = buildBatches();
  const byId = new Map(batches.map((b) => [b.id, b]));
  const plan: [string, number][] = [["natural-var", 0]];
  if (!DEV_ONLY) for (let r = 1; r <= VARIANCE_REPEATS; r += 1) plan.push(["natural-var", r]);
  for (const id of DEV_ONLY ? ["natural", "clear", "executive", "story"] : ["natural", "clear", "executive", "story", "clear-twins"]) plan.push([id, 0]);
  for (const [id, repeat] of plan) {
    const runId = `${id}#${repeat}`;
    if (baseline.runs.some((r) => r.runId === runId && !r.skipped && !r.refused && !r.error)) {
      console.log("skip (done)", runId);
      continue;
    }
    baseline.runs = baseline.runs.filter((r) => r.runId !== runId);
    const batch = byId.get(id);
    if (!batch) continue;
    const before = used;
    const run = await runBatch(batch, repeat);
    baseline.runs.push(run);
    saveBaseline(baseline);
    const fallbacks = run.paragraphs.filter((p) => p.source === "fallback").length;
    console.log(
      `${runId}: ${run.skipped ? `SKIPPED (${run.skipped})` : `${used - before} calls, ${run.paragraphs.length} chunks, ${fallbacks} fallback, ${run.elapsedMs} ms`}${run.error ? ` ERROR ${run.error}` : ""}${run.refused ? " BUDGET-REFUSED" : ""} | total ${used}/${CAP}`,
    );
  }
  console.log(`done: ${used} provider calls`);
}

// ---------------------------------------------------------------- scoring

interface FlatGroup {
  start: number;
  end: number;
  group: ScoreGroup;
  chunk: number;
  source: "ai" | "fallback";
}

interface Flat {
  tokens: string[];
  groups: FlatGroup[];
  groupAt: number[];
  chunkStart: number[];
}

function flatten(run: RunRecord): Flat {
  const paragraphs = [...run.paragraphs].sort((a, b) => a.index - b.index);
  const tokens: string[] = [];
  const groups: FlatGroup[] = [];
  const groupAt: number[] = [];
  const chunkStart: number[] = [];
  paragraphs.forEach((paragraph, chunk) => {
    chunkStart.push(tokens.length);
    for (const group of paragraph.groups) {
      const start = tokens.length;
      for (const token of group.tokens) {
        tokens.push(token.text);
        groupAt.push(groups.length);
      }
      groups.push({ start, end: tokens.length - 1, group, chunk, source: paragraph.source });
    }
  });
  return { tokens, groups, groupAt, chunkStart };
}

interface ExpResult {
  caseId: string;
  kind: Kind;
  strength: Strength;
  pass: boolean;
  label: string;
  basis: string;
  detail: string;
  /** Run-level token indexes for the diagnosis. */
  at: { a?: number; group?: number; words?: number[] };
}

interface CaseResult {
  caseId: string;
  category: Category;
  split: Split;
  preset: string;
  runId: string;
  twinOf?: string;
  openItem?: boolean;
  contentOk: boolean;
  fallback: boolean;
  results: ExpResult[];
  grouping: string;
  groupCount: number;
  produced: string[][];
}

function describeGroup(fg: FlatGroup): string {
  const parts = fg.group.tokens.map((token, i) => {
    if (i === fg.group.nucleus) return `**${token.text}**`;
    if (i === fg.group.anchor) return `^${token.text}`;
    return token.text;
  });
  return `[${parts.join(" ")}] ${fg.group.tone}/${fg.group.pause}`;
}

function evaluateCase(run: RunRecord, flat: Flat, c: HardCase): CaseResult {
  const entry = run.cases.find((x) => x.id === c.id);
  if (!entry) throw new Error(`${c.id} not in run ${run.runId}`);
  const tokens = caseTokens(c);
  const slice = flat.tokens.slice(entry.start, entry.start + entry.count);
  const contentOk = slice.length === tokens.length && slice.every((t, i) => t === tokens[i]);
  const spanGroups: number[] = [];
  for (let i = entry.start; i < entry.start + entry.count; i += 1) {
    const g = flat.groupAt[i];
    if (g !== undefined && spanGroups[spanGroups.length - 1] !== g) spanGroups.push(g);
  }
  const fallback = spanGroups.some((g) => flat.groups[g].source === "fallback");
  const results: ExpResult[] = [];
  if (contentOk) {
    for (const e of resolveExpectations(c)) {
      const base = { caseId: c.id, kind: e.kind, strength: e.strength, label: e.label, basis: e.basis };
      if (e.kind === "noBreak") {
        const i = entry.start + (e.a as number);
        const broke = flat.groups[flat.groupAt[i]].end === i;
        results.push({ ...base, pass: !broke, detail: broke ? "boundary between the two words" : "kept together", at: { a: i } });
      } else {
        const gi = entry.start + (e.group as number);
        const fg = flat.groups[flat.groupAt[gi]];
        const nucleusAt = fg.start + fg.group.nucleus;
        const nucleusWord = flat.tokens[nucleusAt];
        const words = (e.words ?? []).map((w) => entry.start + w);
        const at = { group: gi, words };
        if (e.kind === "nucleus") {
          const pass = words.includes(nucleusAt);
          results.push({ ...base, pass, detail: `nucleus on "${nucleusWord}"`, at });
        } else if (e.kind === "notNucleus") {
          const pass = !words.includes(nucleusAt);
          results.push({ ...base, pass, detail: `nucleus on "${nucleusWord}"`, at });
        } else if (e.onItem && fg.end !== gi) {
          // A group's tone is its final boundary; an item inside a group has none to judge.
          continue;
        } else {
          const pass = (e.oneOf ?? []).includes(fg.group.tone);
          results.push({ ...base, pass, detail: `tone ${fg.group.tone}`, at });
        }
      }
    }
  }
  const grouping = spanGroups.map((g) => describeGroup(flat.groups[g])).join("  ");
  const produced = spanGroups.map((g) => flat.groups[g].group.tokens.map((t) => t.text));
  return {
    caseId: c.id,
    category: c.category,
    split: c.split,
    preset: run.preset,
    runId: run.runId,
    twinOf: c.twinOf,
    openItem: c.openItem,
    contentOk,
    fallback,
    results,
    grouping,
    groupCount: spanGroups.length,
    produced,
  };
}

function scoreRun(run: RunRecord): CaseResult[] {
  const flat = flatten(run);
  return run.cases.map((entry) => evaluateCase(run, flat, CASE_BY_ID.get(entry.id)!));
}

interface Tally {
  cases: number;
  contentOk: number;
  fallbackCases: number;
  nbN: number;
  nbViol: number;
  nucN: number;
  nucPass: number;
  notN: number;
  notViol: number;
  toneHardN: number;
  toneHardPass: number;
  tonePrefN: number;
  tonePrefPass: number;
}

function tally(results: CaseResult[]): Tally {
  const t: Tally = {
    cases: results.length,
    contentOk: 0,
    fallbackCases: 0,
    nbN: 0,
    nbViol: 0,
    nucN: 0,
    nucPass: 0,
    notN: 0,
    notViol: 0,
    toneHardN: 0,
    toneHardPass: 0,
    tonePrefN: 0,
    tonePrefPass: 0,
  };
  for (const r of results) {
    if (r.contentOk) t.contentOk += 1;
    if (r.fallback) t.fallbackCases += 1;
    for (const e of r.results) {
      if (e.kind === "noBreak") {
        t.nbN += 1;
        if (!e.pass) t.nbViol += 1;
      } else if (e.kind === "nucleus") {
        t.nucN += 1;
        if (e.pass) t.nucPass += 1;
      } else if (e.kind === "notNucleus") {
        t.notN += 1;
        if (!e.pass) t.notViol += 1;
      } else if (e.strength === "hard") {
        t.toneHardN += 1;
        if (e.pass) t.toneHardPass += 1;
      } else {
        t.tonePrefN += 1;
        if (e.pass) t.tonePrefPass += 1;
      }
    }
  }
  return t;
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
const frac = (a: number, b: number) => (b ? `${a}/${b}` : "–");

function tallyRow(label: string, t: Tally): string {
  return `| ${label} | ${t.cases} | ${frac(t.nbViol, t.nbN)} (${pct(t.nbViol, t.nbN)}) | ${frac(t.nucPass, t.nucN)} (${pct(t.nucPass, t.nucN)}) | ${frac(t.notViol, t.notN)} | ${frac(t.toneHardPass, t.toneHardN)} | ${frac(t.tonePrefPass, t.tonePrefN)} | ${t.fallbackCases} | ${t.contentOk}/${t.cases} |`;
}

const TABLE_HEAD =
  "| Category | Cases | noBreak violations | Nucleus pass | notNucleus violations | Tone hard pass (lists) | Tone preferred agreement | Fallback cases | Content exact |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|";

function categoryTable(results: CaseResult[]): string {
  const rows = CATEGORIES.map((category) => {
    const subset = results.filter((r) => r.category === category);
    return subset.length ? tallyRow(category, tally(subset)) : null;
  }).filter((row): row is string => row !== null);
  return [TABLE_HEAD, ...rows, tallyRow("**all**", tally(results))].join("\n");
}

// ---------------------------------------------------------------- diagnosis (raw model plan vs normalizer vs review)

interface ChunkInfo {
  start: number;
  tokens: string[];
  raw?: RawGroup[];
  norm?: ScoreGroup[];
  reviewed: boolean;
}

function promptTokens(user: string): string[] | null {
  const match = /TOKENS[^\n]*\(\d+[^\n]*:\n([^\n]*)\n/.exec(user);
  if (!match) return null;
  return match[1].split(/ {2}(?=\d+:)/).map((part) => part.replace(/^\d+:/, ""));
}

function chunkInfos(run: RunRecord, flat: Flat): ChunkInfo[] {
  const paragraphs = [...run.paragraphs].sort((a, b) => a.index - b.index);
  return paragraphs.map((paragraph, chunk) => {
    const tokens = paragraph.text.split(" ");
    const relevant = run.calls.filter((call) => {
      if (call.kind === "context") return false;
      const parsed = promptTokens(call.user);
      return parsed !== null && parsed.join(" ") === paragraph.text;
    });
    let raw: RawGroup[] | undefined;
    for (const call of relevant) {
      if (call.kind === "review") continue;
      try {
        raw = parseRawPlan(call.response).groups;
        break;
      } catch {
        continue;
      }
    }
    const norm = raw ? normalizePlan(raw, tokens, { fuse: run.preset !== "clear" }).groups : undefined;
    return {
      start: flat.chunkStart[chunk],
      tokens,
      raw,
      norm,
      reviewed: relevant.some((call) => call.kind === "review"),
    };
  });
}

function rawEnds(raw: RawGroup[], n: number): Set<number> {
  return new Set(raw.map((g) => Math.min(n - 1, Math.max(0, Math.round(Math.max(g.start, g.end))))));
}

function rawNucleusAt(raw: RawGroup[], idx: number): number | undefined {
  const sorted = [...raw].sort((a, b) => a.start - b.start);
  const g = sorted.find((x) => Math.round(Math.min(x.start, x.end)) <= idx && idx <= Math.round(Math.max(x.start, x.end)));
  return g && typeof g.nucleus === "number" ? Math.round(g.nucleus) : undefined;
}

function groupEnds(groups: ScoreGroup[]): Set<number> {
  const ends = new Set<number>();
  let cursor = 0;
  for (const g of groups) {
    cursor += g.tokens.length;
    ends.add(cursor - 1);
  }
  return ends;
}

function groupNucleusAt(groups: ScoreGroup[], idx: number): number | undefined {
  let cursor = 0;
  for (const g of groups) {
    if (idx >= cursor && idx < cursor + g.tokens.length) return cursor + g.nucleus;
    cursor += g.tokens.length;
  }
  return undefined;
}

type Stage = "raw" | "norm" | "final";
type Origin = "model" | "normalizer" | "review" | "fallback" | "unknown";

interface Diagnosis {
  raw?: boolean;
  norm?: boolean;
  final: boolean;
  origin?: Origin;
}

function diagnoseExpectation(run: RunRecord, flat: Flat, infos: ChunkInfo[], e: ExpResult): Diagnosis {
  const anchor = e.at.a ?? e.at.group;
  if (anchor === undefined) return { final: e.pass };
  const chunk = flat.groups[flat.groupAt[anchor]].chunk;
  const info = infos[chunk];
  const local = anchor - info.start;
  const n = info.tokens.length;
  if (flat.groups[flat.groupAt[anchor]].source === "fallback") return { final: e.pass, origin: e.pass ? undefined : "fallback" };
  if (!info.raw || !info.norm) return { final: e.pass, origin: e.pass ? undefined : "unknown" };
  const words = (e.at.words ?? []).map((w) => w - info.start);
  let raw: boolean;
  let norm: boolean;
  if (e.kind === "noBreak") {
    raw = !rawEnds(info.raw, n).has(local);
    norm = !groupEnds(info.norm).has(local);
  } else if (e.kind === "nucleus") {
    const rn = rawNucleusAt(info.raw, local);
    raw = rn !== undefined && words.includes(rn);
    const nn = groupNucleusAt(info.norm, local);
    norm = nn !== undefined && words.includes(nn);
  } else if (e.kind === "notNucleus") {
    const rn = rawNucleusAt(info.raw, local);
    raw = rn === undefined || !words.includes(rn);
    const nn = groupNucleusAt(info.norm, local);
    norm = nn === undefined || !words.includes(nn);
  } else {
    return { final: e.pass };
  }
  let origin: Origin | undefined;
  if (!e.pass) {
    if (!raw) origin = "model";
    else if (!norm) origin = "normalizer";
    else origin = "review";
  }
  return { raw, norm, final: e.pass, origin };
}

// ---------------------------------------------------------------- report

function mainRuns(baseline: Baseline): RunRecord[] {
  return baseline.runs.filter((r) => r.repeat === 0 && !r.skipped && r.batchId !== "clear-twins");
}

function failureBlocks(results: CaseResult[], run: (id: string) => RunRecord, baseline: Baseline): string {
  const blocks: string[] = [];
  for (const r of results) {
    const failed = r.results.filter((e) => !e.pass);
    if (!failed.length && r.contentOk) continue;
    const c = CASE_BY_ID.get(r.caseId)!;
    const rec = run(r.runId);
    const flat = flatten(rec);
    const infos = chunkInfos(rec, flat);
    const lines = [
      `**${r.caseId}** (${r.category}, ${r.preset}${r.openItem ? ", open review item" : ""}${r.fallback ? ", FALLBACK" : ""})`,
      "",
      `- Text: ${c.text}`,
      `- Produced: ${r.contentOk ? r.grouping : "CONTENT CHANGED"}`,
    ];
    for (const e of failed) {
      const d = diagnoseExpectation(rec, flat, infos, e);
      const hard = e.kind === "tone" && e.strength === "preferred" ? "preferred tone" : e.kind;
      lines.push(`- ${hard}: ${e.label}: ${e.detail}. Origin: ${d.origin ?? "n/a"}.`);
    }
    blocks.push(lines.join("\n"));
  }
  void baseline;
  return blocks.join("\n\n");
}

function runAccounting(baseline: Baseline): string {
  const rows = baseline.runs.map((run) => {
    const count = (kind: CallKind) => run.calls.filter((c) => c.kind === kind).length;
    const chunks = run.paragraphs.length;
    const fallbacks = run.paragraphs.filter((p) => p.source === "fallback").length;
    return `| ${run.runId} | ${run.preset} | ${run.cases.length} | ${chunks} | ${count("context")} | ${count("annotate")} | ${count("annotate-retry")} | ${count("review")} | ${run.calls.length} | ${fallbacks} | ${(run.elapsedMs / 1000).toFixed(1)} | ${[run.skipped ? `skipped: ${run.skipped}` : "", run.refused ? "budget refused" : "", run.error ? `error: ${run.error}` : ""].filter(Boolean).join("; ")} |`;
  });
  const total = baseline.runs.reduce((s, r) => s + r.calls.length, 0);
  const kinds = (kind: CallKind) => baseline.runs.reduce((s, r) => s + r.calls.filter((c) => c.kind === kind).length, 0);
  return [
    "| Run | Preset | Cases | Chunks | Context | Annotate | Parse retry | Review | Calls | Fallback chunks | Seconds | Note |",
    "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|",
    ...rows,
    `| **total** | | | | ${kinds("context")} | ${kinds("annotate")} | ${kinds("annotate-retry")} | ${kinds("review")} | **${total}** | | | |`,
  ].join("\n");
}

function varianceReport(baseline: Baseline): string {
  const runs = baseline.runs.filter((r) => r.batchId === "natural-var" && !r.skipped).sort((a, b) => a.repeat - b.repeat);
  if (runs.length < 2) return "No repeat runs.";
  const perRun = runs.map((run) => scoreRun(run));
  const ids = runs[0].cases.map((c) => c.id);
  const lines: string[] = [`Runs compared: ${runs.length} (${runs.map((r) => r.runId).join(", ")}). Same script, same preset, same process.`, ""];
  lines.push("| Case | Groupings (distinct / runs) | Nucleus sets (distinct) | Expectations that flip | Pass rate per run |");
  lines.push("|---|---:|---:|---:|---|");
  let totalExp = 0;
  let flips = 0;
  let sameGrouping = 0;
  let sameNuclei = 0;
  const runPass = runs.map(() => ({ pass: 0, n: 0 }));
  for (const id of ids) {
    const results = perRun.map((rs) => rs.find((r) => r.caseId === id)!);
    const sigs = results.map((r) => r.produced.map((g) => g.join(" ")).join(" | "));
    const flat = runs.map((run) => flatten(run));
    const nuclei = results.map((r, k) => {
      const entry = runs[k].cases.find((x) => x.id === id)!;
      const seen: string[] = [];
      for (let i = entry.start; i < entry.start + entry.count; i += 1) {
        const fg = flat[k].groups[flat[k].groupAt[i]];
        if (fg.start + fg.group.nucleus === i) seen.push(flat[k].tokens[i]);
      }
      return seen.join(",");
    });
    const distinctGroupings = new Set(sigs).size;
    const distinctNuclei = new Set(nuclei).size;
    if (distinctGroupings === 1) sameGrouping += 1;
    if (distinctNuclei === 1) sameNuclei += 1;
    const labels = [...new Set(results.flatMap((r) => r.results.map((e) => `${e.kind}|${e.label}`)))];
    const expCount = labels.length;
    let caseFlips = 0;
    for (const label of labels) {
      // An expectation that is not applicable in one run (a list item inside a group) counts as a change.
      const outcomes = results.map((r) => r.results.find((e) => `${e.kind}|${e.label}` === label)?.pass ?? "n/a");
      totalExp += 1;
      if (new Set(outcomes).size > 1) {
        caseFlips += 1;
        flips += 1;
      }
    }
    const passRates = results.map((r, k) => {
      const p = r.results.filter((x) => x.pass).length;
      runPass[k].pass += p;
      runPass[k].n += r.results.length;
      return `${p}/${r.results.length}`;
    });
    lines.push(`| ${id} | ${distinctGroupings}/${runs.length} | ${distinctNuclei} | ${caseFlips}/${expCount} | ${passRates.join(", ")} |`);
  }
  lines.push("");
  lines.push(`- Cases with an identical grouping in every run: ${sameGrouping}/${ids.length}.`);
  lines.push(`- Cases with identical nuclei in every run: ${sameNuclei}/${ids.length}.`);
  lines.push(`- Expectations whose outcome changes between runs: ${flips}/${totalExp} (${pct(flips, totalExp)}).`);
  lines.push(`- Expectation pass rate per run (all kinds, strict): ${runPass.map((r, k) => `${runs[k].runId} ${r.pass}/${r.n} (${pct(r.pass, r.n)})`).join("; ")}.`);
  const flipDetail: string[] = [];
  for (const id of ids) {
    const results = perRun.map((rs) => rs.find((r) => r.caseId === id)!);
    const labels = [...new Set(results.flatMap((r) => r.results.map((e) => `${e.kind}|${e.label}`)))];
    for (const label of labels) {
      const outcomes = results.map((r) => r.results.find((e) => `${e.kind}|${e.label}` === label)?.pass ?? "n/a");
      if (new Set(outcomes).size > 1) {
        flipDetail.push(`  - ${id}: ${label.replace("|", " ")}: ${outcomes.map((o) => (o === "n/a" ? "n/a" : o ? "pass" : "FAIL")).join(", ")}`);
      }
    }
  }
  if (flipDetail.length) lines.push("- Flipping expectations:", ...flipDetail);
  return lines.join("\n");
}

function presetMetrics(run: RunRecord, caseIds: string[]) {
  const flat = flatten(run);
  let groups = 0;
  let words = 0;
  let weak = 0;
  let links = 0;
  let joins = 0;
  let anchors = 0;
  const pauses: Record<string, number> = { none: 0, micro: 0, breath: 0, beat: 0 };
  const tones: Record<string, number> = {};
  const shorts: number[] = [];
  for (const id of caseIds) {
    const entry = run.cases.find((x) => x.id === id);
    if (!entry) continue;
    const seen = new Set<number>();
    for (let i = entry.start; i < entry.start + entry.count; i += 1) {
      const gi = flat.groupAt[i];
      const fg = flat.groups[gi];
      const token = fg.group.tokens[i - fg.start];
      if (/[\p{L}\p{N}]/u.test(token.text)) words += 1;
      if (token.stress === 0 && isWeakable(token.text)) weak += 1;
      if (token.link) links += 1;
      if (token.join) joins += 1;
      if (!seen.has(gi)) {
        seen.add(gi);
        groups += 1;
        shorts.push(fg.group.tokens.length);
        pauses[fg.group.pause] += 1;
        tones[fg.group.tone] = (tones[fg.group.tone] ?? 0) + 1;
        if (typeof fg.group.anchor === "number") anchors += 1;
      }
    }
  }
  return { groups, words, weak, links, joins, anchors, pauses, tones, meanLen: groups ? words / groups : 0, under3: shorts.filter((n) => n < 3).length };
}

function presetReport(baseline: Baseline): string {
  const lines: string[] = [];
  const runs = baseline.runs.filter((r) => r.repeat === 0 && !r.skipped);
  lines.push("Per run, all cases in the run (different texts per preset, so only a rough profile):", "");
  lines.push("| Run | Words | Groups | Words per group | Groups under 3 tokens | Weak-marked / 100 words | Links / 100 words | Joins | Pauses (none/micro/breath/beat) | Tones |");
  lines.push("|---|---:|---:|---:|---:|---:|---:|---:|---|---|");
  for (const run of runs) {
    const m = presetMetrics(run, run.cases.map((c) => c.id));
    lines.push(
      `| ${run.runId} (${run.preset}) | ${m.words} | ${m.groups} | ${m.meanLen.toFixed(2)} | ${m.under3} | ${((m.weak / m.words) * 100).toFixed(1)} | ${((m.links / m.words) * 100).toFixed(1)} | ${m.joins} | ${m.pauses.none}/${m.pauses.micro}/${m.pauses.breath}/${m.pauses.beat} | ${Object.entries(m.tones).map(([k, v]) => `${k} ${v}`).join(", ")} |`,
    );
  }
  const twins = CASES.filter((c) => c.twinOf);
  const twinRun = baseline.runs.find((r) => r.batchId === "clear-twins" && !r.skipped);
  if (twinRun) {
    lines.push("", "Same passage under two presets (natural vs clear):", "");
    lines.push("| Passage | Preset | Words | Groups | Words per group | Weak-marked | Links | Joins | Pauses (none/micro/breath/beat) | Strict pass |");
    lines.push("|---|---|---:|---:|---:|---:|---:|---:|---|---|");
    const scoreOf = (run: RunRecord, id: string) => scoreRun(run).find((r) => r.caseId === id)!;
    for (const twin of twins) {
      const baseId = twin.twinOf!;
      const baseRun = baseline.runs.find((r) => r.repeat === 0 && !r.skipped && r.cases.some((c) => c.id === baseId));
      if (!baseRun) continue;
      for (const [run, id] of [[baseRun, baseId], [twinRun, twin.id]] as [RunRecord, string][]) {
        const m = presetMetrics(run, [id]);
        const s = scoreOf(run, id);
        const p = s.results.filter((x) => x.pass).length;
        lines.push(
          `| ${baseId} | ${run.preset} | ${m.words} | ${m.groups} | ${m.meanLen.toFixed(2)} | ${m.weak} | ${m.links} | ${m.joins} | ${m.pauses.none}/${m.pauses.micro}/${m.pauses.breath}/${m.pauses.beat} | ${p}/${s.results.length} |`,
        );
      }
    }
  }
  return lines.join("\n");
}

function stageReport(baseline: Baseline, split: Split): string {
  const kinds: Kind[] = ["noBreak", "nucleus", "notNucleus"];
  const total: Record<string, { n: number; rawFail: number; normFail: number; finalFail: number; rescued: number; introduced: number; reviewIntroduced: number; reviewRescued: number }> = {};
  const origins: Record<string, Record<string, number>> = {};
  for (const run of mainRuns(baseline)) {
    const flat = flatten(run);
    const infos = chunkInfos(run, flat);
    for (const r of scoreRun(run)) {
      if (r.twinOf || r.split !== split) continue;
      for (const e of r.results) {
        if (!kinds.includes(e.kind)) continue;
        const d = diagnoseExpectation(run, flat, infos, e);
        if (d.raw === undefined || d.norm === undefined) continue;
        const t = (total[e.kind] ??= { n: 0, rawFail: 0, normFail: 0, finalFail: 0, rescued: 0, introduced: 0, reviewIntroduced: 0, reviewRescued: 0 });
        t.n += 1;
        if (!d.raw) t.rawFail += 1;
        if (!d.norm) t.normFail += 1;
        if (!d.final) t.finalFail += 1;
        if (!d.raw && d.norm) t.rescued += 1;
        if (d.raw && !d.norm) t.introduced += 1;
        if (d.norm && !d.final) t.reviewIntroduced += 1;
        if (!d.norm && d.final) t.reviewRescued += 1;
        if (d.origin) {
          const o = (origins[e.kind] ??= {});
          o[d.origin] = (o[d.origin] ?? 0) + 1;
        }
      }
    }
  }
  const lines = [
    "| Kind | Expectations | Fail on the model's raw plan | Fail after normalizePlan | Fail in the final output | Normalizer rescues | Normalizer introduces | Review rescues | Review introduces |",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
  ];
  for (const kind of kinds) {
    const t = total[kind];
    if (!t) continue;
    lines.push(`| ${kind} | ${t.n} | ${t.rawFail} | ${t.normFail} | ${t.finalFail} | ${t.rescued} | ${t.introduced} | ${t.reviewRescued} | ${t.reviewIntroduced} |`);
  }
  lines.push("", "Origin of the failures that remain in the final output:", "");
  for (const kind of kinds) {
    if (origins[kind]) lines.push(`- ${kind}: ${Object.entries(origins[kind]).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  }
  return lines.join("\n");
}

/** Dev expectations whose outcome differs between the raw model plan, normalizePlan and the final output. */
function stageChanges(baseline: Baseline): string {
  const lines: string[] = [];
  const mark = (v: boolean | undefined) => (v === undefined ? "?" : v ? "pass" : "FAIL");
  for (const run of mainRuns(baseline)) {
    const flat = flatten(run);
    const infos = chunkInfos(run, flat);
    for (const r of scoreRun(run)) {
      if (r.twinOf || r.split !== "dev") continue;
      for (const e of r.results) {
        if (e.kind === "tone") continue;
        const d = diagnoseExpectation(run, flat, infos, e);
        if (d.raw === undefined || d.norm === undefined) continue;
        if (d.raw === d.norm && d.norm === d.final) continue;
        lines.push(`- ${r.caseId} ${e.kind} ${e.label}: raw ${mark(d.raw)}, after normalizePlan ${mark(d.norm)}, final ${mark(d.final)}`);
      }
    }
  }
  return lines.length ? lines.join("\n") : "None.";
}

/**
 * The saved model plans, run through the current normalizePlan. The review pass is not replayed
 * (it rescued and introduced nothing on dev), so the final output equals the normalizer's.
 * Only the dev cases stay in each run; the holdout is not scored and not written.
 */
function replayBaseline(baseline: Baseline): Baseline {
  const runs = mainRuns(baseline).map((run) => {
    const infos = chunkInfos(run, flatten(run));
    const paragraphs = [...run.paragraphs]
      .sort((a, b) => a.index - b.index)
      .map((paragraph, k) => (infos[k].norm ? { ...paragraph, groups: infos[k].norm! } : paragraph));
    return { ...run, paragraphs, cases: run.cases.filter((c) => CASE_BY_ID.get(c.id)!.split === "dev") };
  });
  return { ...baseline, runs };
}

/** "dev": a run file that holds the dev split only. "replay": a replayed baseline (dev cases only, no call accounting). */
function buildReport(baseline: Baseline, mode: "full" | "dev" | "replay" = "full"): { main: string; holdout: string } {
  const runs = mainRuns(baseline);
  const all = runs.flatMap((run) => scoreRun(run)).filter((r) => !r.twinOf);
  const dev = all.filter((r) => r.split === "dev");
  const holdout = all.filter((r) => r.split === "holdout");
  if (mode !== "full" && holdout.length) throw new Error("the holdout is present in a dev-only report");
  const runById = (id: string) => baseline.runs.find((r) => r.runId === id)!;
  const sections: string[] = [];
  if (mode !== "replay") sections.push("## Provider calls", "", runAccounting(baseline));
  sections.push("", "## Baseline: dev", "", categoryTable(dev));
  if (mode === "full") {
    sections.push("", "## Baseline: holdout", "", categoryTable(holdout));
    sections.push("", "## Baseline: all", "", categoryTable(all));
  }
  const openItems = dev.filter((r) => r.openItem);
  sections.push("", "## Open review items", "", categoryTable(openItems).replace("| Category |", "| Group |"));
  sections.push("", "## Where dev failures arise (raw model plan, normalizePlan, review)", "", stageReport(baseline, "dev"));
  sections.push("", "Dev expectations whose outcome changes between stages:", "", stageChanges(baseline));
  if (mode === "full") sections.push("", "## Where holdout failures arise (aggregate only)", "", stageReport(baseline, "holdout"));
  if (mode !== "replay") {
    sections.push("", "## Variance", "", varianceReport(baseline));
    sections.push("", "## Presets", "", presetReport(baseline));
  }
  sections.push("", "## Dev failures", "", failureBlocks(dev, runById, baseline) || "None.");
  const holdoutText =
    mode === "full"
      ? ["# Holdout failures (do not read while tuning)", "", failureBlocks(holdout, runById, baseline) || "None."].join("\n")
      : "";
  return { main: sections.join("\n"), holdout: holdoutText };
}

// ---------------------------------------------------------------- main

function printCheck() {
  const problems = validateCases();
  const real = CASES.filter((c) => !c.twinOf);
  console.log(`cases: ${real.length} (+${CASES.length - real.length} preset twins)`);
  for (const category of CATEGORIES) {
    const inCat = real.filter((c) => c.category === category);
    console.log(`  ${category.padEnd(24)} ${inCat.length} cases, dev ${inCat.filter((c) => c.split === "dev").length}, holdout ${inCat.filter((c) => c.split === "holdout").length}`);
  }
  console.log(`dev ${real.filter((c) => c.split === "dev").length}, holdout ${real.filter((c) => c.split === "holdout").length}`);
  if (problems.length) {
    console.log("PROBLEMS:\n" + problems.join("\n"));
    process.exit(1);
  }
  const exps = real.flatMap((c) => resolveExpectations(c));
  console.log(
    `expectations: noBreak ${exps.filter((e) => e.kind === "noBreak").length}, nucleus ${exps.filter((e) => e.kind === "nucleus").length}, notNucleus ${exps.filter((e) => e.kind === "notNucleus").length}, tone hard ${exps.filter((e) => e.kind === "tone" && e.strength === "hard").length}, tone preferred ${exps.filter((e) => e.kind === "tone" && e.strength === "preferred").length}`,
  );
  let chunksTotal = 0;
  for (const batch of buildBatches()) {
    const chunks = tokenizeScript(batch.script).chunks.length;
    chunksTotal += chunks;
    console.log(`batch ${batch.id} (${batch.preset}): ${batch.caseIds.length} cases, ${batch.paragraphs.length} paragraphs, ${chunks} chunks`);
    for (const p of batch.paragraphs) console.log(`    ${p.join(" + ")}`);
  }
  console.log(`chunks per full pass: ${chunksTotal}`);
  if (problems.length) {
    console.log("PROBLEMS:\n" + problems.join("\n"));
    process.exit(1);
  }
  console.log("ok");
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--check")) {
    printCheck();
  } else if (args.includes("--run")) {
    await runAll();
  } else if (args.includes("--report")) {
    const baseline = loadBaseline();
    if (!baseline) throw new Error(`no ${JSON_PATH}; run with --run first`);
    mkdirSync(OUT_DIR, { recursive: true });
    if (args.includes("--replay")) {
      // Saved raw plans through the current normalizer, dev cases only, no network.
      const reportPath = flagValue("--report-file") ?? `${OUT_DIR}/hardcases-replay-report.md`;
      writeFileSync(reportPath, buildReport(replayBaseline(baseline), "replay").main);
      console.log(`wrote ${reportPath} (replay of ${JSON_PATH}, dev only)`);
    } else if (DEV_ONLY) {
      writeFileSync(REPORT_PATH, buildReport(baseline, "dev").main);
      console.log(`wrote ${REPORT_PATH} (dev only)`);
    } else {
      const report = buildReport(baseline);
      writeFileSync(REPORT_PATH, report.main);
      writeFileSync(HOLDOUT_PATH, report.holdout);
      console.log(`wrote ${REPORT_PATH} and ${HOLDOUT_PATH}`);
    }
    console.log(`split policy: ${SPLIT_POLICY}`);
  } else {
    console.log("usage: --check | --run [--dev-only --file F --cap N] | --report [--replay | --dev-only --file F]");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
