// Chinese transcript and word times for narration clips via Groq Whisper.
// Cached next to the clip; each uncached request is counted in
// .tmp/film-b/calls.json (cap 14).
// Usage: node --env-file=.env.local promo-src/film-b/groq.mjs <clip.wav> [...]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const key = process.env.GROQ_API_KEY;
if (!key) throw new Error("GROQ_API_KEY is not set (run with --env-file=.env.local)");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ledgerPath = join(root, ".tmp/film-b/calls.json");
const ledger = JSON.parse(readFileSync(ledgerPath, "utf8"));
const CAP = 14;

for (const path of process.argv.slice(2)) {
  const cache = `${path}.groq-zh.json`;
  let data;
  if (existsSync(cache)) {
    data = JSON.parse(readFileSync(cache, "utf8"));
  } else {
    if (ledger.groq >= CAP) throw new Error(`Groq cap of ${CAP} calls reached`);
    ledger.groq += 1;
    ledger.log.push({ api: "groq", clip: basename(path), at: new Date().toISOString() });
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
