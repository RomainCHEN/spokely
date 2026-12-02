# Changelog

## Unreleased — 2026-12-02 playback naturalness

Full-script playback reads like one speaker instead of spliced lines.

- Playback: the full script, each paragraph button and each sentence button send one TTS request per paragraph (`passageChunks`). The voice places its own pauses at punctuation; the score's pause is inserted only after each clip. A punctuated `beat` still ends a clip, and a paragraph over the request cap is split only at sentence ends. In a real A/B on two sample scripts this ran 44.7 s instead of 58.9 s and 39.9 s instead of 44.5 s, with 8 instead of 18–22 provider calls. Trade-offs: a withheld clip skips its whole paragraph (every line is marked), and the first audio waits for a whole paragraph clip (6.4–10.9 s measured, against 3.7–5.1 s for sentence clips).
- Annotation: a group's pause and tone now come only from the model group whose end is at that boundary. A forced split of an over-long group used to inherit the original group's sentence-final breath and fall, so playback cut mid-phrase (after "stops" in "the data stops agreeing with the spreadsheet", "cut delivery time | by thirty percent"). On the captured real model output, mid-phrase clip ends went from 4 to 0. Splits no longer fall after a title abbreviation ("Dr. | Smith"), a determiner is not pulled across a dash, and gap or tail repairs no longer carry a pause to an end the model never drew.
- TTS verification: a clip longer than 3.90 s + 0.48 s per word is rejected and synthesized again, before speech recognition. The voice sometimes says the whole text twice, and recognition then reports it once, so the transcript check passed it. Calibrated on 131 real clips: all 93 single reads pass, all 6 repeats are rejected, 0.32 s margin on each side. Clip length is read with `music-metadata` 11.16.1.
- Trimming: a short, quiet non-speech sound after at least 1 s of silence at the end of a clip is cut with the edge silence (3 of 100 real clips, 4.6 s removed in total; recognition hears no word in the removed tails).
- 191 unit tests and 31 Playwright tests pass.

## Unreleased — 2026-12-01 session round

Annotation hardening, playback races, TTS preparation, landing and SEO.

- Annotation pipeline: chunk provider calls are now bounded by the remaining pipeline deadline, and a chunk with no time left falls back deterministically instead of overrunning the route. The chunk scheduler gives every in-flight chunk its own rejection handler, so aborting a request mid-stream cannot leave unhandled promise rejections.
- Playback: pausing while a chunk's `play()` promise is still settling no longer destroys the session, and pausing between chunks keeps the position and exposes Resume. A stale resume settlement can no longer overwrite a newer playback session.
- TTS: concurrent requests for the same text share one upstream synthesis call per instance. Cache-size accounting is exact, and the request budget counts the provider call rather than every request that joined it.
- TTS input text: initialisms are prepared for the voice as dotted letters (`NYU` → `N.Y.U.`) instead of hyphenated letter names. Possessive apostrophes are preserved (`N.Y.U.'s`), trailing punctuation keeps its own sentence ending (`N.Y.U?`, `N.Y.U,`), and six-letter all-caps words are left alone. This remains a heuristic: all-caps emphasis words of 2–5 letters outside the known-word lists are still treated as initialisms.
- Landing: the method, presets and rehearsal content were folded into one section; the science and mission bands were merged; the plain-vs-scored comparison moved above the film; the gap example pulses its nucleus once when it enters view.
- SEO: added a root OG image, `sitemap.xml`, `robots.txt`, canonical URLs and per-route metadata for `/studio`, `/research` and `/privacy` (the two content pages now use the same server-page/client-component split as the studio), plus `SoftwareApplication` JSON-LD.
- Explored and reverted after review: a redesigned promo video (silent, captioned, built from real screens) and an auto-cycling hero carousel with a pause control. The original 40-second film with its BGM and live demo footage, and the original single static hero score card, are what ship.
- 58 unit tests and 15 Playwright tests pass.

## v0.1.21 — 2026-11-30

Pause is a state, not a cancel.

- If the browser suspends or delays the audio element after the Pause control appears, pressing Pause now keeps the session and exposes Resume instead of silently cancelling playback.
- This removes the intermittent “Pause then no Resume” path under slower test/browser conditions.
- 50 unit tests and 14 Playwright tests pass.
## Unreleased — adversarial review pass (2026-11-30)

