<p align="right"><a href="./README.zh-CN.md">简体中文</a> · <strong>English</strong></p>

<p align="center">
  <a href="https://spokely.z-chen.dev">
    <img src="docs/readme/hero.svg" width="100%" alt="Spokely turns an English script into a readable prosody score: your words, the shape between the words.">
  </a>
</p>

<h1 align="center">Spokely</h1>

<p align="center">
  <strong>Turn an English script into a prosody score you can read aloud — without changing a word.</strong><br>
  Breath groups, focus, weak forms, links, and tone, marked on the page. Built for non-native speakers who know the words but want the delivery to sound like speech.
</p>

<p align="center">
  <a href="https://spokely.z-chen.dev"><img alt="Live demo" src="https://img.shields.io/badge/live-spokely.z--chen.dev-C2412B?style=flat-square"></a>
  <a href="https://github.com/RomainCHEN/spokely/releases"><img alt="Latest release" src="https://img.shields.io/github/v/release/RomainCHEN/spokely?style=flat-square&amp;color=191510"></a>
  <a href="./LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-5F7355?style=flat-square"></a>
  <img alt="Tests" src="https://img.shields.io/badge/tests-191%20unit%20%C2%B7%2031%20e2e-5F7355?style=flat-square">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-191510?style=flat-square">
</p>

<p align="center">
  <a href="#quickstart">Quickstart</a> ·
  <a href="#what-the-marks-mean">The marks</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#evidence-and-limits">Evidence</a> ·
  <a href="https://github.com/RomainCHEN/spokely/tree/main/research">Research notes</a>
</p>

<p align="center">
  <a href="https://spokely.z-chen.dev">
    <img src="docs/screenshots/studio.png" width="100%" alt="The Spokely studio: a script on the left, a six-group prosody score on the right, layer toggles above it, and a legend below.">
  </a>
  <br>
  <sub>The studio with the 37-word demo. The score is an AI draft, not a grade.</sub>
</p>

---

## Why another script tool?

Most AI writing tools rewrite your English. Spokely does the opposite. It keeps your words, punctuation, and voice, and adds the layer that dictionaries leave out: **where the thought ends, which word carries the pitch, what recedes, and where the voice connects.**

A dictionary gives every word a stable shape. Real speech compresses, links, and re-tunes it. Non-native speakers often know every word and still sound recited because nobody showed them the prosody of the page.

Spokely is a **pre-speech layout layer**, not an accent score. It does not grade your accent, promise a native identity, or call itself accent reduction.

Reference audio can play the **whole script**, a **paragraph**, a **sentence group**, or a **thought group**. Full playback prepares small chunks as it goes, so you press play once instead of pressing play on every line. A speed control (0.85×–1.5×) changes the voice and the pauses together.

> **The invariant:** the model can only return token indices. Every word and punctuation mark on the page comes from your script, and the client verifies the reconstruction before showing a score.

## What the marks mean

| Mark on the page | What it means | What you do |
|---|---|---|
| **Bold word + contour underneath** | the nucleus, the main pitch movement | let the pitch move there |
| Hollow dot under a word | the anchor, an earlier second peak | give it a lighter lift |
| Small, light word | a weak form | say it faster and lighter |
| Thin arc between words | a link | connect the final sound to the next word |
| Small arc + small `a` | a joined weak word (`I'm a`) | read it as one unit, don't stress `a` |
| Extra space between lines | a pause | breathe |
| Small `?` | more than one plausible reading | try another reading |
| Small `!` | the reference audio for this line couldn't be confirmed, so playback skipped it | play the line to try again |

One group is one breath: **3–8 words**. A 9-word group is allowed only when every possible break would cut a phrase. On a narrow screen a long group may continue with a hanging indent; the left rule marks it as one group.

## Quickstart

```bash
git clone https://github.com/RomainCHEN/spokely.git
cd spokely
pnpm install
cp .env.example .env.local
# add DEEPSEEK_API_KEY and MIMO_API_KEY
pnpm dev
```

Open <http://localhost:3000>. The landing page is static; the studio calls the API routes.

### Environment

