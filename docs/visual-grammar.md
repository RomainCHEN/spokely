# Visual grammar of the score

This is the reference for what the score page draws, why, and which rules every change must keep. The rules are checked by `tests/visual-grammar.test.ts` (reads `src/app/globals.css` with PostCSS, so the stylesheet is the single source of truth) and `tests/e2e/visual-grammar.spec.ts` (computed styles in the browser). The cue logic lives in `src/lib/score/cues.ts`; `score-view.tsx`, the legend, and the tests all read it.

Evidence grades follow `research/02` section 4.6 and 8.1: A strong, B controlled study, C theory or small study, D design hypothesis or untested. Nothing here is a validated standard. Where the research gives a number, it is a starting hypothesis and is labelled so.

## Scenes

| Scene | What it is | Paper |
|---|---|---|
| light | The studio page. | `--color-paper-raise` `#faf6ee` (card), `--color-paper` `#f4ede0` (page) |
| dark | The rehearsal stage (`.teleprompter`). The site has no other dark theme (`color-scheme: light`). | `#0f0d0a` |
| print | `@media print`. Controls are hidden (`.no-print`). | white (`.print-sheet`) |

Tokens are `--score-*` on `.score`. `.teleprompter .score` and `@media print .score` override them. A new token needs a value in all three scenes.

## Layers

Layers are switches in the studio toolbar. The rehearsal stage uses its own set (`cues` toggles weak, chunks, links, tones together).

