# Spokely homepage & global chrome — UI/UX audit

**Pinned commit:** `56cf886` (`fix: accessibility cleanup and remove duplicate microcopy`)
**Version:** 0.1.2 · **Date:** 2026-11-29 · **Scope:** `/` only (both EN and ZH); global header, language toggle, footer. Studio internals excluded.
**Method:** read-only source review; Playwright/Chromium measurements and screenshots at 1440×900, 1024×768, 390×844, 320×640 (EN + ZH); keyboard tab/focus pass; 200% zoom equivalents (720 and 512 CSS px); reduced-motion pass; DOM/contrast audit with canvas color resolution; all anchors and citation targets checked. App code was not edited. Deliverables are this report and `docs/evaluation/screenshots-home-audit/`; the Playwright scratch scripts stayed in untracked `.tmp/`.

**Skills applied:** `web-design-guidelines/references/command.md` (Accessibility, Focus States, Animation, Typography, Content Handling, Navigation & State, Touch & Interaction, Locale & i18n, Content & Copy, anti-patterns) and `ui-ux-pro-max` (priority rules 1–6 and 9; targeted `ux` searches: auto-playing marquee, hover-only disclosure, footer touch targets, focus appearance on dark, language URL state, missing section heading).

---

## Verdict at a glance

**No P0.** The page is launchable in substance: the story is clear, the evidence caveat is real, the type-driven layout holds at every width, and 200% zoom / Chinese punctuation pass. **12 P1 findings** remain before calling the homepage polished (grouped into the 10 fixes below); the highest-impact are keyboard dead stops, the English display face silently falling back to Geist, the 320px header break, the language state, and small-print contrast.

**What already works:** the hero reading order; one filled CTA per section; no horizontal overflow at 320–1440 or 200%; native FAQ disclosure; skip link → `main` focus; reduced-motion handling; preset/science whole-card affordance; all anchors resolve and citations are present; no native-like promise, no unsupported efficacy claim, no stale product numbers.

---

## Severity key

| Sev | Meaning |
|---|---|
| **P0** | Blocks launch/use; data loss; false claim. **None found.** |
| **P1** | Severe friction, WCAG failure, visible break on a supported viewport, or a claim/detail that cannot be understood as shipped. Fix before next public pass. |
| **P2** | Polish, consistency, small-print, or an intentional choice that needs a guardrail. |

---

## Module-by-module findings

Verdict is **FAIL** when a module has at least one P1, or several P2s that compound. A module can be **PASS** on its primary job while still carrying a P2 — see the passes table.