| Variable | Required | Purpose |
|---|---|---|
| `DEEPSEEK_API_KEY` | yes | prosody annotation |
| `DEEPSEEK_BASE_URL` | no | defaults to `https://api.deepseek.com` |
| `ANNOTATION_MODEL` | no | defaults to `deepseek-flash` |
| `MIMO_API_KEY` | for audio | reference voice |
| `MIMO_BASE_URL` | no | defaults to `https://api.xiaomimimo.com/v1` |
| `TTS_MODEL` / `TTS_VOICE` | no | defaults to `mimo-v2.5-tts` / `mimo_default` |
| `ASR_MODEL` | no | speech recognition that checks each clip; defaults to `mimo-v2.5-asr` |
| `DAILY_WORD_BUDGET` | no | per-instance demo budget (default 60,000) |
| `RATE_LIMIT_REQUESTS_PER_HOUR` | no | per-IP annotation requests per hour (default 40) |
| `RATE_LIMIT_WORDS_PER_DAY` | no | per-IP annotation words per day (default 20,000) |
| `TTS_REQUESTS_PER_HOUR` | no | per-IP voice provider calls per hour (default 240; cache hits are free) |
| `DAILY_TTS_BUDGET` | no | per-instance voice provider calls per day (default 2,000; cache hits and in-flight joins are free). A clip usually costs 2 calls (synthesis + check), up to 6 with retries |

Keys stay **server-side**. Never prefix them with `NEXT_PUBLIC_`.

> **Self-hosting behind your own reverse proxy:** `clientIp()` trusts `x-vercel-forwarded-for` only on Vercel's own edge network (clients cannot set it there). Off Vercel it falls back to `x-real-ip` / `x-forwarded-for`, which a direct client **can** forge unless your reverse proxy strips those headers from inbound requests before setting its own. Per-IP throttling is only as trustworthy as that proxy configuration; the shared `DAILY_WORD_BUDGET` is the one limit that still holds even if a client spoofs its IP.

> **Provider calls are not 1:1 with the word budget.** A 1,000-word annotation is split into about 10–12 chunks. Each chunk can make one primary DeepSeek call, up to two review passes, and one JSON retry, plus one whole-script context call — up to roughly 40–50 provider calls for one request (typically fewer, because review and retry only run when needed). Size provider spend against that multiplier; `DAILY_WORD_BUDGET` limits text volume, not provider calls.

### Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Next.js dev server |
| `pnpm build` | production build |
| `pnpm lint` | TypeScript check (`tsc --noEmit`) |
| `pnpm test` | 191 Vitest tests for the score engine, speech units, annotation orchestration, playback chunking, and TTS verification and concurrency |
| `pnpm e2e` | 31 Playwright UI tests (mocked annotation and voice APIs) |
| `pnpm eval` | real-model annotation report → `docs/evaluation/annotation-eval.md` |

The eval needs the API keys in the environment or `.env.local` sourced.

## How it works

```mermaid
flowchart LR
  A[Your script] --> B[Tokenizer]
  B --> C[DeepSeek per chunk]
  C --> D[Invariant normalizer]
  D --> E[Prosody score]
  E --> F[Studio · teleprompter · print · JSON]
```

The server tokenizes the script first. The model labels token indices; it never returns the words. The client streams NDJSON (`start → paragraph* → done`), so the first lines appear before the whole script is finished.

The normalizer is deliberately boring: it repairs coverage and boundaries, validates links, caps groups, picks a nucleus, smooths tones, and falls back to deterministic rules if a chunk fails. That is why a provider error degrades one section instead of inventing text.

Reference audio follows the score. Continuous playback synthesizes one clip per paragraph, so the voice reads it as continuous speech and puts its own pauses at the punctuation. The score's own pause length is inserted between clips, and a `beat` (the deliberate 1.5 s pause) after clause punctuation also starts a new clip. A paragraph over the request cap splits at sentence ends. Before a clip is played or cached, the server transcribes it with speech recognition and compares the words with the script. A mismatch is synthesized again; a clip that still fails is skipped and its lines are marked `!` instead of played.

<details>
<summary><strong>Project layout</strong></summary>

