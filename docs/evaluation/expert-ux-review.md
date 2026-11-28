# Spokely — Expert UX & Accessibility Review

**Reviewed:** 2026-11-29 04:45–04:52 CST  
**Target:** current HEAD `c0176f9` (`c0176f97d51fa0d5306bacf2bca60ce9f99d352d`, 04:52:28 +0800), which contains the lead-declared freeze `ee80602` plus the final cue-a11y/copy fixes. Screenshots were captured 04:45–04:50 during the freeze window.  
**Method:** Playwright/Chromium; desktop 1440×1000; mobile 390×844 and 375×844; reflow 320×800; EN and 中文; axe-core 4.10.3; real `/api/annotate` and `/api/tts` calls; keyboard and reduced-motion checks. No source files were modified. This is a heuristic expert review, not a human-subject study.

**Evidence note:** the dev server, the real API, and the print engine were exercised. Screenshots are in [`screenshots-final/`](screenshots-final/). The only post-capture UI change that affects a finding is that `c0176f9` restricts cue tab stops to active layers; I re-checked that behavior at HEAD (14 cue stops in Clear, 18 with all layers). The preset microcopy is also one revision newer than the screenshots.

## Verdict

**No open P0 at `c0176f9`.** Spokely has a distinctive, high-craft editorial identity and a desktop first-run flow that explains itself unusually well. The result page is genuinely readable, the default *Clear & global* preset is a sensible first-run choice, and the trust story is far above the category.

This is not yet a confident first-run product for mobile or assistive-tech users. The main failures are not aesthetic. They are **the path to the first score on mobile**, **the near-invisible line-audio control**, and **a cue system that is explained in prose rather than at the point of use**. The six equal-weight layer toggles and a full-height onboarding block place interpretation before performance. On a 375px screen the first cue sits below the fold; at 390px the only “play” affordance is a 20px outline at 28% opacity.

Two P0s were found and fixed during this review window: the teleprompter rendered light-theme score tokens on a near-black stage, and a newly added token guard compared against stale state and blocked every first score. Both are verified fixed at `c0176f9`; they are recorded here so the tests and failure modes are not lost.

| Dimension | Assessment |
|---|---|
| Visual hierarchy / brand | Strong — 4.5/5 |
| Desktop first-run clarity | Good — 4/5 |
| Mobile first-run clarity & flow | At risk — 2/5 |
| Cue comprehension for a non-linguist | Weak — 2/5 |
| Cognitive load in the score | High — 2/5 |
| Keyboard / screen-reader semantics | Mixed — 2.5/5 |
| Color contrast | Mixed — 2.5/5 |
| Chinese layout | Good, with typography defects — 3.5/5 |
| Teleprompter after fix | Good visually, friction before start — 3.5/5 |
| Error / empty / loading states | Adequate but under-announced — 3/5 |
| Trust & privacy cues | Strong — 4.5/5 |

## What works

- The landing page earns attention: editorial type, a real annotated example, and one obvious “Open the studio” action. The desktop fold contains the promise, the product, and the next step.
- The studio’s `01 / script → 02 / room → 03 / score` sequence is a good mental model. A first-time user can paste text or pick a sample without reading documentation.
- The default **Clear & global** preset reduces visual noise. In a real 55-word run, annotation completed in **4.99s**, produced **9 thought groups**, and the score reconstructed the script exactly.
- The score itself is excellent at rest: one breath per line, focus weight, weak sizes, tone contours, anchors, chunk ties, and hanging indentation when a group wraps. At 320px the continuation lines use a hanging indent and the group rule stays visible; there is no horizontal page overflow.
- The teleprompter fix is real. At `c0176f9`, the focus token is `rgb(247,240,228)` on `rgb(15,13,10)` (≈16.7:1), body text is ≈13.5:1, and weak forms are ≈8.8:1. The dialog has `role="dialog"`, an accessible name, a focus trap, a focusable scroll region, Space working on the focused Cues button instead of hijacking it, and focus restored to Rehearse on close.
- Print/PDF is now one page and no longer includes Rehearse/Export. The sheet includes the AI caveat and a synthetic-voice disclosure. “Copy original script” and “Copy marked score” both worked.
- Trust content is unusually good: no account, no server-side script database, explicit DeepSeek/MiMo processing, provider-retention caveats, audio-cache disclosure, and a synthetic-voice caveat. The privacy page matches the studio’s current copy.
- Reduced motion works: the marquee stops and smooth scrolling is disabled under `prefers-reduced-motion`.
- Icon-only buttons in the teleprompter have accessible names, and cue marks now have focusable `aria-label`s. Color is never the only encoding.

