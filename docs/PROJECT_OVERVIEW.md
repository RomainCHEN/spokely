# Spokely: project overview

Read this first. It describes the project as it is now. The historical session
log, with the full investigation trail behind many decisions here, is
[`docs/handoff-2026-12-01.md`](handoff-2026-12-01.md). Where the two disagree,
this document is current.

## What Spokely is

Spokely turns an English script into a prosody score you can read aloud,
without changing a word. It marks breath groups, focus, weak forms, links and
tone on the page, for non-native speakers who know the words but want the
delivery to sound like speech. It is a rehearsal aid, not an accent score: it
does not grade an accent or promise a native identity (see the claims rule in
[`CONTRIBUTING.md`](../CONTRIBUTING.md)).

Hosted at <https://spokely.z-chen.dev>. Stack: Next.js 16, React 19,
TypeScript, Tailwind CSS 4, Zod, Vitest, Playwright, pnpm. Providers: DeepSeek
for annotation, Xiaomi MiMo for synthesis and speech recognition.

## The core invariant

**The model returns token indices only. Every word and punctuation mark on the
page comes from the user's script, and the client checks the reconstruction
exactly before it shows a score.**

This is the one rule no change may break. Concretely:

- The server tokenizes the script (`src/lib/score/tokenize.ts`). The model
  labels groups by token index; it never returns text.
- The normalizer repairs coverage and boundaries against the original token
  list (`src/lib/score/normalize.ts`).
