# Adversarial engineering review — 2026-11-30

> **Update (same day, later pass):** the original review below was produced by
> an agent session with no access to `node`/`pnpm`/`git` and therefore could
> not verify or commit anything. A follow-up pass used Claude Code (via ACP)
> purely as a verification/execution layer — never as the design authority —
> to run the toolchain, and it found and helped fix one additional real bug
> this review's own hand-reading had missed. See **§7** for the full account.
> §5/§6 below are the *original*, now-superseded status; §7 is current.

**Scope:** full adversarial review of the Spokely codebase (backend algorithms,
scheduling, frontend UX, tests) plus a bounded read of the author's DeepSeek
Harness session history, followed by a first-principles improvement pass.
**Reviewer:** an autonomous agent session, working directly against the
repository at `/Users/romainchen/sideProjects/Spokely` on `RomainChens-MacB`.

## 0. What Spokely is, and how the pipeline works

Spokely turns a pasted English script into a "prosody score": it groups the
script into 3–8-word breath groups, marks one nucleus (the main pitch
movement) and an optional secondary anchor per group, marks weak forms,
connected-speech links, tone, and pauses — without ever changing a word.
The server tokenizes the script (`lib/score/tokenize.ts`), sends each chunk to
a DeepSeek model prompted to return **only token indices** plus annotation
metadata (`lib/score/prompt.ts`), and a deterministic normalizer
(`lib/score/normalize.ts`) repairs coverage gaps, boundary violations, invalid
links, and over-long groups, falling back to rule-based rhythm heuristics
(`lib/score/fallback.ts`) when a chunk's model call fails outright. The result
streams to the browser as NDJSON (`app/api/annotate/route.ts`) and the client
independently re-tokenizes the original script and compares it token-for-token
against what came back before it will render a score — the core invariant
("the model can only return indices; the client verifies the reconstruction")
is enforced in both `src/lib/score/schema.ts`/`normalize.ts` (server) and
`src/components/studio/studio-client.tsx` (client), and nothing in this pass
touched or weakened it.

## 1. Context gathered before reviewing code