```text
src/app
  ├─ page.tsx                 landing
  ├─ studio/page.tsx          paste → preset → score → layers → teleprompter → export
  ├─ research/page.tsx        evidence, counter-evidence, references
  ├─ privacy/page.tsx         what is stored and what leaves the browser
  └─ api
      ├─ annotate/route.ts    streaming DeepSeek annotation
      └─ tts/route.ts         verified MiMo reference audio with in-memory cache

src/lib/score
  ├─ tokenize.ts              preserve tokens, split paragraphs/chunks
  ├─ annotate.ts              per-chunk orchestration, review pass, fallback
  ├─ prompt.ts                system + user prompt, presets, variation
  ├─ normalize.ts             coverage/boundary repair, link and join validation
  ├─ fallback.ts              deterministic rhythm rules
  ├─ assemble.ts              stats + final score, pause lengths
  ├─ playback.ts              breath-group audio chunks + pause gaps
  └─ tts-prosody.ts           per-group stress and tone instructions for the voice

src/lib
  ├─ ai/mimo.ts               synthesis, verification retries, cache
  ├─ ai/mimo-asr.ts           speech recognition client
  ├─ speech-verify.ts         compare a transcript with the script
  ├─ speech.ts                audio-only text normalization, request splitting
  ├─ audio-trim.ts            trim each clip's edge silence in the browser
  ├─ playback-speed.ts        speed steps; pauses scale with speed
  ├─ rate-limit.ts            per-IP limits and daily budgets
  └─ origin-guard.ts          reject cross-site browser requests

src/components/studio
  ├─ studio-client.tsx        studio state, score stream, playback
  └─ teleprompter.tsx         rehearsal view paced by target duration
```

</details>

## Evidence and limits

The latest six-run evaluation (three scripts × two presets) is an **invariant and plausibility check**, not a human gold standard:

| Check | Result |
|---|---|
| Content exact | 6/6 yes |
| Function-word group endings | 0 |
| Nuclei on function words | 0 |
| Invalid links | 0 |
| Three-peak groups | 0 |
| Fallbacks | 0 |
| Group length | target 3–8; one 9-word fallback when no safe break exists |
| Latency | 1.9–3.5 s per 55–113-word script |

The full run is in [`docs/evaluation/annotation-eval.md`](docs/evaluation/annotation-eval.md). The honest limits:

- **No listener study yet.** We do not claim the score improves comprehensibility until a within-subject pilot is run.
- **Focus and contrast are proposals.** A model can misread a line; the ear has the final say.
- **Prosody is one channel.** Segmental accuracy matters too (Quamer et al., 2025).
- **Clarity does not erase bias.** A 2025 meta-analysis finds accent bias persists even when comprehensibility is high (Maindidze & Randall, 2025).
- **The reference voice is one synthetic General American voice.** It is a reading, not a target accent.
- **The reference voice can say the wrong word.** It sometimes garbles initialisms (NYU) or swaps an uncommon word (prosody). Each clip is checked against the script by speech recognition before it plays and regenerated if the words don't match; a line that keeps failing is skipped, not fixed.
- **Rate limits are per server instance**; the hosted beta caps a score at 1,000 words.

The research page and [`research/`](research/) notes include the counter-evidence, effect sizes, and the papers we could not access. The full argument is there to be checked, not just cited.

## Privacy

- No account and no server-side script database. The last session lives in `localStorage`; “Clear this session” removes it.
- The script is sent to DeepSeek for annotation; one line is sent to MiMo for audio. Provider terms apply. Do not paste confidential material.
- The hosted studio is intended for users aged 16 and over. Self-host if you need a local-only deployment.

Read the [live privacy page](https://spokely.z-chen.dev/privacy) for the full disclosure.

## Deploy

The hosted instance (`spokely.z-chen.dev`) auto-deploys from `main` through Vercel's Git integration. The manual command below is for self-hosting or for a project without Git integration:

```bash
pnpm build
vercel --prod
```

Set the environment variables in the Vercel project, not in the repo. `/api/annotate` and `/api/tts` export `maxDuration = 60` and stream responses; no database is required. For self-hosting, run `pnpm build && pnpm start` behind a proxy that does not buffer NDJSON.

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Motion · Zod · Vitest · Playwright · DeepSeek · Xiaomi MiMo · Vercel.

## Contributing

Issues and focused PRs are welcome. Start with [`CONTRIBUTING.md`](CONTRIBUTING.md); the score engine has unit tests, and the studio has a mocked Playwright suite. If you change a claim, change the research note that supports it.

## License

MIT. See [`LICENSE`](LICENSE).

## Acknowledgements

The research notes were built with a literature audit across phonetics, L2 pronunciation, CALL, HCI, and social psychology. They are intentionally explicit about what the evidence does **not** support. If you find an error, open an issue — the citations are there to be checked.

<p align="center"><sub>If this is useful, star the repo. It helps other people find a quieter way to rehearse.</sub></p>