| ID | Module | Verdict | Sev | Finding & measured evidence | `file:line` | User impact | Minimal fix | Skill rule |
|---|---|---|---|---|---|---|---|---|
| **A1** | Global header / nav | FAIL | **P1** | **At 320px both header controls wrap to two lines.** Measured text rects: `中文` occupies y=20 and y=35 (two stacked glyphs) and `Open the studio` y=15.5 and y=35 inside a 36px pill; header is 69px. Controls have no `whitespace-nowrap`/`shrink-0`; header action gap is 6px at mobile (<8px). Nav links are 20px high; header controls 36px (below 44 iOS); nav is `hidden` below 1024px with no mobile menu. | `src/components/site-header.tsx:24,34,42,56,65`; `src/components/ui.tsx:18-19` | Small phones see a broken “中/文” chip and “Open the / studio” button. Touch users get cramped targets; mobile users lose all in-page section nav (12k px page). | Keep labels on one line (`whitespace-nowrap`, `shrink-0`); at ≤359px use a compact CTA label (“Studio”) or a 2-row header; raise header controls to 44px; use `gap-2`+; add a compact mobile section menu/scroll-spy strip. | `touch-target-size`, `web-target-size`, `touch-spacing`, `adaptive-navigation`, `compact-label-overflow`; WIG “Content Handling” + “Touch & Interaction” |
| **A2** | Language toggle / i18n | FAIL | **P1** | Toggling to ZH leaves the URL `http://localhost:3000/`, the `<title>` “Spokely — Give your script a score”, and the English meta description. With stored ZH, the English H1 remains until **361ms**, and `<html lang>` stays `en` until **518ms**. No `hreflang`, no `/zh` URL, no server-rendered ZH. | `src/lib/i18n.tsx:19,23,31`; `src/app/layout.tsx:30,34,72`; `src/components/site-header.tsx:52-58` | Chinese visitors get a flash of English and the wrong language announced to assistive tech. The ZH page cannot be shared, indexed, or opened directly; the browser tab stays English. | Route-based (`/zh`) or query/cookie language read on the server; localize `lang`, title, description and OG; add alternates; keep the toggle but make it change the URL. A minimum interim fix is updating title/meta on toggle and rendering a skeleton until language resolution, but the flash remains. | `deep-linking`, `state-preservation`; WIG “Navigation & State: URL reflects state”; “Locale & i18n” |
| **B1** | Hero — copy / hierarchy | FAIL | **P2** | Reading order is strong, but the audience line is grammatically incomplete (“for non-native English”), the H1 “Give your script a score” can read as a grade, and the two notes repeat claims made in the method/mission/FAQ. At 390/320 the demo card is below the fold, so the first screen has no visual proof of the product (320 CTA starts at y=590). | `src/lib/copy.ts:52,56,60`; `src/components/landing/hero.tsx:30,50,66,83` | A stranger still understands “English script + prosody”, but the “what do I get” proof is delayed and the grade ambiguity needs one line of clarification. | “for non-native English **speakers**”; add a compact caption in the demo card (“A prosody score, not a grade · fictional sample”); fold or remove the two notes; consider a 2-line score teaser above the 390 fold. | `primary-action`, `visual-hierarchy`, `content-priority`; WIG “Content & Copy: clear, specific copy” |
| **B2** | Hero / Gap / Rehearsal demo score cards | FAIL | **P1** | **36 of 86 focusable elements on `/` are non-interactive score tokens** (`tabindex="0"` spans), spread across three copies of the same demo (hero, gap, rehearse mock). They have no click/Enter action; the only visible feedback is a focus ring. The cards have no `<figure>`/caption/key; the 6-group metadata is 9px; the black “STYLE EXAMPLE” pill reads like a button; the demo is not labelled fictional. | `src/components/score/score-view.tsx:163-190`; `src/components/landing/hero.tsx:79,83,87`; `src/components/landing/sections.tsx:67,296-300` | Keyboard users must tab through 36 dead stops to reach the presets/sections. Screen readers hear unlabelled lists of token labels three times. Sighted newcomers see marks but no legend, so the core proof is opaque. | Add a `presentational`/`interactive` prop to `ScoreView`: only set `tabIndex`/token tooltips when playback is actually enabled. Wrap marketing demos in `<figure>` with a `<figcaption>` (“Fictional style example · 6 thought groups”, one-line key or “How to read this” link) and hide duplicate copies from AT. Raise “6 thought groups” to 11px. | `keyboard-nav`, `screen-reader-summary`, `hover-vs-tap`, `compact control semantics`; WIG “Accessibility: semantic HTML”, “Anti-pattern: div/span with click handlers” |
| **B3** | Marquee | FAIL | **P1** | The 36s infinite marquee has no pause/stop control; the duplicated second row is not `aria-hidden`; at 1440 both copies are visible side by side, and with `prefers-reduced-motion` the animation stops but still leaves the duplicate row static on screen. | `src/components/landing/marquee.tsx:17-22`; `src/app/globals.css:176-189,722-729` | WCAG 2.2.2 (A): moving content >5s needs a mechanism to pause/stop/hide. Screen readers read every phrase twice; reduced-motion users see a duplicated strip. | Add a visible, keyboard-reachable pause/play control (or stop the loop after one pass); pause on `focus-within` as well as hover; `aria-hidden` the duplicate row; under reduced motion render one static row with no duplicate. | `auto-rotation-controls`, `reduced-motion`; WIG “Animation: autoplay motion >5 seconds needs pause/stop/hide” |
| **C1** | Gap section | FAIL | **P1** | The English copy contains a grammar error and a fragment: **“My name is becomes one gesture. A relative that nearly disappears.”** “Citation form” is linguistics jargon for a page aimed at non-native speakers. The connecting arrow is positioned at 50% of the wrapper, below both cards rather than between them. | `src/lib/copy.ts:69`; `src/components/landing/sections.tsx:33-77` | In an English-credibility product, a visible grammar error in the second paragraph undermines trust immediately. The arrow reads as a stray control. | Quote the phrase: `“My name is” becomes one gesture. A relative pronoun nearly disappears.` Rename “Citation form” to “Dictionary form”; place the arrow in the column gap or remove it. | WIG “Content & Copy”; `visual-hierarchy`, `whitespace-balance` |
| **C2** | Method section | FAIL | **P2** | “No new notation to learn” contradicts the page’s own “small set of marks with a legend”; the four cards have hover feedback but are not interactive; the 01–04 numerals are 1.46:1 at 54px; row 1 has ~68px of empty bottom because row heights equalize; the narrow-screen wrap sentence duplicates studio onboarding. | `src/lib/copy.ts:89,104`; `src/components/landing/sections.tsx:103-106` | Hover suggests click; low-contrast numbers are unreadable to low vision; the empty card bottoms look unfinished. | Replace the claim with “No IPA to learn” or “A few marks, explained”; remove card hover or link the cards; give the numerals `aria-hidden` plus an `sr-only` “Step 1 of 4” and raise contrast to ≥3:1 if kept; drop the narrow-screen sentence; tighten rows. | `hover-vs-tap`, `color-contrast` (large text 3:1), `whitespace-balance`, `truncation-strategy` |
| **D1** | Presets | FAIL | **P1** | Evidence badges and best-for tags are **8.5px**. The B/C/D evidence note is a `title` attribute on a `<span>` inside the card link — invisible to touch and keyboard focus. The legend (“Evidence: B = …”) is 10px at the very bottom, 84 characters per line and four cards away; the dial is three unlabelled, color-only bars with no axis names. | `src/components/landing/sections.tsx:168,180-190,201`; `src/lib/copy.ts:223,282`; `src/lib/score/presets.ts:41-44` | The evidence disclosure — the point of the preset cards — cannot be read or reached on a phone. The unlabelled dial can be misread as a quality rating: “Clear & global” shows all-low bars even though it is the evidence-backed preset. | Make the evidence badge ≥11px; replace `title` with a visible one-line note or a disclosure/link to `/research#references`; move the legend above the grid at 11px; label the dial (Reduce / Link / Tone) or remove it; raise tags to 10.5–11px. | `hover-vs-tap`, `legend-visible`, `color-not-only`, `compact-label-overflow`, `color-contrast`; WIG “Accessibility: icon-only/meaningful metadata” |
| **D2** | Evidence / Science | FAIL | **P1** | Measured contrast failures: section eyebrow **4.18:1** (10px), card labels **3.45:1** (9px), caveat link **3.68:1** (12px). The caveat is 12px at **107 characters/line** on desktop; source rows are 10px; cards 1–3 link to a generic `/research#references` but use the external `ArrowUpRight`; the focus ring on the dark card is **2.68:1**. | `src/components/landing/sections.tsx:214,230,232,234,236,242-248`; `src/lib/copy.ts:124-125,169-172` | The most important honesty copy is hard to read; the caveat is a wall of text; the arrows imply a new tab for internal links; keyboard focus nearly disappears on the dark band. | Use a lighter accent token on ink (≥4.5:1 for 10–12px), 11px labels/sources, 13px caveat constrained to ~65ch (`max-w-prose`), `ArrowRight` for internal links, `outline-paper`/accent-soft on dark. | `color-contrast`, `line-length-control`, `focus-appearance`, `icon-style-consistent`; WIG “Accessibility: contrast”, “Focus States” |
| **D3** | Rehearsal / mock | FAIL | **P2** | “Try rehearsal mode” links to `/studio`, not to the teleprompter the label promises; a first-time session has no score to rehearse. The mock header uses 8px `text-white/30` at **2.65:1** and fake state (“Rehearsal · 32 px/s”, “Cues on”) with no “Preview” label; the mock is another interactive-looking ScoreView with dead tabs. | `src/components/landing/sections.tsx:279,292-300`; `src/lib/copy.ts:185-188` | Users click expecting rehearsal and land in the studio with nothing to rehearse; the fake chrome is unreadable and adds false specificity. | Rename to “Open the studio to rehearse” or deep-link to the demo teleprompter; remove the 32 px/s/Cues labels or label the card “Preview”; make the mock presentational. | WIG “Content & Copy: specific labels”; `content-priority`, `hover-vs-tap` |
| **D4** | Mission / principles | FAIL | **P2** | The citation (`LEV-ARI & KEYSAR, 2010`) and “THE FULL ARGUMENT” are 10px, 15px high, uppercase, no underline; the only affordance is a 12px arrow. Content and principles are accurate and well hedged. | `src/components/landing/sections.tsx:332-343` | The strongest evidence link on the page is easy to miss and hard to tap; users may not realize it is a link. | Add `inline-flex min-h-11 items-center underline decoration-rule underline-offset-4` (or a bordered pill) in sentence case; keep the DOI; make the whole row a target. | `web-target-size`, `hover-vs-tap`; WIG “Focus States”, “Touch & Interaction” |
| **D5** | Pricing / FAQ | FAIL | **P1** | The FAQ column has **no heading**: “Questions” is a `<p class="eyebrow">`, so the only `<h2>` in the section is “Free while we learn.” Screen-reader heading navigation jumps from pricing to the footer. The pricing caveat “No signup · best-effort daily demo budget” is 9px. ZH “两个有相邻研究支持” is awkward translationese. | `src/components/landing/sections.tsx:388,393,397`; `src/lib/copy.ts:229,632` | Assistive-tech users cannot find the 8-question FAQ; the demo-budget caveat is easy to miss; the ZH evidence phrase is unclear. | Make “Questions” an `<h2>` with the eyebrow styling (or add a visually hidden h2) and `aria-labelledby` the list; raise the caveat to 11px; ZH “两个有对照研究支持”. | `heading-hierarchy`; WIG “Accessibility: headings hierarchical”; `readable-font-size` |
| **D6** | Closing | FAIL | **P2** | The closing strip is 9px `text-paper/35` at **2.91:1** (“Keep every word / Add the music / No accent score”) and the label is 3.45:1. “Read the research first” is a 20px-high target. The CTA uses `ArrowUpRight` for the internal `/studio`. | `src/components/landing/sections.tsx:420,425-435`; `src/lib/copy.ts:274` | “No accent score” — an ethical claim — is the least readable text on the page; the secondary target is small. | Remove the bottom strip (it repeats the hero/footer) or raise to `text-paper/60` at 11px; pad the secondary link; use `ArrowRight` for `/studio`. | `color-contrast`, `web-target-size`, `redundant-entry` |
| **D7** | Footer | FAIL | **P1** | Column headings and the copyright/grounded line are **3.45:1** at 10–11px; nav links are 17px high; the brand mark is `bg-ink` on an ink footer, so only the thin inset ring is visible — the wordmark shows but the logo square disappears. Column labels are `<h3>` with no footer `<h2>`/`<nav>`. | `src/components/site-footer.tsx:18,43,52,59,70`; `src/components/logo.tsx:7,13` | Copyright and group labels fail AA; the brand mark disappears; small links are hard to tap; the footer lacks a clear navigation landmark. | Raise to `text-paper/60`+ at 11px; add `py-1.5` to links; add an inverted logo variant (`bg-paper/10` or paper icon) for dark surfaces; wrap columns in `<nav aria-label="Footer">` with a visually hidden `<h2>`. | `color-contrast`, `web-target-size`, `heading-hierarchy`; WIG “Accessibility: landmarks” |
| **E1** | Global type system | FAIL | **P1** | **The display and eyebrow faces are not applied in English.** `@theme inline` defines `--font-serif`/`--font-mono` at `:root` as `var(--font-instrument)`/`var(--font-geist-mono)`, but the Next font variables live on `<body>`. Component classes read the invalid root tokens and inherit Geist: measured EN **H1 and closing H2 = Geist**, section H2 = Instrument Serif, **`.eyebrow` = Geist** (while `.font-mono` utility labels correctly render Geist Mono). In ZH the `html[lang="zh-CN"]` override makes H1 Songti, so EN and ZH no longer share a display face. `font-serif` utilities also bypass the zh override and rely on CJK glyph fallback. | `src/app/globals.css:5-6,143-144,169-170,783-788`; `src/app/layout.tsx:74` | The most prominent text on the page loses the intended editorial serif; eyebrows lose their mono voice; the EN/ZH brand identity diverges. This contradicts the otherwise consistent serif/mono system. | Move the font variable classes from `<body>` to `<html>` (or set `--font-serif`/`--font-mono` on `body`), and make the zh override reach `font-serif` utilities (non-inline token / explicit `var(--font-serif)` in headings). Then re-check H1 line breaks at 320/390/1024/1440. | `font-pairing`, `consistency`, `text-styles-system`; WIG “Typography” |
| **E2** | Keyboard / focus | FAIL | **P1** | 36/86 focusables are dead score spans. Focus ring color is accent-ink (`#a63a22`): **2.81:1** on ink and **2.68:1** on the science card, below the 3:1 focus-appearance target. The skip link works (first Tab → `#main-content`, focus lands on `<main>` at scrollY 69); anchor offsets work (`#method` top 80 vs 69px header). | `src/components/score/score-view.tsx:163-190`; `src/app/globals.css:51-54`; `src/app/page.tsx:11`; `src/components/skip-link.tsx:8` | Keyboard users waste 36 tabs and get a nearly invisible focus ring on the two dark bands. | Presentational demo prop; add a dark-surface focus token (`outline-color: var(--color-paper)` or accent-soft) under `.bg-ink`; keep the skip link/main as-is. | `keyboard-nav`, `focus-states`, `focus-appearance`; WIG “Focus States”, “Sticky headers must not cover focused element” (passes) |
| **E3** | Chinese copy / terminology | FAIL | **P1** | The ZH Method tells users to choose **“Clear / Natural / Executive / Storyteller”**, but the preset cards and studio use **“清晰优先 / 自然语流 / 高管气场 / 故事感”**. The hero says “重音” where the system calls it “焦点/调核”; pricing says “两个有相邻研究支持” (literal calque). Science card 4 repeats its title in the first sentence. EN/ZH evidence claims also differ in tone (“Not vibes. Phonetics.” vs “每条标注，都有研究出处。”). | `src/lib/copy.ts:470,512,561-562,632`; `src/lib/score/presets.ts:38,67,96,125` | A Chinese user cannot map the Method instruction to the four preset cards without guessing; inconsistent terminology undermines the careful word work elsewhere. | Use the Chinese preset names in Method 02 (optionally with English in parentheses); “焦点” for focus; “有对照研究支持”; delete the duplicate card sentence; keep the localized headline difference as intentional. | `text-styles-system`, `consistency`; WIG “Content & Copy: consistent terminology”; `line-length-control` |
| **F1** | Responsive / zoom | **PASS** | — | `document.scrollWidth === clientWidth` at 320, 390, 1024, 1440; 200% equivalents (720×450 and 512×384) also have zero horizontal overflow and the H1 reflows without clipping. The 320 header wrap is the exception captured in A1. | `src/app/globals.css:94-111`; `src/app/layout.tsx:60-64` | — | Keep the fluid clamp/container system. Re-test after the A1/header and E1/font changes because both can alter wrapping. | `viewport-meta`, `mobile-first`, `line-length-control` |
| **F2** | CJK punctuation / line breaks | **PASS** | — | No line-leading `，。、；：！？）》」』”’…—` at 1440/390/320; no `word-break: break-all`; Chinese body lines run 30–57 characters. The one long line is the science caveat (57 CJK chars at 12px), captured in D2. | `src/app/globals.css:783-788`; `src/lib/copy.ts:470` | — | Keep `text-wrap: balance/pretty` and normal CJK wrapping. Do not add `word-break: break-all` to prose. | `line-length-control`, `heading-line-balance`, `long-token-wrapping` |
| **F3** | Content truthfulness | **PASS** | **P2** (two wording items) | No “native-like” promise (only negated), no accent-reduction claim, no unsupported efficacy claim; the research caveat is present and specific. Verified: package 0.1.2; 34 unit / 6 e2e / 6-sample eval; 1,000-word cap (`route.ts:21`); 4 presets; 6 demo groups; 32 px/s default; © 2026; citations resolve. Remaining wording: “No new notation to learn” (C2) and the grammar error (C1). | `src/lib/copy.ts:89,209,239`; `src/app/api/annotate/route.ts:21`; `src/lib/score/presets.ts`; `CHANGELOG.md` | The honesty positioning is unusually strong; do not weaken it while fixing layout. | Keep every caveat; fix the two wording issues; add “fictional sample” to the hero demo (B2). | WIG “Content & Copy”; no-risk claims |
| **F4** | Skip link / main landmark | **PASS** | — | First Tab reveals “Skip to content”; Enter moves focus to `MAIN#main-content` and scrolls to y=69. Link is localized (ZH “跳到正文”) and z-index 1000. | `src/components/skip-link.tsx:8`; `src/app/page.tsx:11`; `src/app/globals.css:68-84` | — | Keep; the skip link is briefly off-screen during its 160ms slide but becomes visible. No change required. | `skip-links`; WIG “Accessibility: include skip link” |
| **F5** | Motion / reduced motion | **PASS** | — | Global reduced-motion rule stops the marquee (duration 1e-06s, iteration 1) and transitions; no autoplay video/loops. The duplicate static row under reduced motion is captured in B3. | `src/app/globals.css:722-729` | — | Keep; add the single-row reduced-motion variant in B3. | `reduced-motion` |
| **F6** | Card click affordance | **PASS** | — | Preset cards are whole-card links with an always-visible “Open in studio” row and arrow; science cards are whole-card links with source + arrow; affordance is obvious. Mission/Method cards are informational and not misleadingly clickable (except Method hover, C2). | `src/components/landing/sections.tsx:165-197,222-238` | — | Keep. Fix the internal/external arrow semantics (D2) and the Method hover (C2). | `hover-vs-tap`, `state-clarity` |
| **F7** | Anchors / navigation destinations | **PASS** | — | `#method`, `#presets`, `#science`, `#rehearse` all exist; `scroll-mt-20` gives 80px vs 69px sticky header; `#references`/`#principles` anchors on `/research` exist; `#faq` exists. Footer groups Product / Evidence / Open source are logical and every link has a real destination. | `src/components/site-header.tsx:24-38`; `src/components/landing/sections.tsx:89,146,210,259,364`; `src/app/research/page.tsx:157,204`; `src/lib/copy.ts:20-46` | — | Keep; after A1, preserve scroll-margin if the header height changes. | `scroll-margin`, `persistent-nav` |
| **F8** | Images / performance basics | **PASS** | — | No raster images on `/`; all icons are inline SVG, decorative ones sit inside `aria-hidden` wrappers (only 2 SVG nodes lack `aria-hidden`, both inside `.score-join-mark[aria-hidden]`); fonts use `display: swap`; no layout reads in render. | `src/app/layout.tsx:6-24`; `src/components/logo.tsx:8`; `src/components/score/score-view.tsx:143` | — | Keep the type-only direction; no stock imagery needed. | WIG “Images”, “Performance”; `image-optimization` (N/A) |
| **F9** | Forms | **N/A** | — | No forms on `/`; the language control and FAQ summaries are native interactive elements with names. Studio forms are out of scope. | — | — | — | WIG “Forms” |

