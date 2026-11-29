# Spokely — Score Reading Surface & Teleprompter Audit

**Product:** Spokely v0.1.2 · **Snapshot:** `56cf886` (`fix: accessibility cleanup and remove duplicate microcopy`), clean app source  
**Surface audited:** `/studio` score card, line audio, score/plain tabs, legend, print/export, and the full-screen rehearsal teleprompter  
**When / where:** 2026-11-29, 15:32–15:58 CST · `http://localhost:3000` · Next 16 dev server · Playwright Chromium  
**Widths:** 1440×1000, 390×844, 320×800; 640×900 as a reflow stand-in for 200% zoom at 1280; EN and 中文; keyboard only; print media; reduced motion; teleprompter 70–190% scale

> **Snapshot note.** The tree was clean at kickoff and was edited concurrently while I measured. Every finding below was re-verified against `56cf886`; line references are to that commit. Fixes landed in that commit are treated as fixed and are not findings: the duplicate Start-scroll overlay was removed, teleprompter helper contrast was raised, the skip link and `aria-live` score status were added, the preset radiogroup gained arrow-key semantics, and the score keeps `lang="en"`. I made no application-code edits. Only this report and the screenshots were written.

## Verdict

**No open P0.** The desktop score is genuinely strong: the thought-group rhythm, nucleus underline + contour, weak-form fade, anchor/join vocabulary, and paper/type identity all read as one designed system. The score page is still readable on mobile, but its fit strategy shrinks the words the user must read to **13.8 px**, and the low-confidence `?` is **visually broken**: inherited `text-indent` moves the glyph outside its ring, so the ring renders empty and the `?` lands inside the final word. On the teleprompter, the visual stage is excellent and Escape/focus restoration work, but it is not rehearse-ready: **two of five speed settings do not scroll at all, the advertised Space key closes the dialog on open, pause spacing is flattened, mobile type changes size line by line, and two of five tone colours fail 3:1 on the dark stage (a third is only 3.36:1).** Print correctly hides controls, but it prints the studio eyebrow and the control gutter while omitting the mark key.

**Severity summary:** no P0 · 11 P1 · 20 P2 (some P2s are grouped under the same module). The P1s are concentrated in (1) the mobile score’s fit/play/confidence layer and (2) teleprompter playback.

## Method

- Injected the shipped `DEMO_SCORE`/`DEMO_SCRIPT` through the studio’s session storage, so the real score renderer, layers, print CSS, and teleprompter were exercised without the network.
- Added two schema-valid fixtures: one with all five tone contours and a low-confidence group (`confidence: 0.42`), and one max-length stress group (`8 words / 77 chars`, within the prompt’s hard maximum of 8 words).
- Measured DOM geometry, computed styles, font sizes, contrast from CSS tokens, Tab order, focus rings, scroll positions over time, `ariaSnapshot()` output, print visibility, and PDF output.
- No axe-core run and no real screen-reader session; accessibility-tree evidence comes from Chromium via Playwright. No iOS notch/home-indicator emulation.
- 200% zoom was approximated by a 640 CSS-px viewport (200% at 1280), not browser zoom.
- Playback was exercised through the UI and mocked audio only for visual state; TTS/API latency was not re-benchmarked.
- Skill rules applied: `web-design-guidelines` Accessibility/Focus/Animation/Typography/Touch/Safe Areas rules, and `ui-ux-pro-max` `ux` rules named in the tables.

## Module-by-module

### 1. Score reading surface

