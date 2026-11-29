# Spokely Studio — Workflow, Content & Accessibility Audit

**Version:** v0.1.2 · **Pinned commit:** `56cf886` (2026-11-29 15:45 +0800)  
**Scope:** `/studio` only — first-run state, script entry, samples, presets, evidence legend, Fine print (accent + deep read), score CTA, progress, stale/error, score toolbar, view tabs, export, demo, mobile sticky CTA, Clear session.  
**Excluded by request:** score-token rendering and teleprompter internals (covered by other agents).  
**Method:** Playwright/Chromium 1255, mocked `/api/annotate` with the repo's `DEMO_SCORE` fixture at 1440×900, 1024×768, 390×844 and 320×800, in EN and 中文. Keyboard walk-through, focus inspection, bounding boxes, contrast checks, and DOM/ARIA inspection. No application code was edited.

**Evidence note:** The app tree was clean at the start but concurrent edits landed while the audit was running. Per the lead's freeze, every finding and screenshot here is re-pinned to `56cf886` (a `git archive` copy served on `localhost:3100`). Screenshots are in [`screenshots-studio-audit/`](screenshots-studio-audit/). This is a heuristic expert review; no real API/TTS run, no screen-reader hardware, no Safari/Firefox. **Post-freeze note:** while the report was being finished, the working tree gained further uncommitted app edits (initially `globals.css` and `score-view.tsx`, then additional studio/copy/header/teleprompter files). Those are not in `56cf886`; every line reference and all screenshots here are against the pinned commit. One post-freeze score-view change removes cue-span tab stops, which would partially address the P2 tab-order cost; re-verify against the next commit before applying.

**Skill sources used:** `web-design-guidelines/references/command.md` (Accessibility, Focus, Forms, Touch & Interaction, Safe Areas, Content Handling, Navigation & State, Locale & i18n) and `ui-ux-pro-max` (priority categories 1 Accessibility, 2 Touch, 5 Layout, 8 Forms, 9 Navigation; rule IDs below). Targeted searches run for disabled submits, sticky-footer focus, error placement, destructive actions/undo, chip selection, and mobile safe areas.

---

## Verdict

**No P0.** The studio is close to a confident first-run product: the 01/02/03 model is readable, the selected preset is unmistakable, the demo is real rather than decorative, the mobile sticky CTA is the right pattern, and the accessibility basics added at `56cf886` are solid (skip link, radio arrow keys, focus rings, named switch, live score status, `role="alert"`).

The remaining failures are **placement, state truth, and touch/legibility**:

- On desktop the primary action is not in the first viewport (it starts at y=908.5 on a 900px-high viewport; at 1024×768 it starts at 924.4). This is the one finding that most directly answers “can a first-time user paste → choose → score?” — on desktop, not without scrolling.
- On mobile the primary action is fixed and obvious, but **error feedback is invisible at the trigger**, and the **sticky bar disappears mid-scoring** once the first partial paragraph arrives.
- The interface treats partial output as final (Rehearse/Export/print enabled), does not mark a score stale when **Deep read** changes, and allows the **sample chips to wipe the script / reset the loading state**.
- The many small annotations are mostly well organized, but the evidence meaning is 8–9px and hover-only, the accent/deep state has no summary, and the first score is buried under a 180–252px onboarding card plus 3–4 rows of layer toggles on narrow screens.

**Measured first-run:**

| Check | 1440×900 | 1024×768 | 390×844 | 320×800 |
|---|---|---|---|---|
| Primary CTA in first viewport | No — top 908.5 | No — top 924.4 | Yes — sticky 784–832 | Yes — sticky 740–788 |
| CTA disabled with no explanation | Yes, at 0 words | Yes | Yes, sticky greyed | Yes, sticky greyed |
| All four preset cards visible | Yes | No — row 2 cut at 768 | No | No |
| Fine print summary visible | Yes (y≈876) | No | No | No |
| First score line after auto-scroll | n/a (no auto-scroll) | n/a | y=570 (onboarding 180px) | y=674 (onboarding 252px) |
| Horizontal overflow | None | None | None | None |
| 320 header labels | — | — | — | “中文” and “Back to home” wrap to two lines |

The Chinese copy is generally idiomatic and specific — “稿子进来，谱面出去。”, “生成韵律谱”, “清空这次会话”, “换一种读法”, “意群 / 调核 / 次峰” — with four real copy defects and one untranslated-error failure (see the error and Chinese-copy rows).