- When the stream finishes, the client rebuilds the score, flattens its tokens
  and compares them one by one with a fresh tokenization of the script. Any
  difference rejects the score (`src/components/studio/studio-client.tsx`,
  the `done` branch of the stream reader: "The score did not reconstruct the
  script exactly").
- Audio-side text changes (spelling out initialisms in `normalizeTtsText`,
  `src/lib/speech.ts`) affect only what is sent to the voice, never the page.

If you touch the tokenizer, normalizer or renderer, add a test that flattens
the output tokens and compares them with the input.

## Architecture map

### Annotation pipeline (script → score)

`POST /api/annotate` (`src/app/api/annotate/route.ts`) streams NDJSON:
`start → paragraph* → done`, so the first lines render before the whole script
is done.

1. **Tokenize** (`score/tokenize.ts`). Normalizes whitespace only. Splits into
   chunks of at most 100 tokens that never cross a paragraph, at sentence,
   then clause, boundaries.
2. **Context brief** (`score/context.ts`). One whole-script DeepSeek call so
   chunks annotated independently stay consistent in terminology and stance.
3. **Annotate per chunk** (`score/annotate.ts`, `score/prompt.ts`,
   `ai/deepseek.ts`). Up to 3 chunks in flight. The model's JSON is parsed
   with Zod (`score/schema.ts`).
4. **Normalize** (`score/normalize.ts`). Repairs coverage and boundaries,
   validates links and joins, caps group length (target 3–8 words), picks a
   nucleus, smooths tones. `mergeBadBoundaries` and `chooseSplit` live here.
5. **Audit and review** (`score/audit.ts`). A deterministic checker lists
   structural problems; if it finds any, a review pass asks the model to fix
   only those.
6. **Fallback** (`score/fallback.ts`). If a chunk fails (timeout, parse error,
   provider error) or the 45 s deadline (50 s for deep read) passes, that
   chunk gets deterministic rhythm rules instead. One bad chunk degrades one
   section; it never invents text.
7. **Assemble** (`score/assemble.ts`). Stats, the final score, and
   `PAUSE_SECONDS`, the pause lengths shared by the duration estimate and the
   audio gaps.

Supporting modules: `score/lexicon.ts` (function words, nucleus repair),
`score/presets.ts` (the four presets: natural, clear, executive, story),
`score/layers.ts` (which marks each preset shows), `score/speech-units.ts`
(sentence groups for playback).

### Reference audio pipeline (score → what you hear)

1. **Chunking** (`score/playback.ts`, `passageChunks`). Continuous playback
   (full script, paragraph, sentence unit) makes one request per paragraph.
   The request text is the paragraph's groups joined by `groupText`, the link
   hints cover all of its groups, the prosody is the last group's, and the
   last group's pause is inserted after the clip (`pauseGapMs`). Inside the
   clip the voice sets its own pauses at the punctuation. A request ends early
   at a `beat` pause (the score's 1.5 s dramatic pause, which the voice never
   makes on its own) when that group's last token ends in sentence or clause
   punctuation, so the next clip starts at a clause boundary; a beat after a
   bare word does not split. A paragraph over `TTS_REQUEST_MAX` splits only at
   sentence ends (`endsSentence` in `score/speech-units.ts`, which knows
   "Dr."), packing whole sentences. One sentence over the cap falls back to
   `groupChunks`, which makes one request per breath group. Each chunk records
   the score line ids it reads (`lineIds`), used for the skip markers. The
   paragraph button and the full script send identical requests for a
   paragraph, so they share one cached clip.
2. **Prosody instructions** (`score/tts-prosody.ts`, `score/tts.ts`). Each
   request carries the group's nucleus, weak words, tone and link hints as a
   natural-language instruction, plus a per-preset style baseline
   (`ttsStyleForPreset` in `ai/mimo.ts`). This is a nudge; see limitations.
3. **Route guards** (`app/api/tts/route.ts`). Rejects cross-site browser
   requests (`origin-guard.ts`), validates the body with Zod, and reserves
   budget before any provider call (`rate-limit.ts`).
4. **Synthesis + verification** (`ai/mimo.ts`, `ai/mimo-asr.ts`,
   `audio-duration.ts`, `speech-verify.ts`). Each synthesized clip first gets
   a length check: the MP3's duration (`music-metadata`) must not exceed
   `3.90 s + 0.48 s × words` (`maxClipSeconds`), otherwise the voice said the
   text twice and the attempt ends as `too-long` without a recognition call.
   Every other clip is transcribed by MiMo speech recognition and compared
   word by word with the sent text. Initialisms must match exactly; ordinary
   words get small allowances calibrated on real transcripts. Bytes that are
   not a readable MP3 count as a failed synthesis. Up to 3 attempts share a
   50 s budget (`canStartAttempt`). Only a verified clip is cached or
   returned. If every attempt fails, the route returns 502 with
   `reason: "verification"`. The real provider-call count (synthesis +
   recognition) is charged to the budget afterwards.
5. **Client playback** (`studio-client.tsx`).
   - Prefetches 2 chunks ahead; nothing more is requested while paused.
   - Trims each clip's edge silence in the browser before caching it
     (`audio-trim.ts`), so the inserted gap is the whole audible pause. A
     final sound under 0.5 s that peaks under 40% of the clip's peak and
     follows at least 1 s of silence is non-speech (MiMo clips sometimes end
     with such a noise) and is cut as well.
   - Inserts the score's own pause after each chunk (`pauseGapMs`).
   - Speed control (`playback-speed.ts`): 0.85×–1.5× via `playbackRate`, with
     gaps scaled by the same factor.
   - A withheld clip in continuous playback is skipped and every line it
     reads is marked `!` (a paragraph clip marks the whole paragraph, and all
     of its lines count in the skipped total); after 3 clips in a row,
     playback stops (recognition being down would otherwise skip the whole
     script). A single line, or a script with only one clip, still stops with
     the message. A wait over 1.2 s past the scheduled pause shows "Checking
     the next line's audio…".

### Pages and UI

- **Landing** (`app/page.tsx`, `components/landing/`): Hero, Gap, Film,
  Method, Science, Mission, PricingFaq, Closing. Static, with JSON-LD,
  sitemap and robots (`app/sitemap.ts`, `app/robots.ts`, `lib/site.ts`).
- **Studio** (`app/studio/page.tsx`, `components/studio/studio-client.tsx`):
  paste → preset → score → layers → playback → teleprompter → export (copy,
  print, JSON). The last session is kept in `localStorage`
  (`spokely.session.v3`).
- **Score rendering** (`components/score/`): `score-view.tsx` draws groups,
  nuclei, weak forms, link arcs, tone contours and the `?`/`!` markers.
- **Teleprompter** (`components/studio/teleprompter.tsx`): the user sets a
  target reading time; scroll speed is container height ÷ that time. Mirror,
  guides, font size, cue toggles.
- **Research and privacy** (`app/research`, `app/privacy`,
  `lib/research-content.ts`), backed by the notes in [`research/`](../research/).
- **Copy and i18n** (`lib/copy.ts`, `lib/i18n.tsx`): English and Chinese.
  `Copy = typeof en`, so every new English string needs a Chinese one or the
  type check fails.

## Known limitations and accepted tradeoffs

- **MiMo is not deterministic, and we can't make it so.** The API exposes no
  seed or temperature. In 12 repeat calls, the per-group stress/tone
  instruction's effect did not reproduce reliably. So word-level prosody
  instructions are a best-effort nudge. Never describe them as a guarantee in
  docs, comments or UI. What we can guarantee is the pause after each clip,
  which the client inserts rather than requesting it from the voice. Pauses
  inside a clip come from the voice.
- **The voice sometimes says the wrong word.** It garbles spelled-out
  initialisms (in 6 calls of "…at NYU.", 1 was clean) and swaps uncommon words
  ("prosody" heard as "positivity", "tragedy"). It also drops or changes a
  short word at the start of a clip, such as "it" after a mid-sentence breath
  pause. Verification is there to stop these clips before anyone hears them,
  and a retry often passes. It mitigates the problem; it does not fix it, and
  it can only catch what the recognizer hears differently. In a real 10-clip
  run on 2026-12-01, 2 clips were withheld and skipped. Re-running
  recognition on rejected clips almost always returned the same wrong
  transcript, so the voice, not the recognizer, is the source.
- **The voice sometimes says the whole text twice.** The recognizer then
  returns the text once, so the transcript check passes. The length check
  covers this: of 131 distinct saved clips (2026-12-01/02), 6 said their text
  two or three times (4 to 18 words, 6.1 to 17.3 s) and 93 read it once and
  passed the transcript check. `3.90 s + 0.48 s × words` rejects all 6 and
  none of the 93, with 0.32 s to spare on each side. Short texts have the
  least room: 4 words allow 5.82 s, a double read of 4 words ran 6.14 s, and
  the slowest correct read of 5 words ran 5.98 s against a 6.30 s limit. A
  slow clip that is wrongly rejected costs one more attempt, not a failure.
  Clips that add a few words after the text (3 of 6 seen) can run under the
  limit and rely on the transcript check. Recalibrate on new real clips
  (labelled with word timestamps) before changing the two constants.
- **Paragraph requests trade pause control for natural delivery.** Inside a
  paragraph, the pauses come from the voice (0.3–0.9 s at punctuation, as
  measured), not from the score's `micro` and `breath` marks. Only the gap
  after each clip and a punctuated `beat` are the score's own. In a listening
  A/B on an interview and a talk sample, paragraph requests sounded clearly
  more natural than one request per breath group in intonation, flow and pace,
  and ran shorter (talk: 44.7 s vs. 58.9 s, 8 vs. 22 provider calls); no clip
  failed verification on its first attempt. Costs: a withheld clip skips its
  whole paragraph, and first audio waits for a whole paragraph clip (6.4–10.9 s
  measured, against 3.7–5.1 s for sentence clips).
- **Verification costs voice budget.** Every attempt is one synthesis call
  plus one recognition call, except a `too-long` attempt, which needs no
  recognition call: 2 calls for a clip that passes first time, up to 6 when
  all 3 attempts run. A retry also adds wait; the "checking" note
  covers waits the prefetch can't hide. Accepted because playing a clip that
  says different words than the page is worse than a slower or skipped line.
- **Limits and caches are per server instance, in memory.** Rate limits,
  daily budgets and the server audio cache live in process maps
  (`rate-limit.ts`, `ai/mimo.ts`). On Vercel each instance has its own.
- **Self-hosting needs a trustworthy proxy.** `clientIp()` trusts
  `x-vercel-forwarded-for` only, which clients can't set on Vercel. Elsewhere
  it falls back to `x-real-ip` / `x-forwarded-for`, which a client can forge
  unless your reverse proxy strips them. The shared daily budgets don't
  depend on IP and still hold.
- **No listener study.** The score's benefit for comprehensibility is not
  proven. See the README's "Evidence and limits" and the claims rule.

## How to work on this project

- **Setup, env vars and commands:** see the [README](../README.md#quickstart).
  `pnpm lint` (tsc), `pnpm test` (Vitest, 191 tests), `pnpm build`,
  `pnpm e2e` (Playwright, 31 tests, mocked annotation and voice APIs; it
  reuses any server already on port 3000, so restart that server after a
  rebuild). `pnpm eval` and `pnpm eval:quality` run real-model annotation
  checks and need the keys.
- **Run all four before a commit:** `pnpm lint && pnpm test && pnpm build &&
  pnpm e2e`. CI is not active: the workflow sits in `docs/ci/` because the
  current GitHub token can't push workflow files (see `docs/ci/README.md`).
- **Test TTS and annotation quality against the real APIs.** Mocks prove the
  plumbing, not the output. Most decisions in this project changed after a
  real measurement (batched vs. per-group audio, silence floors, recognition
  allowances, retry budget). For anything about what the voice says or how
  the annotator groups words, make real calls, keep the sample small and
  bounded, record the numbers, and say how many calls you made. Scratch
  scripts and audio go in `.tmp/` (gitignored). Never call the production
  TTS endpoint for testing; it spends the hosted budget.
- **Deploy discipline:** a push to `main` deploys to production through
  Vercel's Git integration. Build and run a local preview
  (`pnpm build && pnpm start`), let the user listen and review, and push only
  with their explicit approval. After a push, check that the production pages
  return 200 and that the served bundle contains the change.
- **Git hygiene:** stage exact files, never `git add -A`. `next dev` and
  `pnpm e2e` regenerate `AGENTS.md` and can rewrite `next-env.d.ts`; don't
  commit either.
- **Copy:** user-facing text lives in `lib/copy.ts` in both languages. Keep
  the claims rule in `CONTRIBUTING.md`: if you change a claim, change the
  research note behind it.

## Where to look next

- **`mergeBadBoundaries` tightening.** It merges two groups when the second
  starts with a preposition, which can create an over-long group that
  `chooseSplit` then re-splits (the source of "…how we can teach" / "it in
  about ten minutes."). `chooseSplit` now penalizes bad splits; whether the
  merge rule itself should refuse to build an over-long group is undecided.
- **The remaining wrong-word cases.** "Prosody" and a clip that starts with
  "it" after a mid-sentence pause failed all 3 attempts in real runs. Ideas
  not yet tried: a pronunciation hint for uncommon words, and not starting a
  request on a short function word (fold it into the previous chunk). Measure
  each with real calls before keeping it.
- **Prefetch depth.** It is 2 chunks ahead. That removed stalls with normal
  latency, but a verification retry still causes visible waits (3.2 s and
  10.7 s in the 2026-12-01 real run). A wider window would hide more of them
  but spends budget on chunks a user may never reach.
- **Where trimming and verification apply.** Both run on every clip the
  studio plays, including single lines. Open questions: whether trimming
  should move to the server (no MP3 decoder in the Node runtime today), and
  whether short prefixes like "it" need a looser or stricter rule in
  `speech-verify.ts`. Also a small UI flaw: the "checking" note can flash for
  about 0.1 s when a clip arrives just after the 1.2 s threshold.

## Recent changes (2026-12-02)

- **Custom domain.** The site moved from `spokely-studio.vercel.app` to
  `https://spokely.z-chen.dev` (`src/lib/site.ts`'s `SITE_URL`, which every
  canonical, `og:url`, sitemap and robots entry reads from). The old Vercel
  domain still resolves (no redirect configured) but is no longer canonical
  anywhere in the served pages. `promo-src/` and `docs/handoff-2026-12-01.md`
  deliberately still reference the old domain — the former describes an
  already-rendered video, the latter a historical snapshot.
- **SEO fix.** `/studio`, `/research` and `/privacy` each define their own
  `openGraph` object, which in Next.js replaces rather than merges with the
  root layout's `openGraph` — so they were silently missing `og:image`. Fixed
  by giving each page its own explicit `images` entry (`src/lib/site.ts`'s
  `OG_IMAGE` constant). Worth remembering if you add a new page with its own
  `openGraph` export: it needs its own `images` too, the layout's won't apply.