| Module | Verdict | Severity | Evidence (file:line) | User impact | Minimal fix | Skill rule |
|---|---|---|---|---|---|---|
| One thought group per line, desktop | **Pass** | — | `src/components/score/score-view.tsx:69-80`; `src/app/globals.css:269-298` | Clear breath-sized lines; 24.8 px type at 1440; no clipping; pause gaps are visible | Keep | `line-length-control`, `visual-hierarchy` |
| Long-line wrapping and hanging indent | **Partial** | **P2** | `score-view.tsx:74-76`; `globals.css:300-304`, `539-551` | At 320 an 8-word group wraps; the continuation “NYU.” gets only a 1.05 em indent. The vertical “group rule” is a continuous gutter on every line, not a continuation marker, so the wrap can be read as a new thought | Add an explicit continuation glyph/bracket on wrapped lines; make the rule span the group, not every line; do not use `nowrap` | `line-length-control`, `content-priority` |
| Mobile type fit | **Fail** | **P1** | `score-view.tsx:74-76`; `globals.css:704-714` | Character-count shrink turns 16.8 px lines into **13.78 px** at 390 and 320. Identical-weight lines alternate sizes (“and I’m…” 13.8 vs “Most of us…” 16.8). A 77-char group is **14.11 px** even on a 620 px-wide card at 640. The shrink does not even prevent wrapping at 320 | Remove char-count shrinking; keep the score at a constant readable size (≥16.8 px); let groups wrap with a clear continuation affordance or re-segment | `readable-font-size`, `font-scale`, `dynamic-type` |
| Nucleus + tone contour | **Pass** | — | `score-view.tsx:158,193`; `globals.css:339-349`, `351-385` | Contour sits under the nucleus; underline is replaced by the contour; five distinct shapes; 5.35–7.16:1 on paper | Keep | `color-not-only`, `color-contrast` |
| Anchor mark | **Partial** | **P2** | `globals.css:407-423` | The hollow dot is 6.7 px at 1440 and **3.7 px** at 390; at reading distance it looks like dust or a stray period. It is a CSS pseudo-element, so screen readers never hear “anchor” | Enforce a minimum visual size (~0.4 em, 2 px border) and add SR text or a cue popover; keep the concept | `icon-context`, `web-target-size` |
| Weak form | **Pass** | — | `globals.css:322-328` | 6.88:1 muted text, smaller size and lighter weight; readable | Keep | `color-contrast`, `visual-hierarchy` |
| Join / chunk mark | **Partial** | **P2** | `score-view.tsx:140-149`; `globals.css:386-403` | The tie is 0.4 em (~5.5 px at 13.8 px) and the space is removed, so “I’m a” can read as “I’m-a” or a tilde/typo | Enforce an ~8 px minimum tie; add a visible space before the tie or a small gap; keep the legend | `icon-context`, `legend-visible` |
| Link arcs (liaison, rlink, elision, etc.) | **Partial** | **P2** | `score-view.tsx:195`; `globals.css:463-485` | All link arcs render in accent rose because the later `color: var(--score-accent)` overrides `--score-link` at `:465`/`:470`; the moss token is dead. Arcs share the lower lane with anchor dots and tone contours and visibly overlap the contour in the fixture | Give links their own lane/shape (e.g. a baseline tie), restore the intended colour, and keep tone contours in a dedicated lane | `color-not-only`, `color-accessible-pairs` |
| Tone contour (score) | **Pass** | — | `globals.css:351-385` | All five contours pass on paper; colour is not the only encoding | Keep | `color-not-only` |
| Pause marks | **Partial** | **P2** | `globals.css:284-298`; `src/components/studio/layer-toggles.tsx:17-24`; `src/components/score/legend.tsx:16-73` | Pause is encoded only as vertical space; the `Pause` layer toggle shows `··`, suggesting a mark that does not exist; the legend has no Pause cell | Label it “Pause spacing”, add a key or a small end-of-line pause glyph, and drop the `··` glyph | `legend-visible`, `state-clarity` |
| Legend | **Partial** | **P2** | `legend.tsx:10`, `16-73`, `51-57` | Labels are 9 px mono; the compact legend omits **Stress peak**, **Pause**, and **confidence `?`**; only one link type and one tone are shown | Add the missing entries (peak, pause, `?`, and the other link/tone variants), raise labels to ≥12 px, and keep the key visible while reading (or make it sticky) | `legend-visible`, `font-scale` |
| Confidence `?` | **Fail** | **P1** | `score-view.tsx:200-209`; `globals.css:300-304`, `553-568` | **The glyph is displaced outside its own ring.** `.score-line-text` sets `text-indent: -1.05em`; `.score-uncertain` inherits it, so at 34.56 px the `?` text box is 26.9 px left of its 18.9 px circle. A screenshot of the badge alone is an empty ring ([18](screenshots/score-audit/18-confidence-badge.png)); the `?` appears inside the final “U.” and the empty ring after the period looks like a second anchor dot. At 390 the badge is 7.5 px and the `?` font-size is 7.16 px. It also sits after terminal punctuation, so the line reads “NYU.? / ○” | Set `text-indent: 0` on `.score-uncertain`; render the `?` with a non-text glyph/SVG; move the marker to the gutter or use a labelled superscript; enforce a ≥14 px visual and add it to the legend | `color-contrast`, `icon-context`, `font-scale` |
| Line audio play buttons | **Fail** | **P1** | `score-view.tsx:82-97`; `globals.css:571-588`, `697-703` | 36×36 px desktop and **24×24 px** on mobile; 11 px icon; `opacity: .55`; effective icon contrast **2.24:1**; the button only reaches full opacity on line hover/focus, which touch cannot use. At rest it reads as a decorative chevron in the gutter | Make the control persistently visible at ≥44×44 px with a ≥3:1 icon; allow line tap; add a visible “Hear this line” affordance; keep the unique spoken line label | `touch-target-size`, `color-contrast`, `hover-vs-tap` |
| Playback state and announcements | **Partial** | **P2** | `score-view.tsx:88-96`; `src/components/studio/studio-client.tsx:354-407`, `650-652` | Loading, playing, ended, and failure states are not announced. While loading, the label already says “Pause this line”. Opening rehearsal does not pause line audio | Add a polite status region for “Loading line… / Playing line… / Finished / Could not play”; label the loading state; pause audio when rehearsal opens | `aria-live`, `contextual-live-badge-updates` |
| Score / Plain tabs | **Partial** | **P2** | `studio-client.tsx:734-746` | 24 px high, 9 px uppercase labels; `aria-pressed` works but the visual target is far below 44 px | Enforce a 44 px hit area and 12 px label, or implement a real tablist | `touch-target-size`, `font-scale` |
| Print / PDF sheet | **Partial** | **P2** | `globals.css:649-683`, `539-551`; `studio-client.tsx:655-657`, `714-724`, `932-933` | Controls are correctly hidden and the meta/caveat print, but the sheet also prints **“03 / THE SCORE”**, keeps the 43.9 px control gutter plus a 1 px rule on every line, and hides the legend. The printed marks (especially four tone colours, anchor, `?`) have no key | Hide the eyebrow and gutter/rule in print, print a compact one-line mark key, keep the existing print header and AI/voice caveat | Web Guidelines “print-only content”; `content-priority` |
| Export menu | **Partial** | **P2** | `studio-client.tsx:669-710` | Escape does not close the menu; focus remains on the Export summary. The summary is only `aria-disabled` when there is no score, so it opens a menu of four disabled items. “Copied” is a text swap with no live announcement | Close on Escape and after an action, restore focus, render a genuinely disabled button instead of an `aria-disabled` summary, and announce copy state | `modal-escape`, `dialog-focus`, `aria-live` |
| Keyboard and screen-reader semantics | **Partial** | **P1** | `score-view.tsx:163-190`; `score-view.tsx:100-118,200-209` | 16 focusable `<span>` cue words in the all-cue score. They have `aria-label`s, but a generic span’s name is not exposed: `ariaSnapshot()` shows only `text: Maya,` and `img: fall–rise`, never “Focus”. The anchor has no accessible element at all. From the script field it takes **19 Tab presses** to the first play button. Focus rings are visible and no focused target was obscured by the sticky header in the Tab run to the first play | Use real cue buttons/popovers with names, or remove the tab stops and expose one “Cue details” inspector; add SR text for focus/anchor/chunk/link; add a “Skip to score” link | `keyboard-nav`, `aria-labels`, `voiceover-sr` |
| Contrast (score) | **Partial** | **P1** | `globals.css:553-568`, `571-588` | Body text, weak forms, legend labels, and contours pass. The play icon is **2.24:1** and the `?` border is **2.72:1** (non-text 3:1 required). Both are core affordances | Raise the play icon to ≥3:1 and the `?` border to ≥3:1; keep the existing text contrast | `color-contrast`, `color-accessible-pairs` |
| Functional microcopy / targets | **Partial** | **P2** | `legend.tsx:10`; `layer-toggles.tsx:38`; `studio-client.tsx:746`, `717` | Functional labels are 9–10 px (Score/Plain 9 px, layer toggles 10 px, legend 9 px, print meta 9 px); layer toggles are 28 px high, export rows 34 px | Raise functional labels to ≥12 px, collapse the six layer toggles behind a “Cues” disclosure, and enforce 44 px hit areas | `font-scale`, `touch-target-size` |
| EN / ZH and 320 page chrome | **Partial** | **P2** | `globals.css:783-787`; `src/components/site-header.tsx:20,56,61-62` | The score correctly keeps `lang="en"` in 中文; Chinese labels are present. The intended CJK font stack does not apply (computed body font is Geist), and at 320 the “中文” pill stacks the two characters and “Back to home” wraps inside a 36 px control | Apply the CJK stack to the rendered body/headings; shorten or `nowrap` the 320 header labels | `locale`, `font-pairing`, `compact-label-overflow` |
| 200% zoom / reflow | **Pass** | — | Measured at 640 CSS px | No horizontal page scroll; the card reflows; long groups wrap. Caveat: the ≤640 fit rules drop the score to 14.1 px on a 620 px card | Keep the reflow; remove the char-count shrink (see above) | `mobile-first`, `readable-font-size` |