---

## First-screen read (what / who / next)

| Question | Verdict | Evidence |
|---|---|---|
| **What is this?** | **PASS, with one ambiguity** | Eyebrow (“AI prosody studio”) + H1 + subtitle + score card make the product clear at 1440/1024. The H1 “Give your script a score” can also read as *grade my script*; the “not a grade” framing only appears below the fold. The H1 is also rendering in Geist, not the intended display serif (E1), so the first impression is softer than the design system intends. |
| **Who is it for?** | **PASS, with a grammar fix** | “for non-native English” is missing “speakers”; the ZH eyebrow (“给英语非母语者”) is complete. The subtitle and mission make the audience explicit. |
| **What do I do next?** | **PASS** | One filled “Open the studio” in the header and one in the hero; “See the method” is correctly subordinate; the CTA is visible at 1440/1024/390 and at 320 (y=590). The demo proof is below the fold at 390/320, so the first screen sells the promise before showing the artifact. |

## CTA, evidence and small-print verdicts

**CTA hierarchy:** one filled CTA per section, text-link secondaries. The header CTA and hero CTA repeat the same action but do not compete. The exception is “Try rehearsal mode” (D3), which names a mode the destination does not open.

**Duplicate claims:** “No rewrites” / “No accent erasure” appear in the hero notes, Method 01, Mission 01, the FAQ, and the closing strip. The repetition is brand-consistent, but the hero notes are the most removable instance (B1); the closing strip is the least readable (D6). No claim is false; the problem is density, not substance.