Deadline enforcement and abort-safety hardening in the annotation pipeline. See `docs/adversarial-review-2026-11-30.md` for the full review.

- `annotateChunk` now bounds its own provider-call timeout (and attempt count) to whatever time is actually left before the pipeline's soft deadline, instead of always using the default 20s/45s timeout. Previously, a chunk that started a moment before the deadline could still run its full default timeout plus retries, risking the whole request exceeding the route's `maxDuration = 60` and being killed mid-stream instead of degrading cleanly.
- When there is no meaningful time left for a chunk to even start, it now resolves straight to the deterministic fallback (same as an already-past-deadline chunk) instead of throwing past the fallback machinery.
- Fixed an unhandled-promise-rejection risk in `annotateScript`'s chunk scheduler: when a client aborts a request while several chunks are concurrently in flight, every chunk but the first to settle could leave an orphaned rejected promise with no `.catch()`, which can crash a warm Node/serverless instance and affect unrelated in-flight requests. Every scheduled chunk promise now has its own `.catch()`; the generator still exits cleanly via its existing `signal.aborted` check.
- Documented the previously-undocumented `RATE_LIMIT_REQUESTS_PER_HOUR`, `RATE_LIMIT_WORDS_PER_DAY`, and `TTS_REQUESTS_PER_HOUR` environment variables in the README, and documented the client-IP trust boundary for self-hosted deployments behind a non-Vercel reverse proxy.
- Added `tests/annotate.test.ts`: unit coverage for `annotateScript`'s own orchestration (previously untested) — full-script reconstruction through the deterministic fallback path when no provider key is configured, and a regression test asserting no unhandled rejection occurs when a request is aborted while multiple chunks are genuinely in flight.

