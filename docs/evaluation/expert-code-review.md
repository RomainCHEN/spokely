# Spokely — Expert Code Review

**Review date:** 2026-11-29, 04:13 +08 (Asia/Shanghai)
**Scope:** Next.js 16 App Router app, API routes, score engine, studio/score UI, tests, Vercel deployment posture.
**Method:** static read of the current working tree, `pnpm test`, `pnpm lint`, `pnpm exec playwright test`, `pnpm build`, short live API calls, and small non-committed Playwright/tsx probes under `/tmp`.
**Constraint:** no application code or tests were modified. This document is the only file written.

> **Snapshot caveat.** The tree was being edited concurrently during this review (preset default changed to `clear`, `anchor` feature added, teleprompter focus trap added, retries added, the e2e test updated). There is no `.git` directory in this checkout, so there is no commit hash and no diff to pin. Line references below are to the tree at **04:12**. The final verification at **04:11–04:12** is authoritative: **unit tests, lint, build, and Playwright all pass.** An intermediate run at 04:09 was red for one e2e test after the default preset changed; the test was updated at 04:11 and the final run is green. Re-verify line numbers if the tree changes again.

---

## 1. Verdict

The core architecture is sound and, in one important sense, unusually disciplined: **the model never supplies text**. It supplies token indices, and the renderer reads text from the original token array. That structurally prevents the classic "LLM rewrote the script" failure. Zod validates the model plan, the deterministic fallback covers invalid JSON, and the stream is assembled in paragraph order.

However, the platform does **not yet keep the promise "the platform never changes the user's words" end to end.**

**P0:** a truncated or killed annotation stream is silently accepted as a complete score. The client builds a "ready" score from whatever paragraphs arrived before EOF, with no completeness check. In a live probe, a mocked stream with 4 expected chunks and 1 delivered paragraph produced a one-line, five-word score with **no error, no stale banner, and an enabled copy/export path** — the user's remaining words were simply absent. This is reachable in production when the Vercel function hits `maxDuration = 60`, when a provider timeout aborts a chunk, or when one NDJSON line is malformed. This is a release blocker because it breaks the central product promise and presents partial output as authoritative.

There is no evidence of a P0 security issue: no `NEXT_PUBLIC_` secret, no server env names in the client bundle, no `dangerouslySetInnerHTML`, and model-provided strings are rendered through React (escaped) or used only in `title`/`aria-label` attributes. The API keys remain server-side in the reviewed tree.

There are seven important (P1) issues besides the P0: long paragraphs get fake paragraph breaks, preset/accent changes leave a mislabeled old score, "Copy as text" injects markdown, pause, and tone characters, the rate limiter is per-instance and unbounded, the retry budget can exceed `maxDuration` several times over, the teleprompter hijacks Space and loses focus, and a locale-sensitive date causes a confirmed React hydration error. The Playwright suite is green in the final run; an intermediate run was red after the default preset changed before the test was updated (see §7).

---

## 2. Severity summary

| ID | Severity | Finding | Primary location |
|---|---|---|---|
| P0-1 | **P0 — blocker** | Truncated stream is published as a complete score | `src/components/studio/studio-client.tsx:284-287` |
| P1-1 | P1 | Chunk boundaries become paragraph boundaries | `src/lib/score/tokenize.ts:132-159`, `src/lib/score/annotate.ts:56-62` |
| P1-2 | P1 | Preset/accent changes do not invalidate or relabel the score | `src/components/studio/studio-client.tsx:94-104`, `:128`, `:663` |
| P1-3 | P1 | "Copy as text" is not verbatim: adds `**`, pause slashes, tone glyphs | `src/components/studio/studio-client.tsx:63-81` |
| P1-4 | P1 | Rate limiting is per-instance; bucket maps are unbounded | `src/lib/rate-limit.ts:8-9`, `:30-72`, `:81-96` |
| P1-5 | P1 | Nested retries can run far past `maxDuration = 60` | `src/lib/score/annotate.ts:46-70`, `src/lib/ai/deepseek.ts:53-90` |
| P1-6 | P1 | Teleprompter hijacks Space; no focus restore; scroll region not focusable | `src/components/studio/teleprompter.tsx:110-149` |
| P1-7 | P1 | Confirmed SSR hydration error from `toLocaleDateString()` | `src/components/studio/studio-client.tsx:663` |
| P2-1 | P2 | ASCII-only lexicon; CJK treated as punctuation; curly apostrophes break weak forms | `src/lib/score/lexicon.ts:39-48`, `:57-67` |
| P2-2 | P2 | Nucleus can land on a punctuation-only token | `src/lib/score/normalize.ts:370-385`, `src/lib/score/fallback.ts:92-94` |
| P2-3 | P2 | Late moves can exceed the hard 9-token group limit; anchor stress inconsistent | `src/lib/score/normalize.ts:249-267`, `:356-357`, `:387-401` |
| P2-4 | P2 | Corrupt/old localStorage score crashes the studio; reset re-saves an empty session | `src/components/studio/studio-client.tsx:132-144`, `:307-322` |
| P2-5 | P2 | TTS cancel leaves a spinner; reset/rescore can play stale audio | `src/components/studio/studio-client.tsx:324-377` |
| P2-6 | P2 | Copy/JSON export are no-ops during scoring; export metadata can disagree with score | `src/components/studio/studio-client.tsx:379-408` |
| P2-7 | P2 | TTS cache: duplicate concurrent work, byte-count drift, per-instance only | `src/lib/ai/mimo.ts:17-32`, `:54-61` |
| P2-8 | P2 | Fallback warning exposes provider/env details; TTS error logs provider text | `src/lib/score/annotate.ts:69-73`, `src/lib/ai/deepseek.ts:64-67` |
| P2-9 | P2 | API hardening: 429 lacks `Retry-After`, errors lack `no-store`, no body cap | `src/app/api/annotate/route.ts:23-60` |
| P2-10 | P2 | No security headers; hard-coded metadata base; no OG image | `next.config.ts:3-8`, `src/app/layout.tsx:26-57` |
| P2-11 | P2 | A11y names/i18n gaps: unnamed deep switch, radio arrow keys, hard-coded English, English score under `lang="zh-CN"` | `src/components/studio/studio-client.tsx:530-543`, `src/lib/i18n.tsx:30-32` |
| P2-12 | P2 | All content pages are client components; both locales + research content ship everywhere | `src/components/landing/hero.tsx:1`, `src/app/research/page.tsx:1` |
| P2-13 | P2 | Client work per keystroke; unused `motion` dependency; teleprompter eagerly imported | `src/components/studio/studio-client.tsx:125`, `package.json` |
| P2-14 | P2 | Duration/rounding nits; dead `estimateSeconds`; `PAUSE_SECONDS` can yield `NaN` | `src/lib/score/assemble.ts:11-31`, `src/components/studio/teleprompter.tsx:253-255` |
| P2-15 | P2 | Protocol/robustness: silent JSON line drops, no client fetch timeout, duplicate events not deduped | `src/components/studio/studio-client.tsx:259-299` |
| P2-16 | P2 | Missing test layers: no route tests, no partial/error/abort/rate-limit/a11y tests | `tests/` |

---

## 3. P0 — release blocker

### P0-1. A truncated/aborted stream is silently published as a complete score

**Where**

- `src/components/studio/studio-client.tsx:284-287`:
  ```ts
  if (!sawDone && collected.length) {
    setScore(buildScore(collected, preset, accent));
    setPhase("ready");
    scrollToScore();
  }
  ```
- `src/components/studio/studio-client.tsx:277-282` silently ignores a trailing line that fails `JSON.parse` (only `SyntaxError` is swallowed).
- `src/components/studio/studio-client.tsx:292-298` also promotes a partial score to `ready` inside the `catch` after an error, relying on a banner that may be cleared or unnoticed.
- Server termination paths: `src/app/api/annotate/route.ts:10` (`maxDuration = 60`); `src/lib/ai/deepseek.ts:53-90` (timeouts/retries); `src/lib/score/annotate.ts:46-70` (second retry layer).
- The export path trusts the partial object: `src/components/studio/studio-client.tsx:379-408`.