### 2. Teleprompter

| Module | Verdict | Severity | Evidence (file:line) | User impact | Minimal fix | Skill rule |
|---|---|---|---|---|---|---|
| Open / close / focus restoration | **Pass** | — | `src/components/studio/teleprompter.tsx:56-66` | Escape closes; focus returns to **Rehearse**; body scroll locks; focus stays inside the dialog | Keep | `dialog-focus`, `escape-routes` |
| Initial focus and Space | **Fail** | **P1** | `teleprompter.tsx:56-66`, `113-153` | Opening the rehearsal focuses **Exit rehearsal**. Pressing the advertised **Space** key activates that focused button, so the first Space press **closes rehearsal** instead of starting. Verified: `before space focus = Exit rehearsal`; after Space the dialog was gone and focus was back on Rehearse | Focus **Start** (or a `tabIndex={-1}` dialog with a heading) on open; keep Escape as the exit gesture; add a regression test for Space-on-open | `dialog-focus`, `keyboard-shortcuts`, `focus-management` |
| Focus trap / tab order | **Partial** | **P2** | `teleprompter.tsx:123-139`; `score-view.tsx:163-170` | Trap holds (pass), but it includes **16 non-actionable cue spans**; 26 focusables total. Tab from Exit goes into the scroll region and then the cue words before reaching the controls | Remove score-token tab stops inside rehearsal; make the background `inert`; keep the trap for the 9 real controls + scroll region | `dialog-focus`, `keyboard-nav`, `semantic HTML` |
| Space, arrows, Page, Home, End | **Pass** | — | `teleprompter.tsx:113-153`, `249-271` | Space toggles when the content/region has focus; Arrow 80 px; Page 70% of viewport; Home/End work. Manual jumps animate because of `scroll-smooth` | Keep; add `G` to the shortcut hint (`M` is listed, `G` is not) | `keyboard-nav` |
| Font scale | **Pass** | — | `teleprompter.tsx:38`, `172-188` | 70–190%; 190% = 44.08 px; no horizontal overflow at 390. Caveat: percentage is not announced and resets on close | Keep; expose the value with `aria-valuetext`/status and a “100%” reset | `dynamic-type`, `aria-live` |
| Mirror | **Pass** | — | `teleprompter.tsx:39`, `198-206`, `278` | Correct `scaleX(-1)` on content only; controls remain usable; `aria-pressed` | Keep | `state-clarity` |
| Camera guides | **Partial** | **P2** | `globals.css:739-760`; `teleprompter.tsx:209-215` | Guides stay fixed after scrolling (good), but at 390 the 8% guide is at x=31.2 px while the text starts at x=24 px, so the dashed line runs through the first glyph of every line ([09](screenshots/score-audit/09-tp-guides-390.png)) | Inset guides to the text’s margins or hide them below 640; keep them outside the reading column | `layout`, `content-priority` |
| Scroll speed | **Fail** | **P1** | `teleprompter.tsx:26`, `68-87`, `192-197` | Measured after the countdown for 4 s: **14 px/s → 0 px**, **22 px/s → 0 px**, **32/46/64 px/s → ≈57–60 px/s**. Fractional `scrollTop += speed*dt` is snapped to whole pixels each frame: 0.23/0.37 px/frame rounds to zero, 0.53–1.07 px/frame rounds to one pixel per frame (≈60 px/s). The two slow settings look broken; the three fast settings are effectively identical (~60 px/s). The 32 label is nearly 2× off, 46 is ~1.3×, and 64 runs slightly slower than labelled | Accumulate a fractional offset in a ref and assign an integer `scrollTop` only when it crosses 1 px (or use `scrollTo({ behavior: "instant" })`); remove `scroll-smooth` from the auto-scroll path; expose a user-facing speed (Slow/Normal/Fast) with the current value; test all five settings | `duration-timing`, `state-clarity`, `aria-labels` |
| Start / pause / mobile transport | **Partial** | **P1** | `teleprompter.tsx:166-240`; `globals.css:766-780` | The primary transport is **82×36 px** in a header that is **120 px / 3 rows** at 390 and 320; every control is 36 px high with 4 px gaps. The old large overlay was removed, which fixed text overlap but left no large touch target | Put a fixed ≥44×44 px Start/Pause transport at the bottom inside a reserved, safe-area-aware band; move font/speed/mirror/guides into a “More” sheet; keep the header to one row | `touch-target-size`, `touch-spacing`, `fixed-element-offset` |
| Pause spacing | **Fail** | **P1** | `globals.css:636-638` vs `284-294`; `teleprompter.tsx:294-299` | `.teleprompter .score-line { margin-bottom: 0.65em }` overrides every `[data-pause]` margin. Computed gap is **22.46 px for micro and breath at 1440**, **15.08 px at 390**; the data attributes still say micro/breath. The performer loses the pause cue exactly where it matters | Scope a teleprompter-specific pause scale after the generic rule (e.g. 0.42 / 0.95 / 1.55 em), or remove the generic override; keep paragraph gaps distinct | `layout`, `state-clarity`, content fidelity |
| Type consistency | **Fail** | **P1** | `globals.css:704-714`; `teleprompter.tsx:294-299` | The studio’s character-count shrink applies inside rehearsal: at 390 the 8-word line is **19.02 px** while its neighbours are **23.2 px**; the long fixture is 19.49 px beside 23.2. Type changes size line-by-line while scrolling | Scope the shrink rules out of `.tp-score` (`.score:not(.tp-score)`) and keep one teleprompter size; let long groups wrap | `dynamic-type`, `font-scale` |
| Tone contour contrast | **Fail** | **P1** | `globals.css:367-385`, `644-647`; `teleprompter.tsx:294-299` | Only `fall` is overridden for the dark stage. On `#0f0d0a`: **rise 2.52:1**, **rise-fall 2.84:1**, **fall-rise 3.36:1**, fall 6.84:1, level 9.63:1. Two of these fail 3:1 and a third is marginal; all are core pitch instructions | Give the teleprompter its own ≥3:1 contour palette (light moss/ochre/sky variants) or add a light underlay; verify against the dark stage, not the paper tokens | `color-contrast`, `color-accessible-pairs`, `color-not-only` |
| Announcements (countdown, playback, scale) | **Partial** | **P2** | `teleprompter.tsx:180`, `192-197`, `304-309` | No live region inside the dialog: the 3-2-1 countdown, play/pause, mirror/guides, speed, and font scale are silent. The speed accessible name is “Change scroll speed” with no current value; `%` is a plain span | Add one polite status region for count-in/playing/paused; give speed and scale `aria-valuetext` or a labelled output; label the percentage | `aria-live`, `contextual-live-badge-updates`, `aria-labels` |
| Dialog semantics | **Partial** | **P2** | `teleprompter.tsx:156-170`, `242-248` | Dialog and scroll region are both named “Rehearsal”; there is no heading/`aria-labelledby`; `main` is not `inert` and has no `aria-hidden`. `aria-modal` alone is the only isolation | Add an `h2` (visually hidden) and `aria-labelledby`; name the region “Score”; `inert` the page behind the dialog | `dialog-focus`, `heading-hierarchy` |
| Footer / cues copy | **Partial** | **P2** | `teleprompter.tsx:311-315`, `41`, `216-223`; `src/lib/copy.ts:379-380` | The right-hand disclosure is hidden below 640 px and says line audio is generated when you press play, but rehearsal has no line-play control. One “Cues” toggle silently disables four layers (weak, chunks, links, tones) | Remove or rewrite the disclosure so it is true for rehearsal; if a privacy statement is needed, keep it visible on mobile; label the toggle “All cues” or split it | `content clarity`, `state-clarity`, `progressive-disclosure` |
| Cues toggle | **Partial** | **P2** | `teleprompter.tsx:41`, `216-223`, `294-299` | “Cues” is a single text button that changes four visual layers; there is no count or indication of what is on | Show “Cues · 4 on” or split into “Cues” + “Links”; announce the change | `state-clarity`, `progressive-disclosure` |
| Reduced motion | **Pass** | — | `globals.css:722-731` | CSS transitions/animations collapse to 0.001 ms and `scroll-behavior` becomes `auto`; auto-scroll is user-started, not autoplay | Keep | `reduced-motion` |
| Safe areas / mobile positioning | **Partial** | **P2** | `teleprompter.tsx:161`; `src/app/layout.tsx:59-63` | `fixed inset-0` has no `env(safe-area-inset-*)`; the page does not opt into `viewport-fit=cover`, so browser tabs are safe today, but standalone/landscape and home-indicator overlap are unhandled | Add top/bottom safe-area padding (and `viewport-fit=cover` only if the full-bleed look is required); keep the transport above the inset | `safe-area-awareness`, `mobile-first` |
| 中文 teleprompter | **Pass with caveat** | **P2** | `src/lib/copy.ts:765-792`; final [11](screenshots/score-audit/11-tp-zh-390.png) | Chinese labels work; the English score keeps `lang="en"`; the footer disclosure is hidden at 390; the CJK font stack still does not apply | Keep localization; fix the CJK stack and the hidden disclosure | `locale`, `font-pairing` |