---

## P1 — fix before public launch

| Module | Verdict | Sev | Exact evidence | User impact | Minimal fix | Skill rule |
|---|---|---|---|---|---|---|
| **First view / primary CTA** | Fail | P1 | `src/components/studio/studio-client.tsx:591-606` (CTA after presets, fine print); `:476-477` (grid + aside); `:533-537` (Fine print) | At 1440×900 the button starts 8.5px below the fold; at 1024×768 it is 156px below and the second preset row is cut. After loading a sample the user still cannot see how to score. The visible “Use this script” demo action can be mistaken for the primary action. | Move the primary CTA under the textarea/sample row (visible at all widths) and include the selected preset in its label, e.g. “Score with Clear & global”. Keep the room-card button as the secondary re-score action. | `primary-action`; `content-priority`; `visual-hierarchy`; WIG Forms — specific labels |
| **Error state + recovery** | Fail | P1 | `studio-client.tsx:809-817` (banner), `:893-908` (error panel), `:938-949` (sticky CTA), `:323-329` (catch); `:128` (CTA disabled during scoring) | On mobile at 390, after tapping the sticky CTA, the error title is at **y=1349** while scrollY is 0 and the bar reverts to “Score this script”. Nothing visible tells the user the score failed; focus is on `BODY`. On desktop the same message appears twice (banner + panel); dismissing the banner replaces the specific cause with “The prosody engine is taking a breath.” but leaves the error state and retry. | Use one error surface: place it in the room card / above the sticky CTA and scroll it into view; move focus to the alert heading; keep the specific message after dismissal (or reset to idle); make retry context-aware. | `error-feedback`; `error-placement`; `error-recovery`; `focus-management`; `error-summary`; WIG Forms — errors inline/focus first error; WIG Accessibility — `aria-live` |
| **Progress / mobile sticky bar** | Fail | P1 | `studio-client.tsx:458` (`shownScore` = partial), `:938-949` (`!shownScore` gate), `:855-863` (partial footer), `:599-604` (spinner/counter) | As soon as the first paragraph streams in, `shownScore` becomes truthy and the sticky bar unmounts. At 390 the score heading is at y=1114, the aside CTA is at y=984, and the page is still at scrollY=0: the visible form shows no spinner and no progress for the rest of a 15–30s wait. The sticky CTA also never shows the spinner/counter (only “Scoring…” + arrow). | Keep the sticky bar while `phase === "scoring"` (not `!shownScore`), with spinner + `partial.size/total` + Stop; add the same spinner to the sticky button; optionally scroll to the skeleton/first partial. | `loading-buttons`; `progressive-loading`; `loading-states`; WIG Forms — spinner during request |
| **Stale state / Deep read** | Fail | P1 | `studio-client.tsx:129-132` (`isStale` excludes `deep`), `:96` (`deep` state), `:46-53` (Session), `:168` (saved session), `:567-586` (switch) | Toggling Deep read after a score leaves the old score looking current: no stale banner (verified: stale=false after deep toggle, stale=true after accent toggle). Deep read is also absent from `Session`, so after reload the restored score was made with deep on but the switch reads off. The user can rehearse a score that no longer matches the chosen phrasing. | Add `deep` to `isStale`, `Session`, save/restore, reset, and the score/print/export metadata; show “Deep on” where the current setting is summarized. | `unsaved-changes-guard`; `state-preservation`; `form-autosave`; WIG Forms — warn about unsaved/state changes; WIG Navigation & State |
| **Sample chips** | Fail | P1 | `studio-client.tsx:503-516` (chips, `setPhase` at `:510`), `:529` (presets disabled during scoring, chips not), `:337-352` (reset) | One tap replaces up to 1,000 words of user text with no confirmation or undo. During scoring the chips stay enabled and `setPhase(score ? "ready" : "idle")` runs while `score` is still null, so the progress/skeleton/Stop/demo state flips back to idle; the old request continues and later returns a score for the previous script (verified: partial disappears, demo visible, Stop gone, old request still open). | Disable sample chips while scoring (like presets); if a sample is chosen with text present, confirm or offer “Loaded sample — Undo”; add a selected state to the active sample. Never reset phase from the chip handler during a request. | `confirmation-dialogs`; `undo-support`; `disabled-states`; `state-clarity`; WIG Forms — warn before discarding; WIG Navigation & State — destructive actions need confirm/undo |
| **Partial score treated as final** | Fail | P1 | `studio-client.tsx:458`, `:661-710` (Rehearse/Export `disabled={!shownScore}`), `:855-863` (partial footer), `:409-418`/`:430-448` (copy/download use `score`, not `shownScore`), `:745-748` (partial stats) | After the first paragraph, Rehearse and the whole Export menu are enabled; Print prints the partial page; “Copy marked score” and “Download JSON” are enabled but silently no-op because `score` is still null; the partial stats (“11 words · 2 groups · 5s”) look final. | Gate Rehearse/Export/menu actions on `phase !== "scoring" && score`; label the partial header as partial and hide/qualify stats; disable export until the final score arrives. | `loading-buttons`; `submit-feedback`; `state-clarity`; `disabled-states`; WIG Forms — submit feedback/disabled semantics |
| **Fine print (accent + deep)** | Fail | P1 | `studio-client.tsx:533-589` (details), `:523-526` (header shows only preset), `:539-560` (accent group), `:562-587` (deep); copy `src/lib/copy.ts:293-296` / `:699-702` | Accent and Deep read are hidden behind an 11px/16.5px “Fine print” summary that reads like legal text; when closed there is no indication of the current values; on 1024 the whole block is below the fold. A UK speaker can score a US model without ever seeing the choice. The accent pair is not a labeled group; the visible “Annotation variant” is not associated. | Rename EN “Fine print” → “Accent & depth” (keep “更多设置” or make it “口音与断句”), put the current values in the summary (`US · Deep off`), move it beside the room header, and label the accent group. Keep the 44px rows. | `progressive-disclosure`; `state-clarity`; `input-labels`; `consistent-help`; WIG Forms — visible labels/helper text; WIG Content & Copy — specific labels |
| **First score hierarchy** | Fail | P1 | `studio-client.tsx:779-807` (onboarding), `:726-762` (toolbar), `:185-191` (`scrollIntoView` to section top), `:644` (`#score`) | After scoring, mobile auto-scroll lands on the score section top. At 390 the onboarding card is 180px and the first line is at y=570; at 320 the card is 252px and the first line is at y=674 in an 800px viewport, after a four-row toolbar (tabs + three layer rows). The user sees help and controls before the score they just paid 15–30s for. | Collapse onboarding to one line + “How to read” below the score; group the six layer toggles behind “Cues (3 on)” on narrow widths; scroll to the first `.score-line`, not the section. | `progressive-disclosure`; `content-priority`; `whitespace-balance`; `visual-hierarchy`; WIG Layout — content priority; WIG Accessibility — heading hierarchy |
| **Touch targets + safe area** | Fail | P1 | `studio-client.tsx:504-515` (chips 26.5px), `:534` (summary 16.5px), `:545-559` (US/UK 24px), `:567-586` (switch 24px), `:633-641` (Clear 16.5px), `:731-742` (tabs 24px), `:791-804` (Got it 23.5px), `:813-815` (dismiss 13px), `:938-949` (bar 73px, 12px bottom, no `env()`); `layer-toggles.tsx:30-49` (28px); `site-header.tsx:52-63` (36px); export items 34px | Nearly every secondary control on mobile is 13–36px high; only the primary CTAs are 48px. Chips and layer toggles are used repeatedly. The fixed bar sits 12px from the bottom with no safe-area inset, so it competes with the iOS home indicator. | Give every interactive control a ≥44×44px hit area (padding is fine), 8px+ gaps; add `env(safe-area-inset-bottom)` to the bar and its `main` padding; keep the visual pill sizes if desired. | `touch-target-size`; `web-target-size`; `touch-spacing`; `safe-area-awareness`; `no-precision-required`; WIG Touch & Interaction — 44px targets; WIG Safe Areas — `env(safe-area-inset-*)` |
| **ZH error messages** | Fail | P1 | `studio-client.tsx:239`, `:241`, `:254`, `:267-284`, `:321-325` (hard-coded English throws); `src/app/api/annotate/route.ts:45-58`, `:88` (English API errors) | In 中文, the error title and fallback are Chinese but the actual cause is English (“The score stream repeated a section.”, “The shared daily demo budget is used up…”). A Chinese user cannot understand what failed or whether retry will help. | Throw error codes, map to `c.*` localized messages for network, timeout, truncated stream, rate limit, and budget; use the server message only as a last-resort fallback. | `error-clarity`; `error-recovery`; WIG Locale & i18n; WIG Content & Copy — error includes next step |