## First-run flow, step by step

| Step | Desktop 1440×1000 | Mobile 390×844 / 375 |
|---|---|---|
| Landing | Headline, proof, CTA, and a real score card all above the fold. Clear. | Headline and CTA above the fold; the actual score example is below the fold. |
| Studio | Three numbered cards; default preset *Clear & global*; sample and demo visible. | Score button is at **y=1108** in an 844px viewport, after the six preset cards. Must scroll to discover the primary action. |
| Paste/sample | One click fills the textarea; preset selection is clear. | Same, but sample and preset take most of the first 1.5 screens. |
| Score | “Scoring…” skeleton and progress; **4.99s** real API. | Also works; auto-scrolls to `#score`. |
| First result | Score, onboarding card, 6 toggles, and examples in one viewport. | Auto-scroll puts the heading at y=117 and the first score line at **y=726** in an 844px viewport; mostly onboarding, no complete cue line. |
| Read cues | Readable; cue detail is hover/focus-only. | Play affordances are ~20px and 28% opacity; tap gives no visible explanation. |
| Toggle layers | Clear pressed states; all six toggles fit one row. | Two rows at 390px, three at 320px; 28px-high controls. |
| Rehearse | Dark stage is fixed and legible; start overlay is out of the way. | Legible; “Start scroll” overlays four token boxes in the first view. |
| Export/print | Clean one-page print; four export choices; copy verified. | Menu fits, but empty-state menu opens with every item disabled. |

### The 10-second test

**Desktop: pass.** “Give your script a score” plus a real annotated card and “Open the studio” answers *what is this* and *what do I do*.  
**Mobile: at risk.** The user can enter the studio but cannot see the result they are buying, and the score action is off-screen. At first result, onboarding is louder than the score. A first-time user can spend the whole first minute reading about cues instead of hearing one.

## Severity-ranked findings

### P0 — none open

| Closed during audit | Status / evidence |
|---|---|
| **Teleprompter rendered light-theme score on dark** | Fixed at `c0176f9`: `.teleprompter` is applied to the overlay and re-declares dark tokens. Focus ≈16.7:1. Verified in [17-teleprompter-desktop.png](screenshots-final/17-teleprompter-desktop.png) and [29-teleprompter-mobile.png](screenshots-final/29-teleprompter-mobile.png). |
| **Every first score failed** | The 04:41 tree compared reconstructed tokens against stale `scoredScript` state. Fixed to compare against a local `scriptToScore`; a real API run now produced 9 groups and no error. This is the check that must remain in CI. |

### P1 — important; fix before a public launch

#### P1-1. Mobile first-run buries both the action and the result
**Evidence:** at 390×844, “Score this script” is at y=1108; the preset area starts at y=755. After scoring, auto-scroll lands at y=1161, but the first line begins at y=726 and the onboarding block consumes the screen. Only three partial cue lines are visible. At 375px the onboarding is similarly dominant.  
**Screenshots:** [22-studio-empty-mobile.png](screenshots-final/22-studio-empty-mobile.png), [23-studio-ready-to-score-mobile.png](screenshots-final/23-studio-ready-to-score-mobile.png), [25-first-score-mobile.png](screenshots-final/25-first-score-mobile.png).  
**Selectors:** mobile `button` with text “Score this script”; `.no-print.mb-6.rounded-xl`; `.score-line`.  
**Fix:** put the primary score action immediately below the textarea or in a sticky bottom action bar on <640px. Move “Score this script” above the preset grid. After scoring, scroll to the **first line**, not the toolbar, and collapse onboarding to three short actions (“Lift”, “Lighten”, “Pause”) with a “More cues” disclosure.

#### P1-2. Line audio is effectively undiscoverable and indistinguishable
**Evidence:** `.score-play` is **20.2×20.2px at 390px** (16.5px on dense lines) with `opacity: .28`; it only reaches full opacity on line hover, which does not exist on touch. All nine line controls have the same accessible name, “Hear this line”. The first play control is the **27th tab stop**; there is no “play all” or current-line indication.  
**Screenshots:** [13-play-affordance.png](screenshots-final/13-play-affordance.png), [28-score-mobile-375.png](screenshots-final/28-score-mobile-375.png).  
**Selectors:** `.score-play`, `aria-label="Hear this line"`.  
**Fix:** make the play control persistently visible (opacity 1), at least 44×44px, with a spoken and visible label including the line, e.g. “Hear group 1: Hi, I’m Maya”. Let the whole line activate playback; add a playing/progress state and a “Play this take” transport.

