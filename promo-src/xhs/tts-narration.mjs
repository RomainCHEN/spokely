// Synthesizes the narration lines straight from MiMo (the app's /api/tts only
// accepts English transcripts). One request per line, cached on disk so a line is
// only ever requested once. Hard cap on upstream calls for the whole project.
//
// Usage: node --env-file=.env.local promo-src/xhs/tts-narration.mjs [id ...]
// Only the listed ids are (re)synthesized when given; pass --force to redo a cached one.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const outDir = join(root, ".tmp/xhs/voice");
const ledgerPath = join(root, ".tmp/xhs/calls.json");
const CAP = 45;

const key = process.env.MIMO_API_KEY;
if (!key) throw new Error("MIMO_API_KEY is not set (run with --env-file=.env.local)");
const base = (process.env.MIMO_BASE_URL || "https://api.xiaomimimo.com/v1").replace(/\/$/, "");

const script = JSON.parse(readFileSync(join(here, "narration.json"), "utf8"));
mkdirSync(outDir, { recursive: true });
const ledger = existsSync(ledgerPath) ? JSON.parse(readFileSync(ledgerPath, "utf8")) : { mimoNarration: 0, log: [] };

const args = process.argv.slice(2);
const force = args.includes("--force");
const only = args.filter((a) => !a.startsWith("--"));
const lines = script.lines.filter((l) => !only.length || only.includes(l.id));

for (const line of lines) {
  const path = join(outDir, `${line.id}.wav`);
  if (existsSync(path) && !force) {
    console.log(`cached ${line.id}`);
    continue;
  }
  if (ledger.mimoNarration >= CAP) throw new Error(`MiMo narration cap of ${CAP} calls reached`);
  ledger.mimoNarration += 1;
  ledger.log.push({ id: line.id, voice: script.voice, at: new Date().toISOString() });
  writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2));
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: script.model,
      messages: [
        { role: "user", content: script.style },
        { role: "assistant", content: line.text },
      ],
      audio: { format: "wav", voice: script.voice },
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) throw new Error(`MiMo ${response.status} for ${line.id}: ${(await response.text()).slice(0, 240)}`);
  const data = await response.json();
  const b64 = data.choices?.[0]?.message?.audio?.data;
  if (!b64) throw new Error(`MiMo returned no audio for ${line.id}`);
  writeFileSync(path, Buffer.from(b64, "base64"));
  console.log(`wrote ${line.id}`);
}
console.log(`mimoNarrationCalls=${ledger.mimoNarration}`);