### 3. What already works (do not regress)

- Desktop score composition: one thought group per line, 24.8 px type, generous rhythm, clear pause spacing, and no page overflow at 1440.
- Nucleus underline + contour, weak-form fade, anchor dot, join tie, and link arcs are a coherent, non-colour-only mark system in the light theme. The concepts are right; this audit asks for size/legibility/lane fixes, not a redesign.
- Unique line-audio accessible names (“Hear this line: …” / “Pause this line: …”), line-scoped playback, loading/active icon states, and TTS error live status.
- Teleprompter dark stage, large type, full-screen focus, focus trap, Escape close, focus restoration to Rehearse, Space/arrow/Page/Home/End operation when the content is focused, mirror, font scale, camera guides, and reduced-motion CSS.
- Print controls are hidden; the print header, preset, date, AI caveat, and synthetic-voice caveat print correctly; A4 PDF output.
- Skip link, `aria-live` “Score ready”, `aria-busy` scoring state, error `role="alert"`, preset radiogroup arrow keys, and `lang="en"` on the score.
- 中文 labels and the English `lang="en"` score; the UI language toggle does not change the score’s language.

## Top 10 fixes in order

1. **Fix teleprompter speed quantization** — `teleprompter.tsx:68-87`. 14/22 px/s currently produce zero motion; 32/46/64 all produce ~60 px/s. Accumulate fractional scroll and assign whole pixels, remove smooth behavior from auto-scroll, and show the current speed in the accessible name. Add a regression test for every speed with scrollTop after 4 s.
2. **Stop Space-on-open from exiting rehearsal** — `teleprompter.tsx:56-66`. Focus Start or a dialog container, not Exit; keep Escape for exit. This is the first keyboard action in the surface and it currently destroys the session.
3. **Remove the mobile char-count type shrink in the score** — `globals.css:704-714`, `score-view.tsx:74-76`. Keep a constant readable size (≥16.8 px); use wrapping with a clear continuation affordance instead of shrinking the words the product exists to teach.
4. **Restore pause spacing in the teleprompter** — `globals.css:636-638`. Add teleprompter-specific micro/breath/beat margins after the generic rule; currently micro and breath are identical (22.46 px at 1440, 15.08 px at 390).
5. **Scope the studio fit rules out of the teleprompter** — `globals.css:704-714`, `teleprompter.tsx:294-299`. One consistent teleprompter size; 19.02 px beside 23.2 px at 390 is visible and distracting while scrolling.
6. **Fix the confidence `?` badge** — `globals.css:300-304`, `553-568`; `score-view.tsx:200-209`. Set `text-indent: 0`; the badge is currently an empty ring with the glyph 26.9 px to its left. Then enlarge it (≥14 px), move it out of the sentence punctuation flow, and add it to the legend. Evidence: [18](screenshots/score-audit/18-confidence-badge.png), [04](screenshots/score-audit/04-score-confidence.png).
7. **Make line audio discoverable and touchable** — `score-view.tsx:82-97`, `globals.css:571-588`. Persistent ≥44×44 px target, ≥3:1 icon contrast, line tap, visible label, and a polite loading/playing/ended status. Today it is a 24 px, 55%-opacity chevron on mobile.
8. **Fix teleprompter tone contrast and mark lanes** — `globals.css:367-385`, `644-647`, `463-485`. Give rise/fall-rise/rise-fall ≥3:1 dark-stage colours and separate the link arc lane from the contour/anchor lane. The 2.52 and 2.84 curves fail 3:1; 3.36 is marginal. These are the main pitch cue.
9. **Make cue marks real controls or remove their tab stops** — `score-view.tsx:163-190`. 16 generic spans are focusable but their `aria-label`s are not exposed; anchors are silent. Use named cue buttons/popovers, or remove the stops and expose one inspector; add SR text for anchors and the pronunciation hints now in `title`.
10. **Give mobile rehearsal a large, fixed transport and keep guides off the text** — `teleprompter.tsx:166-240`, `globals.css:739-760`. A ≥44 px fixed Start/Pause in a reserved band, secondary controls behind “More”, and guides inset/hidden at 390/320. The header is 120 px / 3 rows and every control is 36 px.