---

## P2 — polish, robustness, and copy

| Module | Verdict | Sev | Exact evidence | User impact | Minimal fix | Skill rule |
|---|---|---|---|---|---|---|
| **Evidence legend / preset cards** | At risk | P2 | `preset-picker.tsx:42` (full description + evidence note only in `title`), `:66-68` (“Evidence B” at 8px); `studio-client.tsx:530` (legend at 9px); `presets.ts:41-47` (evidence values/notes) | The B/C/D meaning is the product's differentiator, but on touch the only detail is a browser tooltip that never appears; “EVIDENCE B” is 8px and the legend is 9px. A phone user can read the letter but not learn what it means. | Make evidence 11–12px and add a visible info disclosure in the preset panel (one shared “What B/C/D means” row, tappable; per-card `aria-describedby`). Keep the letter + legend concept. | `compact-label-overflow`; `truncation-strategy`; `hover-vs-tap`; `font-scale`; WIG Content Handling — full text via expand, not title-only |
| **Demo / empty state** | At risk | P2 | `studio-client.tsx:459` (`showDemo` ignores script), `:657` (title stays “A page you can hear”), `:873-891` (demo + Use this script), `demo.ts:105-123` (built from **Natural flow**) while the default is Clear (`studio-client.tsx:94`) | After typing or loading a sample, the right panel still shows an example score and “Use this script”; the h2 never changes to a ready state. The demo score data is built from **Natural flow** but rendered with the currently selected preset's layers and only labeled “Example score”, so it can be mistaken for the current preset's output. “Use this script” fills the textarea but does not focus/scroll to it or the CTA. | Hide or separate the demo once `script.trim()`; use a “Ready to score” empty state with the CTA. Label it as a Natural-flow example and give it its own layers, or build the demo from the selected preset; state the difference. Make “Use this script” focus the textarea/CTA. | `empty-states`; `state-clarity`; `content-priority`; `consistency`; WIG Content Handling — empty states |
| **Export menu** | At risk | P2 | `studio-client.tsx:669-710`; `:672` (`aria-disabled` on a `<summary>`), `:677-708` (34px items) | With no score, Export looks active, opens a menu with four disabled items, and is still keyboard-focusable. With a score, Escape and outside clicks leave the menu open; items are 34px high. | Render a truly disabled button until a final score, or omit Export on empty states; add outside-click/Escape close and close after actions; make items ≥44px. | `modal-escape`; `overflow-menu`; `focus-management`; `disabled-states`; WIG Navigation — Escape/return focus; WIG Touch — 44px |
| **Input guards** | At risk | P2 | `studio-client.tsx:128` (`words >= 4`), `:196-200` (tooShort), `:594`/`:943` (disabled CTA), `:491` (`maxLength={14000}`), `:493-494` (placeholder `text-muted/65`) | With 1–3 words the CTA is disabled and the helpful “Add at least a few words” copy is unreachable. With 0 words the paste examples sit in the placeholder at 2.67:1 contrast. A paste beyond 14,000 characters is silently truncated, while the word-limit message says “trim a little”. | Show a helper/error when `0 < words < 4` or keep the CTA enabled and surface `tooShort`; add a character/truncation notice (or align the limit with 1,000 words); raise placeholder to `text-muted` (≈5.37:1 on the raised card). | `submit-not-pre-disabled`; `input-helper-text`; `disabled-states`; `color-contrast`; WIG Forms — placeholders and submit; WIG Accessibility — contrast |
| **320 header** | At risk | P2 | `site-header.tsx:52-63`; screenshot `07-header-320.png` | “中文” splits into 中/文 and “Back to home” wraps to two lines in 36px controls. The page still fits (no horizontal overflow), but the chrome looks broken at the smallest supported width. | `whitespace-nowrap` on both controls; below 360px use an icon-only back link or reduce logo/gap. | `compact-label-overflow`; `chip-collection-reflow`; WIG Content Handling — long labels |
| **Clear session** | At risk | P2 | `studio-client.tsx:633-641`, `:337-352` | “Clear this session” deletes script, score, and localStorage immediately (no confirm/undo) and 16.5px tall. It does not reset preset/accent/deep/layers, so the next session inherits settings the user may think were cleared. | Confirm or offer Undo, and either reset all session state or label it “Clear script & score”. Enlarge the hit area. | `confirmation-dialogs`; `undo-support`; `destructive-emphasis`; WIG Navigation & State — destructive actions |
| **Chinese copy / fallback count** | At risk | P2 | `presets.ts:69` (“焦点”), `copy.ts:737` (“焦点只是建议”), `copy.ts:738` (“部分段落…”), `studio-client.tsx:918` (“${fallbacks} ${fallbackNote}”); `copy.ts:702` (“精读模式”), `:700` (“口音参考”), `:293`/`:699`; `copy.ts:332` (“section(s)”) | Mostly natural Chinese, but “焦点” breaks the established “调核” terminology, and a fallback renders “1 部分段落用了离线规则。” (ungrammatical). “精读模式” reads as an intensive-reading mode, not a slower annotation. EN renders “1 section(s) used offline rhythm rules.” | Use “调核” everywhere; render `1 个段落` / “N 个段落”; rename deep read to “更细的断句” (or “深度标注”); unify “口音参考/口音标注”; add a singular/plural formatter for EN fallbacks. | `consistency`; WIG Content & Copy — active voice/specific labels; WIG Locale & i18n |
| **Density / duplicate stats** | At risk | P2 | `studio-client.tsx:745-748` (toolbar stats), `:911-929` (footer repeats words/duration), `:518` (9px sample note), `:530` (9px evidence), `:876-877` (9px demo badge) | The score shows words/duration twice; 8–10px text carries real meaning (sample provenance, evidence, fallback). The result reads as dense at 320, with four rows of toolbar plus onboarding before the score. | Keep the footer AI caveat and one stats location (toolbar or footer, not both); raise meaningful microcopy to ≥11px; move evidence/demo details into disclosures rather than shrinking them. | `font-scale`; `whitespace-balance`; `data-density`; `visual-hierarchy`; WIG Typography — readable sizes |
| **Toolbar consistency** | At risk | P2 | `studio-client.tsx:760` (`LayerToggles disabled` in plain), `:751-759` (“Add flow cues” not disabled, hidden on mobile); `layer-toggles.tsx:18` (B glyph), `:23` (pause `··`); `legend.tsx:51-57` (peak omitted in compact) | In Plain view the layer toggles are disabled but “Add flow cues” still works; the action adds only weak + linking (not chunks) and is hidden on mobile. The Focus toggle's “B” collides with the B/C/D evidence scale; the compact legend omits Pause and Stress peak, so those controls have no key. | Hide or disable all layer controls in Plain view, or explain why. Label “Add flow cues” as “Weak forms + linking” and show it on mobile. Use a distinct focus glyph; add Pause/Stress peak to the legend or remove their controls. | `state-clarity`; `consistency`; `color-not-only`; WIG Content & Copy — specific labels |
| **Tab order / primary action** | At risk | P2 | `studio-client.tsx:938-949` (sticky CTA after all content), `:873-891` (10 demo cue spans before it), `layer-toggles`/demo; measured sticky CTA index 35 of 36 focusables at 390 (10 demo cue stops) | On mobile the only primary CTA is the **last** focusable element, after the 10 focusable demo cue spans; the visual order (bottom bar) does not match the tab order. A keyboard/switch user must traverse the demo before reaching the action. | Move the sticky CTA earlier in the DOM (or make the aside CTA visible at all widths and use it as the single source), and make the demo non-interactive in the empty state. | `keyboard-nav`; `primary-action`; WIG Focus — tab order matches visual order |
| **Group labels / language semantics** | At risk | P2 | `studio-client.tsx:539-560` (accent pair has no group name; visible label is a sibling), `:487-495` (no `lang` on `#script`), `:644-648`/score container (no `lang`), `layer-toggles.tsx:26` (`aria-label` on a plain `<div>` is ignored) | Screen readers hear the accent buttons without the “Annotation variant” context, the layer group has no accessible name, and in 中文 the English script/score is exposed under `lang="zh-CN"` (Chinese voice mispronounces it). | Add a labeled `role="group"`/`fieldset` for accent and layers; set `lang="en"` on the textarea, sample scripts, and score container when the UI is Chinese. | `form-labels`; `aria-labels`; `voiceover-sr`; WIG Accessibility — labels; WIG Locale & i18n — language detection |
| **Disabled CTA visual state** | At risk | P2 | `ui.tsx:12` (`hover:bg-accent-ink` with no `enabled:` guard), `studio-client.tsx:591-606`, `:938-949` | A disabled “Scoring…” CTA under the pointer renders as a strong red button (screenshots `10-…`, `29-…`, `31-…`), which reads as active/error rather than in progress. The sticky bar during scoring also has no spinner. | Guard hover with `enabled:hover:bg-accent-ink` (or `disabled:hover:bg-ink`); add a spinner to the sticky “Scoring…” state. | `state-clarity`; `disabled-states`; `hover-vs-tap`; WIG Hover & Interactive States — disabled distinct |
| **Score again / Try another reading** | At risk | P2 | `studio-client.tsx:599` (“Score again”), `:615-622` (“Try another reading”), `:766-777` (stale “Score again”) | Three re-score affordances use two labels with no explanation of the difference (same settings vs. fresh variation), and the stale banner duplicates the aside CTA. | Use one primary “Score again” and explain “Try another reading” as “Fresh variation”; keep the stale banner as the single inline re-score when stale, or point it at the same control. | `consistency`; `state-clarity`; `primary-action`; WIG Content & Copy — specific labels |
| **View state / URL** | At risk | P2 | `studio-client.tsx:105` (`view` in component state only), `:730-742` (tabs) | Reloading returns to Score, and the preset/accent/view are not shareable via URL. The app already persists script/score in localStorage, so this is a smaller consistency gap. | Sync view (and optionally preset/accent) to the URL, or document the reload behavior. The tabs themselves are clear. | `deep-linking`; `state-preservation`; WIG Navigation & State — URL reflects state |

