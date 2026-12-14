<p align="right"><a href="./README.zh-CN.md">简体中文</a> · <strong>English</strong></p>

<p align="center">
  <a href="https://spokely.z-chen.dev">
    <img src="docs/readme/hero.svg" width="100%" alt="Spokely: your words, the shape between the words. A sample prosody score showing focus words, weak forms, an anchor dot and pitch contours.">
  </a>
</p>

<h1 align="center">Spokely</h1>

<p align="center"><strong>Turn an English script into a prosody score you can read aloud — without changing a word.</strong><br>
For non-native speakers who know the words but want the delivery to sound like speech.</p>

<p align="center">
  <a href="https://spokely.z-chen.dev"><img alt="Live demo" src="https://img.shields.io/badge/live-spokely.z--chen.dev-C2412B?style=flat-square"></a>
  <a href="./LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-5F7355?style=flat-square"></a>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-191510?style=flat-square">
</p>

<p align="center">
  <a href="#why-another-script-tool">Why</a> ·
  <a href="#what-the-marks-mean">The marks</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#quickstart">Quickstart</a> ·
  <a href="#evidence-and-limits">Evidence</a> ·
  <a href="https://spokely.z-chen.dev/research">Research</a>
</p>

<p align="center">
  <a href="https://spokely.z-chen.dev">
    <img src="docs/readme/studio.png" width="100%" alt="The Spokely studio: a script on the left, a six-group prosody score on the right, layer toggles above it, and a legend below.">
  </a>
  <br>
  <sub>The studio with the 37-word demo. The score is an AI draft, not a grade.</sub>
</p>

---

## Why another script tool?

Most AI writing tools rewrite your English. Spokely does the opposite. It keeps your words, punctuation, and voice, and adds the layer that dictionaries leave out: **where the thought ends, which word carries the pitch, what recedes, and where the voice connects.**

A dictionary gives every word a stable shape. Real speech compresses, links, and re-tunes it. Non-native speakers often know every word and still sound recited because nobody showed them the prosody of the page.

Spokely is a **pre-speech layout layer**, not an accent score. It does not grade your accent, promise a native identity, or call itself accent reduction.

> **The invariant:** the model returns positions and short labels, never your words. Every word and punctuation mark on the page comes from your script, and the client verifies the reconstruction before showing a score.

## What the marks mean

| Mark on the page | What it means | What you do |
|---|---|---|
| **Bold word + contour underneath** | the nucleus, the main pitch movement | let the pitch move there |
| Tinted syllable | the stressed syllable inside a word | give it a little more weight |
| Hollow dot under a word | the anchor, an earlier second peak | give it a lighter lift |
| Small, light word | a weak form | say it faster and lighter |
| Thin arc between words | a link | connect the final sound to the next word |
| Small arc + small `a` | a joined weak word (`I'm a`) | read it as one unit, don't stress `a` |
| Extra space between lines | a pause | breathe |
| Small `?` | more than one plausible reading | try another reading |
| Small `!` | the reference audio for this line couldn't be confirmed, so playback skipped it | play the line to try again |

One group is one breath: usually **4–12 words**, never more than 14; a clause that fits one breath stays whole, and groups are cut only at clause and punctuation boundaries. One line is one sentence, with a very faint bar between groups where you can breathe; a long sentence wraps inside its line.

## How it works

```mermaid
flowchart LR
  A[Your script] --> B[Tokenizer]
  B --> C[DeepSeek per chunk]
  C --> D[Invariant normalizer]
  D --> E[Prosody score]
  E --> F[Studio · teleprompter · print · JSON]
```

The server tokenizes the script first, then streams the score as NDJSON (`start → paragraph* → done`), so the first lines appear before the whole script is finished. The normalizer is deliberately boring: it repairs coverage and boundaries, validates links, caps groups, picks a nucleus, smooths tones, and falls back to deterministic rules if a chunk fails. That is why a provider error degrades one section instead of inventing text.

Reference audio follows the score. It can read the **whole script**, a **paragraph**, a **sentence group** or a **thought group**, and a speed control (0.85×–1.5×) changes the voice and the pauses together. Full playback prepares the next clips as it goes, so one press plays the whole script. Continuous playback synthesizes one clip per paragraph (a paragraph over the request cap splits at sentence ends, and a single sentence over the cap at breath groups), so the voice reads it as continuous speech and puts its own pauses at the punctuation; the score's own pause is inserted between clips, and a punctuated `beat` (the deliberate 1.5 s pause) starts a new clip. Before a clip is played or cached, the server transcribes it with speech recognition and compares the words with the script. A mismatch is synthesized again; a clip that still fails is skipped and its lines are marked `!` instead of played.

