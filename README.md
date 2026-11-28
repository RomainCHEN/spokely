# Spokely

**Give your script a score.**

Spokely turns any English monologue script into a **prosody score** you can read aloud: thought groups on separate lines, focus words with a pitch contour underneath, weak forms that recede, clitics displayed as one visual unit (`I'm a` → `I'm‿a`), linking arcs, and a boundary tone on the nucleus. **Not a word is rewritten.**

[Live studio](https://spokely-studio.vercel.app) · [Research notes](https://github.com/RomainCHEN/spokely/tree/main/research) · [Design principles](https://github.com/RomainCHEN/spokely/blob/main/research/04-recency-audit.md)

---

## What it is

Most AI writing tools rewrite your English. Spokely does the opposite: it keeps your words, punctuation, and voice, and adds the *music* that non-native speakers are rarely taught:

- **Thought groups** — one breath unit per line, 3–8 words; a 9-word group is allowed only when every possible break would cut a phrase. On a narrow screen a long group may continue with a hanging indent; the left rule marks it as one group.
- **Focus** — one nucleus per line, plus at most one secondary peak (an anchor where supported), with the tone contour drawn *under the word where the pitch moves*.
- **Weak forms** — function words shrink and recede, without ever deleting the word.
- **Chunks** — a curated whitelist of natural clitic joins (`I'm a` → `I'm‿a`) removes the visual word boundary, not a letter. The copy/export path preserves the original spacing; "Copy original script" is verbatim.
- **Links** — consonant-to-vowel, r-links, coalescence, gemination, elision; only plausible joins are kept.
- **Tone** — fall, rise, fall–rise, rise–fall, level; one contour per thought group.
- **Rehearsal** — full-screen teleprompter, line-by-line reference audio, print/PDF, JSON export.

The studio is bilingual: **English by default, 中文 with one click.**

![Spokely studio](docs/screenshots/studio.png)

> The screenshot is from the beta. The score is an AI draft, not a grade.

---

## Why it exists

Citation form and connected speech are different languages. A dictionary gives every word a stable shape; real speech compresses, links, and re-tunes it. Non-native speakers often know every word and still sound “recited” because they have never been shown where the groups end, which word carries the pitch, or how much a function word should disappear.

Spokely is a **pre-speech layout layer**, not an accent score. It is built on:

- **Wells’ three Ts** — tonality, tonicity, tone.
- **Brazil’s discourse intonation** — new vs. shared information, floor-holding.
- **Gilbert’s Prosody Pyramid** — thought group → focus word → stress → peak vowel.
- **Skarnitzl’s four pillars** — short phrases, boundary signalling, nuclear prominence, two peaks.
- **Fischer et al. (2026)** — stylized contours with sparse stress marks beat symbolic notation.
- **Buchholz & Hoek (2026)** — typographic boundaries are real processing cues.
- **Clitic / prosodic-word research** — function words attach to a host; `I'm‿a` is a visual cue, not a spelling change. An earlier `I'ma` form was rejected after review because it is a marked AAVE/hip-hop spelling for “I'm going to”.

The full reasoning, including the counter-evidence, is in [research/](research/). The short version: prosody is one channel, not the whole of comprehensibility; accent bias is not erased by clarity; and an LLM can be confidently wrong. The product is designed around those limits, not against them.

---

## The score, in one paragraph

Each line is one **thought group**. The **bold word with a curved underline** is the nucleus: the pitch moves there. Smaller, lighter words are **weak forms** — say them faster, not louder. Words joined by a small arc are displayed as **one prosodic word**. A thin arc means a **link**. Extra space between lines is a **pause**; we deliberately do not print pause dots, because they can look like punctuation and change how the text reads. A tiny `?` marks a group where the model sees more than one plausible reading; **Try another reading** regenerates the plan.

No letters are added, removed, or reordered. The score validates that every token in the output comes from the input.

---

## Features

- **Four presets with visible evidence labels:** Natural flow (C), Clear & global (B), Executive presence (D), Storyteller (D). Two have adjacent evidence; two are design experiments.
- **US / UK annotation models** (reference audio is currently General American).
- **Streaming annotation** — paragraphs appear as they finish; 3 concurrent model calls.
- **Layered cues** — focus, weak, chunks, links, tone, pauses; presets choose sensible defaults.
- **Confidence + alternative reading** — low-confidence groups are marked; the plan can be regenerated.
- **Rehearsal teleprompter** — adjustable speed, font size, mirror, camera guides, cue toggle, keyboard shortcuts.
- **Line audio** — on-demand reference voice with an in-memory cache.
- **Print / PDF sheet**, **copy original script**, **copy marked score**, **structured JSON** export.
- **Privacy-first** — no account, no server-side script database; the last session lives in your browser. Rate limits are per server instance (documented beta behavior).
- **Bilingual UI** — English and 中文.

---

## Quickstart

```bash
pnpm install
cp .env.example .env.local
# fill DEEPSEEK_API_KEY and MIMO_API_KEY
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
| `DAILY_WORD_BUDGET` | no | per-instance demo budget (default 60,000) |

Keys are **server-side only**; never prefix them with `NEXT_PUBLIC_`.

### Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Next.js dev server |
| `pnpm build` | production build |
| `pnpm lint` | TypeScript check (`tsc --noEmit`) |
| `pnpm test` | Vitest unit tests for the score engine |
| `pnpm e2e` | Playwright UI tests (mocked annotation API) |
| `pnpm eval` | real-model annotation quality report → `docs/evaluation/annotation-eval.md` |

The eval needs the API keys in the environment (or `.env.local` sourced).

---

## Architecture

```
Browser
  ├─ /                 landing, bilingual
  ├─ /studio           paste → preset → score → layers → teleprompter → export
  ├─ /research         evidence, counter-evidence, references
  └─ /privacy          what is stored and what leaves the browser
        │
        ▼
Next.js route handlers (Node runtime, streaming)
  ├─ POST /api/annotate  → DeepSeek JSON plan per paragraph
  └─ POST /api/tts       → MiMo reference audio, in-memory LRU cache
        │
        ▼
src/lib/score
  ├─ tokenize.ts     preserve tokens, split paragraphs/chunks
  ├─ prompt.ts       system + user prompt, presets, variation
  ├─ normalize.ts    coverage repair, boundary repair, link/fusion validation,
  │                  nucleus repair, tone smoothing, confidence
  ├─ fallback.ts     deterministic rhythm rules if the model fails
  └─ assemble.ts     stats + final score
```

The client streams NDJSON events (`start` → `paragraph`* → `done`), so the first lines appear before the whole script is finished. A failed chunk degrades to the offline fallback instead of failing the request.

### Content-integrity invariants

- The server tokenizes the script; the model only labels token indices.
- The renderer never concatenates model-generated words.
- `Content exact = yes` is checked in the eval: flattened tokens must equal the submitted text.
- Fusion removes only a visual space; the token text is unchanged.
- Links are rejected if they are orthographically implausible; joins are whitelist-only.

---

## Evaluation

`docs/evaluation/annotation-eval.md` contains a reproducible run over three scripts × two presets. Current result (2026-11-29):

| Check | Result |
|---|---|
| Content exact | 6/6 yes |
| Function-word group endings | 0 |
| Nuclei on function words | 0 |
| Invalid links | 0 |
| Fallbacks | 0 |
| Average group length | 4.8–5.7 words |
| Max group length | 9 |
| Latency | 3.1–5.8 s per ~100-word script |

The eval is an **invariant and plausibility check**, not a human gold standard. The next gate is a listener study: plain vs. structure+focus vs. full flow, with comprehensibility ratings and fluency measures. The protocol is sketched in [research/02](research/02-l2-pedagogy-and-visual-prosody.md).

Simulated UX rounds and expert reviews live in `docs/evaluation/` as they are completed.

---

## Deploy

The hosted demo is deployed on Vercel. To deploy your own:

```bash
pnpm build
vercel --prod
```

Set the environment variables in the Vercel project (not in the repo). The annotation and TTS routes export `maxDuration = 60` and stream responses; no database is required.

For a self-hosted instance, run `pnpm build && pnpm start` behind a reverse proxy that does not buffer the NDJSON stream.

---

## Privacy and ethics

- **No account, no server database.** The last session is in `localStorage`; “Clear this session” removes it.
- **What leaves the browser:** the script (to DeepSeek for annotation) and a line of text (to MiMo for audio). See [privacy](src/app/privacy/page.tsx).
- **No accent score.** We do not grade accentedness, promise a native identity, or call this accent reduction.
- **Not a replacement for a coach.** Prosody is one channel; segmental accuracy matters too (Quamer et al., 2025).
- **Bias is real and not solved by clarity.** A 2025 meta-analysis finds accent bias persists even when comprehensibility is high (Maindidze & Randall, 2025). We say that on the research page.
- **AI can be confidently wrong.** Low-confidence groups are marked, and any score can be regenerated as another reading.

---

## Limitations / roadmap

- The AI plan is a draft; there is no manual annotation editor yet.
- No user accounts or history sync; sessions are local.
- Reference audio is one General American voice; multi-accent voices are future work.
- Anchor prominence (the second peak) and final lengthening are documented but not yet rendered.
- The hosted beta caps a score at 1,000 words and has a shared daily budget.
- No efficacy claim until a listener study is run.

---

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Motion · Zod · Vitest · Playwright · DeepSeek · Xiaomi MiMo · Vercel.

## License

MIT. See [LICENSE](LICENSE).

## Acknowledgements

The research notes were built with a literature audit across phonetics, L2 pronunciation, CALL, HCI, and social psychology. They are intentionally explicit about what the evidence does **not** support. If you find an error, open an issue — the citations are there to be checked.