**Evidence visibility:** sources are present (science rows, mission citation, research links) and the caveat is specific and honest. But the preset evidence note is **hover-only** (D1), the science labels and caveat link fail contrast (D2), the mission citation is 15px high (D4), and the caveat is 107 characters per line. Cards have clear whole-card click affordance (F6); the internal science cards use the external-link arrow (D2). This is the main gap between the page’s honesty positioning and what a phone user can actually read.

**Small-print triage:**
- **Remove or fold:** hero notes (one or both), “6 thought groups” metadata, the Method narrow-screen sentence, the Rehearse mock’s “32 px/s / Cues on” chrome, the closing bottom strip, the unlinked “Grounded in…” line.
- **Keep and raise:** evidence badge/tags, science source rows, pricing demo-budget caveat, footer copyright, science caveat, mission citation. These carry meaning and should be ≥11px with AA contrast.
- **Decorative, may stay tiny:** method numerals (mark `aria-hidden` + add an sr-only step), browser dots, dial (label it or remove), paper grain. Do not let decorative micro-type carry a claim.

---

## Cross-cutting measurements (evidence)

### Contrast (canvas-composited, AA thresholds)

23 of 286 visible text elements fail 4.5:1 (or 3:1 for large text). The failures that matter:

| Element | Size | Ratio | Required | Where |
|---|---:|---:|---:|---|
| Science eyebrow “THE EVIDENCE” | 10px | **4.18** | 4.5 | `sections.tsx:214` |
| Science card labels “01 · GROUPING” etc. | 9px | **3.45** | 4.5 | `sections.tsx:230` |
| Science caveat link “Read the research notes” | 12px | **3.68** | 4.5 | `sections.tsx:246` |
| Footer column headings | 10px | **3.45** | 4.5 | `site-footer.tsx:43` |
| Footer copyright / “Grounded in…” | 11px | **3.45** | 4.5 | `site-footer.tsx:70-72` |
| Closing label “THE NEXT TAKE” | 10px | **3.45** | 4.5 | `sections.tsx:420` |
| Closing bottom strip | 9px | **2.91** | 4.5 | `sections.tsx:432-435` |
| Rehearse mock header | 8px | **2.65** | 4.5 (decorative; should be hidden/removed) | `sections.tsx:292-293` |
| Method numerals 01–04 | 54px | **1.46** | 3 (large; decorative) | `sections.tsx:105-106` |
| Focus ring on ink | 2px | **2.81** | 3 | `globals.css:51`; `sections.tsx:210` |
| Focus ring on science card | 2px | **2.68** | 3 | same |