**Evidence (live probe, not a repo test)**

A mocked NDJSON response with `start` claiming `chunks: 4`, one `paragraph` event, and **no `done` event** produced:

- `.score-line` count: **1**
- displayed stats: **5 words · 1 group · 3s** (the submitted script had 31 sentences)
- error block: **absent**
- stale banner: **absent**
- primary button: **"Score again"** (looks like a completed score)

The partial score is then rendered in the studio, teleprompter, print, and copy/JSON export. The user has no indication that most of the script was never annotated.

**Why it is reachable**

`maxDuration = 60` is a hard ceiling. The annotation pipeline can exceed it several times over (see P1-5), and a function killed at the ceiling does not send an `error` event; the HTTP stream simply ends. A provider timeout or an unexpected chunk rejection can produce the same EOF. A single malformed final NDJSON line is explicitly ignored.

**Fix (concrete)**

1. Do not enter `phase: "ready"` unless a `done` event was received **and** completeness is proven:
   - compare `collected.length` with the `chunks` from the `start` event (`meta.total`);
   - compare `done.stats.words` and the flattened group tokens with `tokenizeScript(scoredScript)`; require exact ordered token equality;
   - reject duplicate paragraph indices (dedupe by index; a duplicate currently duplicates words in `buildScore` because only the display `Map` dedupes).
2. On EOF without `done`, set an explicit `incomplete` phase. Keep the partial lines only as a visually labeled preview; disable copy, print, teleprompter, and JSON export until the score is complete.
3. Add a server-side `done` payload with `coverage: { chunks, tokens, scriptHash }`; client verifies it. Add a heartbeat event so a killed stream is distinguishable from a connection that is merely slow.
4. Give the client reader a timeout (for example `AbortSignal.timeout` on the fetch or an idle timer), so a half-open Vercel connection does not leave the UI in "scoring" forever.
5. Add tests for: no `done`, malformed final line, duplicate paragraph, a killed stream after 3 of 10 chunks, and a `done` whose stats disagree with the paragraphs.

**Impact if not fixed:** the central promise is violated by omission. This is the one finding I would block a deploy on.

---

## 4. P1 — important

### P1-1. Chunk boundaries become paragraph boundaries in the score

**Where:** `src/lib/score/tokenize.ts:132-159` splits a long source paragraph into up to 100-token chunks and records `paragraph`, `firstOfParagraph`, `lastOfParagraph`, and `position` on each chunk. But `src/lib/score/annotate.ts:56-62` maps **each chunk** to a `ParagraphScore`, and `src/lib/score/annotate.ts:149-153` computes `done.stats` from those chunks. `src/lib/score/assemble.ts:44` preserves them as `score.paragraphs`; `src/components/score/score-view.tsx:191-192` renders every `score.paragraph` as a `.score-para` with a dashed rule and extra margin; `src/components/studio/studio-client.tsx:806-814` joins them with `\n\n` in "Plain" view. `stats.paragraphs` therefore counts chunks, not source paragraphs.

**Evidence:** a single 12-sentence paragraph (156 words) produced:

```
source paragraphs 1
chunks 2               (91 + 65 tokens, both chunk.paragraph = 0)
score paragraphs 2
stats.paragraphs 2
plain text contains \n\n = true
chunk 1 ends "... paragraph test today."
chunk 2 starts "This sentence ..."
```

The user never wrote a paragraph break; the score invents one, and the break can fall mid-sentence. The `start` event reports source `paragraphs`, while `done`/score stats report chunks, so the two numbers disagree.

**Fix:** carry a `paragraph` index (already available) through `AnnotationEvent`/`ParagraphScore` and merge chunks by that index before `buildScore`, concatenating groups and preserving the original paragraph text; or render chunk continuations as lines inside one `.score-para` without paragraph spacing. Compute `stats.paragraphs` from source paragraphs. Add a test: one paragraph >100 tokens must yield `score.paragraphs.length === 1` and a plain-text view without invented blank lines.

### P1-2. Changing preset or accent after scoring leaves a mislabeled old score

**Where:** `src/components/studio/studio-client.tsx:94-104` holds `preset`/`accent`/`layers` as the live controls. `handlePresetChange` at `:120-123` changes preset and layers but does not touch the existing score. `isStale` at `:128` compares only `scoredScript !== script`; it ignores preset and accent. The header label at `:487`, the print header at `:663`, and the JSON export at `:390-408` all read the **current** controls, while the score object still carries its original `preset`/`accent`. In-flight scoring captures the old closure at `:249`, `:285`, and `:294`, so a control change mid-stream produces a score built with old settings but a UI showing new ones.

**Evidence:** after scoring, switching the radio from Natural to Clear left the score visible and `isStale` false; the score's `preset` remained the old value while the surrounding labels used the new one. This is a silent mismatch between what the page says it is and what the score actually is.

**Fix:** add `scoredPreset`/`scoredAccent` to the session; include them in `isStale`; render the preset/accent labels from `score.preset`/`score.accent`; and either disable preset/accent controls while `phase === "scoring"` or abort/restart cleanly. Export `score` plus its own metadata; if the export includes top-level `preset`/`accent`, copy them from the score, not from live state. Add a test for changing preset after score and mid-flight.

### P1-3. "Copy as text" is not verbatim

**Where:** `src/components/studio/studio-client.tsx:63-81` (`scoreToText`):

- wraps stress-2 tokens in `**...**`;
- appends pause markers ` /`, ` //`, ` ///` and a tone glyph (`↘`, `↗`, `→`) after each group;
- labels the action "Copy as text" at `:641-646`;
- the FAQ claims "not a word moved" at `src/lib/copy.ts:238` and `:258`.

**Impact:** a user who copies the score into an editor or another teleprompter does not get their script back. The letters survive, but the byte stream contains markdown emphasis, pause punctuation, and tone glyphs, and the UI does not say it is a marked-up copy. This is the second place where the promise is weaker than the marketing. (The latest revision removed the `‿` link marker and the join-space removal, which is an improvement; the remaining markers still break verbatim copy.)

**Fix:** add a separate **"Copy script (verbatim)"** action that copies `scoredScript` exactly; rename the current action "Copy marked score"; or strip `**`, pause markers, and tone glyphs when the user asks for text. Add a round-trip test asserting `copy(score) === original script` for the verbatim action, including punctuation and Unicode.

### P1-4. Rate limiting is per-instance and the bucket maps are unbounded

**Where:** `src/lib/rate-limit.ts:8-9` keeps `buckets`, `ttsBuckets`, and `globalWordCount` in module memory. `:30-72` increments them per request; `:67-71` only sweeps **expired** buckets when `size > 5000`, so a stream of fresh spoofed/rotating IPs grows the map without bound and makes every subsequent request O(n). `:81-96` has no size cap or sweep for `ttsBuckets` at all. `src/app/api/annotate/route.ts:52-60` and `src/app/api/tts/route.ts:27-33` rely on these counters for the advertised "shared daily budget".

**Impact on Vercel:** each serverless instance has its own budget. Cold starts and parallel instances reset the counters; an attacker (or ordinary traffic) can exceed the documented daily cap without hitting the limit. Rotating IPs can grow memory until the function is recycled. The FAQ's "shared daily budget" is not true across instances. `clientIp` at `:75-79` trusts the first `X-Forwarded-For` value; Vercel's current docs say it overwrites XFF for anti-spoofing, but a security-sensitive limiter should not depend on that; prefer the platform's sanitized header (`x-vercel-forwarded-for` or `x-real-ip`) and validate the shape.