| Layer | Default (Clear, Executive) | Default (Natural, Story) | Draws |
|---|---|---|---|
| structure | on, no switch | on, no switch | line per thought group, paragraph rule |
| `pauses` | on | on | spacing after a line |
| `focus` | on | on | nucleus, contrast word, anchor, stressed syllable |
| `tones` | on | on | tone contour under the nucleus |
| `links` | on (owner's choice) | on | link arcs |
| `weak` | off | on | weak forms |
| `chunks` | off | on | join ties |

The low-confidence `?` is drawn in every layer setting. With every layer off, no other cue is drawn.

## Dimensions

A word carries a dimension when the page draws that dimension on it. Tone contour is part of focus. Line breaks, pause spacing, and the line-end marks `?` and `!` belong to the line.

| Dimension | Encoding (CSS) | Non-color channel | Layer | Evidence |
|---|---|---|---|---|
| Grouping and line break | One `.score-line` block per thought group. `.score-line-text`: `padding-left: 1.05em; text-indent: -1.05em` (hanging indent). The last run of a line is `white-space: nowrap`. Paragraphs: `.score-para + .score-para` has `margin-top: 2.4rem`, `padding-top: 2rem`, `border-top: 1px dashed`. With play buttons, `.score--gutter` adds a 1 px rule per group (not printed). | position | structure | D for learning effect (`research/02` 2.5, no controlled test of line breaks). Annotators agree on boundaries within one level 92% of the time (`research/01` 4.3). |
| Pause spacing | `margin-bottom` after the line: micro `0.42em`, breath `0.95em`, beat `1.55em`, none `0`. Lines are `0.32em` apart. The stage uses the same values. | position | `pauses` | C (Renckens 2021: spacing read as pause; deaf readers, no control). `research/01` design hint 7. |
| Nucleus | `.score-token[data-stress="2"]`: `font-weight: 660`, color `--score-ink`. With `tones` off, `text-decoration: underline` in `--score-accent`, `0.075em` thick, `0.19em` offset. With `tones` on, the contour replaces the underline. | weight, line | `focus` | C for the encoding (Renckens 2021: weight, width, and spacing are among the more reliable cues). Nucleus placement is theory (`research/01` 4.2). |
| Contrast word | Same weight as the nucleus (`data-stress="2"`), no underline, no contour. At most one secondary bold word per line, shared with the anchor. | weight | `focus` | D |
| Anchor | `font-weight: 600`, color `--score-ink`. Hollow dot `::after`: `0.27em` wide, `1.4px` border `--score-ink-soft` (stage: `--score-muted`), `opacity: 0.72`, `bottom: -0.36em`. Never on the nucleus. | shape, weight | `focus` | D (`expert-prosody-review` (a): one extra prominence is defensible, needs testing) |
| Weak form | `.score-token[data-stress="0"]`: `font-size: 0.86em; font-weight: 390; color: --score-muted`. Normal words are `font-weight: 440`, color `--score-ink-soft`. No opacity in any scene. | size, weight | `weak` | D (`research/02` 8.1: untested; `research/01` 4.3: over-greying can hurt clarity) |
| Link | `.score-link`: arc under the junction, `1.5em x 0.62em`, stroke `1.5`, color `--score-link`. Solid for liaison, glide, linking r. Dashed for elision and assimilation. Two bars for merged (gemination). A dot for coalescence. The last two use `--score-warn`. The kind name is in `title` and `aria-label`. | shape | `links` | D (`research/01` 4.3: most links are optional or dialect-specific; research advises off by default; the owner keeps it on) |
| Join | `.score-join-mark` tie before the joined word, `0.4em x 0.28em`, color `--score-link`; the space is removed (`.score-token--joined`: `margin-left: -0.035em`). | shape | `chunks` | D (`expert-prosody-review` (c): defensible as a unit mark, not as a respelling) |
| Tone contour | `.score-contour` under the nucleus: `bottom: -0.4em`, `height: 0.46em`, stroke `2.1`, five fixed shapes (`TONE_PATHS`). Colors on paper: fall `--color-accent-ink`, rise `--color-moss`, fall-rise `--color-ochre`, rise-fall `--color-sky`, level `--score-muted`. The stage has its own lighter set. | shape | `tones` | C (`research/01` 4.3 row 6: five classes are teachable, their meaning is contested). Contour under the nucleus is kept over a line-end arrow (`expert-prosody-review` (b)). |
| Stressed syllable | `.score-peak`: background `linear-gradient(180deg, transparent 56%, accent 24% over transparent)`; `print-color-adjust: exact` in print. | luminance step, position | `focus` | D (`research/01` 4.3 row 3: syllable-level stress is error-prone) |
| Low confidence | `.score-uncertain` after the last word: a raised glyph `?` in `--score-warn`, mono `0.62em`, weight 700, `vertical-align: 0.72em`, no ring (a circled glyph reads as a help button, and the mark is not clickable). `role="img"` with `aria-label` (`score.uncertain`) and `title`. Shown when `confidence < 0.55`. Printed. | glyph | none (always) | Design principle (`research/01` 5.1 and design hint 8: show the engine's doubt). |
| Withheld clip | The same raised glyph with `!` (`score-unavailable`). `role="img"` with `aria-label` (`score.unavailableLine`). Marks a line whose reference audio failed verification during playback. `no-print`: it describes playback, not the reading. | glyph | none (playback state) | Product state, not a research claim. |
| Current line | `.score-line--current`: the line the voice is speaking inside the block that plays (`.score-line--block-active`, which keeps its `7%` accent tint). Tint `16%` accent with a `0.25rem` ring of the same tint; with play buttons (`.score--gutter`) the line's rule is `3px` in `--score-ink` instead of `1px`. `aria-current="true"` on that line's list item only. Eases in over `140ms`; the global reduced-motion rule shortens every transition to `0.001ms`. Not printed. The line is estimated from the clip (`src/lib/score/line-timing.ts`), so it is an estimate: against Groq word times on 31 real clips the right line is shown for 92% of the audio time, and 90% of line starts are within 0.6 s. | rule weight, luminance step | none (playback state) | Product state, not a research claim. |

## Rules

Each rule has a check. `unit` is `tests/visual-grammar.test.ts`, `e2e` is `tests/e2e/visual-grammar.spec.ts`.

| ID | Rule | Check |
|---|---|---|
| R1 | No information in hue alone. Every dimension has a non-color channel (table above). The five tone contours have five different shapes. The stressed-syllable tint differs from paper by at least 1.2:1 in luminance and is printed. | unit |
| R2 | Every cue survives greyscale print. Text is at least 4.5:1 and non-text marks at least 3:1 on white. The one background cue, the stressed-syllable tint, has `print-color-adjust: exact`. | unit |
| R3 | Weak-form text is at least 4.5:1 against its paper in light (both papers), dark, and print. A weak form is at most `0.9em` and lighter than a normal word. No opacity on tokens in any scene. | unit, e2e (light and dark, computed) |
| R4 | Normal and stressed text is at least 4.5:1. Non-text marks (underline, anchor ring at its opacity, links, contours) are at least 3:1. `?` and `!` glyphs are at least 4.5:1. | unit, e2e (`?` on the stage) |
| R5 | Negation, modals, numbers, acronyms, and names are never drawn weak, whatever the model or `isWeakable` says. `neverWeak` in `cues.ts` filters them: modals (will, would, shall, should, can, could, may, might, must, `'ll`, `'d`), negation (not, no, never, nor, without, none, nothing, nobody, nowhere, neither, cannot, any `n't`), any token with a digit, all-caps tokens of two or more letters, and capitalised words that do not start a sentence. | unit |
| R6 | At most one nucleus, one contour, and one anchor per line. The anchor is never the nucleus. At most two bold words per line. | unit (DEMO_SCORE and the captured samples, default and flow layers) |
| R7 | At most two dimensions per word. A word that would carry more keeps the first two in this order: focus, anchor, link, weak, join, peak. The dropped marks are not drawn and do not change spacing. | unit |
| R8 | With every layer off, no cue is drawn except the low-confidence mark. Defaults stay: focus, links, tones, pauses on; weak, chunks off in Clear. | unit |
| R9 | Low confidence is shown, not hidden: drawn in every layer setting, named for assistive technology, listed in the legend, printed. | unit, e2e (print emulation) |
| R10 | The legend has one entry for every dimension. Swatches use the page's own classes; the pause entry draws the three spacing steps. The onboarding text and the printed key name only marks that exist. The printed key lists exactly the marks the active layers draw. Both languages. The zh UI calls the output 标注稿 and the marks 标注. | unit, e2e (legend entry) |
| R11 | The current-line cue is a playback state, not a mark of the reading. Rule at least three times the ordinary gutter rule, at least 3:1 against both papers, no opacity, no animation under reduced motion, nothing in print. At most one line carries it, and only inside a block that plays. | unit, e2e (cue moves through a paragraph and holds on pause; reduced motion) |

## Dimension counting

| Dimension | Counts as one | Parts that do not add a dimension |
|---|---|---|
| focus | bold weight, with the underline or tone contour | contour |
| anchor | bold weight 600 with the hollow dot | the dot |
| link | the arc leaving the word | its dash or marks |
| weak | smaller size and lighter weight | color |
| join | the tie before the word | the removed space |
| peak | the tinted syllable | |

Priority when a word would exceed two: focus, anchor, link, weak, join, peak. A word is either focus, anchor, or weak, so the cap only ever removes join or peak, or a join together with a peak.

## Density

Cues per 100 words (CPW) counts every drawn mark once: each bold word, tone contour, anchor dot, weak form, link arc, join tie, tinted syllable, and `?`. Line breaks and pause spacing are structure and are not counted. Words are tokens that contain a letter or a digit.

Research gives at most 8 CPW (B1 to B2) and at most 12 CPW (C1 and above) as starting hypotheses, not evidence (`research/02` 5.1). The shipped layers are far above both. One nucleus on a line of about six words is already 17 CPW, so the hypotheses cannot hold with one nucleus per thought group. The numbers below are reported, not targets. The tests keep a ceiling (80 default, 130 flow) so density cannot grow unnoticed.

Measured on `DEMO_SCORE` and the 11 captured model paragraphs in `tests/fixtures/score-samples.json` (2026-12-02):

| Sample | Words | Words per line | CPW default | CPW flow | Words per link |
|---|---|---|---|---|---|
| DEMO_SCORE | 37 | 6.2 | 64.9 | 113.5 | 7.4 |
| demo | 37 | 6.2 | 75.7 | 124.3 | 6.2 |
| launch | 55 | 6.1 | 72.7 | 107.3 | 9.2 |
| talk | 112 | 5.6 | 67.9 | 99.1 | 16.0 |
| interview | 102 | 5.4 | 75.5 | 112.7 | 8.5 |

Default layers are Clear. Flow layers are Natural and Story. `research/02` design hint 5 suggests at most one link arc per eight words; DEMO_SCORE, demo, and interview are denser.

## Contrast reference

Measured from the stylesheet tokens (ratio against paper).

| Mark | light on `#faf6ee` | light on `#f4ede0` | dark `#0f0d0a` | print white |
|---|---|---|---|---|
| weak form | 6.88 | 6.37 | 9.63 | 7.46 |
| normal word | 7.82 | 7.24 | 13.12 | 15.91 |
| stressed word | 16.85 | 15.60 | 17.13 | 18.88 |
| `?` and `!` glyph | 5.35 | 4.96 | 12.30 | 5.77 |
| link arc | 7.16 | 6.62 | 9.13 | 7.71 |
| nucleus underline | 4.03 | 3.73 | 6.84 | 6.40 |
| anchor ring (at 0.72) | 3.83 | 3.68 | 7.14 | 6.29 |
| contour fall | 5.99 | 5.55 | 6.84 | 6.46 |
| contour rise | 7.16 | 6.62 | 13.07 | 7.71 |
| contour fall-rise | 5.35 | 4.96 | 12.30 | 5.77 |
| contour rise-fall | 6.35 | 5.88 | 11.63 | 6.84 |
| contour level | 6.88 | 6.37 | 13.12 | 7.46 |

In light, the weak-form color is 1.14:1 against the normal-word color. Size and weight carry the cue, so the text says "small, light", not "gray".

## Changing the grammar

1. Change the value in `globals.css` or `cues.ts`. Do not copy a value into a test.
2. A new dimension needs an entry in `DIMENSIONS`, a legend cell, a `printKey` entry, copy in both languages, a row in the tables above, and a case in `tests/visual-grammar.test.ts`.
3. A new color token needs a value in light, dark, and print, and passes R2 to R4.
4. Run `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm e2e --workers=2`.