#### P1-3. Cue explanations do not reach touch or sighted keyboard users
**Evidence:** the onboarding says “Hover or focus any mark for detail”. Cue spans now have `aria-label`s, but **none has a click/focus popover** (`cueActions: 0` in the run). Focusing a nucleus shows a 2px outline and no definition. Anchors have no `title`, and most non-focusable decorative tokens are unlabelled. The accessibility tree exposes many labels, but a sighted keyboard user sees only a focus ring.  
Inactive layers no longer leak into keyboard order at `c0176f9`: Clear exposes **14** cue stops (nuclei and anchors) and all-on exposes 18; hidden weak/link tokens are excluded. Fourteen is still a lot of extra tab stops when none of the cue spans has a visible action.
**Screenshots:** [08-score-all-cues.png](screenshots-final/08-score-all-cues.png), [09-cue-focus.png](screenshots-final/09-cue-focus.png), [33-mark-keyboard-focus.png](screenshots-final/33-mark-keyboard-focus.png).  
**Selectors:** `.score-token[tabindex="0"]`, `.score-token--anchor`, `.score-token[data-link]`.  
**Fix:** make the cue itself a `<button>`/disclosure with a visible popover containing the plain-language cue and a one-line “do this” instruction. Keep inactive-layer cues out of the tab order (already done at `c0176f9`). On touch, tap should open the same popover. Do not rely on `title`.

#### P1-4. The onboarding and legend do not match the selected preset
**Evidence:** the studio opens with **Clear & global** selected, but the demo is labelled `STYLE EXAMPLE · NATURAL FLOW` and shows chunk/weak/link cues that are off in Clear. The onboarding explains all six layers, while only focus/tone/pause are on. “Add flow cues” is hidden on mobile and turns on weak + links but **not Chunks**.  
**Screenshots:** [02-studio-empty-desktop.png](screenshots-final/02-studio-empty-desktop.png), [03-studio-sample-preset.png](screenshots-final/03-studio-sample-preset.png), [06-score-detail-default-clear.png](screenshots-final/06-score-detail-default-clear.png).  
**Selectors:** empty-state demo badge; `[role="radiogroup"] [aria-checked="true"]`; `button` “Add flow cues”; `.no-print.mb-6.rounded-xl`.  
**Fix:** make the demo render with the selected preset; make onboarding copy layer-aware; either enable Chunks in “Add flow cues” or rename it “Add reduction + linking”. If a layer is off, hide its instructional paragraph rather than teaching a feature that is not present.

#### P1-5. Screen readers cannot follow the score or identify a line
**Evidence:** `.score` has no list/region role, `.score-line` has no group semantics, and all play buttons repeat “Hear this line”. The screen-reader reading of the page is a stream of text and unnamed groups; the nine line controls cannot be distinguished. Playback state is not announced through a live region.  
**Screenshot:** no visual supplement can show this; see the accessibility tree in the audit and [28-score-mobile-375.png](screenshots-final/28-score-mobile-375.png).  
**Selectors:** `.score`, `.score-line`, `.score-play`.  
**Fix:** expose the score as a list (`<ol>` + `<li>` or roles/labels) with each group’s index and text, label each play control “Play line 2 of 9: …”, and add polite status announcements for loading, playing, complete, and error. Add a “Skip to score” link.

#### P1-6. The two primary form controls are poorly exposed
**Evidence:** axe reports one **critical `button-name`** failure in Fine print: the Deep read switch has no aria-label, `aria-labelledby`, or visible text inside the button. `#script` has `focus:outline-none` and no visible focus style: computed `outline-style: none` even when `:focus-visible` matches.  
**Screenshots:** [34-fineprint.png](screenshots-final/34-fineprint.png), [47-textarea-focus.png](screenshots-final/47-textarea-focus.png).  
**Selectors:** `button[role="switch"]`; `#script`.  
**Fix:** `aria-labelledby` the “Deep read” heading (or `aria-label`); restore a 2px focus-visible ring (inset offset) on the textarea. Keep the focus ring within the textarea card so the label relationship is obvious.