**Fix:** use Vercel KV/Upstash Redis or Vercel WAF rate limiting for the real limit; keep the in-memory map only as a best-effort per-instance burst guard. Cap the maps with LRU/TTL eviction (evict oldest, not just expired), sweep periodically, and apply the same cap to TTS. Document the per-instance fallback and set conservative budgets. Add tests for hour/day boundaries, 40th/41st request, 90th TTS request, unique-IP growth, and spoofed headers.

### P1-5. Nested retries can run far past `maxDuration = 60`

**Where:**

- `src/lib/score/annotate.ts:46-70`: `annotateChunk` now retries the **whole** `callDeepSeek` + parse + normalize path twice.
- `src/lib/ai/deepseek.ts:53-90`: `callDeepSeek` itself retries twice; each attempt has a 30 s timeout (non-deep) or **55 s** (deep) at `:62`, plus sleeps at `:69`/`:88`.
- `src/lib/ai/mimo.ts:73-101`: TTS retries twice with a **50 s** timeout each, plus a 600 ms sleep.
- `src/app/api/annotate/route.ts:10` and `src/app/api/tts/route.ts:7`: `maxDuration = 60`.

Worst case per chunk: `2 (outer) × 2 (inner) × 55 s` ≈ 220 s for deep annotation; ≈ 120 s non-deep. TTS worst case ≈ 100.6 s. The route is guaranteed to be killed before those finish. A killed function does not send `error` or `done`, which feeds P0-1.

**Fix:** make one retry layer, ideally at the outer pipeline, and pass a deadline based on `Date.now()` + a budget smaller than `maxDuration` (e.g. 45 s for annotation). Do not retry parse/schema errors with the same cost profile; they usually need a different prompt or fallback. If the plan supports it, raise `maxDuration` (Pro/Fluid) and set provider timeouts with explicit headroom. For TTS, one 50 s attempt is enough; a second attempt cannot fit in 60 s. Add slow-provider tests with a fake clock or an injected fetch.

### P1-6. Teleprompter keyboard behavior

**Where:** `src/components/studio/teleprompter.tsx:110-149`. The global `keydown` handler checks only `INPUT`, `TEXTAREA`, `SELECT` at `:113-114`. It intercepts **Space** at `:134-136` and calls `preventDefault()` + `toggle()` for every other focused element, including the Close/Start/Exit/Mirror buttons. The dialog now correctly focuses the close button on open (`:55-63`) and has a focus trap (`:118-133`), but pressing Space on that close button starts the scroll instead of closing. On Escape, focus is not restored to the "Rehearse" trigger (`:110-149` has no previous-focus capture); the probe found `document.activeElement` was `BODY` after close. The scroll container at `:237-240` has no `tabIndex`, so keyboard users cannot focus it and use Arrow/PageDown to read manually.

**Evidence:** focus was on "Exit rehearsal"; pressing Space left the dialog open and started the scroll (`Pause` visible after the countdown). Escape then moved focus to `BODY`.

**Fix:** ignore Space when `target.closest("button, a, summary, input, textarea, select, [contenteditable]")`; only use the global toggle when focus is on the overlay/body. Capture the trigger element before opening and restore focus on close. Give the scroll region `tabIndex={0}`, `role="region"`, and an `aria-label`, and support ArrowUp/Down/PageUp/PageDown. Add Playwright tests for Space on Close/Start and focus restoration.

### P1-7. Confirmed SSR hydration error from a locale-sensitive date
**Where:** `src/components/studio/studio-client.tsx:663` renders `new Date().toLocaleDateString()` in the always-present print header (`hidden print:block`). This is a client component that is pre-rendered on the server, and the expression runs at server render and again at hydration. Server and browser locales/time zones differ.

**Evidence:** loading `/studio` with Playwright locale `zh-CN` and timezone `Asia/Shanghai` produced a page error:

> "Hydration failed because the server rendered text didn't match the client. As a result this tree will be regenerated on the client."

The page recovers, but the whole tree is discarded and re-rendered; this is a real React error in the default locale of a large part of the target audience.

**Fix:** render the date only after mount (a `mounted` flag or `useEffect` state), or use a fixed formatter with an explicit locale/timeZone derived from a stable source. If the date is not important inside the score, render it in a small client-only component with `suppressHydrationWarning` as a last resort. Add a hydration test for `zh-CN`/`Asia/Shanghai` and a UTC server default.

---

## 5. P2 — polish and hardening

### P2-1. ASCII-only lexicon and smart punctuation

`src/lib/score/lexicon.ts:39-48` (`bareWord`, `isPunctuationToken`) uses `[a-z0-9]`. Consequences:

- CJK/Cyrillic/Arabic tokens (and even CJK punctuation-adjacent words) are classified as **punctuation**: no stress, no weak form, no link, and `findNucleus` falls back to the last token. A CJK script is accepted by the API but annotated as if every token were punctuation.
- Typed curly apostrophes (`don’t`, `I’m`, `it’s`, U+2019) do not match the ASCII `FUNCTION_WORDS` / `STRESSED_FUNCTION_WORDS`, so they are treated as content words: `don’t` can be made the nucleus, cannot be weakened, and `isBoundaryWord` returns false. The sample/test text uses curly quotes, so this is not hypothetical.

**Fix:** use Unicode property escapes (`/\p{L}|\p{N}/u`) for word detection, normalize U+2019/U+2018 to `'` for lexicon lookup only (never mutate the rendered token), and either reject non-Latin scripts with a clear message or define their behavior. Add tests for `don’t`, `I’m`, `你好`, `Привет`, `3.14...`, and emoji-only tokens.

### P2-2. Nucleus on a punctuation-only token

`src/lib/score/normalize.ts:370-385`: `pickNucleus` can return `findNucleus(...) - range.start`, and `findNucleus` returns `end` when every token is punctuation. The code then does `slice[nucleus].stress = 2`. A group created from `["—", "..."]` or a leading dash group gets a stress-2 punctuation token, a tone contour under it, and a `nucleus` index that violates the prompt's own rule. `src/lib/score/fallback.ts:92-94` has the same issue when `findNucleus` falls through to a punctuation token.

**Fix:** only assign a nucleus when a non-punctuation token exists; if not, merge the group with a neighbor or mark it as unrenderable. Add tests for `normalizePlan([{start:0,end:1}], ["—","..."])`, a punctuation-only first group, and a one-token punctuation group.

### P2-3. Group-length and anchor invariants

`src/lib/score/normalize.ts:249-267` (`moveEdges`) runs **after** `splitOversized` at `:355-357` and only checks `nextLength < 11`, not `MAX_GROUP_TOKENS = 9`. It can move tokens until the next group exceeds 9. Concrete reproduction (current tree):

```ts
normalizePlan(
  [{ start: 0, end: 8 }, { start: 9, end: 13 }],
  "alpha beta gamma delta in that which of to and the a one two".split(" "),
)
// → groups of [4, 10]; the second group has 10 tokens, over the hard max of 9
```

The hard maximum in the prompt is not a hard invariant in the output. A 5,000-plan random fuzz did not hit it, but the two-range case above does; add a final cap or re-run `splitOversized` after moves. The new anchor feature (`:387-401`) sets `anchor` and `stress = 2`, but the visual-weight pass at `:491-506` resets the anchor's stress to 1 for groups of ≤5 while still rendering its dot; the legend shows the anchor as bold + dot, so the mark and weight can disagree. Decide whether the anchor is a prominence (keep 2) or a secondary mark (don't set 2), and exclude it from the "extra 2" reduction or document it.

### P2-4. Corrupt/old localStorage crashes the studio; reset re-saves an empty session

`src/components/studio/studio-client.tsx:132-144` validates only `version === 1` and `Array.isArray(paragraphs)`. It does not validate `stats`, `groups`, `tokens`, `preset`, or `createdAt`. A stored score with `paragraphs` but no `stats` reached `Score` rendering and crashed with `Cannot read properties of undefined (reading 'words')` (probe: blank page, no `.score`, body ~70 chars). There is no error boundary around the studio or `ScoreView`.