---

## What works — keep these

- The **editorial shell**: “Script in. Score out.” / “稿子进来，谱面出去。”, the paper palette, Instrument Serif headings, and the `01 / 02 / 03` model. The Chinese title wraps naturally at 390.
- **Preset selected state**: ink border + check + shadow; not color-only; the card is a large target; the default Clear & global is sensible. Keep the 2×2 grid and the B/C/D concept.
- **Samples and demo**: real 37-word annotated example, clear “Example score” badge, fictional-example disclosure, and “Use this script”. Keep the proof.
- **Mobile sticky CTA pattern**: full-width 48px primary at the bottom; it is the right solution once the script is non-empty. Keep it, extend it through scoring, add the safe-area inset.
- **Accessibility gains at 56cf886**: visible 2px focus rings (`globals.css:51`), localized skip link that works (`skip-link.tsx`, `layout.tsx`, `globals.css:68-84`), preset radiogroup with Arrow/Home/End + roving tabindex (`preset-picker.tsx:12-25`, `:41`), named Deep-read switch (`studio-client.tsx:569-571`), score status live region (`:650-652`), `aria-busy` (`:647`), error panel `role="alert"` (`:894`), reduced-motion CSS (`globals.css:722-728`).
- **No horizontal overflow** at 320/390/1024/1440; the 320 score itself wraps with the group rule. The 320 chrome only has the label-wrap issue.
- **Trust copy**: latency/DeepSeek notice, no-signup, fictional samples, AI-first-draft caveat, synthetic-voice caveat, privacy link. Keep the words; only fix placement/size.
- **Terminology set** in Chinese (韵律谱 / 谱面 / 意群 / 调核 / 次峰 / 弱读 / 合读 / 连读 / 语调). Keep it; the outliers are listed in P2.