#### P1-7. Contrast failures on secondary text
**Evidence:** automated axe found **29 color-contrast nodes on the landing page** and **3 in the teleprompter**.
- Landing: step numerals `#d9cdb9` on paper — **1.45:1** (large text requires 3:1); “The evidence” 10px — **4.17:1**; dark research card tags — **3.44:1** at 6.8pt; mock labels — **2.64:1**.
- Teleprompter: “REHEARSAL” **3.8:1**, metadata **2.16:1**, footer **2.64:1** (normal text requires 4.5:1).
- Studio/score body passed axe contrast; the main teleprompter body now passes comfortably.
**Screenshots:** [01-landing-desktop.png](screenshots-final/01-landing-desktop.png), [17-teleprompter-desktop.png](screenshots-final/17-teleprompter-desktop.png).  
**Fix:** use `accent-ink` for small accent text on paper; darken step numerals to ≥3:1 or mark them decorative; use paper at ≥65% for dark-section microcopy; raise teleprompter helper text to ≥4.5:1.

#### P1-8. The teleprompter’s “Start scroll” control covers script text on mobile
**Evidence:** at 375px the 132×56px Start scroll button occupies y=725.5–781.5 and intersects **four** token boxes; visually it covers “here to show you one” in the first view. The button is the only way to start besides the top Start control.  
**Screenshots:** [29-teleprompter-mobile.png](screenshots-final/29-teleprompter-mobile.png), [30-teleprompter-mobile-playing.png](screenshots-final/30-teleprompter-mobile-playing.png).  
**Selector:** `button[aria-label="Start scroll"]`.  
**Fix:** move the primary transport into the fixed header/footer, or reserve a non-text lower safe area. Do not overlay scrolling content with a 56px control.

#### P1-9. English script content inherits the Chinese document language
**Evidence:** in 中文 mode `document.documentElement.lang` is `zh-CN`, while neither `#script` nor `.score` has `lang="en"` (`scoreLang: "zh-CN"`). A screen reader using the Chinese voice will mispronounce the English script and cues.  
**Screenshots:** [37-zh-studio-mobile.png](screenshots-final/37-zh-studio-mobile.png), [38-zh-score-mobile.png](screenshots-final/38-zh-score-mobile.png), [44-zh-studio-desktop.png](screenshots-final/44-zh-studio-desktop.png).  
**Fix:** set `lang="en"` on the script textarea and score container (and the sample sentences) whenever the UI language is Chinese; keep cue labels and chrome `zh-CN`.

#### P1-10. Interactive targets are below the 44px target heuristic throughout
**Evidence:** layer toggles are 28px high, SCORE/PLAIN tabs 24px, sample chips 26.5px, “Got it” 23.5px, header controls 36px, play controls 20.2px (16.5px on dense mobile lines), teleprompter icon buttons 36px. Only the primary CTAs reach 44–48px.  
**Screenshots:** [34-fineprint.png](screenshots-final/34-fineprint.png), [28-score-mobile-375.png](screenshots-final/28-score-mobile-375.png).  
**Selectors:** `.score-play`, layer-toggle buttons, `.tp-button`, sample-chip buttons, “Got it”, SCORE/PLAIN.  
**Fix:** wrap each in a ≥44×44px hit area (padding, not necessarily larger visual pills); keep 8px+ spacing. Prioritize play, layer toggles, and Rehearse/Export.

### P2 — polish and robustness

1. **Compact legend omissions and pause mismatch.** The score shows pink stress-peak blocks and has a Pause toggle, but the compact legend omits both “Stress peak” and “Pause”, and the Pause toggle still uses a `··` glyph even though pauses are rendered as spacing only. Remove the glyph or render a spacing cue; add both entries to the legend.  
   Evidence: [28-score-mobile-375.png](screenshots-final/28-score-mobile-375.png), [08-score-all-cues.png](screenshots-final/08-score-all-cues.png). Selector: `.no-print.mt-4`; `button[title="Breath and beat spacing"]`.
2. **Anchor and stress-peak cues lack a beginner’s action.** Four to five hollow anchor dots per nine groups are visible by default, but the only explanation is one sentence in onboarding and a tiny legend cell. The anchor is bundled with Focus, has no separate control, and reads visually like stray punctuation. Add “lift earlier word” wording or make Anchor an advanced layer.  
   Evidence: [10-anchor-join.png](screenshots-final/10-anchor-join.png); `.score-token--anchor`.