**Export.** The studio stores the score as JSON, prints it as a rehearsal sheet, and can pack the score and its reference audio into one self-contained `.svg` — a *speaking score*. Open the file in a browser and it plays the reference reading line by line while the current line is highlighted; without audio it is still a complete printable sheet.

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

## Quickstart

```bash
git clone https://github.com/RomainCHEN/spokely.git
cd spokely
pnpm install
cp .env.example .env.local
# add DEEPSEEK_API_KEY and MIMO_API_KEY
pnpm dev
```

Open <http://localhost:3000>. The landing page is static; the studio calls the API routes. `pnpm lint` runs the TypeScript check, `pnpm build` the production build.

### Checks

Run these checks before a change goes in:

```bash
pnpm lint   # TypeScript
pnpm test   # Vitest unit tests
pnpm build  # production build
pnpm e2e    # Playwright (chromium); own dev server on its own port
```

`pnpm e2e` starts a private Next.js dev server on a port derived from the test process and never attaches to an existing server, so parallel runs in separate worktrees do not share one. Set `PLAYWRIGHT_BASE_URL=http://host:port` to run against an existing server instead (nothing is started), or `PLAYWRIGHT_PORT=4400` to pin the port it starts.

The first time, install the browser: `pnpm exec playwright install chromium`. None of these need provider keys; the e2e specs stub the API routes.

One test is deliberately not stubbed: `LIVE_SMOKE_URL=https://spokely.z-chen.dev pnpm smoke:live` scores a two-sentence script on the deployed instance and plays one paragraph through the real providers, about one annotation and one or two voice calls per run. It has its own `playwright.live.config.ts` and starts no local server, so the default `pnpm e2e` never runs it; without `LIVE_SMOKE_URL` the spec skips cleanly.

### Environment

| Variable | Required | Purpose |
|---|---|---|
| `DEEPSEEK_API_KEY` | yes | prosody annotation |
| `MIMO_API_KEY` | for audio | reference voice |

Keys stay **server-side**. Never prefix them with `NEXT_PUBLIC_`.

<details>
<summary>Optional settings</summary>

| Variable | Default | Purpose |
|---|---|---|
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | annotation endpoint |
| `ANNOTATION_MODEL` | `deepseek-flash` | annotation model |
| `MIMO_BASE_URL` | `https://api.xiaomimimo.com/v1` | voice endpoint |
| `TTS_MODEL` / `TTS_VOICE` | `mimo-v2.5-tts` / `Mia` | the studio offers `Mia`/`Chloe` (female) and `Milo`/`Dean` (male); legacy `TTS_VOICE=mimo_default` maps to `Mia`; an unknown value falls back to `Mia` with a warning |
| `ASR_MODEL` | `mimo-v2.5-asr` | speech recognition that checks each clip |
| `DAILY_WORD_BUDGET` | 60,000 | per-instance demo budget, in words |
| `RATE_LIMIT_REQUESTS_PER_HOUR` | 40 | per-IP annotation requests per hour |
| `RATE_LIMIT_WORDS_PER_DAY` | 20,000 | per-IP annotation words per day |
| `TTS_REQUESTS_PER_HOUR` | 240 | per-IP voice provider calls per hour; cache hits are free |
| `DAILY_TTS_BUDGET` | 2,000 | per-instance voice provider calls per day; cache hits and in-flight joins are free. A clip usually costs 2 calls (synthesis + check), up to 10 with retries |

</details>

> **Self-hosting behind your own reverse proxy:** `clientIp()` trusts `x-vercel-forwarded-for` only on Vercel's own edge network (clients cannot set it there). Off Vercel it falls back to `x-real-ip` / `x-forwarded-for`, which a direct client **can** forge unless your reverse proxy strips those headers from inbound requests before setting its own. Per-IP throttling is only as trustworthy as that proxy configuration; the shared `DAILY_WORD_BUDGET` is the one limit that still holds even if a client spoofs its IP.