**P2 follow-ups after those:** print eyebrow/gutter removal and a printed mark key; legend entries for peak/pause/`?`; export Escape/disabled-summary; 12 px functional labels and 44 px layer-toggle hits; live playback state; dialog `aria-labelledby`/inert; safe-area padding; CJK font stack; 320 header labels.

## Do not change

- The desktop score’s editorial identity: paper palette, serif headings, sans score, 1.05 em hanging indent, group rhythm, and 24.8 px reading size.
- Tone contours under the nucleus and the nucleus contour/underline replacement; weak-form fade; the anchor/join/link concepts. Fix scale, contrast, and lane separation — do not remove the marks or flatten them into one weight.
- Pause spacing in the studio score. It is correct there; the teleprompter must inherit it, not replace it.
- The unique line-audio accessible names and the line-scoped playback model. Keep the button’s line text in the name and the Pause state on the active line.
- Teleprompter dark stage, large type, full-screen layout, focus trap, Escape/focus restoration, Space on content, arrow/Page/Home/End, mirror, 70–190% scale, and reduced-motion CSS.
- Print header (`SPOKELY SCORE · preset · date`), “A prosody sheet for reading aloud”, the AI caveat, and the synthetic-voice caveat.
- The score’s `lang="en"` inside 中文; the Chinese UI labels around it.
- The recently added skip link, `aria-live` “Score ready”, `aria-busy`, error alert, preset radiogroup arrow keys, and the `Pause`/`Play` state labels.