---

## Top 10 fixes, in order

1. **Put the primary score action in the first viewport** — under the textarea (label it with the selected preset), or a persistent desktop action bar. At 1440 it starts 8.5px below the fold; at 1024 it starts 156px below.
2. **Make recovery visible at the trigger** — one error surface near the CTA/sticky bar, scroll/focus it, keep the specific message on dismiss, context-aware retry. Today the mobile error is at y=1349 while the user is at y=0.
3. **Keep the sticky CTA through scoring** — gate on `phase === "scoring"`, show spinner + progress + Stop. Today it unmounts on the first partial paragraph, leaving no visible feedback.
4. **Include Deep read in stale/persistence** — add it to `isStale`, `Session`, save/restore, and reset so the restored score and the switch never disagree.
5. **Make sample chips safe** — disable during scoring; confirm/undo when text is present; add a selected state; never reset phase from the chip handler mid-request.
6. **Gate partial output actions** — disable Rehearse/Export/Print/Copy/Download until the final score; label partial stats; stop silent no-ops.
7. **Turn “Fine print” into an honest settings summary** — rename to “Accent & depth”, show `US · Deep off` in the summary, label the accent group, and make the evidence meaning 11–12px + tappable.
8. **Let the score come first on mobile** — collapse the onboarding to one line + disclosure below the score, group layer toggles behind “Cues (n)”, and scroll to the first `.score-line`, not the section top.
9. **Fix touch and the bottom bar** — 44px hit areas for chips, toggles, tabs, switch, summary, Got it, clear, dismiss, export items; 8px gaps; `env(safe-area-inset-bottom)`.
10. **Localize failures and finish the copy** — error codes → `c.*` Chinese/English messages; `${fallbacks} 个段落`; “调核” not “焦点”; “更细的断句” not “精读模式”; “1 section” not “1 section(s)”.