> **Provider calls are not 1:1 with the word budget.** A 1,000-word annotation is split into about 10–12 chunks. Each chunk can make up to four DeepSeek calls (two primary attempts and up to two review passes, or a JSON retry), plus one whole-script context call — up to roughly 50 provider calls for one request (typically fewer, because review and retry only run when needed). Size provider spend against that multiplier; `DAILY_WORD_BUDGET` limits text volume, not provider calls.

## Evidence and limits

A six-run evaluation (three scripts × two presets, 2026-11-28) is an **invariant and plausibility check**, not a human gold standard:

| Check | Result |
|---|---|
| Content exact | 6/6 yes |
| Function-word group endings | 0 |
| Nuclei on function words | 0 |
| Invalid links | 0 |
| Three-peak groups | 0 |
| Fallbacks | 0 |
| Group length | target 3–8; the two talk runs each had a 2-word and a 9-word group |
| Latency | 1.9–3.5 s per 55–113-word script |

The honest limits:

- **No listener study yet.** We do not claim the score improves comprehensibility until a within-subject pilot is run.
- **Focus and contrast are proposals.** A model can misread a line; the ear has the final say.
- **The syllable tint is deliberately conservative.** Only multisyllabic words can carry it. A tint is left off when the word has one syllable, when the pronunciation dictionary places primary stress on a different syllable, or when the dictionary does not cover the word. On the current test corpus 18 of 58 peaks (about 31%) are dropped and 40 are kept; all three peaks in the shipped demo are kept. The page would rather leave a syllable untinted than mark the wrong one.
- **Prosody is one channel.** Segmental accuracy matters too (Quamer et al., 2025).
- **Clarity does not erase bias.** A 2025 meta-analysis finds accent bias persists even when comprehensibility is high (Maindidze & Randall, 2025).
- **The reference voice is one of four synthetic General American voices** — two female (Mia, Chloe) and two male (Milo, Dean). Each is a reading, not a target accent.
- **The reference voice can say the wrong word.** It sometimes garbles initialisms (NYU) or swaps an uncommon word (prosody). Each clip is checked against the script by speech recognition before it plays and regenerated if the words don't match. A clip that keeps failing is re-read in smaller pieces (a paragraph as its sentence groups, then its sentences, then its breath groups); a read re-reads at most 12 such pieces, and a line that still fails, or whose piece is past that limit, is skipped and marked `!` in the score. A long paragraph is read in sentence groups from the start rather than as one clip, and a read stops after three paragraphs in a row lose every piece.
- **Rate limits are per server instance**; the hosted beta caps a score at 1,000 words.

The [research page](https://spokely.z-chen.dev/research) has the counter-evidence and the effect sizes behind these limits. The citations are there to be checked, not just cited.

## Privacy

- No account and no server-side script database. The last session lives in `localStorage`; “Clear this session” removes it.
- The script is sent to DeepSeek for annotation. The selected voice name and the text of the passage you play are sent to MiMo to synthesize the reference voice, and the audio is sent back to MiMo for speech recognition. Provider terms apply. Do not paste confidential material.
- The hosted studio is intended for users aged 16 and over. Self-host if you need a local-only deployment.

Read the [live privacy page](https://spokely.z-chen.dev/privacy) for the full disclosure.

## Deploy

The hosted instance (`spokely.z-chen.dev`) auto-deploys from `main` through Vercel's Git integration. Every preview and production deployment runs `pnpm lint` and `pnpm test` before `pnpm build`, so a failing type check or unit test blocks the deploy; end-to-end tests stay in the local and PR checks. The deployment tree keeps `tests/` and `vitest.config.mts` so the gate can run them, while `playwright.config.ts` and the e2e suite stay out. The manual command below is for self-hosting or for a project without Git integration:

```bash
pnpm build
vercel --prod
```

Set the environment variables in the Vercel project, not in the repo. `/api/annotate` streams NDJSON and `/api/tts` returns one audio clip; both export `maxDuration = 60`, and no database is required. For self-hosting, run `pnpm build && pnpm start` behind a proxy that does not buffer NDJSON.

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Motion · Zod · DeepSeek · Xiaomi MiMo · Vercel.

## Contributing

Issues and focused PRs are welcome.

## License

MIT. See [`LICENSE`](LICENSE).

<p align="center"><sub>If this is useful, star the repo. It helps other people find a quieter way to rehearse.</sub></p>