Everything else passes, including the hero notes (4.97), the main body text (5.55–7.8), the dark-section body (paper/70 on `#1e1a15`), and the footer links (paper/65 on ink). The issue is not a bad palette; it is a handful of accent/40% opacity tokens used at 8–12px on dark.

### Keyboard / target sizes

- 86 focusable elements at 1440; **36 are non-interactive spans** (42%). At 390/320: 81 focusables, same 36 dead spans.
- First tab: skip link. Tab 12 is the first dead score token (after logo, 4 nav links, GitHub, language, header CTA, hero CTA, “See the method”), before the preset cards; 16 dead tabs belong to the hero alone.
- Sub-24px-high interactive elements: 18 on desktop; 14 on mobile. Nav links 20px; footer links 17px; mission citation 15px; science caveat link 20px; closing secondary 20px. Header controls are 36px; the skill’s iOS guidance is 44px (WCAG 2.2 web minimum is 24 and many of these pass via spacing, but the primary header actions are still under the 44px comfort target).
- Skip link + `main` focus and `#method` anchor offset both pass.

### Language / i18n

- Toggle URL: unchanged. `<title>`/meta: unchanged. HTML `lang`: `en` at server paint; `zh-CN` only after 518ms. Stored-zh H1 becomes Chinese at 361ms (measured with a MutationObserver).
- No `/zh` route, no `?lang=`, no `hreflang` alternate, no localized OG.
- The toggle’s aria-label switches correctly; the visible label is the target language (good). The logo aria-label stays “Spokely home” in ZH (minor).
- ZH punctuation passes; ZH terminology has a P1 mismatch (E3).