Read `README.md`, `README.zh-CN.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, and
`docs/evaluation/annotation-eval.md`. The `CHANGELOG.md` already documents 20
prior iterations (v0.1.0 → v0.1.20), each one closing with a unit/e2e test
count and a production-build confirmation — this is an unusually mature,
already-adversarially-reviewed codebase (the changelog literally records
earlier "adversarial review loop" and "adversarial loop follow-up" passes).
That materially changed the shape of this review: the obvious bugs were
already found and fixed by earlier iterations: this pass had to look for what
those passes would not have caught by hand — timing/concurrency edge cases
that only show up under real latency and real cancellation, not under unit
tests or mocked-instant-response e2e tests.

The author's DSH (DeepSeek Harness) session history
(`dsh-session-session-8a1e722b-….zip`, ~197 MB, `session.v4.jsonl` +
`subagents/*/session.v4.jsonl` + `media/`) was inspected in place via streamed,
line-by-line reads (never copied or uploaded, per the project's own privacy
posture). It confirms the CHANGELOG's own account of the work: iterative
adversarial review rounds by the author/DSH, each followed by targeted fixes
and a fresh test run. No unresolved "TODO"/"not done yet" markers describing
a known-but-unfixed defect were found in the portions sampled; the session is
consistent with a project that was already taken seriously up to the point
where this review picked up.

## 2. Adversarial findings

### A. Backend / algorithms

| # | Finding | Severity | Status |
|---|---|---|---|
| A1 | **Deadline not enforced on in-flight provider calls.** `annotateScript`'s soft deadline (45s / 50s "deep") only gated whether a chunk was allowed to *start* (`Date.now() > deadline` check in `startNext`). Once a chunk started, `annotateChunk` always used `callDeepSeek`'s default timeout (20s non-deep, 45s deep) and default attempt count (2 non-deep), regardless of how little of the deadline was left. A chunk starting near the deadline — plausible on a near-max (1000-word) script under concurrency 3–4 — could still run past the route's `maxDuration = 60`, causing Vercel to kill the function mid-NDJSON-stream instead of the designed-for clean fallback + `done` event. | High (correctness/robustness, hits exactly the long-script path the product is meant to support) | **Fixed** |
| A2 | **Unhandled-promise-rejection risk on client abort.** `annotateChunk` only ever rejects when the shared `AbortSignal` is aborted (every other failure degrades to a resolved fallback `ParagraphScore`). In `annotateScript`'s scheduler, each chunk's promise chain was `annotateChunk(...).then(...).finally(...)` with no `.catch()`. With concurrency > 1, aborting mid-stream (user navigates away, clicks Stop, or the 90s client-side `AbortSignal.timeout` in `studio-client.tsx` fires) rejects *every* in-flight chunk's promise at once; only the first one reaches `Promise.race` before the generator's own `signal.aborted` check returns early — every other chunk's rejection becomes an orphaned, unhandled rejection. Depending on the Node/runtime's unhandled-rejection policy this can terminate a warm serverless instance mid-request, affecting *other* concurrent requests sharing that instance, not just the aborted one. | High (availability/blast-radius; invisible to unit tests and to e2e tests that mock an instant NDJSON response) | **Fixed** |
| A3 | Tokenizer, normalizer, fallback, lexicon, link-plausibility heuristics, chunking/packing, and the 3–8(–9) group-length rules: read in full against the test suite (`tests/score.test.ts`, 40+ targeted cases including curly quotes, em dashes, overlapping/out-of-range model ranges, empty input, single-unbreakable-token, gemination voicing, relative-pronoun/adjective-noun/phrasal-verb boundary regressions). No further correctness bug found; the existing repair pipeline (`buildRanges` → `moveEdges` → `mergeBadBoundaries` → `repairShortGroups` → `splitAtPunctuation` → `splitOversized` → `repairTiny` → `mergeShortWithNext` → `pullNextHead`) is deliberately layered and each layer is independently exercised. | — | Reviewed, no action needed |
| A4 | `clientIp()` trusts `x-real-ip` / `x-forwarded-for` as a fallback off Vercel. These are client-settable headers; a self-hosted deployment behind a reverse proxy that does not strip inbound client headers before setting its own lets a client spoof its apparent IP and get a fresh per-IP rate-limit bucket on every request. The platform-set `x-vercel-forwarded-for` path (used when actually deployed on Vercel, the project's documented target) is not spoofable by the client. The shared `DAILY_WORD_BUDGET` is IP-independent and still holds regardless. | Medium (self-host only; no code fix is possible in-app — it is a property of the deployer's reverse-proxy configuration) | **Documented**, not a code fix (see §3) |
| A5 | `DAILY_WORD_BUDGET`, and the previously-undocumented `RATE_LIMIT_REQUESTS_PER_HOUR` / `RATE_LIMIT_WORDS_PER_DAY` / `TTS_REQUESTS_PER_HOUR` env vars: all read correctly with `numberFromEnv`'s NaN/≤0 guard, all reset on sane UTC-midnight/rolling-hour schedules, buckets are capped at `MAX_BUCKETS = 5000` with an eviction loop. No bug; only a documentation gap (the three vars were configurable but not listed anywhere). | Low (docs only) | **Fixed** (README) |
| A6 | TTS in-memory cache (`lib/ai/mimo.ts`): correctly implements LRU via `Map` delete+re-set on hit, bounded by `MAX_CACHE_BYTES = 24 MB`, rejects caching anything over a quarter of that budget. `hasCachedSpeech` mirrors the real cache key derivation without needing `MIMO_API_KEY`, so a cache-check never throws when the key is absent and never consumes the synthesis rate budget (by design, per CHANGELOG v0.1.10). The known, accepted limitation — this cache is per-warm-instance and does not survive a cold start or span instances on serverless — is implicit in the README calling it an "in-memory cache"; this review did not find anything to add beyond what is already understood. | — | Reviewed, no action needed |
| A7 | Secrets handling: both provider keys are read only from `process.env` inside server-only modules (`lib/ai/deepseek.ts`, `lib/ai/mimo.ts`), never passed to the client, and the README already warns against a `NEXT_PUBLIC_` prefix. No route echoes a key back in an error body (`detail.slice(0, 300)` on upstream error text is the only place provider text reaches the client, and that's the upstream *error message*, not the key). | — | Reviewed, no action needed |

### B. AI scheduling / orchestration

| # | Finding | Severity | Status |
|---|---|---|---|
| B1 | Chunk scheduling is a bounded sliding window (`concurrency` = 3, capped at 4) over an ordered chunk list, buffered and re-ordered by index before yielding — this is correct and already covered by the "does not publish a truncated annotation stream" and "repeated section" guards on both the server (index tracking) and client (`seenIndices`, exact-token-reconstruction check) sides. | — | Reviewed, no action needed |
| B2 | Retry/backoff: `callDeepSeek` retries once on HTTP 429/5xx with a linear backoff (`700ms * attempt`), and once more on malformed JSON (one extra call with a "return only JSON" nudge) — see A1/A2 above for the timing-budget issue this interacts with, now fixed. | — | Covered by A1 fix |
| B3 | "Variation" (the second-reading / `Shuffle` control) is implemented as `temperature: 0.72` instead of `0.3` on the same prompt, with a one-line instruction in the user prompt asking for "a legitimate alternative … where the text admits more than one natural interpretation". This is an honest, low-risk mechanism — it cannot introduce a wrong token (the invariant is still enforced downstream), only a different but equally valid annotation. No issue found. | — | Reviewed, no action needed |
| B4 | Per-chunk fallback quality cliff: a chunk that falls back to `fallbackGroups` while its neighbours succeeded via the model *is* visually different (deterministic rhythm rules are plainer than the model's output) and the UI does surface this (`warning` text per paragraph, and `fallbacks` count in the `done` event) rather than hiding it — this is a deliberate, disclosed degradation, not a bug. The project's own evaluation doc (`docs/evaluation/annotation-eval.md`) reports 0 fallbacks across its six runs, so this path is rare in practice; A1/A2 reduce how often an avoidable fallback (one caused only by the pipeline's own deadline math, not a real provider failure) would occur. | — | Improved indirectly by A1 |

### C. Frontend / UX

Read `studio/page.tsx`, `studio-client.tsx` (full, ~57 KB), `score-view.tsx`,
`legend.tsx`, `link-arc.tsx`, `tone-contour.tsx`, `tone-mark.tsx`,
`teleprompter.tsx`, `preset-picker.tsx`, `layer-toggles.tsx`, and
`globals.css`'s score-rendering rules.

- **Accessibility:** roving-tabindex `radiogroup` for presets (arrow
  keys/Home/End), real ARIA states throughout (`aria-pressed`, `aria-busy`,
  `aria-checked`, `aria-current`, `role="status"`/`aria-live="polite"` for
  scoring/playback state), a focus trap + `Escape`-to-close + focus restore in
  the teleprompter modal, a skip link, and `prefers-reduced-motion` handled in
  both the marquee and the active-paragraph auto-scroll. This is materially
  above the bar for a project this size. No new issue found.
- **Colour/contrast and colour-blind safety:** the score never relies on
  colour alone — nucleus is bold **and** underlined **and** gets a tone
  contour glyph; weak forms are smaller **and** lighter, not just a colour
  shift; links/joins are drawn as distinct SVG arc shapes with different dash
  patterns per link type (`gemination` gets tick marks, `coalescence` gets a
  dot, `elision` is dashed) rather than colour-coded. This is a deliberately
  shape-redundant encoding, consistent with the "legend" the UI already
  teaches. No issue found.
- **Streaming/loading/error states:** the client enforces its own
  invariant independently of the server (`seenIndices`, exact `chunks`/`words`
  match on `start`, exact token-for-token reconstruction before calling
  `buildScore` "final"), and a truncated/garbled stream surfaces a clear
  "please score again" message rather than a partial, silently-wrong score —
  this is exactly the behaviour the "does not publish a truncated annotation
  stream" e2e test asserts. No issue found; this is also the client half of
  the same deadline problem A1 addresses on the server half.
- **Narrow-screen / hanging-indent convention:** `.score-line-text` uses
  `padding-left: 1.05em; text-indent: -1.05em` with `white-space: nowrap`
  scoped only to the linked token runs — a long, unbroken group does wrap with
  a hanging indent as the README describes, while a linked run inside it stays
  on one line so its arc never breaks across two visual lines. Verified by
  reading the CSS rules together with `score-view.tsx`'s run-grouping logic;
  this matches the documented behaviour.
- **Teleprompter:** keyboard shortcuts (`Space`, `±` for font size, `M` for
  mirror, `G` for guides, arrow/Page/Home/End for manual scroll) all check the
  event target against `INPUT`/`TEXTAREA`/`SELECT`/`[contenteditable]` first,
  so they cannot hijack a text field; the auto-scroll loop is a plain
  `requestAnimationFrame` accumulator (no timer drift), and it stops itself
  cleanly at the bottom instead of scrolling past. No issue found.
- **Motion:** every animation found (`marquee`, `fade-up`, `shimmer`, the
  playing-line opacity transition, the teleprompter's mirror transform) is
  either decorative-and-paused-under-`prefers-reduced-motion` or a direct
  functional affordance (progress, active state) rather than ornamental. No
  issue found.

No frontend code was changed in this pass. Given the inability to run
`pnpm build`/`tsc`/Playwright in this session (see §5), the risk of a
hand-edit to the ~57 KB `studio-client.tsx` introducing an unverifiable
regression outweighed the UX benefit of any further polish found — nothing
found there rose to the level of a correctness bug.

### D. Tests

- **Unit (`tests/score.test.ts`, `tests/tts.test.ts`):** thorough for the pure
  functions — tokenizer, normalizer repair passes, fallback, speech-unit
  splitting, link plausibility, TTS text splitting/normalization. This is
  genuinely adversarial test writing (curly quotes, surrogate pairs, abbreviation
  handling, out-of-range/overlapping model output, voicing-sensitive
  gemination rules).
- **Gap found:** `annotateScript`/`annotateChunk` — the actual scheduling,
  retry, deadline, and abort-handling logic reviewed in A1/A2 — had **zero**
  unit coverage before this pass. The e2e suite only exercises the route's
  streaming *contract* with an instantly-resolving mocked NDJSON body
  (`tests/e2e/app.spec.ts`'s `mockStudio`), which can never exercise real
  concurrency, real timeouts, or a real mid-flight abort, because nothing in
  the mock ever stays "in flight". This is precisely why A1/A2 went unnoticed
  by 20 prior, otherwise-careful iterations: they are invisible to both test
  layers as currently structured.
  **Fixed (partially):** added `tests/annotate.test.ts` with two cases: (1) a
  full-script smoke test of `annotateScript`'s own orchestration with no
  provider key configured (forces every chunk through the deterministic
  fallback deterministically, and asserts exact token reconstruction and a
  correct `fallbacks` count — this path had no coverage at all before); (2) a
  targeted regression test for A2, using a `fetch` mock that only resolves
  once its own `AbortSignal` fires (so several chunks are genuinely
  concurrently in flight), aborting mid-stream, and asserting zero
  `unhandledRejection` events reach the Node process. **Not fixed:** a
  timing-based test for A1 (asserting a chunk near the deadline gets a bounded
  `timeoutMs` rather than the default) was not attempted — it would need to
  fake `Date.now()`/control timer granularity precisely enough to be
  non-flaky, and could not be verified running in this session anyway (see
  §5); left as a suggested follow-up.

## 3. Concrete changes made, file by file

| File | Change | Why |
|---|---|---|
| `src/lib/score/annotate.ts` | `annotateChunk` now computes `remainingAtStart = deadline - Date.now()` before its primary `callDeepSeek` call. If `< 3s` left, it returns the deterministic fallback directly (same shape `startNext`'s own pre-start check already produces) instead of attempting a call it cannot afford. Otherwise it passes a `timeoutMs` clamped to `[4s, min(default, remaining − 3s)]` and forces `attempts = 1` when under 15s remain. The same bounding was applied to the review-repair loop's per-pass `timeoutMs` (was a flat 13s) and the JSON-malformed-response retry's `timeoutMs` (was a flat 15s). | Fixes **A1**: previously every provider call used its unconditional default timeout/attempt count regardless of how much of the pipeline's own 45s/50s deadline was left, letting a late-starting chunk push the whole request past Vercel's `maxDuration = 60` and get killed mid-stream instead of degrading cleanly. |
| `src/lib/score/annotate.ts` | Each chunk's scheduled promise in `startNext` now has a `.catch(() => chunk.index)` between its `.then()` and `.finally()`. | Fixes **A2**: `annotateChunk` only ever rejects on abort; with concurrency > 1, an abort mid-stream previously left every chunk-but-one's rejection unhandled once the generator had already returned via its own `signal.aborted` check, risking an unhandled-rejection crash of a shared warm serverless instance. |
| `tests/annotate.test.ts` (new) | Added two unit tests for `annotateScript`'s own orchestration logic, described under §2.D above. | Closes part of the **D** test-coverage gap; the second test is a direct regression test for the A2 fix. |
| `README.md` | Added `RATE_LIMIT_REQUESTS_PER_HOUR`, `RATE_LIMIT_WORDS_PER_DAY`, `TTS_REQUESTS_PER_HOUR` to the environment table; added a note under the env table explaining the `x-real-ip`/`x-forwarded-for` trust boundary for self-hosted deployments behind a non-Vercel reverse proxy. | Documents **A5** (previously-working but undocumented config) and **A4** (a real, but infra-level, limitation that no application code change can fully close). |
| `src/lib/rate-limit.ts` | Added a code comment on `clientIp()` pointing at the same A4 trust-boundary note. | Keeps the caveat visible to the next person reading the function, not just the README. |
| `CHANGELOG.md` | Added an "Unreleased" entry summarizing the above, explicitly flagged as **not yet verified** by `pnpm lint/test/build/e2e` (see §5) and with no commit made. | Keeps the project's own changelog discipline (every prior entry records a verification status) honest rather than fabricating a "tests pass" line this session could not actually check. |
| `docs/adversarial-review-2026-11-30.md` (this file) | New. | The deliverable this task asked for. |

Nothing in `src/lib/score/tokenize.ts`, `normalize.ts`, `fallback.ts`,
`lexicon.ts`, `schema.ts`, `assemble.ts`, `audit.ts`, `prompt.ts`,
`presets.ts`, `layers.ts`, `speech-units.ts`, `types.ts`, the two API routes,
or any `src/app`/`src/components` file was modified — the invariant ("model
returns indices only; client verifies reconstruction") was read closely in
both its server and client halves and is unchanged.

## 4. Known issues deliberately left unfixed, and why

1. **A4 (client-IP spoofability off Vercel)** — not a code bug; a reverse-proxy
   configuration concern for self-hosters. Documented rather than "fixed",
   because no in-app code change can distinguish a trustworthy proxy header
   from a forged one without the deployer declaring which proxy they trust.
2. **D (A1 timing-based regression test)** — not attempted. A reliable test
   would need to fake time precisely around `Date.now()` calls inside
   `annotateChunk`/`annotateScript` without making the test fragile against
   future refactors, and this session had no way to run it to confirm it
   actually passes (or even compiles) before leaving it in the suite — adding
   an unverified, possibly-flaky timing test felt worse than leaving a clear
   note. Suggested follow-up for whoever next touches this file.
3. **Frontend polish** — `studio-client.tsx` and friends were read in full and
   found to already be well above the bar (see §2.C); nothing there rose to a
   fix-worthy bug, and given this session's inability to run the build or
   Playwright (see §5), no speculative edits were made to a ~57 KB file this
   session could not verify.
4. **TTS per-instance cache non-persistence across cold starts** — a known,
   already-understood, already-documented ("in-memory cache") limitation of
   serverless deployment, not something an application-level fix can change
   without adding external storage (Redis, etc.), which is out of scope for a
   demo-budget beta product.

## 5. Final test/build/lint status — please read before trusting this diff

**This could not be verified by running the actual toolchain, and that is a
property of the sandbox this review ran in, not of the project.** The
sandboxed execution environment for this session had filesystem access to
exactly this repository folder and no others, and within that sandbox neither
`node`, `pnpm`, `npm`, nor a working `git` (the system `git` itself requires
Xcode Command Line Tools, which are not installed/reachable from this
sandboxed shell) were reachable on `PATH` — this is a deliberate, narrow
execution boundary of the review tool, not a defect in the Mac's normal
development setup that the project's own README/CHANGELOG clearly rely on
(`pnpm dev`/`build`/`test`/`e2e` all presuppose a working Node+pnpm shell,
which this sandboxed subprocess simply cannot reach).

Consequently:

- `pnpm lint` (`tsc --noEmit`) — **not run.** Every edit was instead checked by
  hand against the exact existing types in `DeepSeekOptions`
  (`timeoutMs?: number`, `attempts?: number`) and `ParagraphScore`, and against
  every variable's scope (an earlier draft of the A2 fix referenced
  `paragraph.index` inside a `.catch()` callback where only `chunk` is in
  scope — caught and corrected during this same session, which is exactly the
  kind of mistake `tsc` exists to catch mechanically; please run it).
- `pnpm test` (Vitest) — **not run.** The new `tests/annotate.test.ts` was
  written against the real exported `annotateScript`/`AnnotationEvent` types
  and standard, well-established Vitest APIs (`vi.stubEnv`, `vi.stubGlobal`,
  `vi.unstubAllGlobals`), but has not been executed even once.
- `pnpm build` — **not run.**
- `pnpm e2e` (Playwright) — **not run.** No frontend code changed, so the
  existing 14 e2e tests are not expected to be affected, but "not expected to"
  is not the same as "confirmed".
- `git` — **no commit was made.** `.git/` itself is readable (plumbing is
  intact, `HEAD` → `refs/heads/main`), but the `git` binary itself cannot run
  in this sandbox. Hand-constructing commit objects by writing to `.git/`
  directly from Python was considered and deliberately rejected: it is a way
  around a deliberate safety boundary of the review tool, not a legitimate
  substitute for the real `git`, and a mistake there risks the repository's
  actual history for a side project the user cares about. All changes above
  are plain file edits to the working tree, nothing else.

**Please run this before trusting or deploying anything in this pass:**

```bash
pnpm lint && pnpm test && pnpm build && pnpm e2e
git status   # review the diff
git add -A && git commit -m "Harden annotation deadline enforcement and abort handling"
```

If `pnpm test` fails on `tests/annotate.test.ts` specifically, the most likely
culprit is an environment-ambient `DEEPSEEK_API_KEY` leaking into the test
process despite `vi.stubEnv("DEEPSEEK_API_KEY", "")` (this should not happen
with Vitest's env stubbing, but has not been observed first-hand) — in that
case the first test's assertion that every paragraph's `source` is
`"fallback"` would fail because a real model call succeeded instead; this
would indicate the test needs a `vi.stubGlobal("fetch", …)` guard added
rather than relying on the key being absent.

## 6. Commits

**None.** See §5 for why, and the exact commands to run to review and commit
the working-tree changes above yourself.

## 7. Follow-up pass — verification via Claude Code, and one more real bug found

This review's original author had no way to run `pnpm lint/test/build/e2e` or
`git`. A follow-up pass delegated exactly that execution work — never the
design — to Claude Code running locally via ACP, under an explicit contract:
it may run the toolchain and apply trivial fixes (types, imports, scope), but
any non-trivial design question must stop and come back for a human/agent
design decision, not be decided unilaterally.

### 7.1 Verifying the original A1/A2 fixes

Claude Code confirmed the hand-written `annotate.ts`/`tests/annotate.test.ts`
changes from §3 were already present in commit `e69fb54` (apparently committed
and pushed to `origin/main` by a separate process/session before this
follow-up began — outside this review's own actions). It ran the full
toolchain against that state:

- `pnpm lint` — clean.
- `pnpm test` — 50/50 passing (48 original + the 2 new `annotate.test.ts` cases).
- `pnpm build` — clean.
- `pnpm e2e` — **13/14 passing.** One pre-existing failure:
  `audio pause resumes the same playback instead of restarting`
  (`tests/e2e/app.spec.ts:257`).

### 7.2 A new bug: pausing during the audio load/play() race destroys the session

Claude Code was asked to bisect whether that e2e failure was caused by this
review's own changes. It confirmed the identical failure on the commit
*before* this review's changes (`4c4c7df`, run 3/3 on a production server to
rule out dev-compile timing noise) — **this is a pre-existing bug**, unrelated
to A1/A2, that simply had not been caught by 20 prior iterations because it is
a genuine race condition, not a deterministic path.

**Root cause** (`src/components/studio/studio-client.tsx`): clicking "Pause"
while a clip's `audio.play()` promise is still pending calls `audio.pause()`
on it. Per the `HTMLMediaElement` spec, interrupting a pending `play()` with
`pause()` rejects that promise with a `DOMException` named `AbortError`. The
existing `.catch()` on that promise only special-cased `NotAllowedError`
(autoplay-blocked); every other rejection — including this entirely
self-inflicted one — fell through to `fail()`, which tears down the whole
playback session (the user sees "The reference voice is unavailable right
now" and the Pause button never becomes Resume). A first design attempt
(gating on `audio === null`) missed this: Claude Code's own trace-level
evidence showed the real race window is `audio` already assigned but its
`play()` not yet settled, not `audio` being absent — exactly the kind of
timing-dependent state that unit tests and mocked-instant e2e tests cannot
surface, consistent with everything else this review has found.

**Fix** (designed here, implemented and verified by Claude Code, commit
`27ee4b3`): a new `pendingPauseRef` records "pause was requested while this
chunk's audio either doesn't exist yet or exists but hasn't finished settling
its `play()` call." Three sites now check it instead of calling `audio.pause()`
on a still-pending `play()`:

1. The same-id click handler: if `loadingGroup === id` (play() may still be in
   flight), it sets the pending-pause flag and `setPaused(true)` without ever
   calling `audio.pause()` — avoiding the AbortError entirely.
2. `play().then(...)`: if a pause was requested while it was in flight and
   `play()` won the race (resolved anyway), it now immediately calls
   `audio.pause()` itself (safe here — nothing pending to interrupt) and lands
   in the paused state instead of overwriting it with `setPaused(false)`.
3. `play().catch(...)`: if a pause was requested, an `AbortError` here is
   recognized as self-inflicted and lands in the paused state instead of
   calling `fail()`.

Verified: lint clean, 50/50 unit tests, clean build, the previously-flaky e2e
test run in isolation **10/10** with tracing on (no failures to investigate),
and the full e2e suite **14/14**. Committed as `27ee4b3`, containing only
`src/components/studio/studio-client.tsx` (the long-standing unrelated
`.gitignore` addition for `.agent-tools/` was deliberately left out of this
commit and remains uncommitted, since it predates and is unrelated to this
review).

### 7.3 Final status

| Check | Status |
|---|---|
| `pnpm lint` | ✅ clean |
| `pnpm test` | ✅ 50/50 |
| `pnpm build` | ✅ clean |
| `pnpm e2e` | ✅ 14/14 (previously 13/14) |
| Commits this review produced/verified | `e69fb54` (A1/A2, deadline + abort handling), `27ee4b3` (pause/play race) |
| Pushed to remote | `e69fb54` was already on `origin/main` when this follow-up began (not pushed by this review); `27ee4b3` has **not** been pushed — that decision is left to the project owner |
| Uncommitted, out of scope | `.gitignore` addition for `.agent-tools/`, pre-existing and unrelated |

Three real, non-cosmetic bugs were found and fixed end to end across this
review: two in the annotation pipeline's deadline/abort handling (A1, A2), and
one in the studio's audio playback race. Everything else read in this review
(tokenizer, normalizer, fallback, lexicon, link validation, chunking,
rate-limiting, TTS cache, and the full frontend UX/accessibility surface) was
found sound on inspection, with no further changes made. This is a reasonable
stopping point: the remaining known gaps (§4) are either infrastructure-level
(A4) or explicitly deferred with a stated reason, not unexamined.
