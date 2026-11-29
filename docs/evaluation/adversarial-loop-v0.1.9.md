# Adversarial review loop — v0.1.9

**Scope:** homepage, studio, score playback, teleprompter, research, privacy, Chinese copy, mobile 320–1440, keyboard, print, and TTS.

**Method:** four independent adversarial reviewers first tried to break the product; fixes were made from root causes; three reviewers re-checked the changed surfaces. This document records the loop, not a general praise pass.

## Round 1 — attempted failures

- **Product:** two layer controls unreachable at 320–390; Pause restarted the unit; audio errors appeared above the viewport; sentence-group controls were undefined; scoring feedback was off-screen and duplicated; 320 header/actions collided; privacy summary missed playback egress; teleprompter claimed line audio it did not have.
- **Accessibility:** sticky sidebar taller than the viewport hid focused controls; 320 wordmark overlapped the language chip; layer strip was clipped; playback names/state and non-text contrast failed; Chinese controls sat inside `lang="en"`.
- **Audio:** reset/navigation left ghost playback; the 128-entry URL cache evicted queued URLs; prefetch ran to the end of the script; pause restarted from chunk 0; empty audio was cached permanently; delayed `play()` lost autoplay activation; chunk cuts could split surrogate pairs.
- **Copy:** research claimed six simulated user runs when the work was 3 scripts × 2 presets; B/C/D counts were wrong; “每条标注都有研究依据” overclaimed; several meta sentences described the page instead of the evidence.

## Round 1 fixes — first principles

1. **Layout is a width contract, not a padding problem.** Layer controls wrap into rows at narrow widths; the sticky sidebar is capped to the viewport and scrolls internally; the 320 header uses a short Back label and Export becomes an icon-only control with a visible chevron.
2. **Playback is a session, not a boolean.** Each play session has a token, an AbortController, a chunk queue, a current audio element, and a paused state. Pause keeps the element and position. Reset, rescore, Stop, scope changes, and unmount invalidate the token and abort the queue.
3. **The error must be where the action is.** TTS failures now appear in a fixed, viewport-visible toast with Retry, not only above the score.
4. **Prefetch is a window, not a dump.** Only the current and next chunk are fetched. Cache eviction cannot remove a queued URL. Empty/corrupt clips are rejected and evicted; speech splitting is surrogate-safe.
5. **Name the unit by what it contains.** The middle tier is labelled “Sentences 1–2” / “第 1–2 句” (or “Sentence 3”) instead of an undefined “Sentence group 1”. Controls expose pressed/busy state and the correct language.
6. **Claims are part of the interface.** Research status now says 3 scripts × 2 presets, not six simulated user runs. Preset evidence is one controlled, one theory-based, two design hypotheses. Privacy and teleprompter copy match the actual playback egress.
7. **Audio permission belongs to the gesture.** A silent audio element is started synchronously inside the click and reused for the real chunk, so strict autoplay policies do not require a second tap.

## Round 2 verification

- All four product P1s closed; 320 score actions fit one row; layer controls all reachable at 320/390; sticky sidebar focus visible; pause/resume uses the same audio position; error toast visible.
- Audio reset/navigation ghost playback: 0 plays and 0 post-unmount URLs. 129-chunk playback completed with no cache-eviction error. Empty-clip retry refetches and plays. Pause now stops prefetch at two requests.
- Accessibility: block controls expose visible label + action + pressed/busy; Chinese playback chrome carries `lang="zh-CN"`; playback borders pass 3:1; sticky focus and layer rings are no longer clipped.
- Copy review: applied all ten remaining editor findings; music metaphor remains absent.

## Residual

- TTS throttling is still per-process in memory; cache hits are no longer charged, but a multi-instance deployment would need a shared store for a global quota.
- Block controls are 36px and line audio 36px: above WCAG 2.2 AA’s 24px minimum, below the 44px mobile comfort target.
- Retry after a failed multi-chunk read starts that unit from chunk 0, though already-generated chunks are cached.
- The app still uses the term “谱面/韵律谱” as its notation name; it is a reading-layout term, not a music claim.

## Post-loop follow-up — v0.1.10

The second round left four playback issues. They were fixed and verified:

- Retry after a failed multi-chunk read starts at the failed chunk, not chunk 0.
- Reset, Stop, and rescore clear the toast, `lastPlayRef`, and the saved failed index, so an old Retry cannot play after the score is gone.
- The Pause state is set only after `play()` resolves; loading no longer exposes a Pause label before audio starts.
- Cache-hit TTS requests bypass the synthesis budget, and audio is unlocked synchronously inside the click so strict autoplay policies work on the first tap.

## v0.1.14–v0.1.16 — playback position and copy scope

The third verification round found three remaining issues; all were fixed:

- Mobile line buttons were 44px but the rows were 27px, so the next line’s button covered the previous one. Mobile score lines now reserve 44px before the button.
- Full playback could highlight a paragraph below the viewport with no visible cue or announcement. The active paragraph now has `aria-current`, a left rule, a “Paragraph N” live announcement, and forward-only auto-scroll that respects `prefers-reduced-motion`.
- “Score again” was still below the sticky sidebar fold at 1024/1280; it now sits above the preset picker.
- The 320 English action row was over by 2px after the action-height increase; the Export chevron is hidden below `sm`, so the icon-only Export and the full name fit in one row.

Two copy residuals were also removed: the homepage no longer says prosody is “the one this page can mark” or that the score “只标语调”, and the first-score helper is “How to read the score” / “怎么读这份谱”.

Known limits: TTS throttling remains per-process, and layer buttons remain 32px even though playback targets are 44px.