3. **Dense lines shrink type from 16.8px to 13.8px.** The 375px fit rule prevents clipping but makes identical thought groups look differently important and reduces the play target to 16.5px. Use a consistent size and allow wrapping/hanging indent instead.  
   Evidence: [28-score-mobile-375.png](screenshots-final/28-score-mobile-375.png); `.score-line--dense` (“and I’m a senior finance major at NYU”).
4. **320px header wraps awkwardly.** At 320px, “中文” splits into two stacked characters and “Back to home” wraps to two lines inside a 36px control. Use a compact icon/logo lockup, hide the back label, or enforce `white-space: nowrap`.  
   Evidence: [31-320-score-lines.png](screenshots-final/31-320-score-lines.png).
5. **Empty Export menu is misleading.** When there is no score, Export still opens a menu containing four disabled items; `summary` only has `aria-disabled`, so keyboard users can open it.  
   Evidence: [39-empty-export.png](screenshots-final/39-empty-export.png). Fix: render a disabled button or hide Export until a score exists.
6. **Export menu ignores Escape.** Enter opens the native `<details>`; Escape leaves it open and focus remains on `<summary>`. Implement an Escape handler and return focus to the trigger. Evidence: [35-export-menu.png](screenshots-final/35-export-menu.png).
7. **Error, TTS error, and completion are not announced.** The 429 state has no `role="alert"`/`aria-live`, duplicates the same message in a banner and card, and leaves focus on `BODY`; “Try again” is offered for a daily-budget 429. TTS failure is an unannounced inline Info block. The loading live region announces the start but not completion.  
   Evidence: [43-error-429.png](screenshots-final/43-error-429.png), [42-tts-error.png](screenshots-final/42-tts-error.png), [40-loading.png](screenshots-final/40-loading.png). Fix: one alert region, focus the error heading, context-specific recovery, and `role="status"` for ready/playing/complete.
8. **Low-confidence marker still has no visible/actionable detail.** It now has `role="img"` and an aria-label, which is a real improvement, but it is not focusable and is absent from the legend. On screen it reads as a small hollow circle next to the word, similar in language to an anchor.  
   Evidence: [41-low-confidence.png](screenshots-final/41-low-confidence.png); `.score-uncertain`.
9. **Chinese serif override has no effect.** `html[lang="zh-CN"]` sets `--font-serif`/`--font-sans`, but computed styles remain `"Instrument Serif"` for headings and `Geist` for body. The intended Songti/PingFang stacks never apply; Chinese headings fall back per-glyph and lose the editorial serif/Latin pairing. Also, the preset radiogroup is still labelled in English (“Annotation preset”).  
   Evidence: [44-zh-studio-desktop.png](screenshots-final/44-zh-studio-desktop.png); `role="radiogroup"`.
10. **Marquee has no pause control.** It pauses on hover only; keyboard/touch users cannot stop a 36s infinite animation, although reduced-motion users are fine. Add a visible pause toggle or make the strip static; mark the duplicate marquee copy `aria-hidden`. Evidence: landing diagnostic; `.marquee`.
11. **Radio presets do not support arrow-key navigation.** The group uses `role="radio"` but all cards are tab stops and ArrowRight does not move selection; this violates the expected radio interaction model. Implement roving tabindex + Arrow keys.
12. **Teleprompter defaults and labelling.** Initial focus lands on **Exit rehearsal** rather than Start or the dialog heading; speed reads as “Change scroll speed 32 px/s” but the accessible name suppresses the current value; font size “100%” is not associated. The three helper labels fail contrast (included in P1-7). Set initial focus to Start, include current speed/scale in names or live text.
13. **No skip link.** Landmarks exist, but keyboard users must traverse the header and sidebar to reach the score; the 27-tab path to the first play control makes this material.
14. **Supporting evidence scale is unexplained in context.** “EVIDENCE B/C/D” is a useful idea, but the B/C/D definition sits in 9px footnote text; on mobile it is below the fold. Surface a short definition in the preset panel or an info disclosure.

## Simulated 5-persona usability test

**Method and limits:** five scripted persona walkthroughs (Playwright + accessibility tree), not interviews with real people. Times are simulated end-to-end attempts and include the measured 4.99s annotation / 2.65s line-TTS latency. Quotes are composite illustrations of observed friction, not real participant quotations. Satisfaction is my predicted rating.