`reset` at `:307-322` removes the key, but the persistence effect at `:158-168` is still active and debounces a new write 450 ms later. The probe found `spokely.session.v3` present after "Clear this session", containing `{"script":""...}` (168 bytes). The privacy page says the control "removes it"; it does not, it replaces it with an empty record. The reset also does not abort an in-flight TTS request, clear `ttsError`, or revoke cached blob URLs.

**Fix:** parse the stored session with a Zod schema and drop invalid entries; wrap the studio in an error boundary; add a `suppressPersist` ref or skip the write when a reset generation is active; remove the key after the state settles; clear TTS state and abort requests. Add tests for missing `stats`, missing `groups`, non-array `paragraphs`, quota error, and reset persistence.

### P2-5. TTS cancel leaves a spinner; reset/rescore can play stale audio

`src/components/studio/studio-client.tsx:324-377` increments `playToken` at the start, but the "currently playing" branch at `:327-332` pauses audio, sets `playingGroup` to null, and returns **before** the `try`/`finally` that clears `loadingGroup`. If the line is still loading, `loadingGroup` stays set forever. The live probe clicked Play then Pause during a 1.5 s mocked TTS request; the spinner was still present 2.2 s later. Separately, `reset` (`:307-322`) and `handleScore` (`:199-212`) set `playingGroup` to null and pause the old audio but do **not** increment `playToken` or abort the TTS fetch. A request that resolves after reset/rescore sees the unchanged token and creates an `Audio` object, so stale audio can play over a cleared/new score.

**Fix:** keep an `AbortController` for the TTS fetch; increment a generation token in `reset`/`handleScore`; always clear `loadingGroup` in the cancel branch; ignore `onended` from an old audio element via a token check. Add a Playwright test with a delayed TTS route and a click-to-cancel.

### P2-6. Copy/JSON export during scoring are no-ops; export metadata drifts

`src/components/studio/studio-client.tsx:379-408` uses the `score` state, while the export buttons are enabled based on `shownScore` (`:618-650`), which is the live partial score during `phase === "scoring"`. During scoring, Copy and Download JSON are clickable but `score` is null, so they silently do nothing. `downloadJson` exports the **current** `script` and `preset`/`accent` alongside `score`, so after a preset edit or script edit the top-level fields and the score disagree. Printing a stale score has no stale warning because the banner is `no-print`.

**Fix:** disable export explicitly while `phase !== "ready"`, use `shownScore`/`scoredScript`/`score.preset` consistently, and include the stale/incomplete marker in print or refuse to print. Add tests for export during scoring and after a preset change.

### P2-7. TTS cache correctness and scope

`src/lib/ai/mimo.ts:17-32` (`remember`) adds `audio.byteLength` after `cache.set`; two concurrent requests for the same text can both miss, both fetch, and both `remember` the same key, so one entry is counted twice and `cacheBytes` drifts upward permanently. There is no in-flight promise map, so duplicate same-text requests duplicate provider cost. The 24 MB bound is per instance, not global; `Cache-Control: private, max-age=86400` (`src/app/api/tts/route.ts:41`) lets the browser retain audio for a day. The privacy page was updated during this review to disclose the browser cache (privacy/page.tsx:25), so the remaining issues are per-instance scope, duplicate provider work, and byte-count drift. `X-Spokely-Cache` and `X-Spokely-Latency` are emitted to the client.

**Fix:** add an in-flight `Map<key, Promise<TtsResult>>`; recompute or clamp `cacheBytes`; cap entry count as well as bytes; document the browser cache in the privacy page; consider removing debug headers in production. Add concurrent same-text and eviction tests.

### P2-8. Error detail leakage in fallback warnings and logs

`src/lib/score/annotate.ts:69-73` builds `warning: "Offline rhythm rules used: " + error.message` and sends it to the client (and stores it in the score/export). `src/lib/ai/deepseek.ts:64-67` embeds the provider response body; `src/lib/ai/mimo.ts:85` embeds up to 240 chars. This can expose provider names, model/config state, and environment variable names (e.g. `DEEPSEEK_API_KEY is not configured`) to end users. It does not expose the key itself, but it is unnecessary information disclosure and makes the product look broken. Server logs also include provider detail.

**Fix:** map errors to stable codes (`provider_auth`, `provider_timeout`, `invalid_plan`, `offline`) and return a generic user message; log structured details server-side with request IDs, never the prompt/script. Add tests asserting 401/500/abort responses do not contain env names or provider bodies.

### P2-9. API hardening

- `src/app/api/annotate/route.ts:23-25` and `src/app/api/tts/route.ts:19-25`: error responses have no `Cache-Control: no-store`; add it.
- `src/app/api/annotate/route.ts:54-60`: 429 includes `retryAfter` in the JSON body but no `Retry-After` header; add the header and make the client respect it.
- `src/app/api/annotate/route.ts:13-19` caps the script at 14,000 chars, but the JSON body can carry arbitrarily large unknown fields. Vercel's 4.5 MB request limit is the only outer bound; add a `Content-Length` check and a small `z.object().strict()`-style policy where appropriate, or reject bodies over a known budget.
- `src/app/api/annotate/route.ts:40` now defaults `preset` to `"clear"`; this matches the UI default, but external callers that omit preset get a different behavior than the earlier API. Document the default.
- There is no `Origin`/CSRF check. There is no auth, so the impact is budget abuse rather than account takeover; a cross-origin JSON POST is preflighted, which limits browser abuse, but a server-side caller can still burn the shared budget. Combine with the rate-limit fix.

### P2-10. Security headers and metadata

`next.config.ts:3-8` has no `headers()`; responses in dev show no `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, or frame protection. `layout.tsx:26-57` hard-codes `metadataBase` to `https://spokely.vercel.app`, so previews and custom domains emit incorrect canonical/OG URLs, and there is no `og:image` despite `summary_large_image`. Add a headers policy (at least `default-src 'self'`, `img-src 'self' data:`, `script-src 'self' 'unsafe-inline'` or a nonce as Next requires, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`) and derive `metadataBase` from `VERCEL_URL`/an env var, with a default.

### P2-11. Accessibility names and i18n

- `src/components/studio/studio-client.tsx:530-543`: the `role="switch"` "Deep read" button has no accessible name; the visible label is a sibling `<p>`. Add `aria-labelledby` (and an `id`) or `aria-label`.
- `src/components/studio/preset-picker.tsx:11,20-24`: `role="radiogroup"` contains `role="radio"` buttons, but there is no roving tabindex or Arrow-key handling, which is expected for a radio group. The group's `aria-label="Annotation preset"` is hard-coded English in the Chinese UI.
- `src/components/studio/layer-toggles.tsx:26`: the container has `aria-label={t.legend.focus}` ("Focus"/"焦点") but no role; it reads as a group labeled "Focus" rather than "Score layers".
- `src/components/score/score-view.tsx:43-44`: `sounds like` and `link:` are hard-coded English in `title`/hints; the rest of the UI is localized. `:78` labels every play button "Hear this line" with no line context; add the line text or an `aria-describedby`. `:153-159` exposes the uncertainty explanation only via `title` on a non-focusable span.
- `src/lib/i18n.tsx:30-32` sets `<html lang="zh-CN">` for Chinese UI. The script being annotated is English, but `ScoreView` does not set `lang="en"` on the score; a screen reader using the page language will pronounce English words with a Chinese voice. Add `lang="en"` (or the detected script language) on the score container, and keep the UI language independent.
- `html lang` is initially `en` and changes in an effect, so Chinese users get an English screen-reader voice until hydration; acceptable but document or set via a cookie for SSR.

### P2-12. Client bundle and performance