### 320px header (measured)

- Header height 69px; logo 107×32; language chip 43×36 with 2 text lines; CTA 108×36 with 2 text lines; total content width 280px — the flex items shrink and wrap instead of overflowing. No horizontal scroll, but the control labels are visibly stacked. A `whitespace-nowrap` change alone would overflow; pair it with a compact label/two-row strategy.

### Reduced motion

- Marquee animation duration becomes `1e-06s`, iteration 1, transform none; both rows remain in the DOM and on screen. No other auto-motion. Pass on motion, fail on the duplicate static content (B3).

### Font cascade (measured)

- EN H1: `Geist, "Geist Fallback"`; EN closing H2: same; EN section H2: `"Instrument Serif"`; EN `.eyebrow`: `Geist`; `.font-mono` utility: `"Geist Mono"`.
- ZH H1/closing: `"Songti SC"` (via `html[lang="zh-CN"]` override); ZH section H2 computed `Instrument Serif` with CJK glyph fallback. This is the same root cause as E1: the theme tokens are defined where the Next font variables do not exist, so component classes and utilities resolve differently.

### 200% zoom

- 1440@200% = 720×450: `scrollWidth 720 = clientWidth 720`; H1 height 117.6, no clipping.
- 1024@200% = 512×384: `scrollWidth 512 = clientWidth 512`; header collapses gracefully; hero card moves below the text, which is the right reading order.
- Header controls remain 36 CSS px (72 physical) and are readable; the 320 wrap is a separate width issue.