## Evidence

All captures are relative to `docs/evaluation/screenshots/score-audit/`.

| # | Evidence |
|---|---|
| 01 | [Desktop score, all marks, 1440](screenshots/score-audit/01-score-desktop.png) — desktop line rhythm; 16 focusable cue words; play target 36 px |
| 02 | [390 score, all marks](screenshots/score-audit/02-score-390-all.png) — 13.78 px shrunken line; `?` empty ring |
| 03 | [320 score, default Clear](screenshots/score-audit/03-score-320.png) — wrap of the 8-word group; play target 24 px |
| 04 | [Confidence crop](screenshots/score-audit/04-score-confidence.png) — empty ring after “NYU.”; the `?` sits inside the U |
| 05 | [Print preview](screenshots/score-audit/05-print-preview.png) / [PDF](screenshots/score-audit/05-print-sheet.pdf) — controls hidden; eyebrow, gutter, no legend |
| 06 | [Teleprompter desktop, all tones](screenshots/score-audit/06-tp-desktop.png) — identical 22.46 px gaps; dark contour colours |
| 07 | [Teleprompter 390](screenshots/score-audit/07-tp-390.png) — 23.2 vs 19.02 px; 120 px header |
| 08 | [Teleprompter 320](screenshots/score-audit/08-tp-320.png) — 3-row controls; wrapped group |
| 09 | [Teleprompter guides 390](screenshots/score-audit/09-tp-guides-390.png) — left guide crosses the first glyph |
| 10 | [Teleprompter 190% at 390](screenshots/score-audit/10-tp-190-390.png) — 44.08 px, no horizontal overflow |
| 11 | [Teleprompter 中文 390](screenshots/score-audit/11-tp-zh-390.png) — localized labels; footer disclosure hidden |
| 12 | [Score 中文 390](screenshots/score-audit/12-score-zh-390.png) — score stays `lang="en"` |
| 13 | [Cue focus ring](screenshots/score-audit/13-score-focus.png) — visible ring, no visible action/detail |
| 14 | [640 long group](screenshots/score-audit/14-score-640-long.png) — 14.11 px on a 620 px card |
| 15 | [320 wrap crop](screenshots/score-audit/15-score-320-wrap.png) — 14 px indent; “NYU.” much smaller |
| 16 | [Teleprompter confidence crop](screenshots/score-audit/16-tp-confidence.png) — `?` over the final word |
| 17 | [Print detail](screenshots/score-audit/17-print-detail.png) — screen eyebrow and gutter |
| 18 | [Badge alone](screenshots/score-audit/18-confidence-badge.png) — the ring is empty; the `?` is outside its box |