**Verification status:** this pass was done in a sandboxed session with filesystem access to this repository but no working `node`, `pnpm`, or `git` on `PATH` (deliberate sandbox restriction, not a problem with this machine's normal shell). Every change was reviewed by hand against the existing types and logic, but **`pnpm lint`, `pnpm test`, `pnpm build`, and `pnpm e2e` were not run** and no commit was made. Run them before relying on this change:

```bash
pnpm lint && pnpm test && pnpm build && pnpm e2e
git add -A && git commit -m "Harden annotation deadline enforcement and abort handling"
```

## v0.1.20 — 2026-11-30

Context-aware annotation loop.

- Added a whole-script context pass before chunk annotation: genre, speaker intent, audience, register, paragraph roles, terminology and delivery notes are shared by every chunk.
- Each chunk now runs through a deterministic audit for function-word nuclei, group edges, peak count, anchors, weak content and implausible links, followed by up to two review-repair calls when audit issues remain.
- Review repairs preserve the token list and are accepted only when the audit improves; otherwise the first pass is kept.
- TTS receives the same scoped link pairs the score marks, so the voice gets the annotation’s connected-speech instructions. Initialisms use conventional readings: LLM → ell-ell-em smoothly, PET → pet, KET → ket, API → ay-pee-eye, SQL → sequel.
- Added `eval:quality`, a regression probe for control of, reword and, KET are, take it and a contrast/context case. The current probe reports 6/6 expected links, 4/4 exact content, 0 function-word nuclei and 0 function-word group endings; it is not a gold-standard corpus.
- 50 unit tests and 14 Playwright tests pass.
## v0.1.19 — 2026-11-30

Make the voice follow the page.

- TTS requests now carry the link pairs the score actually marked, scoped to the line, paragraph, sentence group or full script. The voice gets “connect control of”, “connect reword and” and similar instructions for the same joins the page draws.
- The browser and server TTS caches now include those link hints, so changing the annotation cannot silently reuse the old, unlinked audio.
- Initialism pronunciation follows convention instead of spelling every letter with long pauses: LLM → “ell-ell-em”, API → “ay-pee-eye”, LLMs → “ell-ell-ems”; PET → “pet”, KET → “ket”, SQL → “sequel”, NASA/NATO keep their word readings. Displayed script and score remain unchanged.
- The TTS style explicitly asks for smooth hyphenated letter names and consonant→vowel linking.
- Added tests for scoped link hints and conventional initialism normalization. 47 unit tests and 14 Playwright tests pass.
## v0.1.18 — 2026-11-30

The film, on the site.

- Added a 40-second product film below the hero: 16:9, click-to-play, poster, native controls, no autoplay, `preload="none"`.
- Served a 6.0 MB web encode from `public/media/`, with a 122 KB poster and English/Chinese caption tracks for the synthetic reference-voice line.
- Added a centred play affordance, a one-line description, and a direct “Open the studio” CTA.
- The film respects the page's bilingual language switch; captions default to the current language.
- Added a Playwright check for controls, no autoplay, preload, and both caption tracks. 45 unit tests and 14 Playwright tests pass.
## v0.1.17 — 2026-11-30

Connected speech and initialisms.

- Linking is now visible by default in the studio; older saved sessions migrate to the visible-linking view instead of silently hiding every arc.
- Added a deterministic function-word link pass: real consonant→vowel joins into of, and, a, an, the, it, is, are, at, on, in, or, us, our are filled even when the model omits them. The prompt also names control of, reword and and KET are as non-optional examples.
- TTS now normalizes all-caps professional initialisms for audio only: LLM, PET, KET and LLMs/APIs become spaced letter names (L L M, P E T, K E T), while NASA/NATO and normal lowercase words are left alone. The displayed script and score are unchanged.
- The TTS style now explicitly asks for consonant→vowel linking instead of releasing the consonant (control of, reword and).
- Added unit coverage for the link fallback, default linking layer and initialism normalization. 45 unit tests and 13 Playwright tests pass.
## v0.1.16 — 2026-11-30

Active-paragraph scroll respects the reader.

- Auto-scroll now only pulls the page forward when the next paragraph is below the viewport; scrolling ahead no longer yanks the reader back.
- The scroll uses instant movement when `prefers-reduced-motion` is set.
- All 41 unit tests, 13 Playwright tests, and the production build pass.

## v0.1.15 — 2026-11-30

Remove the last page-referential copy.

- The homepage gap no longer says prosody is “the one this page can mark” or that the score “只标语调”. It now states the actual scope: stress, grouping, and pauses, while individual sounds still affect understanding.
- The first-score helper is titled “How to read the score” / “怎么读这份谱”, not “this page”.
- The active paragraph uses an inset rule instead of a border, so starting playback does not shift the score.
- All 41 unit tests, 13 Playwright tests, and the production build pass.

## v0.1.14 — 2026-11-30

Playback cue correctness.

- Mobile score lines now reserve 44px height before the 44px play button, so adjacent line buttons cannot overlap or steal each other’s taps.
- The active paragraph is marked with `aria-current`, announced as “Paragraph N” in the live status, given a visible left rule, and scrolled into view when full playback moves to it off-screen.
- “Score again” now sits at the top of the room card, above the preset picker, so it is visible without scrolling the sticky sidebar at 1024/1280.
- The 320 English action row fits again: the Export chevron is hidden below `sm`, leaving the icon-only control and the full accessible name.
- All 41 unit tests, 13 Playwright tests, and the production build pass.

## v0.1.13 — 2026-11-30

Polish after the playback-position release.

- The progress bar only appears when playback has more than one chunk; a single paragraph or line is explained by the active-line highlight instead.
- The three score actions are 44px high on mobile, matching the block and line playback targets.
- Mobile score lines get a little more vertical separation so the 44px line buttons do not overlap.
- All 41 unit tests, 13 Playwright tests, and the production build pass.

## v0.1.12 — 2026-11-30

Full playback shows where it is.

- Full-script audio is now chunked by paragraph when the score is available, so each chunk carries its paragraph index.
- The current paragraph is highlighted while full playback runs; the progress bar advances from paragraph chunk to paragraph chunk.
- Paragraph and sentence-group playback keep their line-level highlight; single-line playback highlights that line.
- Retry keeps the paragraph chunk map, so a failed chunk resumes with the same mapping.
- All 41 unit tests, 13 Playwright tests, and the production build pass.

## v0.1.11 — 2026-11-30

Playback position, visible.

- Added a progress bar for full-script, paragraph, and sentence-group playback, with an accessible progress value and a chunk counter.
- Paragraph and sentence-group playback now highlight the lines being heard; the active line is highlighted for a single-line playback. Full playback uses the progress bar instead of lighting the whole score.
- Mobile playback targets are larger: block pills are 44px high, line play buttons are 44×44 with a wider gutter, and the three score actions are 40px high.
- Retry after a failed multi-chunk read starts at the failed chunk; reset/Stop/rescore clear the saved failure.
- All 41 unit tests, 13 Playwright tests, and the production build pass.

## v0.1.10 — 2026-11-30

Adversarial loop follow-up.

- Retry after a failed multi-chunk read now starts at the failed chunk instead of replaying the whole unit; successful chunks stay cached.
- `Stop`, reset, and rescore clear the audio error toast, `lastPlayRef`, and the “Try again” action, so an old retry cannot play audio after the score is gone.
- Playback failure state is now separate from clipboard failure state; the Retry button only appears for audio failures.
- Cache-hit TTS requests no longer consume the hourly synthesis budget.
- Full-script playback unlocks audio synchronously inside the click; strict autoplay policies no longer require a second tap.
- Moved “Score again” above Fine print so it is visible without scrolling the sticky sidebar at 1024/1280.
- Refined accessibility: visible labels in accessible names, pressed/busy state, Chinese language tagging, live playback status, and ≥3:1 playback borders.
- All 41 unit tests, 13 Playwright tests, and the production build pass.

## v0.1.9 — 2026-11-30

Adversarial review loop.

- Ran four adversarial reviewers (product, Chinese copy, audio, accessibility), fixed the P1s, then ran a second verification round.
- Mobile score layers now wrap instead of clipping: all six layers are reachable at 320/390, and the layer strip can no longer hide a focus ring.
- The studio sidebar is capped to the viewport and scrolls internally, so “Clear this session” and “Score again” can receive keyboard focus.
- The 320 studio header uses a short Back label; the three score actions fit in one row; Export becomes an icon-only control with an accessible name below `sm`.
- Audio playback now has real pause/resume (same audio position) rather than restart; a fixed error toast with Retry appears at the current scroll position.
- Playback sessions are cancellable: reset, rescore, Stop, scope changes, and unmount abort in-flight TTS work. Pause keeps the current audio and stops the prefetch window from growing. Prefetch is capped at the current + next chunk; empty or corrupt chunks are rejected and evicted.
- Audio is unlocked synchronously inside the play gesture, so strict autoplay policies no longer require a second tap.
- Sentence-group controls are labelled by their real sentence range (“Sentences 1–2”), expose pressed/busy state, and Chinese playback chrome has its own language tag.
- Playback controls now meet non-text contrast, cache hits no longer consume the TTS rate budget, and speech splitting is surrogate-safe.
- Fixed the research evaluation/evidence-count claims: 3 scripts × 2 presets is not six simulated user runs; B/C/D labels are one evidence-based, one theory-based, two hypotheses.
- Corrected privacy playback egress and the teleprompter footer claim; all visible research/method preambles remain removed.
- All 41 unit tests, 13 Playwright tests, and the production build pass.

## v0.1.8 — 2026-11-30

Remove research and method throat-clearing.

- Removed the research-page stats strip (176 references / 40 recent works / 5 counter-findings). The reference list and notes still carry the detail.
- Removed the three section preambles: “Here is a selected list…”, “A credible research page is mostly a list of limits…”, and “Each preset is a set of priorities…”.
- Removed the one-line “Two further limits” kicker; the two notes below it are self-explanatory.
- Removed the method intro (“No notation to learn…”) from the homepage. The four steps and their descriptions now carry the method directly.
- Raised the remaining research caveat and evaluation text to 14px so the limits stay readable.
- All 40 unit tests, 11 Playwright tests, and the production build pass.

## v0.1.7 — 2026-11-29

Full-script and block-level reference audio.

- Added a “Read the full script” control in the studio score header, with progress through short speech chunks. Playback starts after the first chunk instead of waiting for the whole script.
- Added paragraph and sentence-group playback controls above each scored paragraph. The existing per-thought-group play buttons remain.
- Sentence groups combine up to two adjacent sentences (or roughly 240 characters), so the intermediate unit is larger than a line and smaller than a paragraph.
- Speech requests are capped at 400 characters at the API edge; the client splits at sentence boundaries into 200-character chunks, prefetches up to two, and caches generated chunks in the browser.
- TTS is no longer a single long request that waits on every chunk. Full playback is one action and starts as soon as the first chunk is ready.
- Added six unit tests for speech splitting/sentence grouping and one Playwright regression for full/paragraph/sentence-group controls.
- All 40 unit tests, 11 Playwright tests, and the production build pass.

## v0.1.6 — 2026-11-29

oil-tone Chinese writing pass.

- Rewrote the privacy title from “稿子是你的，处理方式要讲清楚。” to “稿子怎么处理”, removing the topic-comment + abstract-noun construction and the sentence-level slogan rhythm.
- Replaced the studio H1 with “把稿子变成能读的谱” and controlled the mobile line break so it reads “把稿子变成 / 能读的谱” instead of splitting a word.
- Shortened and de-sloganized Chinese headings: “四步做出能读的谱”, “每条标注都有研究依据”, “口音会影响信任”, “常见问题”.
- Applied oil-tone rules across the Chinese copy: natural subject–verb–object order, complete relations, no “不是 A，而是 B” scaffolding, no forced parallel clauses, no empty transitions, no title-colon slogans, and no invented facts.
- Replaced remaining jargon with everyday Chinese: “调核”, “重音”, “连读”, “停顿” are kept where they are explained; “标注规则”, “专家标注集”, “重音位置”, “稿子” replace “标注习惯”, “金标准”, “焦点”, “脚本”.
- All 34 unit tests, 10 Playwright tests, and the production build pass.

## v0.1.5 — 2026-11-29

Chinese copy rewrite.

- Removed the “Keep every word. Add the music.” framing in every language. The footer now says “保留每一个字。补上说话的起伏。” / “Keep every word. Shape the delivery.”
- Purged the music metaphor from the demo/sample scripts, metadata, README hero, and internal preset prompt, so the product is described in terms of delivery, grouping, and stress rather than music.
- Rewrote the Chinese homepage, method, presets, evidence, rehearsal, mission, pricing, FAQ, studio, and teleprompter copy instead of translating the English sentence by sentence.
- Removed direct calques: 读谱, 焦点词 for the dark mark, 落点, 开口时, 话轮, 白名单, 宿主, 视觉语法, 不变量, 自信地错, 金标准, and 出谱.
- Corrected factual wording: the JSON stores a pause category, not milliseconds; the 20–30-script expert set is an expert annotation set, not a “golden set”; the US/UK options are two annotation rule sets, not two voice models.
- Rewrote Chinese research/privacy prose, including the “therapy/clinical” framing and the awkward “expert baseline” phrasing.
- All 34 unit tests, 10 Playwright tests, and the production build pass.

## v0.1.4 — 2026-11-29

Small-print reduction and evidence-card rebuild.

- Rebuilt the homepage evidence area as six independent cards. Removed the shared light grid backdrop, tiny index labels, and intro paragraph that produced the empty-cell/hidden-card impression; card body text is now 14px and sources 11px.
- Removed decorative/duplicated microcopy from the homepage: hero eyebrow, group-count footer, gap facts and notes, preset evidence chips and legend, closing kicker, and footer “grounded in” line.
- Removed the homepage marquee entirely; it repeated claims and added another small control.
- Removed the remaining section kickers on the homepage, the research/privacy page eyebrows, the research evidence tags, the preset intro paragraph, and the studio step numbers. The H1/H2 hierarchy now carries the structure.
- Studio: removed the redundant “The studio” eyebrow and “Try” label; shortened the data notice to one sentence; shortened the onboarding copy; raised evidence, sample, and legend text.
- Fixed Chinese method copy that still called the presets Clear / Natural / Executive / Storyteller instead of 清晰优先 / 自然语流 / 高管气场 / 故事感.
- Tightened preset cards so the content no longer sits above a large empty area.
- All 34 unit tests, 10 Playwright tests, and the production build pass.

## v0.1.3 — 2026-11-29

Expert UI/UX audit pass.

- Ran four independent expert reviews (home, studio, score/teleprompter, research/privacy) against the Web Interface Guidelines and UI/UX Pro Max skills.
- Home: fixed the English display-font fallback, 320px header wrapping, dark-band contrast, missing FAQ heading, orphaned evidence legend, unlabeled preset dial, marquee motion without a pause control, and a grammatical gap in the method copy.
- Navigation: added a keyboard-operable mobile menu, active-section state, a Privacy link, and URL-persisted language (`?lang=zh`) with localized titles/descriptions.
- Studio: moved the first-run score action above the fold, surfaced scoring progress/Stop on mobile, made errors scroll into view and focus the error heading, localized error messages, persisted deep-read state, and marked deep-read changes stale.
- Studio: added confirmations before replacing a script or clearing a session, disabled samples during scoring, and hid incomplete-score export/rehearsal actions.
- Score: removed 36 non-interactive tab stops, fixed the out-of-ring confidence marker, enlarged line-audio controls and their contrast, stopped mobile type from shrinking, and corrected link colors and print controls.
- Rehearsal: fixed the two slow speeds that never scrolled, made Space start from the reading region instead of closing the dialog, restored pause spacing, raised tone-contrast on the dark stage, and simplified the mobile transport.
- Research/privacy: removed the orphaned B/C/D legend, enlarged and labeled every DOI target, raised counter-evidence contrast, tightened long measures, corrected the JSON-pause and retention claims, linked provider policies, and restructured privacy into six answer-first sections.
- Chinese: fixed CJK display-leading collisions at 320px and rewrote the privacy sections as Chinese rather than translated legalese.
- All 34 unit tests, 10 Playwright tests, and the production build pass.

## v0.1.2 — 2026-11-29

Small-print cleanup.

- Removed the duplicated studio promise block and the separate top intro; the page title and the form now carry the workflow.
- Removed decorative card metadata, the floating “rehearsal aid” badge, the hero’s third repeated promise, the demo note, the plain-view note, and the “or paste your own” helper.
- Merged the latency and privacy lines into one, and folded the TTS voice disclosure into the single AI-draft note.
- Shortened the B/C/D evidence legend and removed the legend hover hint.
- Kept the disclosures that do real work: fictional samples, the DeepSeek request notice, the AI-draft/voice caveat, the evidence legend, and onboarding.

## v0.1.1 — 2026-11-29

Chinese-language quality pass and UI polish.

- Rewrote the Chinese interface as Chinese, not a translation of the English: "场合" instead of "房间", "生成韵律谱" instead of "打谱", "合读" instead of "贴合", "精读模式" instead of "深度阅读".
- Standardized terms: 韵律谱 / 谱面 / 意群 / 调核 / 次峰 / 弱读 / 合读 / 连读 / 语调.
- Rewrote the Chinese research page, FAQ, privacy page, preset descriptions, and sample hints; removed literal "承重证据", "可加性", "comprehensibility", "native-like" and similar calques from the Chinese prose.
- Fixed the "精读模式" switch knob: it now has an explicit left inset and stays inside its track in both states.
- Restored visibility of every citation row in the homepage "证据" cards (opacity 40% → 70%, 9px → 10px); the Sweller card no longer looks empty.
- Added a compact mobile onboarding summary so the first score is visible without a clipped card.
- Added a sticky mobile "生成韵律谱" action, with the duplicate desktop button hidden on small screens.
- All 34 unit tests, 5 Playwright tests, and the production build pass.

## v0.1.0 — 2026-11-29

First public beta.

- Paste an English script, get a streaming prosody score without changing a word.
- Four presets: Natural flow, Clear & global, Executive presence, Storyteller.
- US / UK annotation models; layer controls for focus, weak forms, chunks, links, tone, pauses.
- Clitic display (`I'm a` → `I'm‿a`) with a curated whitelist; original spacing preserved in copy/export.
- Stylized pitch contour under the nucleus; short thought groups (target 3–8, cap 9).
- Per-line reference audio (MiMo), full-screen teleprompter, print/PDF, copy, JSON export.
- Confidence marker + “Try another reading”.
- Bilingual UI (EN / 中文), research page, privacy page.
- Unit tests, mocked E2E tests, and a real-model annotation evaluation.