### Content truthfulness

Verified read-only: version 0.1.2; 34 unit tests (`tests/score.test.ts`), 6 e2e tests (`tests/e2e/app.spec.ts`), 6/6 content-exact eval; 1,000-word server cap; four presets; six demo groups; 32 px/s default; © 2026; every cited author/source is present in `research-content.ts` and the DOIs match the research entries (links not fetched). No stale numbers on `/`. No “native-like”, “accent reduction”, or efficacy promise. One deliberate 9-word group rule is a research/README constraint, not a homepage claim.

---

## Top 10 fixes in order

1. **Remove the 36 dead tab stops from marketing score demos (`B2`).** Add a `presentational` prop to `ScoreView`; only set `tabIndex` when playback is enabled. Wrap the hero/gap/rehearse demos in a `<figure>` with a `figcaption`: “Fictional style example · 6 thought groups”, one-line key or “How to read this” link. Hide duplicate copies from AT. This is the single biggest keyboard and screen-reader win.
2. **Fix the font-token cascade (`E1`).** Move the Next font variable classes to `<html>` or set `--font-serif`/`--font-mono` where the component classes can resolve them; make the ZH override reach `font-serif` utilities. Verify EN H1 and closing H2 become Instrument Serif and eyebrows become Geist Mono, then re-check H1 wrapping at 320/390/1024/1440.
3. **Fix the 320px header (`A1`).** `whitespace-nowrap` + `shrink-0`; a compact CTA label or two-row header at ≤359; 44px controls; add a mobile section menu. Re-measure at 320/360/390.
4. **Make language a real URL state (`A2`).** `/zh` route or `?lang=zh` with server-rendered `lang`, title, description, OG, and `hreflang`; keep the localStorage preference as a fallback, not the source of truth. Eliminate the English flash and the English tab title.
5. **Raise the dark-band small print to AA (`D2`, `D7`, `D6`).** Use a lighter accent on ink for 10–12px labels/links, lift footer/closing to `paper/60`+, set a minimum 11px meta size, remove the redundant closing strip, and switch the focus ring to paper/accent-soft on dark surfaces.
6. **Make evidence labels reachable and readable (`D1`).** 11px badge/tags; replace `title` with a visible one-line caveat or disclosure/link; move the legend above the grid; label or remove the dial.
7. **Give the FAQ a heading (`D5`).** Make “Questions” an `<h2>` with the eyebrow styling; add a visually hidden or visible section heading and `aria-labelledby`. This is a five-line fix with real screen-reader impact.
8. **Fix the copy defects (`C1`, `E3`).** `“My name is” becomes one gesture. A relative pronoun nearly disappears.` Change “No new notation to learn” to “No IPA to learn”; use the Chinese preset names in ZH Method 02; “焦点/调核” over “重音”; “有对照研究支持” over “相邻研究”.
9. **Give the marquee a control (`B3`).** Pause/stop, focus-within + hover pause, `aria-hidden` duplicate row, one static row under reduced motion.
10. **Close the rehearsal promise (`D3`).** “Try rehearsal mode” must open the teleprompter with a demo, or be renamed “Open the studio to rehearse”; remove/label the fake 8px “32 px/s / Cues on” chrome. While in this section, constrain the science caveat to ~65ch (D2) and raise method card polish (C2).