**Measured values**

| Check | Result |
|---|---|
| Teleprompter speed, 14/22/32/46/64 px/s | 0 / 0 / ≈57 / ≈60 / ≈60 px/s after 4 s |
| Teleprompter line margins | 22.46 px for micro and breath at 1440; 15.08 px for 23.2 px lines and 12.37 px for 19.02 px lines at 390 |
| Teleprompter font sizes at 390 | 23.2 px normal, 19.02 px on shrunken lines; 19.49 px long fixture |
| Score font sizes | 24.8 px at 1440; 16.8 px normal / 13.78 px shrunken at 390/320; 14.11 px at 640 |
| Play control | 36×36 desktop / 24×24 mobile; icon 11 px; opacity .55; effective contrast 2.24:1 |
| Confidence badge | 13.5 px desktop / 7.5 px at 390; glyph 26.9 px outside its 18.9 px box at 34.56 px type; border 2.72:1. A temporary `text-indent: 0` moves the glyph from x=810–820 to x=841.3–851.3, inside the 836.9–855.7 ring (diagnostic only) |
| Teleprompter contours on `#0f0d0a` | rise 2.52, rise-fall 2.84, fall-rise 3.36, fall 6.84, level 9.63 |
| Score Tab path | 19 Tabs from the script field to the first play with all layers; 16 cue stops; 0 obscured focused targets in that run |
| Teleprompter dialog | 26 focusables, 16 cue stops; initial focus Exit; Space closes; Escape returns to Rehearse |
| Print | 0 visible buttons; legend hidden; 43.87 px gutter; 1 px rule; eyebrow “03 / THE SCORE” visible |
| 190% teleprompter | 44.08 px; `scrollWidth` 390 (no horizontal overflow) |
| Reduced motion | transition 1e-06 s; scroll-behavior auto |

## Limitations

- The app was exercised on the provided Next dev server. The speed measurement is a frame-quantized `scrollTop` behavior; re-run it in the production build before closing the bug.
- No real screen reader or axe-core; ARIA evidence is Chromium’s accessibility snapshot plus DOM inspection.
- No iOS notch/home-indicator emulation; safe-area findings are code inspection.
- 200% zoom is represented by a 640 CSS-px viewport, not browser zoom.
- Score fixtures are schema-valid and use the shipped demo content; they are not a fresh model response. TTS audio was not re-benchmarked.
- The worktree was edited by the lead during the audit; this report is pinned to `56cf886`, and no application source was modified by this audit.
