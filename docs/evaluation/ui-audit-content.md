# Content & privacy UI audit — `/research` and `/privacy`

**Product:** Spokely v0.1.2  
**Audit date:** 2026-11-29, 15:35–15:45 +08  
**Scope:** `/research` and `/privacy`, EN + ZH, 1440 / 720 (200% reflow) / 390 / 320 px, plus shared header/footer, typography, links, citations, focus, and language switch.  
**Snapshot:** pinned to commit `56cf886` (clean app code; the report and screenshot folder are untracked). Running app at `http://localhost:3000`. This audit did not edit application code. Line numbers refer to `56cf886`.

**Method:** Playwright/Chromium full-page and viewport captures; DOM/computed-style reads; character-per-visual-line measurement with `Range`; keyboard Tab/Enter tests; anchor-offset tests; client-route focus test; sRGB contrast calculation. 200% zoom was tested as the equivalent 720 CSS-px reflow of a 1440-px viewport, plus 320 px for 400% reflow. 35 screenshots are in [`screenshots-content/`](screenshots-content/).

**Headline:** The research page is conceptually strong and honest, but its citation layer is visually and physically too small to use (9–10 px, 16×12 px DOI targets, 24 links all named “doi”), and its desktop measure is too wide. The privacy page is accurate in spirit but reads as nine repeated legal paragraphs: the real answers (retention, deletion, contact) are buried, and the only privacy channel is a GitHub security advisory. Chinese display type collides at 320 px because the Latin display leading is applied to CJK.

---

## Module-by-module findings