---

## Do not change

- The studio's **editorial identity** (title, paper/ink palette, Instrument Serif, the `01/02/03` step model).
- The **2×2 preset grid, default Clear & global, selected check + ink border**, and the B/C/D evidence concept. The problem is legibility/disclosure, not the idea.
- The **sample scripts, labels, and fictional-example note**; the real annotated demo as proof of value.
- The **mobile sticky CTA at 48px** once the script is valid; the **primary CTA size (48px)**.
- The **focus rings, skip link, radio keyboard model, named Deep-read switch, score-ready live region, `aria-busy`, and `role="alert"` error panel** added at `56cf886`.
- The **US/UK + Deep read** controls and their hints; keep them inside the disclosure, just rename/summarize it.
- The **trust language** (15–30s / DeepSeek notice / no signup / AI-first-draft / synthetic voice / privacy).
- The **Score/Plain toggle** and the mono-pill visual language; reduce the always-visible layer count rather than restyling the pills.
- The **global reduced-motion override** and the **no-horizontal-overflow** behaviour at 320.
- The **Chinese terminology set**; fix the four outliers, don't rewrite the voice.

---

## Evidence & screenshots

Key measurements (Chromium, frozen `56cf886`):

- Desktop CTA top: **908.5** at 1440×900 (viewport 900); **924.4** at 1024×768. Preset row 2 cut at 768; aside height 834.4.
- Mobile sticky bar: **73px** high, button **48px**, 12px bottom padding, no `env(safe-area-inset-bottom)`; main `pb-28` (112px).
- First score after auto-scroll: 390 → section top 96, onboarding **180px**, first line **570**; 320 → onboarding **252px**, first line **674** in an 800px viewport.
- Error at 390: error title y=**1349**, scrollY=0; sticky bar still “Score this script”; focus `BODY`.
- Partial stream: 1440 page shows 2 lines + “Scoring the next thought groups… 1/2”; Rehearse/Export enabled. At 390 the sticky bar is gone and the score heading is at **1114**.
- Deep read: after toggling, stale banner **false**; after UK, **true**.
- Sample mid-stream: h2 returns to “A page you can hear”, demo visible, Stop gone, old request still open; later score is for the previous script.
- Touch boxes: chips **26.5px**, fine summary **16.5px**, US/UK **24px**, switch **44×24**, tabs **24px**, layers **28px**, Got it **23.5px**, clear **16.5px**, privacy **13px**, dismiss **13px**, export items **34px**, header **36px**.
- Placeholder contrast: **2.67:1** (`text-muted/65` on paper-raise); normal muted text is 4.97:1.
- No overflow: scrollWidth = innerWidth at 320/390/1024/1440.
- Focus: `:focus-visible` 2px accent-ink + 3px offset on buttons/links/summary; textarea 2px accent + 2px offset; skip link visible after 160ms transition; preset ArrowRight moves Clear → Executive and roving tabindex updates.