| Persona | Task | Outcome | Simulated time | Main confusion | Satisfaction | Simulated quote |
|---|---|---|---|---|---|---|
| **Mei, 24** — Mandarin L1, IELTS 6.0, first-time, desktop | Toggle 中文, load the sample, score, then explain which words to lift and where to breathe in line 1 | **Partial** — scored successfully; could identify bold words; could not confidently explain anchor, contour, pink peak, or the difference between a link and a chunk | 1:55 | “nucleus”, “anchor”, “prosodic unit”; six toggles; legend is not in view while reading; English cues in a Chinese document | 2/5 | “I can see that Maya is important. I don’t know whether my voice should go up, down, or just be louder.” |
| **Daniel, 33** — founder, pitch practice, desktop | Use the sample as a 26s pitch, inspect Executive presence → return to Clear, score, rehearse, print | **Success (with friction)** — preset switch and score worked; rehearsal started; one-page print was clean; export copy worked | 1:35 | “Try another reading” vs “Score again”; playback is an icon only; six layers compete with Rehearse | 4/5 | “The sheet looks like something I could actually hold. I just want one obvious play button, not a scavenger hunt.” |
| **Priya, 29** — mobile-only creator, 390×844 | Open the studio, score, hear a specific line, enter rehearsal and start scrolling | **Partial** — scaled output stays within the viewport and rehearsal is legible, but line audio was nearly invisible; the Start scroll button sat over the script | 1:45 | 20px, 28%-opacity play controls; tall onboarding; Start overlay; no way to tell which line is which without reading | 2/5 | “The play triangles looked like decoration. In rehearsal the button was sitting on top of my next sentence.” |
| **Maya, 67** — low vision + keyboard + accessibility tree, 320px equivalent | Score, reach line audio, turn on Weak form, get an explanation of the first focus mark | **Failure** — could tab to many controls but not identify which line play belonged to; textarea had no visible focus; Deep read was unnamed; 14 extra cue tab stops and no visual cue detail | 2:40 | All play buttons say “Hear this line”; focus ring absent on the textarea; jargon and hidden cue semantics | 1/5 | “Every play button had the same name. Which line am I hearing?” |
| **Dr. Lin, 41** — phonetics lecturer, desktop | Audit the marks, toggle layers, inspect Export (copy/print), judge whether the annotation is explainable | **Success** — cue geometry is coherent, focus/weak/anchor/tone/link are distinguishable, copy and one-page print work; residual concerns about title-only detail, layer semantics, and confidence | 1:20 | Anchor vs contrastive nucleus; stress peak absent from compact legend; low-confidence marker has no inspection panel | 3/5 | “The bones are good. The page needs a real cue inspector, not a tooltip, before I would teach with it.” |

## The three highest-leverage changes for first-run conversion

1. **Make the first action unmissable on mobile.** Put “Use sample” and “Score this script” immediately under the textarea or in a sticky action bar; show the sample result there. Today the primary button is 264px below the first fold at 390px, and the landing’s proof card is below the fold.
2. **Make the first result about performance, not configuration.** Collapse six equal toggles into “Adjust cues (3 on)” and open the result at line 1 with one transport: *Listen → Rehearse → Print*. Replace the wall of onboarding with a 3-step ready card tied to the selected preset; the current card consumes the screen and explains cues that are off.
3. **Align the demo, preset, and tutorial.** The first-run default *Clear & global* and the demo *Natural flow* currently disagree. Render the demo with the selected preset, explain only active layers, and give the user one recommended next action (“Hear line 1”) rather than eight definitions.

## The three highest-leverage changes for reading-aloud confidence

1. **Make every line obviously playable.** A persistent 44px play control, unique accessible names (“Play line 2 of 9: and I’m a senior finance major at NYU”), line-click playback, and a clear current-line highlight. This single change connects the score to the voice and makes the product trustworthy.
2. **Reduce the default cognitive load to performance cues.** Lead with focus + breath spacing. Put anchor, stress peak, chunk, and link details behind a tap/focus inspector with plain-language “do this” instructions. Replace “nucleus/anchor/prosodic unit” in first-run copy with “lift this word / second lift / say these together”.
3. **Turn rehearsal into a guided loop.** Use a fixed transport in the footer, a centered current line with previous/next context, a “Listen to this line → count-in → speak” cycle, and a “Play this take” control. Do not let the Start button cover the script. This is how the score becomes practice rather than a poster.

## WCAG basics checklist