| Module | Verdict | Sev | Evidence (`file:line`) | User impact | Minimal fix | Skill rule |
|---|---|---|---|---|---|---|
| **Research — hero + evidence legend** | Fail | P1 | `src/app/research/page.tsx:45-48`; tags at `src/lib/research-content.ts:59-116` | No card or section carries a B/C/D grade. Cards are tagged “Grouping / Meaning / Visual…”, so readers cannot map the legend to anything. It is 10 px and reads as a stray footnote. | Either remove the legend from `/research` (it belongs to the preset cards) or put a B/C/D badge on every evidence card and define the grades in plain language. Align the definition with `src/lib/copy.ts:282-283`. | `font-scale`, `contrast-readability`; Web Guidelines Typography/Content |
| **Research — summary** | Partial | P2 | `src/app/research/page.tsx:69-75`; `src/lib/research-content.ts:51-54` | At 1440, summary lines reach **87 non-space characters** (672 px, 14 px). Parenthetical citations are plain text; six of them cannot be clicked despite the page promising “the citations are there so you can check.” | Constrain to `max-w-prose` (65ch) or raise type to 15–16 px; link each parenthetical to a reference anchor. | `line-length`, `line-height`, `readable-font-size` |
| **Research — evidence cards** | Partial | P1 | `src/app/research/page.tsx:91-103`; sources `:100-101` | 12.5 px body, 10 px source rows. Wells/Brazil/Gilbert source rows look like external links (up-right arrow) but jump to `/research#references`; multi-source rows (Yamashita/LeVasseur, Wynne/Zingler) expose only the first DOI. | 14–15 px body, 13 px source; direct `#ref-…` links per source; one link per cited work; use an internal anchor icon or no icon for `#references`. | `touch-target-size`, `font-scale`, `line-length`; Navigation “links use `<a>`” |
| **Research — counter-evidence** | Partial | P1 | `src/app/research/page.tsx:118-153`; source `:125`; limits `:132-135` | Source rows are 10 px at `text-paper/45` = **3.95:1** on the card; the “Two further limits” label is 9 px at `text-paper/40` = **3.42:1**; the limits themselves are 11 px. The most important caveats are the least visible text on the page. | Source `13 px / paper-70`; label `12 px / paper-60`; limits `13–14 px / paper-75`; keep the dark section. | `color-contrast`, `color-accessible-pairs`, `readable-font-size` |
| **Research — principles** | Partial | P2 | `src/app/research/page.tsx:157-171`; number `:164` | 12.5 px body and 8 dense cards. The large 01–08 numerals use `text-rule` (#d9cdb9) on #faf6ee ≈ **1.4:1**; the order is real information, not decoration. | 14 px body; render numbers in `text-muted`/accent at ≥3:1, or mark them decorative and add an ordered list. | `contrast-readability`, `number-tabular`/`font-scale` |
| **Research — open questions + evaluation** | Fail | P1 | `src/app/research/page.tsx:174-201`; `src/lib/research-content.ts:208-214`; `README.md:161`; `docs/evaluation/annotation-eval.md:5-12` | “Before claiming efficacy, we run three gates” and “Read-aloud pilot…” read as current practice. The repo says **no listener study yet**, and the current evaluation is a 3-script × 2-preset plausibility check — not the 20–30-script expert golden set described here. A reader can reasonably infer the studies were run. | Add status labels (`Done / In progress / Planned`) to each gate and a plain line: “No listener study has been run yet.” Link the current 6-run evaluation. Keep the plan, remove the tense ambiguity. | Web Guidelines Content & Copy (specific, accurate claims); `content-priority` |
| **Research — references** | Fail | P1 | `src/app/research/page.tsx:212-225`; DOI `:219` | Each entry is 11.5 px; the DOI link is **9 px, 16.2×12 px**, and all **24 DOI links have the accessible name “doi.”** Four book references (Wells, Brazil, Gilbert, Jenkins) have no link at all; entries have no anchors. Screen-reader link lists become 24 identical “doi” items. | Make the citation title/authors the link, or give each DOI link `aria-label={`DOI: ${ref.title}`}` and a visible DOI string; give each reference an `id`; add publisher/WorldCat links for books; ≥24 px target, 44 px on mobile. | `touch-target-size`, `link affordance`; Accessibility — meaningful link text |
| **Research — notes, caveat, CTA** | Partial | P2 | `src/app/research/page.tsx:229-251`; `src/lib/research-content.ts:187`, `:229` | “the JSON keeps the millisecond value” is **false**: export includes `pause` as an enum, not milliseconds (`src/components/studio/studio-client.tsx:430-440`, `src/lib/score/types.ts:49`). “clinical claim” is medical jargon for a pronunciation tool. Caveat is 12 px. | Change to “the JSON keeps the pause category (none/micro/breath/beat)” or add `pauseMs`; replace “clinical” with “efficacy”; 13–14 px caveat. | Web Guidelines Content & Copy (accuracy); `line-height` |
| **Research — length / findability** | Fail | P1 | `src/app/research/page.tsx:32-253`; only `#principles` `:157` and `#references` `:204` | 8 sections, **7,032 px** tall at 1440 and **12,297 px** at 320, with no “On this page” nav. Only two section ids exist; footer anchor links are the only deep links. Readers cannot jump to methods, counter-evidence, or notes. | Add a compact “On this page” nav (sticky on desktop, collapsible on mobile), ids on all 8 sections, `scroll-mt-24`. | `navigation-consistency`, `focus-not-obscured`, `content-priority` |
| **Privacy — hero + CJK display leading** | Partial | P1 | `src/app/privacy/page.tsx:115`; `src/app/globals.css:169-173` | At 320 px the Chinese H1 is 44.8 px with **42.56 px line-height (0.95)** over 3 lines; glyphs visibly collide/clip (`稿子是你的，处理方式要讲清楚。`). At 390 it is merely tight. The research H1 uses the same Latin leading. | Add `html[lang="zh-CN"] .display { line-height: 1.1; letter-spacing: -0.01em; }` (or `leading-[1.1]` on both H1s); keep the Latin display at 0.95. | `line-height`, `heading-line-balance` |
| **Privacy — section order** | Fail | P1 | `src/app/privacy/page.tsx:16-49` | 9 equal sections. Retention is #7, rights #8, controls #9, contact after all nine. The first section is a reassurance (“no account”) rather than the answer users came for (“what leaves my browser?”). No summary or TOC. | Add a 3-line at-a-glance box and a TOC; order: what leaves → what is local → retention → rights/controls → who/age/lawful basis → contact. | `content-priority`, `visual-hierarchy`, `navigation-consistency` |
| **Privacy — duplication** | Fail | P1 | `src/app/privacy/page.tsx:17,41,45,49`; providers `:21,29,41,45`; self-host `:29,33,37,41`; advisory `:33,45,49` | “No server-side script database” is stated four times; provider terms four times; self-host four times; the private advisory three times. Nine sections read as four repeated paragraphs, which makes the page feel evasive rather than careful. | Merge to ~6 sections with one canonical statement each. Keep “do not paste confidential material” once, near the transfer disclosure. | `whitespace-balance`, `content-priority`; Web Guidelines Content & Copy |
| **Privacy — retention accuracy** | Fail | P1 | `src/app/privacy/page.tsx:41` vs `src/lib/rate-limit.ts:55-62`, `src/lib/ai/mimo.ts:21-31` | “in-memory counters and the audio cache last until the instance restarts” is not accurate. Request counters reset hourly, word counts and the global budget daily; the audio cache is LRU-evicted at 24 MB. | Say: “counters reset hourly/daily or when the instance restarts; the audio cache is evicted by size or restart; browser audio is cached up to 24 h.” | Web Guidelines Content & Copy (accuracy); privacy retention clarity |
| **Privacy — localStorage completeness** | Partial | P2 | `src/app/privacy/page.tsx:17,49`; keys at `src/components/studio/studio-client.tsx:41,157,796`; `src/lib/i18n.tsx:16` | The page mentions the session (script/score/layers) but omits `spokely.lang.v1` and `spokely.onboarded.v1`. “Clear this session” removes only `spokely.session.v3`; language/onboarding preferences remain. | List the stored keys or say “plus UI preferences”; clarify that “Clear this session” clears the script/score, not all localStorage. | Web Guidelines Content Handling; truthfulness |
| **Privacy — rights / contact** | Fail | P0 | `src/app/privacy/page.tsx:33,45,49,52-53,125-129` | The only privacy channel is GitHub’s private security advisory. There is no email, no controller contact address, and no route for a user without a GitHub account. The CTA conflates “Security reports · privacy questions” with a security form. | Publish one private privacy contact (email alias or form) and a response path; keep the security advisory for security reports only. Link it from “Your rights” and the footer. | `consistent-help`; Web Guidelines Content & Copy / Navigation; rights must be actionable |
| **Privacy — provider policy links** | Fail | P1 | `src/app/privacy/page.tsx:21,29`; main has only 3 links | DeepSeek and Xiaomi MiMo are named, and “their own terms and privacy policies” is asserted, but neither provider is linked. Users cannot inspect the retention/training terms the page relies on. | Link both provider names to their current privacy/terms pages; verify URLs before publish. | `consistent-help`; Navigation — links use `<a>` |
| **Privacy — measure / body size** | Fail | P1 | `src/app/privacy/page.tsx:117,121` | At 1440 the body is 768 px wide at 14 px: **101–102 non-space characters per line**; at 200% reflow it is still 87. The right half of the page is empty. Long legal prose at this measure is hard to track and invites skimming. | `max-w-prose` (65ch) / 15–16 px body; use the freed space for a sticky TOC or summary. Keep the 1.8 line-height. | `line-length`, `line-height`, `readable-font-size` |
| **Privacy — CTA redundancy** | Partial | P2 | `src/app/privacy/page.tsx:111-113,132-134`; `src/components/site-header.tsx:65` | Three studio links on one page (header CTA, top “Back to the studio”, bottom “Open the studio”), while the privacy contact is a 13 px inline link. The visual primary action is “leave the page,” not “contact” or “delete.” | Remove the bottom studio CTA or make the bottom action “Contact privacy”; keep one primary per screen. | `primary-action` |
| **Cross-page — primary nav at 200% / mobile** | Fail | P1 | `src/components/site-header.tsx:24-39`; privacy only in footer `src/lib/copy.ts:44` | The nav is `hidden … lg:flex` with no menu button. At 390/320 and at 720 (200% of 1440) the header has no Research or Privacy link; users must scroll to the footer. A low-vision user who zooms loses primary navigation. | Add a menu button below `lg` or keep Research/Privacy links visible; ensure the menu is keyboard-operable and 44 px targets. | `persistent-nav`, `navigation-consistency`, `nav-state-active` |
| **Cross-page — current location + route focus** | Partial | P2 | `src/components/site-header.tsx:31-37` (no `aria-current`); click test: `document.activeElement === BODY` after `/` → `/research` | Research is not visually or semantically marked as current. Client-side navigation leaves focus on `<body>`, so screen readers are not told the page changed and keyboard users restart at the top. | Add `aria-current="page"` + accent/underline on the active nav item; on pathname change focus `main` or announce the title. | `nav-state-active`, `focus-on-route-change` |
| **Cross-page — type scale + small text** | Fail | P1 | `src/app/research/page.tsx:45,94,121,132,219`; h2 sizes `:67,85,114,159,178,190,208,232`; footer `src/components/site-footer.tsx:43` | **120 of 197 leaf text nodes on `/research` are <12 px; 38 are 9 px.** Research h2s alternate 30 px and 36 px; the page uses ~14 sizes (9, 10, 11, 11.5, 12, 12.5, 13, 14, 15, 23.2, 24, 30, 36, 86.4). This is the root cause of the citation and metadata unreadability. | Define a 5–6 step scale (e.g. 12/13/14/16/24/36/72); no content below 12 px, citations 13 px, body 15–16 px; make all same-level h2 36 px or 30 px. | `font-scale`, `readable-font-size`, `line-height` |
| **Cross-page — link affordance** | Partial | P1 | `src/app/research/page.tsx:14-21,101,125,219`; `src/app/privacy/page.tsx:127` | Link styles are inconsistent: source rows are muted with only a tiny arrow; internal anchors use the external up-right arrow; DOI links are underlined but 9 px; notes are bordered cards. Users cannot reliably tell what is clickable. | One inline-link style (underline + accent/ink), external icon only for external URLs, card links clearly bordered; minimum target 24 px. | Web Guidelines Hover/Interactive States; `touch-target-size`, `cursor-pointer` |
| **Cross-page — footer contrast / targets** | Partial | P2 | `src/components/site-footer.tsx:43,70-72` | Column headings are 10 px `text-paper/40` = **3.45:1**; copyright and “GROUNDED…” are 11 px at the same ratio. Footer links are 13 px / ~18 px high. | 12 px + `paper/60` (6.25:1) for headings/legal; 44 px mobile link rows; keep the dark footer and tagline. | `color-contrast`, `color-accessible-pairs`, `touch-target-size` |
| **Cross-page — language switch** | Partial | P2 | `src/components/site-header.tsx:55-58`; `src/lib/i18n.tsx:16,19-32`; `src/app/layout.tsx:72` | Toggle works, but the URL never changes, so Chinese cannot be linked or bookmarked. SSR is always English (`useState("en")`, hard-coded `<html lang="en">`), so a saved-ZH reader sees an English flash and a late CJK font swap. The aria-label is in the opposite language from the UI, and the button is 36 px. | Reflect language in the URL (`?lang=zh` or `/zh`), initialize from it, set `<html lang>` and copy server-side; label the action in the current UI language; 44 px target. | Web Guidelines Locale & i18n; `nav-state-active`, `touch-target-size` |
| **Cross-page — focus ring on dark** | Partial | P2 | `src/app/globals.css:51-54`; dark sections `src/app/research/page.tsx:109`, `src/components/site-footer.tsx:14` | The global focus outline is `accent-ink` (#a63a22); on `ink` (#191510) that is **2.81:1**, below the 3:1 non-text contrast needed for a focus indicator. | Use `outline-paper` or `outline-accent-soft` inside dark sections/footer. | `focus-appearance`, `focus-states`; WCAG 2.4.13/1.4.11 |
| **Chinese copy quality** | Partial | P2 | `src/app/privacy/page.tsx:67,71,87,91,94`; `src/lib/research-content.ts:244,380,422` | Translationese/awkward spots: “点某一行的播放时” → “点某一行播放时”; “在内存里记数” → “记录请求计数”; “保存到实例重启” (also inaccurate); “我们会在力所能及时转发请求” → “能转交的会转交”; “你的控制” → “你可以怎么做”; “技术反馈…更稳定” → “更强”; “临床结论” → “疗效结论”; “导出 JSON 里仍保留毫秒值” is false. | Copy-edit these strings; keep the terminology set (韵律谱/谱面/意群/调核/次峰/弱读/合读/连读/语调). | Web Guidelines Content & Copy; `locale` terminology consistency |
| **Truthfulness — version marker** | Partial | P2 | `src/lib/research-content.ts:40`; `package.json:3` | Page says “Research notes · v1.0” while the product is v0.1.2. A reader cannot tell whether v1.0 is the notes version or the app version. | Label both: “Research notes v1.0 · Product v0.1.2” or drop the version. | Web Guidelines Content & Copy (specific) |

### Severity summary

- **P0:** 1 — privacy contact/rights channel (`privacy/page.tsx:33,45,49,52-53,125-129`).
- **P1:** 15 — orphan evidence legend; evidence/citation affordances; counter-evidence contrast; evaluation status; reference link targets; research findability; CJK display leading; privacy order; privacy duplication; retention accuracy; provider links; privacy measure; mobile/200% nav; small-text scale; link affordance.
- **P2:** 11 — summary measure/citations; principles contrast; JSON/clinical caveat; localStorage completeness; privacy CTA; active nav/route focus; footer contrast; language switch; dark focus ring; Chinese copy; version marker.
- **Passes:** see below.

---

## Top 10 fixes, in order

1. **P0 — Make privacy actionable, not just disclosed.** Add one private contact (email alias or form) for privacy requests, keep the GitHub security advisory for security only, and link the DeepSeek and Xiaomi MiMo privacy/terms pages. `src/app/privacy/page.tsx:21,29,33,45,49,52-53,125-129`. Without this, the page names the rights but provides no usable route for a user without GitHub.
2. **P1 — Say plainly that no listener study has been run.** Add `Done / In progress / Planned` to the three gates and a sentence “No listener study has been run yet; the current evaluation is an invariant/plausibility check on six runs.” `src/lib/research-content.ts:208-214`, `README.md:161`, `docs/evaluation/annotation-eval.md:5-12`.
3. **P1 — Correct the two factual mismatches.** Replace “the JSON keeps the millisecond value” with the pause category (or add `pauseMs`), and correct “counters and audio cache last until the instance restarts” to the hourly/daily reset + LRU behavior. `src/lib/research-content.ts:187`; `src/app/privacy/page.tsx:41`; `src/lib/rate-limit.ts:55-62`; `src/lib/ai/mimo.ts:21-31`.
4. **P1 — Restructure privacy from 9 repeated sections to ~6 scannable ones.** Add an at-a-glance box + TOC; order leaves → local storage → retention → rights/controls → who/age/lawful basis → contact; merge the duplicated “no DB / provider terms / self-host / advisory” statements. `src/app/privacy/page.tsx:16-49`.
5. **P1 — Fix Chinese display leading.** `html[lang="zh-CN"] .display { line-height: 1.1; letter-spacing: -0.01em; }` (or `leading-[1.1]` on both H1s). At 320 px the privacy H1 currently collides across three lines. `src/app/globals.css:169-173`; `src/app/privacy/page.tsx:115`; `src/app/research/page.tsx:41`.
6. **P1 — Rebuild the citation affordance system.** Make citation titles/authors the links (or add descriptive `aria-label`s), show a readable DOI string, split multi-source rows into one link per work, link the four books, give each reference an `id`, and make targets ≥24 px (44 px mobile). `src/app/research/page.tsx:212-225`; `src/lib/research-content.ts:59-116,146-147,153-154,435-464`.
7. **P1 — Remove or ground the B/C/D legend.** It has no referents on `/research`; remove it there or badge every evidence card and define B/C/D consistently with `src/lib/copy.ts:282-283`. `src/app/research/page.tsx:45-48`.
8. **P1 — Raise the counter-evidence floor.** Source rows at 3.95:1 and 10 px, limits at 3.42:1 and 9/11 px, are the least readable text on the page. Use 13–14 px and `paper/70+`; keep the dark panel. `src/app/research/page.tsx:125,132-135`.
9. **P1 — Constrain the desktop measure and the type scale.** Privacy is 101–102 chars/line at 14 px; research summary is 87; limits are 99. Use `max-w-prose` (65ch), 15–16 px body, and a 5–6-step scale with no content below 12 px. `src/app/privacy/page.tsx:117,121`; `src/app/research/page.tsx:69-75,212-225`.
10. **P1 — Keep navigation at 200% zoom and on mobile.** Add a menu button below `lg` (or keep Research/Privacy visible), mark the current page with `aria-current`, and focus `main` on route change. At 720/390/320 the header nav is `display:none`. `src/components/site-header.tsx:24-39`; measured 720 viewport.

---

## Do not change

- **The honest counter-evidence section.** Keep it, including “we cannot promise that providers do not retain or train,” “native-like is a style target, not a promise,” “no accent score,” and the synthetic General American voice disclosure. Raise contrast, not the volume.
- **The “no rewrite / no accent erasure” stance and the self-host alternative.** These are the ethical core of the product and are repeated at the right level of specificity.
- **The visible source rows.** All **13/13** source rows have text; no empty citation rows were found. The fix is size, contrast, and destination, not removal.
- **The 28-item reference list and the 176/40/5 stats.** Every named source in the page copy appears in the list; the 40 audit items and 5 counter-cards match the repo. Keep the selected-list framing.
- **The shared header/footer and the paper/ink editorial system.** They are consistent across both pages; the dark counter/footer sections give the research page its rhythm.
- **The 320 px reflow.** No horizontal overflow at 320/390/720/1440; the reference grid collapses cleanly and the stats pills wrap. Do not add fixed widths.
- **The committed skip link + `main id` (56cf886).** Verified: Tab reveals “Skip to content”; Enter focuses `main#main-content`. Keep it, and add `scroll-mt-24` to `#principles`/`#references` so the sticky header does not cover the anchor target (measured 63.5/64.2 px vs 69 px header).
- **Reduced motion, icon hiding, and light-surface focus.** `prefers-reduced-motion` is honored; 40/40 main SVGs are `aria-hidden`; the 2 px accent-ink focus ring is visible on paper. Only the dark-surface ring needs a variant.
- **The Chinese terminology set.** 韵律谱 / 谱面 / 意群 / 调核 / 次峰 / 弱读 / 合读 / 连读 / 语调 is consistent and worth protecting during copy edits.
- **The caveat’s intent.** “This page is a design rationale, not a [clinical] claim” is the right disclaimer; change “clinical” to “efficacy,” do not remove it.

---

## Passes / not applicable

| Check | Result | Evidence |
|---|---|---|
| Skip link + main landmark | **Pass** (56cf886) | `src/components/skip-link.tsx:8`; `src/app/layout.tsx:77`; Tab + Enter focuses `main#main-content` (`src/app/research/page.tsx:32`, `src/app/privacy/page.tsx:110`). |
| Heading hierarchy | **Pass** | One h1 per page; h2 sections; h3 cards; no skipped levels. Same-level *sizes* are inconsistent (P2 above), but semantics are correct. |
| Horizontal reflow | **Pass** | `scrollWidth === clientWidth` at 320/390/720/1440 on both pages; no clipped long words. |
| Tables on mobile | **N/A / pass** | No `<table>` elements on either page. The references 2-column grid becomes one column below 640 px; stats wrap. If retention becomes a table, add `<caption>` and row headers. |
| Citation rows non-empty | **Pass** | 13 source rows on `/research`, all with visible text; 28 reference entries, none blank. |
| Every named source in the list | **Pass** | Summary/counter/limits names (Ngo & Chen, Jenkins, Munro & Derwing, Fischer, Pataca, Maindidze & Randall, Quamer, Wang & Sun, Thomson & Derwing, Levis, Michel, Greene & Hopkins) all appear in `REFERENCES`. |
| Icons / images | **Pass** | 40/40 main SVGs `aria-hidden`; no content images or empty `alt`; Lucide icons are decorative. |
| Reduced motion | **Pass** | `globals.css` reduced-motion block disables animation/transition; skip-link transition also collapses. |
| 200% reflow content | **Pass (content)** | 720 px viewport: no horizontal scroll, no clipped text; privacy measure remains 87 chars (P1 above). |
| Headers/footers consistent | **Pass** | Both pages use `SiteHeader`/`SiteFooter`; same nav, CTA, footer columns. The *state* and *mobile visibility* are the issues, not the component split. |
| Language switch function | **Pass (mechanics)** | Toggle changes `html lang` to `zh-CN`, H1 to Chinese, stores `spokely.lang.v1`; URL/SSR/a11y label issues remain (P2 above). |

---

## Evidence

### Key screenshots

- [Research, EN, 1440 full page](screenshots-content/research-en-1440.png)
- [Research, EN, counter-evidence close-up](screenshots-content/research-en-counter-1440.png) — source rows and limits nearly disappear.
- [Research, EN, references close-up](screenshots-content/research-en-references-1440.png) — 9 px “doi” links.
- [Research, EN, references at 390](screenshots-content/research-en-references-390.png) — 16×12 px DOI targets.
- [Research, ZH, 320 full page](screenshots-content/research-zh-320.png)
- [Privacy, EN, 1440 full page](screenshots-content/privacy-en-1440.png) — 101-char measure and empty right column.
- [Privacy, ZH, 320 hero](screenshots-content/privacy-zh-320-hero.png) — H1 glyph collision.
- [Privacy, EN, 720 top](screenshots-content/privacy-en-720-top.png) — 200% reflow with no primary nav.
- [Research anchor `#references` at 390](screenshots-content/research-anchor-references-390.png) — eyebrow covered by sticky header.
- [Skip link focused](screenshots-content/research-skip-link-1440.png)
- [Privacy ZH contact at 390](screenshots-content/privacy-zh-390-contact.png) — contact is a 13 px inline link at the end.

### Measurements

| Measure | Value | Where |
|---|---:|---|
| Privacy body measure at 1440 | 101–102 non-space chars/line; 768 px at 14 px | `src/app/privacy/page.tsx:117,121` |
| Privacy measure at 200% reflow | 87 chars/line at 720 px | same |
| Research summary measure | 87 chars/line at 1440 | `src/app/research/page.tsx:69-75` |
| Research “two limits” measure | 99 chars/line at 11 px | `src/app/research/page.tsx:132-135` |
| Mobile measures | 30–56 chars/line at 320/390 | EN/ZH captures |
| Leaf text <12 px on `/research` | 120 / 197; 38 at 9 px | computed at 1440 |
| Main links <44 px high | 40 / 45; DOI 16.2×12 px; source 15 px | computed at 1440/390/320 |
| DOI links | 24, all named “doi” | `src/app/research/page.tsx:219` |
| Privacy main links | 3 total (back, advisory, studio) | `src/app/privacy/page.tsx:111,127,132` |
| Counter source contrast | 3.95:1 (10 px) | `src/app/research/page.tsx:125` |
| Two-limits label contrast | 3.42:1 (9 px) | `src/app/research/page.tsx:132` |
| Footer heading/legal contrast | 3.45:1 (10/11 px) | `src/components/site-footer.tsx:43,70-72` |
| Dark focus ring | 2.81:1 | `src/app/globals.css:51-54` |
| Header height / anchor content top | 69 px / 63.5–64.2 px at 390 | measured |
| Page heights | research 7,032 px (1440), 12,297 px (320); privacy 2,717 px (1440), 3,499 px (320) | full-page captures |
| Privacy sections | 9 | `src/app/privacy/page.tsx:14-51` |

### Skill rules applied

- **Web Interface Guidelines:** skip link, heading hierarchy, semantic links/buttons, focus-visible, no `outline-none`, image/icon alternatives, touch targets, locale/deep-linking, typography (curly quotes, ellipsis, `text-wrap`), content accuracy, link affordance.
- **ui-ux-pro-max:** `line-height`, `line-length`, `line-length-control`, `readable-font-size`, `font-scale`, `contrast-readability`, `color-accessible-pairs`, `focus-not-obscured`, `focus-appearance`, `touch-target-size`, `skip-links`, `nav-state-active`, `navigation-consistency`, `persistent-nav`, `focus-on-route-change`, `content-priority`, `visual-hierarchy`, `primary-action`, `whitespace-balance`, `heading-line-balance`, `long-token-wrapping`, `horizontal-scroll`, `number-tabular`, `reduced-motion`.

---

*No application code, commit, or deployment was changed by this audit. Screenshots and this report are the only deliverables.*