**Screenshots** (relative to this file):

| ID | File | Shows |
|---|---|---|
| 01 | [01-empty-desktop-1440.png](screenshots-studio-audit/01-empty-desktop-1440.png) | 1440 first view; primary CTA absent; Fine print summary at the bottom edge |
| 02 | [02-empty-desktop-1024.png](screenshots-studio-audit/02-empty-desktop-1024.png) | 1024 first view; second preset row cut; no CTA |
| 03/04 | [03-empty-mobile-390.png](screenshots-studio-audit/03-empty-mobile-390.png) / [04-empty-mobile-320.png](screenshots-studio-audit/04-empty-mobile-320.png) | Disabled sticky CTA, sample chips, first preset row |
| 05/06 | [05-fineprint-mobile-390.png](screenshots-studio-audit/05-fineprint-mobile-390.png) / [06-fineprint-open-mobile-390.png](screenshots-studio-audit/06-fineprint-open-mobile-390.png) | Fine print closed/open; 24px accent pills and switch |
| 07 | [07-header-320.png](screenshots-studio-audit/07-header-320.png) | 320 header label wrapping |
| 08 | [08-short-script-1440.png](screenshots-studio-audit/08-short-script-1440.png) | 2 words → disabled CTA, no too-short explanation, demo still visible |
| 09 | [09-sample-loaded-1440.png](screenshots-studio-audit/09-sample-loaded-1440.png) | Sample replaces text; no undo, no selected chip, demo remains |
| 10 | [10-scoring-skeleton-1440.png](screenshots-studio-audit/10-scoring-skeleton-1440.png) | Skeleton + Stop; disabled CTA hover renders red |
| 13 | [13-scored-desktop-1440.png](screenshots-studio-audit/13-scored-desktop-1440.png) | Scored desktop; onboarding; 6 layers; duplicate stats |
| 14 | [14-deep-changed-not-stale-1440.png](screenshots-studio-audit/14-deep-changed-not-stale-1440.png) | Deep read ON, no stale banner |
| 15 | [15-stale-1440.png](screenshots-studio-audit/15-stale-1440.png) | Stale banner after UK change |
| 16 | [16-export-open-scored-1440.png](screenshots-studio-audit/16-export-open-scored-1440.png) | Export menu (Escape/outside do not close) |
| 17/18 | [17-scored-mobile-390.png](screenshots-studio-audit/17-scored-mobile-390.png) / [18-scored-mobile-390-top.png](screenshots-studio-audit/18-scored-mobile-390-top.png) | First score with onboarding; top after score with no sticky CTA |
| 20/21 | [20-zh-empty-1440.png](screenshots-studio-audit/20-zh-empty-1440.png) / [21-zh-fineprint-1440.png](screenshots-studio-audit/21-zh-fineprint-1440.png) | 中文 first view; fine print open |
| 22/23 | [22-zh-empty-390.png](screenshots-studio-audit/22-zh-empty-390.png) / [23-zh-scored-390.png](screenshots-studio-audit/23-zh-scored-390.png) | 中文 mobile empty/scored; “1 部分段落”, “焦点” visible |
| 24 | [24-scored-mobile-320.png](screenshots-studio-audit/24-scored-mobile-320.png) | 320 first score; onboarding + 4 toolbar rows before the score |
| 25 | [25-export-empty-1440.png](screenshots-studio-audit/25-export-empty-1440.png) | Empty Export menu with four disabled items |
| 29/30 | [29-error-1440.png](screenshots-studio-audit/29-error-1440.png) / [30-error-dismissed-1440.png](screenshots-studio-audit/30-error-dismissed-1440.png) | Duplicated error; after dismiss, generic fallback + retry |
| 31 | [31-error-mobile-390.png](screenshots-studio-audit/31-error-mobile-390.png) | Error is off-screen; only the CTA is visible |
| 32 | [32-scoring-partial-1440.png](screenshots-studio-audit/32-scoring-partial-1440.png) | Partial score; Rehearse/Export already enabled |
| 33 | [33-sample-during-scoring-1440.png](screenshots-studio-audit/33-sample-during-scoring-1440.png) | Sample click mid-stream returns to demo/idle while the request continues |
| 34/35 | [34-focus-textarea-1440.png](screenshots-studio-audit/34-focus-textarea-1440.png) / [35-focus-chip-1440.png](screenshots-studio-audit/35-focus-chip-1440.png) | Working focus rings |
| 36 | [36-skip-link-focus-1440.png](screenshots-studio-audit/36-skip-link-focus-1440.png) | Working skip link |
| 37 | [37-scoring-mobile-390.png](screenshots-studio-audit/37-scoring-mobile-390.png) | Sticky bar gone after partial; no visible progress at scrollY=0 |

---

## Limits

- Real `/api/annotate` latency, rate-limit copy, TTS, print, and download were **not** exercised; `/api/annotate` was mocked with `DEMO_SCORE` (the repo's existing e2e pattern) to make the states deterministic.
- No screen-reader hardware or Safari/Firefox pass; ARIA/focus was checked in Chromium and by DOM inspection.
- Score-token rendering and teleprompter internals were excluded. The demo's 10 focusable cue spans are mentioned only as a tab-order cost, not as a rendering review.
- “Fine print” values were checked before/after reopen; the closed summary has no current-value text in the DOM.