| Check | Result |
|---|---|
| Text contrast | **Fail** — landing 29 axe nodes; teleprompter 3 helper nodes. Score body passes. |
| Focus visible | **Partial** — most buttons/links good; `#script` has no visible outline. Cue focus shows a ring but no content. |
| Labels / names | **Partial** — icon buttons mostly named; Deep read switch has no name; line play controls not distinguishable. |
| Reduced motion | **Pass** — marquee stops and smooth scrolling is disabled. A pause control is still missing for non-reduced-motion users. |
| 44px targets | **Fail** — most secondary controls are 20–36px; play can be 16.5px on dense mobile lines. |
| No color-only encoding | **Pass** — weight, shape, spacing, and contour shape accompany color. |
| Screen-reader names for icon buttons | **Partial** — teleprompter controls pass; generic line-play names and unnamed switch fail. |
| Keyboard operation | **Partial** — full path exists, but 27 tabs to the first line play, 14 extra cue stops, non-functional radio arrows, and Escape does not close Export. |
| Language semantics | **Fail in 中文 for English content** — no `lang="en"` on `#script`/`.score`; Chinese font override also ineffective. |
| Empty/loading/error states | **Partial** — loading has a polite skeleton; no completion announcement; errors not live, duplicated, focus lost. |

## Screenshot index

All files below are in [`screenshots-final/`](screenshots-final/). Files are captures from the frozen snapshot window; earlier working captures in `screenshots/` are not the reference set.

| ID | File | What it shows |
|---|---|---|
| D01 | [01-landing-desktop.png](screenshots-final/01-landing-desktop.png) | Desktop landing fold; hero, sample, CTA |
| D02 | [02-studio-empty-desktop.png](screenshots-final/02-studio-empty-desktop.png) | First studio visit; default Clear, demo labelled Natural Flow |
| D03 | [03-studio-sample-preset.png](screenshots-final/03-studio-sample-preset.png) | Sample loaded, Executive presence selected before returning to Clear |
| D04 | [04-studio-scoring.png](screenshots-final/04-studio-scoring.png) | Scoring/loading state |
| D05 | [05-score-first-view-desktop.png](screenshots-final/05-score-first-view-desktop.png) | First real score with onboarding card |
| D06 | [06-score-detail-default-clear.png](screenshots-final/06-score-detail-default-clear.png) | Default Clear score detail, no added layers |
| D07 | [07-score-first-view-clean.png](screenshots-final/07-score-first-view-clean.png) | Score after dismissing onboarding |
| D08 | [08-score-all-cues.png](screenshots-final/08-score-all-cues.png) | All six cue layers enabled |
| D09 | [09-cue-focus.png](screenshots-final/09-cue-focus.png) | Cue span focused; no visible explanation |
| D10 | [10-anchor-join.png](screenshots-final/10-anchor-join.png) | Anchor dot / join / contour visual density |
| D11 | [11-layers-off.png](screenshots-final/11-layers-off.png) | All layers off |
| D12 | [12-layers-on.png](screenshots-final/12-layers-on.png) | All layers on |
| D13 | [13-play-affordance.png](screenshots-final/13-play-affordance.png) | Play affordance at rest/hover |
| D14 | [14-play-loading-or-active.png](screenshots-final/14-play-loading-or-active.png) | Line audio loading/active state |
| D15 | [15-export-menu.png](screenshots-final/15-export-menu.png) | Export menu with four actions |
| D16 | [16-print-preview.png](screenshots-final/16-print-preview.png) / [16-print-sheet.pdf](screenshots-final/16-print-sheet.pdf) | One-page print/PDF sheet |
| D17 | [17-teleprompter-desktop.png](screenshots-final/17-teleprompter-desktop.png) | Teleprompter after contrast fix |
| D18 | [18-teleprompter-playing.png](screenshots-final/18-teleprompter-playing.png) | Teleprompter after starting scroll |
| M01 | [21-landing-mobile.png](screenshots-final/21-landing-mobile.png) | Mobile landing fold; proof card is below fold |
| M02 | [22-studio-empty-mobile.png](screenshots-final/22-studio-empty-mobile.png) | Mobile studio empty; score button off-screen |
| M03 | [23-studio-ready-to-score-mobile.png](screenshots-final/23-studio-ready-to-score-mobile.png) | Mobile ready-to-score state |
| M04 | [24-studio-scoring-mobile.png](screenshots-final/24-studio-scoring-mobile.png) | Mobile scoring state |
| M05 | [25-first-score-mobile.png](screenshots-final/25-first-score-mobile.png) | Mobile first result; onboarding dominates, first cue at fold |
| M06 | [26-first-score-mobile-after-gotit.png](screenshots-final/26-first-score-mobile-after-gotit.png) | Mobile score after dismissing onboarding |
| M07 | [28-score-mobile-375.png](screenshots-final/28-score-mobile-375.png) | 375px score with all cues; 20px play targets, 13.8px dense line |
| M08 | [31-320-score-lines.png](screenshots-final/31-320-score-lines.png) | 320px wrapping; hanging indent + group rule verified |
| M09 | [29-teleprompter-mobile.png](screenshots-final/29-teleprompter-mobile.png) | Mobile teleprompter; Start scroll covers script |
| M10 | [30-teleprompter-mobile-playing.png](screenshots-final/30-teleprompter-mobile-playing.png) | Mobile teleprompter playing |
| Z01 | [37-zh-studio-mobile.png](screenshots-final/37-zh-studio-mobile.png) | 中文 studio at 390px |
| Z02 | [38-zh-score-mobile.png](screenshots-final/38-zh-score-mobile.png) | 中文 score at 390px |
| Z03 | [44-zh-studio-desktop.png](screenshots-final/44-zh-studio-desktop.png) | 中文 studio desktop; font fallback visible |
| Z04 | [45-zh-research.png](screenshots-final/45-zh-research.png) | 中文 research page |
| Z05 | [46-zh-privacy.png](screenshots-final/46-zh-privacy.png) | 中文 privacy page |
| S01 | [34-fineprint.png](screenshots-final/34-fineprint.png) | Fine print; Deep read switch |
| S02 | [35-export-menu.png](screenshots-final/35-export-menu.png) | Export menu opened by keyboard |
| S03 | [39-empty-export.png](screenshots-final/39-empty-export.png) | Empty Export menu with disabled items |
| S04 | [40-loading.png](screenshots-final/40-loading.png) | Loading skeleton |
| S05 | [41-low-confidence.png](screenshots-final/41-low-confidence.png) | Low-confidence `?` marker |
| S06 | [42-tts-error.png](screenshots-final/42-tts-error.png) | TTS error inline notice |
| S07 | [43-error-429.png](screenshots-final/43-error-429.png) | 429 error: duplicate banner/card, no alert/focus |
| S08 | [47-textarea-focus.png](screenshots-final/47-textarea-focus.png) | Textarea keyboard focus with no visible outline |
| S09 | [33-mark-keyboard-focus.png](screenshots-final/33-mark-keyboard-focus.png) | Cue keyboard focus: ring, no visible detail |