- All landing sections, the research page, the privacy page, and the header/footer are `"use client"` because they call `useLang` (`src/components/landing/hero.tsx:1`, `sections.tsx:1`, `src/app/research/page.tsx:1`, `src/components/site-header.tsx:1`). The client bundle therefore ships **both** language copies (`src/lib/copy.ts` ~33 KB source), the 27 KB `research-content.ts`, the preset prompt strings, and the demo scores to every route.
- Final build measurement: **808,263 bytes of JS** across `.next/static/chunks` and **193,460 bytes of woff2** (9 files). Next 16's build output did not print per-route First Load JS; these are totals, not a single route. The fonts are self-hosted with `display: swap` (good).
- `src/components/studio/studio-client.tsx:125` calls `tokenizeScript` on every keystroke, which constructs an `Intl.Segmenter` and segments the whole script; at 14,000 chars this can jank typing. Use a cheap `split(/\s+/)` counter for the UI and debounce the full tokenizer, or run it in a worker.
- `motion` is in `dependencies` but no source imports it (`grep` found no `from "motion"`). Remove it. The teleprompter is eagerly imported into the studio bundle; `next/dynamic` would defer its ~large component until "Rehearse".
- `src/lib/score/assemble.ts:11-18` exports a duplicate `estimateSeconds` that is not used; dead code. `scoreToText` uses `group.tokens.indexOf(token)` inside a `forEach` (`studio-client.tsx:74`), O(n²); use the loop index.

**Fix direction:** make the language provider a small client island and keep the static landing/research content server-rendered, or at minimum split the translation dictionaries per route and dynamic-import non-critical sections. Measure First Load JS with `@next/bundle-analyzer` before/after.

### P2-13. Duration, rounding, and invalid pause

`src/components/studio/teleprompter.tsx:253-255` computes `Math.max(1, Math.round(score.stats.estimatedSeconds / 60))`, so a 30-second score says "about 1 min". Use `formatDuration` or `<1 min`. `src/lib/score/assemble.ts:16` indexes `PAUSE_SECONDS[g.pause]`; a corrupted/localStorage score with an unknown pause yields `NaN` and `formatDuration(NaN)` produces `NaN:NaN`. Validate pauses on load or default to 0. `estimateSeconds` at `:11-18` duplicates `buildStats` and invites drift.

### P2-14. Peak/say/joinHint display quality

- `src/components/score/score-view.tsx:25-38` highlights the **first** case-insensitive occurrence of `peak`. For `banana` with peak `"na"` it highlights the first `na`, not the intended syllable. Store a peak offset or require an exact `{start,length}` from the model; validate it against the token.
- `token.say` and `token.joinHint` are only rendered in a hover `title` (`:40-45`, `:143`). Mobile and keyboard users cannot discover them, and the prompt spends significant effort generating `say`. Either render a small accessible expansion or drop the field from the contract.
- The new `anchor` field is not included in `scoreToText`, so a second prominence disappears from copied text. Decide whether the copy format includes anchors.

### P2-15. Stream robustness

- `src/components/studio/studio-client.tsx:267-272` silently `continue`s on any `SyntaxError` from a line. A malformed line is dropped, and if the rest arrives with `done`, the score is silently missing that chunk. Count parse failures and fail the score (or retry the stream) instead of dropping.
- No client-side timeout on `reader.read()`; a half-open connection leaves the UI in "scoring" until the user presses Stop.
- `collected.push(...)` + `collected.sort(...)` and a separate `Map` for display means duplicate paragraph indices can produce duplicate words in `buildScore`. Dedupe by index in the array or build the final score from the Map.
- In `src/lib/score/annotate.ts:107-130`, pending promise rejections are only observed while a `Promise.race` is attached. If the consumer is closed between `startNext()` and the next race (e.g. `controller.enqueue` throws), a later rejection can be unhandled. Add a final `Promise.allSettled(pending.values())` in a `finally`, or attach a no-op catch at creation.

### P2-16. Test coverage and CI signal

The current suite is 18 unit tests in one file plus 2 mocked Playwright tests. It does not cover the API routes, rate limiting, TTS, abort, partial streams, malformed model output beyond a few cases, the client state machine, localStorage, hydration, or accessibility. The e2e suite is green in the final run, but it is a narrow mocked happy path. This is a release-gate gap, not just a nicety.

---

## 6. Does the platform ever change the user's words?

### What holds

1. **The engine is index-based.** `RawGroupSchema` has indices only; `normalizePlan` slices `texts` and never assigns to `token.text`. Model `peaks`, `say`, `linkHint`, and `joinHint` are hints, not replacements. This is the strongest design decision in the codebase.
2. **Tokenization preserves token identity.** For ordinary text, `tokenizeScript` normalizes whitespace but keeps every token's characters and order. The existing tests cover curly quotes, em dashes, ellipses, numbers, one long word, and out-of-range ranges.
3. **Coverage is structurally enforced.** `buildRanges`, `repairTiny`, `mergeBadBoundaries`, `splitAtPunctuation`, and `splitOversized` all operate on contiguous ranges; the group loop slices the original token array. A 5,000-plan fuzz on the current `normalizePlan` found **0 coverage failures** (every output flattening equaled the input tokens) and no thrown errors. `fallbackGroups` also preserves the input.
4. **The server does not trust model text.** Invalid JSON/schema falls back to deterministic rhythm rules; a model that outputs 100 groups or a bad tone/pause cannot inject characters.
5. **Prompt-injection resistance is explicit.** `src/lib/score/prompt.ts:18` tells the model the token list is data and commands inside it must be annotated, not followed. Since the model cannot emit text, even a successful injection cannot alter the rendered script; the worst case is bad labels or invalid JSON → fallback.

### What breaks the promise

1. **P0-1 is a direct violation.** A partial stream omits the user's remaining words entirely, with no warning. This is not a rewrite; it is silent loss, which is worse for a rehearsal tool.
2. **P1-3 is a weaker violation.** "Copy as text" adds `**` emphasis, pause slashes (`/`, `//`, `///`), and tone glyphs. The letters survive, but the exported text is not the user's script. The UI should not call that verbatim.
3. **P1-1 changes structure, not letters.** The FAQ explicitly allows line breaks/spacing/typography, so this is not a literal word change, but the "Plain" view claims "Same words. No cues." while adding paragraph breaks the user did not write. Fix it for trust, not for the literal promise.
4. **No explicit end-to-end validation.** `src/lib/copy.ts:238` says "The studio validates that every token in the score comes from your script." In practice, the server constructs groups from tokens, so the claim is true by construction for a successful response; the **client never verifies** completeness, duplicates, or that each `paragraph.text` matches its groups. If the server or a proxy returns a corrupted event, the UI will render it. Add the validation described in P0-1 and P2-15.

**Recommendation:** make the promise a machine-checked invariant in the client and in CI, and change the copy to say "we never rewrite your words; every word is tagged, not replaced." That is defensible even before the P0 fix; the P0 fix makes it true in practice.

---

## 7. Exact command results

All commands were run in `/Users/romainchen/sideProjects/Spokely`. The dev server at `http://localhost:3000` was reused; it was not restarted.