---

## Do not change (intentional choices worth keeping)

- **The type system:** Instrument Serif display + Geist body + Geist Mono labels is the right pairing; fix the cascade, don’t replace the faces. The red italic accent underline is a strong brand signature.
- **The warm paper/ink/accent palette** and the 3.5% paper grain. No stock photography; the type-led, image-free page is part of the identity and performs well.
- **The oversized display scale and the three-line hero** at desktop, plus the 3-line 320 composition. Once the H1 face is fixed, re-check the breaks but keep the scale.
- **The asymmetric gap cards** (`sm:translate-y-6`) and the before/after “On the page / In the room” pairing. Keep the offset; just place the arrow in the gap or remove it.
- **The dark science and footer bands** and the section rhythm (`py-20/md:py-28`). They give the page its editorial cadence.
- **The B/C/D evidence taxonomy and the caveat copy.** “What the research does not say” is the strongest trust asset on the page; keep it specific and visible, only lift size/contrast.
- **The four presets and the “Maya” demo script.** Keep the first-person sample; add a “fictional sample” caption rather than replacing it with generic copy.
- **One filled CTA per section, text-link secondary.** The header CTA + hero CTA repeat the same action but don’t compete; keep that hierarchy.
- **Native `<details>` FAQ, the $0 beta framing, no account/card, the demo-budget caveat.** Keep the honesty; fix the heading and size, not the substance.
- **The Chinese localized headline** (“读出来，像你在说话。”) rather than a literal translation of “score”; the Chinese serif headings and red accent are intentional. Keep the localized voice.
- **The skip link, `main#main-content`, `scroll-mt-20`, reduced-motion rule, and native anchors** added in `56cf886`; all pass.
- **The 16px-ish body copy and the 65–75 character measure** on light sections. The issue is limited to 8.5–11px meta, not the body scale.

---

## Screenshot index (pinned build)

- Hero, EN desktop: ![1440 EN fold](screenshots-home-audit/desktop-1440-en-fold.png)
- Hero, ZH desktop: ![1440 ZH fold](screenshots-home-audit/desktop-1440-zh-fold.png)
- 1024 EN: ![1024 EN](screenshots-home-audit/desktop-1024-en-fold.png)
- 390 EN / 390 ZH: ![390 EN](screenshots-home-audit/mobile-390-en-fold.png) · ![390 ZH](screenshots-home-audit/mobile-390-zh-fold.png)
- 320 EN (header wrap): ![320 EN](screenshots-home-audit/mobile-320-en-fold.png)
- Presets (8.5px evidence labels): ![Presets](screenshots-home-audit/1440-en-presets.png)
- Science (contrast + caveat): ![Science](screenshots-home-audit/1440-en-science.png)
- Pricing/FAQ (no FAQ h2): ![Pricing/FAQ](screenshots-home-audit/1440-en-pricingfaq.png)
- Footer: ![Footer](screenshots-home-audit/1440-en-footer.png)
- Footer focus on dark: ![Footer focus](screenshots-home-audit/focus-footer-nav.png)
- Skip link: ![Skip link](screenshots-home-audit/focus-skiplink.png)
- 200% zoom: ![200% zoom](screenshots-home-audit/zoom200-1440-fold.png)
- Reduced motion marquee: ![Reduced motion](screenshots-home-audit/reduced-motion-marquee.png)

Full-page captures are in the same folder as `*-full.png`; section captures as `1440-{en,zh}-*.png`.

---

## Limitations

- Chromium only (no Safari/Firefox/WebKit installed). CJK rendering was checked on macOS (Songti/PingFang); Windows/Linux fallback may differ.
- Contrast is computed from composited CSS colors via canvas, not a screen reader or axe scan. Focus order and names were inspected in the DOM; no NVDA/VoiceOver session.
- 200% zoom was emulated by equivalent CSS viewport sizes (720/512) with 2× DPR, not a real browser-zoom UI session.
- No user testing; findings are source/DOM/visual evidence. The app was being committed during the audit; all findings are pinned to `56cf886`. Studio internals are out of scope.