## Verification notes

- **Real scoring:** 55 words → 9 groups, 26s; 4.99s from click to score in this environment. No fallback or reconstruction error.
- **Real TTS:** line request succeeded in ≈2.65s; the play button changed to “Pause this line” while active.
- **JSON download:** verified; filename `spokely-score.json`, schema version 1, 55 words / 9 groups / 2 paragraphs in the exported payload.
- **Print:** 36-print-sheet.pdf is one A4 page; no Rehearse/Export controls; includes AI and synthetic-voice disclosures.
- **Axe run:** 29 serious color-contrast nodes on landing; 0 on scored studio; 1 critical button-name in Fine print; 3 serious contrast nodes in teleprompter after the fix.
- **Reduced motion:** marquee `animation-duration: 1e-06s`, one iteration; `scroll-behavior: auto`.
- **Mobile:** no horizontal overflow at 390/375/320. 375 keeps most groups on one line via conditional shrinking; 320 demonstrates the hanging indent and group rule.
- **Targets:** 20.2px play, 28px layer controls, 24px score tabs, 26.5px sample chips, 23.5px Got it, 36px teleprompter buttons.

### Priority for the next iteration

1. Fix P1-1, P1-2, P1-3 and P1-4 together as a single first-run mobile release: sticky score action, compact layer-aware onboarding, visible line audio, contextual cue popovers.
2. Fix P1-6, P1-5, P1-9 and P1-10 as the accessibility release: switch name, textarea focus, semantic score/list/play labels, bilingual `lang`, target sizes.
3. Fix P1-7 and P1-8 as a final polish/hardening pass, then re-run the real-API + axe + print checks at the new hash.

*Report prepared from the frozen snapshot; no code was modified during this review.*