| Command | Exact result |
|---|---|
| `pnpm test` | **PASS.** Vitest 5.1.2, 1 file, **18/18 tests passed**, 230 ms (final run 04:12:58). Tests include anchor/nucleus/overlap/punctuation/curly-quote cases but no route/abort/partial-stream tests. |
| `pnpm lint` (`tsc --noEmit`) | **PASS.** Exit 0, no diagnostics (04:12). |
| `pnpm build` | **PASS.** Next.js 16.4.6 (Turbopack), `Compiled successfully in 801 ms`, `Finished TypeScript in 2.2 s`, 7/7 static pages, `BUILD_EXIT=0` (final run 04:12). Route table: `/` static, `/api/annotate` dynamic, `/api/tts` dynamic, `/icon.svg`, `/privacy`, `/research`, `/studio`. Build does not print First Load JS in this version. |
| `pnpm exec playwright test` | **PASS.** `2 passed (3.3 s)`, exit 0 (final run 04:12), against the mocked API. An intermediate run at 04:09 was `1 failed, 1 passed` after the default preset moved to `clear` but before `tests/e2e/app.spec.ts` was updated to select Natural flow; that test was updated at 04:11. This shows the suite is sensitive to preset/layer defaults. |
| `POST /api/annotate` (7-word script) | 200, `content-type: application/x-ndjson; charset=utf-8`, `cache-control: no-store, no-transform`, `x-accel-buffering: no`; 3 events (`start`, `paragraph`, `done`); 1.99 s; `fallbacks: 0`; text tokens matched the input. |
| `POST /api/annotate` (`"Hi"`) | 422 `{"error":"Add at least a few words to score."}` |
| `POST /api/annotate` (1,100 words) | 413 `{"error":"This beta scores up to 1000 words at a time.","words":1100,"limit":1000}` |
| `POST /api/annotate` (unknown preset) | 400 `{"error":"Unknown preset."}` |
| `POST /api/tts` (empty text) | 400 `{"error":"Text must be between 1 and 1,200 characters."}` |
| `POST /api/tts` (`"This is a test."`) | 200, `content-type: audio/mpeg`, 20,784 bytes, valid `MPEG ADTS, layer III, v2, 64 kbps, 24 kHz, Monaural`, `x-spokely-cache: miss`, `x-spokely-latency: 5635`, 5.6 s. |
| repeat same TTS | 200, 20,784 bytes, **byte-identical**, `x-spokely-cache: hit`, latency 0. |
| Build function manifest | Both API routes report `maxDuration: 60`. |

### Non-committed probes (evidence, not tests added to the repo)

| Probe | Result |
|---|---|
| Mocked annotate: `start(chunks=4)` + one `paragraph`, **no `done`** | 1 `.score-line`, 5 words, no error block, no stale banner, button "Score again". **P0 confirmed.** |
| Studio at locale `zh-CN`, TZ `Asia/Shanghai` | Page error: "Hydration failed because the server rendered text didn't match the client..." **P1-7 confirmed.** |
| Teleprompter: focus "Exit rehearsal", press Space | Dialog stayed open, scroll started (Pause visible). After Escape, `document.activeElement` = `BODY`. **P1-6 confirmed.** |
| TTS route delayed 1.5 s; Play then Pause | `.score-play .animate-spin` still 1 after 2.2 s. **P2-5 confirmed.** |
| "Clear this session", wait 900 ms | `spokely.session.v3` still present (168 bytes), parsed `script: ""`. **P2-4 confirmed.** |
| Preload localStorage score with `paragraphs` but no `stats` | Page error `Cannot read properties of undefined (reading 'words')`; blank studio (no `.score`). **P2-4 confirmed.** |
| One source paragraph, 156 words | `paragraphs=1`, `chunks=2` (both `paragraph=0`), `score.paragraphs=2`, `stats.paragraphs=2`, plain text contains `\n\n`. **P1-1 confirmed.** |
| 5,000 random malformed plans through `normalizePlan` | 0 coverage failures, 0 throws; punctuation-only nuclei still occur. **Content coverage is structurally strong; nucleus edge remains.** |

---

## 8. Missing tests to add (no tests were added in this review)

Grouped by invariant, with the specific assertion each should make:

### A. Content integrity (highest priority)

1. **Exact token round-trip through the whole API/UI boundary.** Given a script with CRLF, NBSP, tabs, repeated spaces, curly quotes, em dashes, ellipses, emoji, CJK, a 200-char word, and punctuation-only tokens, assert:
   - `tokenizeScript(script).chunks.flatMap(c => c.tokens)` is exactly the normalized whitespace token stream;
   - every paragraph event's `text === groups.flatMap(t => t.text).join(" ")`;
   - `score.paragraphs.flatMap(...).flatMap(g => g.tokens.map(t => t.text))` equals that same token stream in order;
   - `score.stats.words` equals the punctuation-aware word count.
2. **Paragraph mapping.** One source paragraph >100 tokens → more than one chunk but `score.paragraphs.length === 1`, one `.score-para`, no invented blank line in Plain view, `stats.paragraphs === 1`. Also 3 source paragraphs where the middle one is 250 words.
3. **No dropped or duplicated paragraphs.** Feed the client events with a missing index, a duplicate index, out-of-order indices, and a missing `done`; assert error/incomplete state and no silent partial score.
4. **Stream truncation.** `start` says N, only N-2 paragraphs arrive, stream closes; assert no "ready" score, no export, explicit error. Repeat with a malformed final line.
5. **`copy`/`export` verbatim.** For a score with `join`, links, focus, and punctuation, assert the "copy script" output is byte-for-byte `scoredScript`; assert the "copy marked score" output is explicitly marked and documented.

### B. Malformed model output

6. `groups: []`, missing `groups`, `groups: null`, a group with `start > end`, reversed ranges, negative/Infinity/NaN-ish values, floating indices, duplicate ranges, gaps, overlaps, a 10,000-group output, and a group covering more than 100 tokens. Assert no throw, coverage exactly once, group length ≤9, `nucleus` in range and on a non-punctuation token.
7. Punctuation-only group (`["—","..."]`), group starting with punctuation, one-token group, all-function-word group. Assert no stress 2 on punctuation.
8. Bad hints: `weak` on content/negation, `stress` invalid values, `peaks` not a substring, peak that occurs twice (`banana`/`na`), `say` >18 chars, `links` with `from` at the last token or across punctuation, `join` on content/negation/first token, `anchor` on a function word/after nucleus/equal to nucleus, `confidence` 0, 1.5, 100, negative, Infinity.
9. `extractJson`/`parseRawPlan`: fenced JSON, prose before/after, two objects, trailing comma, truncated JSON, empty content, an array, and a JSON object with a valid plan plus extra fields. Assert parse or fallback as intended and that fallback covers every token.

### C. Tokenizer/lexicon

10. Empty, whitespace-only, punctuation-only, emoji-only, CJK, Cyrillic, Arabic, smart apostrophes (`don’t`, `I’m`, `it’s`), quotes around words, `3.14...`, URLs/emails, hyphenated words, 1,000 words, and a 10,000-char unbroken token. Assert tokens preserve characters and order; assert English function words are recognized with U+2019; document/reject non-Latin behavior instead of treating it as punctuation.

### D. Normalizer/fallback invariants

11. Property test for `normalizePlan` over random token arrays and random raw groups: output is non-empty when input is non-empty; flatten equals input exactly; ranges are contiguous; group length ≤9; `nucleus` valid; tone/pause in enums; stress in {0,1,2}; no token text mutation; links only adjacent; no punctuation nucleus.
12. `fallbackGroups` for empty, all-function-word, all-punctuation, and 100-token inputs: coverage, non-empty groups, valid nucleus, group length, valid tone/pause.

### E. Streaming/concurrency

13. `annotateScript` with mocked `callDeepSeek`/fetch: chunks complete out of order; concurrency 1, 3, 4; one chunk errors → fallback; all chunks error; abort mid-flight; abort before first chunk; a chunk that never resolves (test timeout); assert ordered yields, no stall, `done.stats`, and no unhandled rejections.
14. A consumer that closes the generator after the first paragraph: assert pending promises are settled/handled and no unhandled rejection is reported.

### F. API/rate limit/TTS

15. Route tests (node runtime): invalid JSON, 400 preset, 422 <4 words, 413 >1000 words, 200 NDJSON headers, 429 with `Retry-After` and `retryAfter`, no `no-store` omission, missing API key → generic 200 fallback or explicit 5xx (decide), and no secret/env name in the body.
16. Rate-limit unit tests with fake time: 40th/41st request, hour reset, daily word limit, global budget, UTC midnight, unique IPs, XFF spoof, map cap/eviction, TTS 90th, expired bucket cleanup.
17. TTS: cache hit/miss/eviction/24MB, concurrent same text (one provider call), 0/1200/1201 chars, invalid voice, provider 401/429/500, abort, raw base64 vs `data:audio/...;base64,...`, empty audio, response headers.

### G. Client state/hydration/a11y

