// Chinese transcript + word times for narration clips via Groq Whisper, to verify
// the synthesized words and locate internal pauses. Cached next to the clip; the
// number of uncached requests is added to .tmp/xhs/calls.json (cap 22).
// Usage: node --env-file=.env.local promo-src/xhs/groq-zh.mjs <clip.wav> [...]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const key = process.env.GROQ_API_KEY;
if (!key) throw new Error("GROQ_API_KEY is not set (run with --env-file=.env.local)");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ledgerPath = join(root, ".tmp/xhs/calls.json");
const ledger = JSON.parse(readFileSync(ledgerPath, "utf8"));
ledger.groq ??= 0;
const CAP = 22;

for (const path of process.argv.slice(2)) {
  const cache = `${path}.groq-zh.json`;
  let data;
  if (existsSync(cache)) {
    data = JSON.parse(readFileSync(cache, "utf8"));
  } else {
    if (ledger.groq >= CAP) throw new Error(`Groq cap of ${CAP} calls reached`);
    ledger.groq += 1;
    writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2));
    const form = new FormData();
    form.append("file", new Blob([readFileSync(path)], { type: "audio/wav" }), basename(path));
    form.append("model", process.env.GROQ_ASR_MODEL || "whisper-large-v3-turbo");
    form.append("language", "zh");
    form.append("temperature", "0");
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "word");
    const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw new Error(`Groq ${response.status}: ${(await response.text()).slice(0, 300)}`);
    data = await response.json();
    writeFileSync(cache, JSON.stringify(data));
  }
  const words = (data.words ?? []).map((w) => `${w.word}[${w.start.toFixed(2)}-${w.end.toFixed(2)}]`).join(" ");
  console.log(`${basename(path)}: ${data.text}\n  ${words}`);
}
console.log(`groqCalls=${ledger.groq}`);