18. Partial/no-`done`/error/duplicate/out-of-order streams; preset or accent changed before, during, and after scoring; Stop; Reset; TTS cancel; export during scoring.
19. localStorage: valid old schema, missing `stats`, missing `groups`, wrong types, quota throw, corrupt JSON, reset persistence, cross-tab overwrite.
20. Hydration with `en-US`/`zh-CN` × `UTC`/`Asia/Shanghai`; assert zero React hydration errors; print header date is stable.
21. A11y: axe scan; dialog focus trap/restore; Space on Close/Start/Mirror; scroll region keyboard; deep switch name; radio arrow keys; layer group name; `lang` on English score; `aria-live` for progress; reduced-motion; 200% zoom; touch target sizes.
22. E2E: mocked 500/429/abort/slow stream; malformed NDJSON; copy/download/print; language switch mid-score; no console errors.

### H. Deployment smoke (preview, not unit)

23. On a Vercel preview with real keys: short annotate + TTS, check NDJSON streams without buffering, cold start, 429 headers, 4.5 MB/body rejection, maxDuration behavior with a deliberately slow provider, and confirm no `NEXT_PUBLIC_` secret is in the client.

---

## 9. Vercel deployment review

| Concern | Status | Detail / action |
|---|---|---|
| `runtime` | Good | Both routes set `runtime = "nodejs"`, required by `node:crypto` in TTS and `AbortSignal.any` in fetch code. |
| `maxDuration` | **Risk** | `60` for both routes; annotation nested retries can reach ~220 s (deep) and TTS ~100.6 s. The function can be killed before `done`, feeding P0-1. Lower the internal budget or raise `maxDuration` with a plan that supports it. |
| Streaming headers | Good | `application/x-ndjson; charset=utf-8`, `Cache-Control: no-store, no-transform`, `X-Accel-Buffering: no`. Verified live. No compression/buffering observed. |
| Body size | Partial | Semantic caps are 14,000 chars / 1,200 chars TTS. Vercel's 4.5 MB request limit is the outer bound; unknown extra fields are still parsed. Add a `Content-Length`/size check. |
| Response size | Good | TTS audio is a few hundred KB at 1,200 chars; base64 decode is in memory. No response streaming for TTS, but it fits. |
| Node/cold start | Acceptable | No native deps; `node:crypto` is stdlib. Cold start is dominated by Next/RSC, not the engine. The first request may pay provider latency; the UI says 15–30 s. |
| Env names | Good in code | `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, `ANNOTATION_MODEL`, `MIMO_API_KEY`, `MIMO_BASE_URL`, `TTS_MODEL`, `TTS_VOICE`, `DAILY_WORD_BUDGET`. `RATE_LIMIT_REQUESTS_PER_HOUR`, `RATE_LIMIT_WORDS_PER_DAY`, and `TTS_REQUESTS_PER_HOUR` are read but **not documented in `.env.example`**; add them. |
| Public/private boundary | Good, verify deployment | No `NEXT_PUBLIC_` variables; a client-bundle scan for `DEEPSEEK_API_KEY`, `MIMO_API_KEY`, `ANNOTATION_MODEL`, `TTS_VOICE`, and `process.env` found no hits. The build loaded `.env.local`; it is in `.gitignore`. There is no `.git` repo and no `.vercelignore`; `APIs/.env.local` exists and is only ignored by `.gitignore`. Add `.vercelignore` and never deploy those files. Add `import "server-only"` to `src/lib/ai/*` and `src/lib/rate-limit.ts` as defense in depth. |
| Rate limiting on serverless | **Risk** | In-memory per instance; cold starts reset; parallel instances multiply the budget; maps unbounded. Move to KV/Redis/WAF or document per-instance behavior. |
| Cache behavior | Partial | Annotate is `no-store`; TTS is `private, max-age=86400` and browser-cached (privacy page only mentions the server cache). Server audio cache is 24 MB per instance and per-instance only. |
| Security headers | Missing | No CSP/frame/nosniff/referrer/permissions policy; add in `next.config.ts` `headers()`. |
| Metadata | Partial | `metadataBase` hard-coded to `spokely.vercel.app`; preview/custom deployments emit wrong URLs; no `og:image`; consider `robots`/`sitemap`. |
| Regions | Not configured | Default region; DeepSeek/MiMo latency varies. Observed live annotation 2–6 s for small inputs; acceptable, but consider a region closer to the provider or document it. |
| Cold-start budget | Risk with 60 s | A cold start plus a 55 s provider timeout plus a retry cannot fit. See P1-5. |
| Error/caching of 4xx/5xx | Partial | Error JSON lacks `no-store`; 429 lacks `Retry-After`; add. |

**Bottom line:** the Vercel surface is conventional and deployable, but the timeout/retry budget and per-instance abuse controls are not production-safe. Fix those before opening the beta.

---

## 10. Accessibility review

### Good

- The teleprompter now has `role="dialog"`, `aria-modal="true"`, an `aria-label`, focus on open, and a Tab focus trap (`teleprompter.tsx:55-63`, `:118-133`, `:151-160`).
- `ToneContour`, `ToneMark`, and `LinkArc` now have `role="img"` and labels (`tone-contour.tsx:18-24`, `tone-mark.tsx:34-40`, `link-arc.tsx:16`).
- Most icon-only buttons have `aria-label`; most toggles have `aria-pressed`.
- `sr-only` spaces are inserted before fused tokens when the chunk layer is active (`score-view.tsx:129`), preserving word boundaries for screen readers while the visual join removes the space. This is the right approach.
- `prefers-reduced-motion: reduce` disables animations/transitions/scroll-behavior globally (`globals.css:597-606`); the teleprompter auto-scroll remains functional and pausable.
- `focus-visible` outline is defined globally (`globals.css:51-54`); labels exist on the script textarea and the language toggle.

### Remaining issues

1. **Space hijack** (P1-6): Space on a focused button starts the scroll instead of activating the button. This affects Close, Start, Mirror, Guides, Cues, speed, and reset. Fix the target check.
2. **Focus restoration**: closing the dialog leaves focus on `<body>`; return it to the "Rehearse" button. The trigger should be captured before opening.
3. **Non-focusable scroll region**: keyboard users cannot focus the script to scroll with Arrow/PageDown; add `tabIndex=0`, `role="region"`, and an accessible label.
4. **Deep switch has no accessible name**; the adjacent label is a sibling paragraph.
5. **Preset radio group lacks Arrow-key navigation and roving tabindex**; all radios are in the tab order and only Enter/Space activate.
6. **Layer toggle group has a misleading `aria-label`** ("Focus") and no `role="group"`.
7. **Score language**: `<html lang="zh-CN">` makes English score text inherit Chinese pronunciation. Set `lang="en"` on the score.
8. **Streaming progress**: the skeleton has `aria-live="polite"` only when no score exists; paragraph-by-paragraph updates and the final "ready" state are not announced. Add a polite status region (`aria-busy`, "3 of 10 parts scored", "Score ready").
9. **Play buttons are ambiguous**: every line's button says "Hear this line"; include the line text or an `aria-describedby` referencing the group.
10. **Uncertainty marker** is a `?` span with `title` only; no keyboard focus, no `role`, no accessible explanation.
11. **`say`/`joinHint`/link hints** are hover-only `title` attributes; touch and keyboard users cannot discover them.
12. **Color/contrast/touch targets**: many labels are 9–10 px with `text-white/25`–`30` on dark or `text-muted` on paper; verify WCAG AA at 200% zoom. Layer toggles are 28 px tall, below the 44 px target recommendation.
13. **Initial `html lang`** is `en` and changes after hydration; Chinese users get English screen-reader pronunciation until the effect runs. Set via a server-readable preference if this matters.
14. **No skip link** on the long landing/research pages; add one.

---

## 11. Performance review

### Measured

- **Client JS:** 808,263 bytes total across `.next/static/chunks` (uncompressed, includes shared chunks and all routes). Next 16 did not print per-route First Load JS.
- **Fonts:** 193,460 bytes across 9 `.woff2` files: Geist, Geist Mono, Instrument Serif (normal + italic). Self-hosted by `next/font/google`, `display: swap`; four font files are preloaded on `/studio` (see response `Link: rel=preload`). This is reasonable but adds weight.
- **Server build:** compilation 801 ms, TypeScript 2.2 s; no obvious build-time bottleneck.

### Observations

1. **Everything is a client component.** The landing page imports a chain of `"use client"` sections; the research and privacy pages are entirely client; the header/footer are client because they use `useLang`. The result is that both translation dictionaries (`copy.ts`, ~33 KB source), the 27 KB research content, the full preset prompt strings, and demo scores are in the client graph. This is the largest avoidable performance cost. Make the language provider a small island around the toggle and keep static content in server components, or split dictionaries per route.
2. **`tokenizeScript` per keystroke** (`studio-client.tsx:125`). The function builds `Intl.Segmenter`, splits sentences, packs chunks, and counts words on every keystroke. For 14,000 chars this is repeated O(n) work and can cause input jank. Use a cheap word counter for the badge and debounce/full-tokenize on scoring, or move it to a worker.
3. **Fusion/link rendering** creates a span per token plus SVG per nucleus/link. 1,000 words is manageable, but the studio re-renders all prior paragraphs on every streamed paragraph (`setPartial(new Map(...))`). This is acceptable at 10 chunks; memoize `Line` or append incrementally if the chunk count grows.
4. **`scoreToText`** uses `group.tokens.indexOf(token)` inside `forEach` (`studio-client.tsx:74`) — O(n²) on copy, small but unnecessary.
5. **Unused dependency** `motion` in `package.json`; no imports in `src`. Remove it to reduce install and audit surface.
6. **Eager teleprompter import**: `Teleprompter` and its ScoreView are imported into the studio chunk even before "Rehearse". Use `next/dynamic` for the teleprompter to defer it.
7. **No image optimization concerns**; `public/` is empty and no `next/image` is used.
8. **Metadata/font preloads** are fine; verify the 200% zoom and Chinese font fallback (`html[lang=zh-CN]`) on Windows.

**Target:** keep First Load JS under ~200 KB compressed for `/` and `/studio`; measure with `@next/bundle-analyzer`. The content-heavy landing does not need to hydrate all sections to support a language toggle.

---

## 12. Release gate checklist

Do not deploy publicly until every item is true.

### Content integrity / core promise

- [ ] **P0-1 fixed:** a score becomes `ready` only after `done`; `collected.length === meta.total`; flattened score tokens exactly equal `tokenizeScript(scoredScript)`; the check runs in CI.
- [ ] On EOF without `done` (timeout, abort, Vercel kill, malformed line), the UI shows an explicit **incomplete/failed** state; export, print, teleprompter, and copy are disabled or clearly labeled partial.
- [ ] Duplicate paragraph events are deduped or rejected; a duplicate cannot duplicate words.
- [ ] Long source paragraphs are merged back into one `score.paragraph`; `stats.paragraphs` matches the source; Plain view has no invented blank lines.
- [ ] "Copy as text" is renamed or split; a verbatim "Copy script" exists and round-trips exactly.
- [ ] Preset/accent changes mark the score stale or rescore; labels and export use the score's own metadata.
- [ ] A test proves every word appears exactly once, in order, for a long multilingual/adversarial script.

### Reliability / deployment

- [ ] Internal deadline + retry budget ≤ `maxDuration` with margin; no nested retry loops that can reach 2–4× the timeout; slow-provider test passes.
- [ ] `maxDuration` is supported by the Vercel plan; preview behavior verified with a deliberately slow provider.
- [ ] Rate limiting is shared (KV/Redis/WAF) or documented as per-instance; bucket maps are capped and swept; trusted IP header used.
- [ ] 429 responses include `Retry-After`; errors include `no-store`; a body-size cap exists.
- [ ] TTS cache is bounded, dedupes concurrent same-text work, and has no byte-count drift; browser cache is disclosed.
- [ ] Provider errors are mapped to stable codes; no env var names or provider bodies reach the client; logs do not contain the user's script.
- [ ] `server-only` guards on server modules; `.env.local`/`APIs/.env.local` excluded by `.vercelignore`; Vercel env names match `.env.example` (including the three rate-limit variables).
- [ ] Security headers deployed (CSP, frame-ancestors, nosniff, referrer, permissions); `metadataBase` is env-driven; OG image exists.
- [ ] `pnpm build` and `pnpm lint` exit 0.

### Tests / CI

- [ ] `pnpm test` green (currently 18/18).
- [ ] **`pnpm exec playwright test` green (2/2 at the final run; keep it green when changing preset/layer defaults).**
- [ ] New tests from section 8 (at least A, B, D, E, F, G) are in CI.
- [ ] E2E exercises partial/no-`done`, 429, malformed NDJSON, abort, download/copy, and the teleprompter keyboard path.
- [ ] A11y smoke (axe or equivalent) and a hydration test for `zh-CN`/non-UTC pass.
- [ ] No console/page errors on `/`, `/studio`, `/research` in a production build.

### Accessibility / UX

- [ ] Space no longer hijacks buttons; focus trap and focus restore work; scroll region is keyboard-focusable.
- [ ] Deep switch, preset radios, and layer group have correct names/roles and keyboard behavior.
- [ ] English score text is marked `lang="en"` under a Chinese UI; `aria-live` announces progress and completion.
- [ ] Reduced-motion behavior verified; contrast/touch targets checked at 200% zoom.
- [ ] Hydration is clean in `zh-CN` and a non-UTC timezone.

### Privacy / docs

- [ ] Privacy text matches behavior: reset truly removes the session (no empty re-save), TTS browser cache is disclosed, per-instance rate-limit/cache behavior is honest, third-party transfer is explicit.
- [ ] The FAQ's "the studio validates every token" is backed by a test or reworded.
- [ ] The default preset (`clear`) is intentional and documented; landing/demo labels are consistent.

---

## 13. What is solid (keep it)

- **Index-only model contract.** The model never returns script text; token text comes from the original chunk. This is the strongest possible defense against silent rewriting and should be preserved.
- **Structured validation + deterministic fallback.** Zod rejects malformed plans; `fallbackGroups` keeps the product useful when the provider is down; the UI reports fallback sections.
- **Ordered streaming with a bounded pool.** The buffer/race design yields paragraphs in order with concurrency 3; no stall was found in the normal path. Add tests for the edge cases rather than redesigning it.
- **Prompt-injection instruction.** `prompt.ts:18` explicitly treats the token list as data. Since the model cannot emit text, injection cannot alter the script; the worst case is bad labels, which normalization filters.
- **Fusion accessibility.** The `sr-only` space is a thoughtful detail: the visual join is preserved while screen readers still hear word boundaries.
- **Focus trap and reduced motion.** The teleprompter is substantially better than the first snapshot; role/aria-modal/focus trap and the global reduced-motion rule are the right foundation.
- **No XSS or key exposure found.** React escaping, no `dangerouslySetInnerHTML`, no `eval`, no user-controlled HTML/href; no `NEXT_PUBLIC_` secrets; client scan clean. Keep it that way with `server-only` and CSP.

---

## 14. Suggested order of work

1. **P0-1** completeness gate (client + server), tests, and a visible incomplete state.
2. **P1-5** timeout/retry budget, because it is a direct trigger for P0.
3. **P1-1** paragraph merge; **P1-2** scored preset/accent; **P1-3** copy fidelity; keep the e2e suite green when changing preset/layer defaults.
5. **P1-4** shared rate limiting / map caps.
6. **P1-6/P1-7** teleprompter keyboard and hydration.
7. **P2-1/P2-2/P2-3** Unicode, punctuation nucleus, group cap.
8. **P2-4/P2-5/P2-6** localStorage/TTS/export robustness.
9. A11y/i18n and bundle work; headers/metadata; docs/privacy alignment.

---

*End of review. No application code or test files were changed. The only added file is this document.*
