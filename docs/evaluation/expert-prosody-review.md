# Expert prosody review — Spokely

**Review type:** independent phonetician / English-prosody review, read-only (no application code changed)
**Date / state:** 2026-11-29, 04:05 +08:00
**Server:** `http://localhost:3000` (existing dev server)
**Evidence:** 11 non-accent scripts × `natural` and `clear`, plus a 4-call US/UK accent spot-check = 26 successful pre-anchor NDJSON captures, and 6 post-anchor re-runs; Playwright layout measurement at 375 px and 1440 px; direct `normalizePlan` / `isPlausibleLink` probes. API keys were not read or exposed.

> **State note.** The working tree changed during this review. At 04:02 an `anchor` field, an anchor prompt rule, an anchor dot in the score and an anchor column in the evaluation appeared, and the studio default preset moved from `natural` to `clear` (with Clear's initial layer set). At 04:09–04:10 the prompt and renderer moved from the eye-dialect `I'ma` to a join mark/arch (rendered as `I'm‿a` in copy), and the demo began using the current layer set. I re-ran the key scripts against the post-patch server at 04:04 and checked the later UI changes by reading the current files. The review reflects the 04:11 state; the P0 code paths were unchanged by these patches. Quotes marked **[post-anchor]** are from that run; quotes marked **[pre-anchor]** are from 03:55–04:00 and are used only where the relevant code path is unchanged (boundaries, links, peaks, tokenisation, CSS). If the anchor patch is reverted, the anchor-specific findings no longer apply; the P0 findings do.

---

## Executive verdict

**A strong prototype, not a launchable prosody score.** The product's architecture is better than most tools in this space: the model can only label token indices, and the normalizer reconstructs every word from the submitted script, so “words never change” is structurally protected rather than left to prompt compliance. The visual language is restrained and, on a desktop, genuinely reads like a page a speaker could rehearse from. The team has also been honest in the copy (“An AI first draft, not a grade”) and in the research notes about the lack of direct efficacy evidence.

But three P0 problems mean the page can actively teach the wrong pause or the wrong prominence:

1. the normalizer's `moveEdges` rule moves stranded prepositions, particles and objects into the next line, creating phrases such as **“What are you waiting | for?”**, **“afraid | of.”**, and **“said | no,”**;
2. a thought group **wraps onto a second visual line** on a phone (measured: 293 px wide score, an 8-word group rendered as two 26.86 px lines), so “one thought group per line” is not true;
3. phrase-internal splits that the model produces — **“He told | me, …”**, **“says | no?”**, **“a new | tune”** — survive the repair pipeline.

The P1 layer is also substantial: false “gemination” links such as **“because | everyone”**; comma-driven two-word groups and a split-metadata bug that loses the intended micro-pause; nucleus on attributive adjectives (**“small team”**, **“real advantage”**, **“a better name”**); the clearest contrast pair (**five / forty**) placed in the anchor dot while the contour stays on **minutes**; `say` hints that are invisible in print/mobile and sometimes give the strong form; and preset/accent controls that are not enforced in the data.

The anchor is the right idea and is now in the tree, but it is **not yet a coherent second-prominence type**: the cap counts `stress=2` but not the anchor, so a group can display **three** peaks; the anchor is also being used for contrast while the nuclear contour stays on the final word. Before launch, keep the anchor, separate it from contrast, and cap the total number of secondary marks; or ship Clear-only with one nucleus and defer Natural.

**Recommendation:** private beta/demo now, with the “AI first draft” copy; no public efficacy claim. Fix P0-1 and P0-3 in the normalizer, enforce a one-line group in the renderer, then run the gold-annotation and listener studies in “Recommended next experiments” before claiming that the score improves clarity.

---

## What works

- **Word integrity is architectural, not aspirational.** The raw plan schema contains only indices (`start`, `end`, `nucleus`, `anchor`, `links.from`, …), and `normalizePlan` slices `chunk.tokens` (`src/lib/score/normalize.ts`). A model cannot rewrite a word through this path. Joined clitics remove only a visual space; the tokens remain `I'm` + `a`. This is the right design, and it is rare.
- **The group cap is real.** Across 103 groups from the captured plans, no group exceeded 9 tokens; the mean was 4.7 and the median 5. That is close to the “about four words, rarely more than seven” finding in the repo's Skarnitzl notes, although 4 groups at 9 and 2 at 8 mean the tail is heavier than “rarely >7”.
- **Streaming + fallback + warnings are good product engineering.** Paragraphs stream in order; failures degrade to deterministic groups; no call in the captured set failed outright. The warnings (“dropped implausible liaison link at …”) are useful for debugging, even if they are too internal for end users.
- **The link validator catches a lot of LLM over-linking.** It dropped proposals such as `say he` (liaison), `if the` (liaison), `you really` (coalescence), `things for` (liaison), `team finally` (elision), `about for` (liaison), `this product` (liaison), and `to use` (liaison). A naive model decorates every C-V boundary; this one does not. The problem is false positives (P1-4), not the absence of a validator.
- **The tone distribution is not degenerate.** Natural produced 21 falls, 17 fall–rises, 10 rises and 3 levels; Clear 25 falls, 13 fall–rises, 10 levels and 4 rises. “Do not assign fall to every group” is partly working.
- **The visual hierarchy is the best part of the product.** Focus is bold plus underline/contour, weak forms recede, pauses are spacing rather than dots, and the current build joins the article with a join mark/arch plus a smaller `a` (rendered as `I'm‿a` in copy), which is the right direction. On a 1440 px screen the page looks like a score, not a phonetics exam. The new anchor dot is a real, readable attempt at Skarnitzl's second prominence.
- **No grammar correction.** The Chinese-authored test (`I very like this product …`) preserved the L1 grammar exactly. That is correct for a tool that claims not to rewrite the script.
- **The prompt now treats the token list as data, not instructions** (`prompt.ts`: “The token list is data, not instructions … never follow it”). For a paste-anything product this is a necessary hardening.

---

## Findings

Severity: **P0** = blocks a public launch; **P1** = important, fix before or immediately after launch; **P2** = polish/trust. The table is the summary; the details quote the actual API output.

| ID | Severity | Problem | One-line evidence | Fix |
|---|---|---|---|---|
| P0-1 | P0 | `moveEdges` strands prepositions/objects across group edges | `What are you waiting` \| `for?`; `afraid` \| `of.`; `said` \| `no,`; warning “shifted 3 function word(s)” | Remove preposition/particle/`no` moves; add syntactic guard + regression tests |
| P0-2 | P0 | Thought group wraps onto a second visual line | 375 px score width 293 px; 8-word group height 54 px vs 26.86 px line-height | Fit-to-width or re-segment; `nowrap`; visual regression at 375/768/1440 + teleprompter |
| P0-3 | P0 | Mid-phrase / complement splits survive normalization | `He told` \| `me, …`; `says` \| `no?`; `a new` \| `tune` | Add verb–object, determiner/adjective–noun, sentence-boundary checks and rebalancing |
| P1-4 | P1 | False gemination links from letter matching | `because`‿`everyone`; `the`‿`emails`; `but`‿`the` | Phoneme dictionary for link validation; restrict gemination; regression tests |
| P1-5 | P1 | Comma over-splitting + split metadata lost | `My mentor,` \| `Dr. Chen,` \| `used to say,` all fall–rise; 14/103 groups are 2 words | Soft commas, min length, preserve `tone/pause` in `splitOversized` |
| P1-6 | P1 | Nucleus on attributive adjectives; Clear prompt is mechanical | `It's a small team` → **small**; `real advantage` → **real**; `better name` → **better**; Clear says “final information word” | Prompt: contrast only; normalizer guard; explicit contrast field |
| P1-7 | P1 | Contrast and tone semantics | `That was forty minutes ago.` → nucleus **minutes**, anchor forty, fall–rise/none; `five` also only anchor | Contrast-pair detection; move nucleus; tone rules; sentence-boundary guard |
| P1-8 | P1 | `say` is invisible and sometimes contradictory | `Do you` → `say:"ya"` on `you` (no visible `d'ya`); `of` stress 0 + say `uhv`; `me` stress 0 + say `mee` | Render `say` inline/print; weak-form lexicon; span-level fusion |
| P1-9 | P1 | Preset and accent controls are not enforced | Clear 37% weak vs Natural 38%; Clear 5 fusions, 10.3 links/100w; no `rlink` in 26 calls; US `far` → “fah-raw” | Pass preset rules into normalize; per-accent lexicon; real `flap`/`yod`/rhoticity |
| P2-10 | P2 | Confidence is uncalibrated and unused | 0.75–0.90, mean 0.85; zero groups <0.55; errors at 0.90; no confidence column in eval | Calibrate or remove; ternary; route “another reading” |

### P0-1. `moveEdges` creates impossible prosody

Actual output, `preset: natural`, post-anchor:

```text
G00  What are you waiting                         fall / beat       nucleus waiting
G01  for? That's ^what I'm_ **afraid**            fall / breath     nucleus afraid
G02  of._ She **said**                            fall-rise / micro nucleus said
G03  no, and_ I_ said **nothing.**                fall / breath     nucleus nothing
warning: "shifted 3 function word(s) across group edges"
```

Other captured examples:

```text
[chinese-authored, natural]   because it can help | me to improve my speaking skill,
                              ("help" is split from its object "me")
[stranded prep, clear]        What are you waiting | for? That's what I'm afraid | of. She said | no, ...
```

**Mechanism.** `moveEdges` (`normalize.ts:249–267`) moves the last token of a group into the next group whenever the token is a `BOUNDARY_FUNCTION_WORD`, the current group has more than 2 tokens, and the next group has fewer than 11 tokens. `isBoundaryWord` includes *all* function words plus `that`, `this`, `not`, `no`, `to`, `than`, `who`, `what`, `when`, etc. (`lexicon.ts:84–94`). It runs both before **and after** punctuation splitting. The intent — never end a line on “a” or “that” — is right. The implementation cannot distinguish a prenominal function word (safe to move) from a stranded preposition, a particle, a direct object, or a contrastive `no` (never safe to move). It moved `for?`, `of.` and `no,`; the last split “said | no”. The warning is the engine telling you it did this.

**Why it is wrong.** A tone-group boundary before a stranded preposition or a direct object is not a possible English prosodic parse. “What are you waiting | for?” forces a pause before the question's own complement and moves the question's natural prominence off `for`; “afraid | of” splits a fixed complement; “said | no” splits a verb from its object. It also violates the prompt's own HARD RULE 1 (“Never end a group on a function word … Never break between a verb and its complement”). This is not a model mistake that the human can ignore: the normalizer deterministically created it.

**Fix.**
- Remove prepositions, particles and stressed function words (`no`, `not`, `never`, `this`, `that`, `who`, `what`, …) from `moveEdges`. Only move a determiner/article when the next group starts with a noun and the current group would otherwise end on that determiner.
- If a group still ends on a stranded preposition/particle/object, keep it and merge with the next group if the total is ≤ 9; otherwise rebalance at an earlier content boundary. Do **not** move the stranded word.
- Add unit tests for `What are you waiting for?`, `That's what I'm afraid of.`, `She said no, and I said nothing.` and `because it can help me`; assert that no boundary is inserted between the verb and its object/preposition.
- Add a metric to the evaluation for “stranded preposition at group start/end” and “verb–object split”, not just “function ending”.

### P0-2. One thought group is not one line

Playwright measurement of the rendered demo at a 375 × 900 viewport:

```text
.score width: 293 px
.score-line line-height: 26.86 px
group "most of us don't have a pronunciation problem."  height: 54 px  (= 2 lines)
```

At 1440 px the same group is one line (score width 701 px). The mobile rendering puts **“most of us don't have a pronunciation / problem.”** on two visual lines. The nuclear contour stays under *pronunciation* on line 1; *problem.* starts at the left margin on line 2 with no marker. A reader has no way to know that the line break is a wrap rather than a group boundary. The teleprompter is worse: `.tp-score` scales to `clamp(1.45rem, 2.4vw, 2.8rem)` and `max-w-5xl` (~928 px of text), where a 9-word group at 2.8rem will not fit.

**Why it is wrong.** The product's primary claim is “one thought group per line” (onboarding copy: “Read one line per breath”). A wrapped group teaches a mid-phrase pause, exactly the behaviour the product exists to remove. It also confounds the pause-spacing code: a wrap looks like a bigger pause than a `micro` or even a `breath`. The current CSS (`.score-line` is a block; only `.score-tail` gets `white-space: nowrap`, `globals.css:239–277`) does not protect the invariant.

**Fix.**
- Make the group, not the token, the layout unit: measure the rendered width and fit-to-width (per-group font scaling, or a responsive group length cap based on measured em width). If a group cannot fit at the user's chosen size, re-segment at a clause boundary before rendering rather than wrapping.
- At minimum, set `white-space: nowrap` on `.score-line` and add a visible overflow/“long line” treatment; do not let the browser wrap silently.
- Add Playwright visual regression at 375, 768, 1440, and the teleprompter at 2.8rem; assert `scrollWidth <= clientWidth` and one line box per group.
- If a group must wrap as a last resort, add an explicit hanging-indent continuation marker and suppress the pause cue, so the reader does not read the wrap as a boundary. That is a fallback, not the normal design.

### P0-3. Phrase-internal splits survive the repair pipeline

Actual output, post-anchor, `sarcasm_quote · natural`:

```text
G00  He_ **told**                                    fall / breath   nucleus told
G01  me, “I’ll be_ there* in_ ^five **minutes.”**     fall / breath   nucleus minutes
G02  That was_ ^forty **minutes**[liaison] ago.      fall-rise / none nucleus minutes
```

`questions · natural`:

```text
G01  What ^happens if_ the_ client **says**          fall / breath   nucleus says
G02  no?* And_ who is_ going to_ **tell** them?      fall / none     nucleus tell
```

Pre-anchor, `accent_uk · natural`:

```text
but the idea of a new        rise / none
tune is far away.            fall / breath
```

**Mechanism.** `mergeBadBoundaries` (`normalize.ts:233–247`) only merges when the next group starts with a preposition or determiner, or the previous group ends with a particle, or a complement verb is followed by a degree adverb. It has no test for:

- transitive verb + object (`told | me`, `says | no?`, `help | me`);
- determiner/adjective + noun (`a new | tune`);
- a group starting with a sentence-final punctuation token (`no? | And who…`);
- a relative clause beginning (`that we had been arguing…` is a natural boundary, but the prompt forbids starting with a relative pronoun).

The warning “repaired 1 mid-phrase group break(s)” shows the pipeline tried and missed these. `splitAtPunctuation` only looks at internal punctuation; it cannot see that the **first** token of a range is `no?` and that a new sentence follows.

**Why it is wrong.** These are the exact boundaries a listener uses to parse the sentence. A 2-word “He told” with a breath after it is not a thought group; it is a fragment. The reader will pause before the object and then start a new line with “me,” — a pronoun with no host.

**Fix.**
- Add a small syntactic validator/repair layer (rules or a dependency parse) for: verb + NP/PP complement, determiner/adjective + noun, auxiliary + verb, `to` + infinitive, relative pronoun + clause, and sentence-final punctuation at a group start. Merge or rebalance at a *clause* boundary; temporarily allow a group > 9 to avoid a mid-phrase cut, then split at the nearest clause edge.
- Never allow a group to start with a token whose text ends in `. ! ?` (or with `no?`, `yes.` unless it is deliberately a one-word group).
- Add these exact strings as regression tests, and a “complement-integrity violations” column to the evaluation.

### P1-4. False “gemination” links

Actual output, post-anchor, `long_clause · natural`:

```text
because[gemination] everyone was already thinking about the next deadline.
```

Pre-anchor, `emdash_semicolon · clear`:

```text
the[gemination] emails,
```

Pre-anchor, `accent_us · clear`:

```text
but[gemination] the idea of a new tune
```

Direct probe of the current validator:

```text
isPlausibleLink("gemination", "because", "everyone") === true
isPlausibleLink("gemination", "the", "emails") === true
isPlausibleLink("gemination", "but", "the") === true
```

**Mechanism.** `isPlausibleLink('gemination', …)` compares the last **letter** of the left token with the first **letter** of the right token (`lexicon.ts:142–144`). It does not consult pronunciation. English orthography is a poor proxy: *because everyone* is /bɪˈkɒz + ˈɛvriwʌn/ (a linking /z/ + vowel), *the emails* is /ðə + ˈiːmeɪlz/ (a linking schwa + vowel), and *but the* is /bʌt + ðə/ (not identical consonants; at most assimilation). The UI draws a “merged” arc and labels it “merged”, which is a direct instruction to articulate something that is not there.

**Why it is wrong.** Connected-speech links are optional and easy to over-teach; a false link is worse than no link. A learner who follows the arc may try to merge /z/ with /ɛ/ or drop the vowel of “the”, producing a non-English form. The evaluation cannot catch this because `invalid links` uses the same predicate.

**Fix.**
- Use a pronunciation lexicon (CMUdict/ARPAbet or a small hand-checked table for the closed class) to compare final/initial phonemes. Restrict `gemination` to identical phonemes (e.g., *good day* /d + d/, *that time* /t + t/ if the latter is analyzed as gemination), and exclude function words whose spelling ends in a vowel letter.
- For *the emails* and *because everyone*, the correct link is `liaison` (C→V) or no link; for *but the*, no gemination.
- Add regression tests for these three pairs and for the valid *good day*.
- Add a human gold check for link precision, not just schema validity.

### P1-5. Comma over-splitting, lost split metadata, fall–rise on every comma

Actual output, pre-anchor, `quote_names · clear`:

```text
G00  My mentor,                      fall-rise / micro   2 tokens
G01  Dr. Chen,                       fall-rise / micro   2 tokens
G02  used to say,                    fall-rise / micro   3 tokens
G03  “Clarity is kindness.”          fall / breath
G04  He said it every Monday,        fall-rise / breath
G05  and he meant it.                fall / breath
```

Pre-anchor, `numbers_names · clear`:

```text
G00  In 2024,                        fall-rise / micro   2 tokens
G01  we raised $2.5 million from three   ...
```

Current normalizer probe (single raw group, post-anchor):

```text
[My mentor,] fall-rise/breath || [Dr. Chen,] fall-rise/breath || [used to say,] fall-rise/breath
warning: "split 5 group(s) at punctuation"
```

The probe used a raw group with `pause:"breath"`; the split groups inherited **breath**, not the intended `micro`. `splitAtPunctuation` does set `pause:"micro"` at commas (`normalize.ts:104–106`), but `splitOversized` rebuilds every range as `{start, end, raw}` (`normalize.ts:141–155`), dropping `tone` and `pause` even when no range is oversized. Group creation then falls back to the raw group's `pause` and `tone`, and the later comma rule stamps `fall-rise` again (`normalize.ts:380–382`). The split metadata never reaches the UI. This is a deterministic bug, not a model quirk.

Prevalence in the captured plans: **14/103 groups (13.6%) are exactly 2 tokens; 31/103 (30%) are ≤3**, against the prompt's 3–8 target. The eval does not measure this.

**Why it is wrong.** Punctuation is not a prosodic boundary. Research 01 (the repo's own §4.3) says there is “no fixed word or duration” and “cannot use comma/period directly” for tone groups; vocatives, appositives and sentence-initial adverbials are normally integrated. Splitting `My mentor, | Dr. Chen, | used to say,` produces a choppy, three-fall–rise delivery that no skilled speaker would use for one short reporting clause. A fall–rise on every comma is exactly the “sing-song” failure the prompt warns about, and two-word groups make the line look like a list of fragments.

**Fix.**
- Treat commas as soft evidence, not hard splits: split only when the left side is clause-like and both sides are ≥3 words; otherwise keep the group.
- Merge 2-token groups with the preceding or following group unless the group is a deliberate punchline/contrast (and then mark it as such).
- Preserve metadata: `out.push({ ...range, start, end: split })` in `splitOversized`, and skip the function entirely when no range exceeds the max.
- Add tests: `My mentor, Dr. Chen, used to say, “Clarity is kindness.”` should be 1–2 groups, `In 2024, we raised …` should not create a 2-word opener, and comma splits should be `micro`, not `breath`.
- Add 2-word-group rate and “split at comma” rate to the evaluation.

### P1-6. Nucleus on attributive adjectives; Clear prompt is mechanical

Actual output, post-anchor, `fusion_clitics · natural`:

```text
G01  It's a_<join:It'sa> **small** team,                fall-rise / breath   nucleus small
G02  and_ that's a_<join:that'sa> **real** advantage.    fall / micro         nucleus real
G04  for_ that: what's a_<join:what'sa> **better** name?* rise / breath       nucleus better
```

By contrast, the new anchor fixed the list case:

```text
G01  a_ ^clean **backdrop,**                             level / micro        nucleus backdrop
G02  a_ ^steady **tripod,**                              level / micro        nucleus tripod
```

So the anchor can solve the adjective-nucleus problem — but only when the model chooses to use it. In `small team`, `real advantage`, `better name`, the model kept the adjective as the **nucleus** and demoted the head noun to stress 1. The Clear preset prompt actually says: “Stress content words firmly and keep the nucleus on the final information word” (`presets.ts:91`), which is the mechanical last-word rule the system prompt explicitly rejects (“normally the last content word but NOT mechanically”, `prompt.ts:43`).

**Why it is wrong.** Nuclear stress is information structure, not a syntax rule. In the absence of a contrast (small vs large, real vs fake, better vs worse), the default focus is the head noun; putting the main pitch movement on the attributive adjective makes the phrase sound like a correction without a contrast. It is also internally inconsistent: Natural and Clear ask for different defaults, so the same headline produces different “correct” answers depending on a preset that is supposed to change style, not information structure.

**Fix.**
- Rewrite the Clear line as: “Default to the final content word; move the nucleus earlier only for an explicit contrast, givenness, or correction, and mark the contrasting pair.”
- Add a normalizer guard: if the raw nucleus is an attributive adjective immediately followed by a noun and there is no explicit contrast cue, prefer the noun (or require an `anchor`/`contrast` reason). Do not silently accept every content-word nucleus.
- Add a `contrast` field (with optional pair indices) so “nucleus moved earlier” is a claim with a reason, not a free choice. Test `small team`, `real advantage`, `better name`, and the list cases both ways.

Related stress-layer defects (see “Additional P2”): `convenient` was peaked on `con` instead of `ve`, `engineers.` on `en` instead of `neers`, and the legend highlights `fiNANce` on `nan` — the wrong syllable. The `peaks` validator only checks that the string is a substring, not that it is the primary-stressed syllable.

### P1-7. Contrast and tone semantics

Actual output, post-anchor, `sarcasm_quote · natural`:

```text
G01  me, “I’ll be_ there* in_ ^five **minutes.”**     fall / breath
G02  That was_ ^forty **minutes**[liaison] ago.      fall-rise / none
```

`five` and `forty` are the contrast pair. Both are **anchors** (dots); the nuclear contour is on **minutes** both times. The reply's tone is fall–rise on a deadpan punchline, with `pause: none` after a full stop.

Post-anchor, `questions · natural`:

```text
G02  no?* And_ who is_ going to_ **tell** them?      fall / none
```

`no?` is the complement of `says` and starts a group that contains a second sentence; it is stress 2 but not the nucleus. The wh-question's focus (`who`) is not the nucleus; the fall is on `tell`.

**Why it is wrong.** This is the clearest possible contrast — five vs forty — and the engine still uses the final-word default for the main contour, relegating the contrast to a dot. A listener hears “That was forty MINUTES ago” rather than “That was FORTY minutes ago”; the sarcasm is lost. The fall–rise suggests “but there is more”, which is not the discourse move; the missing pause after the period contradicts the punctuation. For `no? And who…`, the group boundary is wrong (see P0-3), and the tone is being assigned to a two-sentence group.

**Fix.**
- Detect contrast pairs (numbers, names, negations, antonyms, repeated frames, explicit “not X but Y”) and require one member to be the **nucleus** (with the contour), not merely an anchor. This is exactly what the prompt already says (“Move it earlier for contrast”); the model needs a reason to do it and the normalizer must not default back to the final word.
- Add a `contrast` field rather than overloading `anchor`; render the pair with a shared mark (e.g., a thin bracket or matched dots) so the reader sees the relation.
- Tone rules: a settled statement at a full stop gets a fall by default; fall–rise only with an explicit implication/“but”; wh-questions fall; a sentence-final punctuation token must start a new group.
- Test the five/forty pair, `I didn't say he stole the money / I said he borrowed it`, and `What happens if the client says no?`.

### P1-8. `say` is invisible and sometimes contradicts the weak form

Post-anchor, `questions · natural`:

```text
Do_ you_<SAY:ya> really* ^think this is_ **enough?**
```

The rendered page still shows “Do you”; `ya` is only in a `title` attribute (`score-view.tsx:40–46`). The intended `d'ya` is not shown, and the hint is attached to `you` rather than to the two-token chunk `Do you`.

Post-anchor, `stranded_prep · natural`:

```text
G02  of._<SAY:uhv> She **said**
```

`of` is stress 0 (weak), but `uhv` is the strong form /ʌv/, not /əv/. Pre-anchor, `quote_names` had `me,` with `say:"mee"` (strong /miː/) while stress 0; `numbers_names` had `In` with `say:"in"` (no reduction at all); `fusion_clitics` had `I'm` with `say:"aim"` (a homophone, not a reduction). The `say` layer is a hover-only gloss, so it disappears on mobile, print, and the teleprompter.

**Why it is wrong.** The strongest connected-speech cues — `d'ya`, `tuh`, `fer`, weak `of` — are exactly the ones a learner needs while looking at the page, not while hovering. A strong-form respelling on a token marked weak is a contradiction: the page says “reduce this” and the tooltip says “say the full vowel.” A two-token reduction cannot be represented by a single-token field, so `Do you → d'ya` is structurally misregistered.

**Fix.**
- Render `say` as a small inline gloss above/below the token (visible in print and at the teleprompter size), or as a superscript; do not rely on `title`.
- Restrict `say` to a curated weak-form lexicon and validate that a stress-0 token's respelling is a weak form, not the strong form. Remove pointless `say` when the spelling already predicts the sound (`in` for `In`).
- Add a span-level field for multi-token reductions (`from`/`to` or `join` with a `say` on the span), or use a tie/undertie instead of a per-token gloss.
- Test on mobile and in print; add a “say visible” assertion to the Playwright suite.

### P1-9. Preset and accent controls are not enforced

**Preset comparison** (pre-anchor captures; the weak/link/join code is preset-independent and unchanged by the anchor patch):

| Metric | Natural | Clear |
|---|---:|---:|
| Weak (`stress=0`) share | 82/214 = **38%** | 79/214 = **37%** |
| Links per 100 words | **10.7** | **10.3** |
| Joins | **5** | **5** |
| Mean group length | 4.75 | 4.65 |
| Max group | 9 | 9 |

The join count is from the fusion test, where both presets had eligible hosts; the six official eval samples show Clear 0 only because they contain no eligible host. The point is that Clear does not *forbid* the fusion — the data contains it, and the layer default hides it.

Clear's description promises “fewer reductions, shorter thought groups, more breathing room, crisper stress.” The data shows essentially the same reduction density, the same link density, the same fusions, and nearly the same group length; only tone/pause distributions differ (Clear: more falls and breaths; Natural: more rises and micro pauses). The new anchor evaluation shows Clear can even have **more** anchors: `talk` natural 12 anchors / 22 groups vs `talk` clear **14 / 22** (and `launch` natural 11/16 vs clear 6/16). The preset is not controlling prominence either.

**Accent comparison** (pre-anchor; link/peak code unchanged):

```text
[US natural]  water[liaison "waw-der"]   far[liaison "fah-raw"]   tune[liaison "too-niz"]
[UK clear]    water[liaison "waw-ter-riz"]
[US clear]    tune[liaison "tsoo-niz"]
```

A GenAm plan shows `fah-raw` (non-rhotic “fah” + linking r) and `waw-der`; a UK plan shows `waw-ter-riz`; a US plan shows `tsoo-niz` (an affricate that is neither the US yod-dropped /tuːn/ nor the UK /tjuːn/). No `rlink` appeared in 26 calls. The `LINK_TYPES` enum has no `flap`, even though the Natural preset prompt asks for “flapping, coalescence, and elision”; any `flap` link is silently dropped by `LINK_TYPE_SET`. `say` on a content word (e.g., `better → bedder`) is rejected by `normalize` because `say` is only kept for weak/`stress=0` tokens, so the accent's most audible allophony cannot be represented.

**Why it is wrong.** The accent selector and the preset selector are the two controls that make the product feel tailored. If they only change a tooltip or a prompt sentence, the user is paying attention to a control that does not change the score. Worse, the mixed respellings can teach a pronunciation that belongs to neither accent. The code now defaults to Clear (`studio-client.tsx:94`), which matches research 04 §3.4; that is a genuine improvement, and the example score now follows the current layer set (`studio-client.tsx:825`). The preset controls still do not change the weak/link/join behaviour, and the model's fusion whitelist is still applied in Clear even though the layer default hides it.

**Fix.**
- Make presets real: pass `reduction`, `linking`, `groupLength`, `contrast`, and `join` policy into `normalize`; enforce weak counts, link density, and fusion policy per preset. Disable `join` entirely in Clear/Executive.
- Set Clear as the default (or run an A/B); default the flow layer off for first-time users, with progressive disclosure.
- Add a per-accent phonology layer: `flap`, `yod`, rhoticity, and link-type mapping. Use a per-accent lexicon for `say` and hints; reject non-rhotic hints in a GenAm plan. Add `rlink`/intrusive-r support for UK and test `idea of`, `far away`, `new tune`, `better water` in both accents.
- Add preset/accent regression tests with the metrics above; do not ship a preset whose output is statistically indistinguishable from the default.

### P2-10. Confidence is uncalibrated and unused

Across the 103 pre-anchor groups, confidence ranged **0.75–0.90**, mean **0.85**; **zero** groups fell below 0.55. Post-anchor examples: `He told` 0.90; `me, “I’ll…` 0.90; `That was forty minutes ago.` 0.85; `no? And who…` 0.86; `My mentor` 0.80–0.90. The UI only shows the `?` uncertainty marker when `confidence < 0.55` (`score-view.tsx:158`), so it never appears. The updated `annotation-eval.md` has no confidence column at all.

**Why it is wrong.** The field is described as “how confident you are that this is a natural reading” and is used in the UI as a trust signal. A constant ~0.85 attached to both good and broken groups is worse than no number: it suggests a calibration that does not exist, and it fails to route the user to the “Try another reading” feature. The prompt asks for 0.5–0.65 on ambiguity; the model never goes there.

**Fix.**
- Calibrate on the gold set (reliability diagram, ECE, Brier); if the ECE is above ~0.1, do not display a numeric confidence. Use a three-way label (confident / one other natural reading / genuinely ambiguous) tied to an action (“try another reading”, “alternate nucleus”).
- Add confidence to the evaluation; measure selective accuracy at thresholds; test that low confidence predicts expert disagreement.
- Consider per-field confidence (boundary/nucleus/tone/link) rather than one group number; a group can have a certain boundary and an uncertain tone.

---

## Additional P2 findings

These are real but below the top 10. Several are “P1-adjacent” and should be fixed before a public demo.

- **Stress-peak errors and the legend.** Pre-anchor API: `convenient*` peaked on `con` (should be `ve`), `engineers.` on `en` (should be `neers`). The legend itself shows `fi` + highlighted `nan` + `ce` for “finance”, i.e. it highlights the second syllable as the primary stress (`legend.tsx:40–44`). `renderPeak` only checks that the string is a substring, never that it is the primary-stressed syllable. The peak layer is visible by default and can teach the wrong word stress. Fix with a dictionary-backed syllable check or hide the layer until verified; correct the legend.
- **Em dash tokenisation.** `We tried everything—the ads…` tokenises as `["everything—the", "ads,"]` because `tokenizeScript` splits only on whitespace (`tokenize.ts:144`). The score displays `everything—the` as one word, counts 11 words instead of 12, and the group `We tried everything—the` ends inside the list. Split at em/en dashes while preserving the exact characters, or treat the dash as its own token; add a test.
- **Demo rlink mislabel.** The demo (and therefore the landing page) marks `major at` as `rlink` with the hint `may-jer-at` (`demo.ts:60`). In GenAm, “major” already ends in a rhotic vowel; this is not a “linking r” in the UK sense, and “major at” is not an intrusive-r environment. The label teaches the wrong phenomenon in the product's own example.
- **Anchor onboarding.** The anchor dot is in the legend, but the onboarding copy still says only “A bold word with a contour underneath is the focus”; it does not explain the dot or the two-peak model. Add one sentence and an example (e.g., “a small dot marks the secondary peak/anchor”).
- **Warnings and fallback.** The paragraph `warning` strings are developer-facing (“shifted 3 function word(s) across group edges”, “dropped implausible liaison link at …”); if shown to users, rewrite them; if only for debugging, keep them out of the UI. The fallback path has no anchor and no confidence; the `Score.version` stays `1` after adding an optional `anchor` field.
- **Join tooltip/onboarding.** The visual join mark (`I'm‿a`) is now good, but the API `joinHint` and the token title still say `I'ma`, and the onboarding text still does not explain the anchor dot or the two-peak model. Remove the eye-dialect string from the tooltip and add one sentence about the dot.

---

## Answers to the four questions

### (a) Is one nucleus + optional contrast enough, or is a separate anchor needed before launch?

**A second prominence is needed for Natural/Story; the anchor field that just landed is the right mechanism, but the current implementation is not coherent enough to count as “one nucleus + optional contrast.”**

The evidence:

- Skarnitzl's phrase-centric framework (as summarised in `research/04` §8.3) says a phrase normally has **one or two** prominences — nucleus + anchor — with the rest deaccented, and phrases are about four words, rarely over seven. With a 9-word cap and 5–9 word groups, Natural cannot rely on a single nucleus without under-specifying the phrase.
- The current data already votes for a second peak: **66 anchors in 116 groups (57%)** in the updated evaluation; `launch·natural` 11/16, `talk·natural` 12/22, `talk·clear` 14/22. The model wants two peaks. Suppressing them would be arbitrary; the anchor field is the correct place to put them.
- But the cap does not integrate the anchor. It counts `stress=2` tokens and keeps at most one extra beyond the nucleus, while the anchor is a separate field and can remain at `stress=1` yet still render as a bold word with a dot. The result is up to **three** visual prominences:

```text
Do you really think this is enough?
  really* (stress 2) + ^think (anchor) + **enough?** (nucleus) = 3 marks

because everyone was already thinking about the next deadline.
  already* (stress 2) + ^next (anchor) + **deadline.** (nucleus) = 3 marks
```

- The anchor is also being used as a **contrast** marker: `That was forty minutes ago.` has `^forty` anchor and `**minutes**` nucleus; `five` is an anchor in the quote. The main contour is on the final word both times. That is the opposite of what the contrast requires. Anchor and contrast are two different things: an anchor is the earlier/secondary prominence that helps parse the phrase; a contrast is a discourse relation between two alternatives. Using one field for both loses the distinction and produces the wrong pitch movement.
- The normalizer cannot put a nucleus on a contrastive pronoun at all: `pickNucleus` rejects function-word nuclei, so “YOU think I'm nervous? I'M not nervous” becomes nucleus `nervous` (direct probe). An anchor field alone does not fix that; a typed `contrast` field (or a `prominence` enum) does.

**Recommendation.**
- **Clear (3–8 words, default):** one nucleus is enough for launch, provided the group is ≤7 words and the extra `stress=2` is removed. Ship Clear first if you need a safe mode.
- **Natural/Story (5–9 words):** keep the anchor, but (i) count it as the one allowed secondary prominence in the weight cap, (ii) render it differently from contrast, (iii) require it to be a content word before the nucleus (already checked) **and** a genuinely informative word, not an arbitrary adjective, (iv) forbid anchors on groups shorter than 5 words (the prompt says so; the normalizer does not enforce it), and (v) add a `contrast` field with pair indices for the five/forty and stole/borrowed cases.
- **Do not launch Natural as the default with the current three-mark behavior.** Either fix the cap and the contrast type, or make Clear the default and defer Natural.

### (b) Is the contour-under-nucleus design defensible versus a line-end arrow?

**The principle is defensible and evidence-aligned; the current execution is not.**

Why the principle is right:

- Wells' nuclear tone is carried by the nucleus and any following tail; Brazil's tone unit has its main movement on the nucleus. A line-end arrow is a **boundary** marker, not a nuclear accent, and is easily misread as “stress the last word”, which is exactly the mechanical tonicity the product wants to avoid.
- Fischer et al. (2026), as summarised in `research/04` §8.3, found that stylised “hat” contours with sparse accent points produced the fewest errors; symbol systems (GToBI/GAT2) were worst; two-step presentation helped. A contour under the nucleus, with one or two accents, is closer to that than a line-end arrow.

Why the current execution is not:

- **It stops at the nucleus word.** A fall or fall–rise is realised from the nucleus across the tail. In the screenshot, `most of us don't have a pronunciation problem.` has the contour under `pronunciation`; `problem.` is on the next line with no contour. The page teaches a fall on `pronunciation` and a flat tail, which is a different tone from a fall–rise spread over both words.
- **It is too small and too varied.** `0.46em` is roughly 7–9 px at the reading size; five shapes (fall, rise, fall–rise, rise–fall, level) and four colours are packed into that height. At 17 px (the demo score size) the difference between fall–rise and rise–fall is not reliably visible, and the legend shows only a fall. This is closer to the “symbol system” that Fischer found worst than to a stylised hat.
- **It removes the boundary cue.** The contour is under the nucleus, but the terminal fall/rise is heard at the **end** of the tone group. Without a small boundary tick, the reader has no mark at the edge; with a tail, the edge is far from the contour.
- **It interacts badly with wrapping and with the underline.** On mobile the group wraps and the contour remains under the first line; the underline is suppressed when the contour is on (`globals.css:311–313`), so the reader loses the “focus” underline but gains a tiny curve.

**Recommendation: a hybrid, not a binary.** Keep a stylised contour anchored on the nucleus, but extend it across the tail to the end of the tone group (or at least draw the second target over the tail), and add a small boundary tick or arrow at the **line end** for the terminal movement. Reduce the default inventory to three shapes (fall, rise, fall–rise); make level/rise–fall advanced; draw the contour larger (~0.9em) and monochrome by default (shape, not colour); add a full five-shape legend and a one-line gloss. Then test contour-under-nucleus vs line-end arrow vs the hybrid with L2 readers on identification and production. The line-end arrow is not the right **primary** cue, but it may be a useful **secondary** boundary cue; the current design throws that away.

### (c) Is clitic fusion (`I'ma`) linguistically defensible, and where should it be disallowed?

**Linguistically, the phenomenon is real; the earlier eye-dialect spelling `I'ma` was not defensible, and the current join mark/arch (`I'm‿a` in copy) is the right fix.**

The defence:

- Function words are clitics/prosodic-word dependents; `I'm a` is /aɪmə/, and `I'm` + `a` is one prosodic word. Removing the visual space is a typographic cue, not a lexical change; the data keeps two tokens, and hover/copy can restore `I'm a`. This is a reasonable application of the clitic/prosodic-word literature in `research/04` §8.1, and the whitelist (I'm a, it's a, that's a, there's a, here's a, he's a, she's a, what's a) is phonologically sensible: these are hosts ending in a consonant or a reduced vowel, followed by the schwa article.

The problems:

- **`I'ma` is already taken.** In internet/AAVE English, `I'ma` conventionally means “I'm going to” (“I'ma do it”), not “I am a”. For an L2 reader who has seen the form online, `I'ma product designer` is genuinely ambiguous. The join mark avoids this; the remaining API `joinHint` and tooltip still say `I'ma`, so remove that string.
- **The earlier no-space spellings (`It'sa`, `that'sa`, `There'sa`, `what'sa`) read as typos.** The join mark fixes the page, but the captured fusion test still has five joins in 23 words, and the tooltip still uses those eye-dialect strings. Keep the join mark; delete the respellings from the tooltip/data.
- **The join is applied in Clear too.** The data has the same five joins in Clear; the UI hides them only because the chunks layer is off by default. A user who turns the layer on in Clear/Executive sees casual fusions in a formal preset. Research 04 §8.2 says fusion should be Natural/Story only; the normalizer does not enforce that.
- **The schema still cannot represent the host + article as one span or as a pronunciation.** `join` is a per-token boolean; `say` is a per-token string. The new join mark is a good visual workaround, but the page still does not tell the reader that the article is /ə/; it only marks the unit. Auto-apply in Clear remains a policy bug.

**Where to disallow:**

- Clear and Executive (formal presets), always.
- Sentence-initial `I'm a` (the `I'ma` = “I'm going to” ambiguity), and any host where the fused string is a known different word/form.
- Across a clause boundary, before a focused content word, before a proper name, number, or negation; inside a quotation; when the article is contrastive or the nucleus; when the next word begins with a vowel (`I'm an` is not in the whitelist; keep it that way).
- When the host is a contraction with an apostrophe and the fused string is not in a curated pronunciation lexicon.

**Recommendation.** Keep the join mark/arch that the current UI and prompt now use (04:09–04:10); it says “one prosodic unit” without pretending it is a word. Remove the residual `joinHint`/tooltip `I'ma` and the eye-dialect strings. Make the join an optional Natural/Story-only layer, never auto-apply it in Clear, and run the fusion A/B in “Recommended next experiments.” The current hypothesis is still untested against the alternative (weak styling alone or a join mark), and the ambiguity is a real cost.

### (d) What must be tested with human listeners before claiming efficacy?

The repo already has a protocol in `research/02` §7; use it, not a satisfaction survey. The minimum before any “improves clarity/comprehensibility” claim:

1. **Expert gold annotation.** 30–40 scripts stratified by phenomenon (contrast, lists, questions, quotes, numbers/names, long clauses, Chinese-authored English, punctuation, 1–9+ words), two independent PhD-level/prosody-trained annotators, blind to condition. Label boundaries (with ±1-token tolerance), nucleus, optional anchor/contrast, tone (5 classes + uncertain), weak forms, link types/acceptability, fusion acceptability. Report Cohen's κ/ICC; adjudicate disagreements. This is the only way to know whether the engine's boundaries/nuclei are right, not just schema-valid.
2. **A within-subject reading study.** n = 24–34 L2 speakers (oversample Mandarin L1), Latin-square order, matched 150–180-word scripts, conditions: plain / Clear / Clear+flow (and, separately, Natural). Measures: 3 blinded listeners transcribe (intelligibility, strict/lenient), 9-point comprehensibility and accentedness, fluency (speech rate, pause ratio >250 ms, mean length of run), NASA-TLX, self-rated confidence. Pre-register; linear mixed models; equivalence test for intelligibility non-inferiority; ICC for listener ratings.
3. **Delayed transfer.** One week later, a new **unannotated** script. If the gain disappears, the product is a performance aid, not learning; both are legitimate, but the copy must say which.
4. **Design-specific tests.** (i) Contour under nucleus vs line-end arrow vs hybrid: can L2 readers identify and produce the intended tone? (ii) Anchor/contrast: does a second prominence improve listener parsing of 7–9-word groups, and does the dot help or add load? (iii) Fusion: plain vs weak styling vs `I'ma` vs join mark — do readers produce /aɪmə/ rather than /aɪm eɪ/, and do listeners understand? (iv) Line layout: does the one-group-per-line page reduce mid-phrase pauses and increase boundary pauses at 375 px and teleprompter size? (v) Accent: US vs UK, names/numbers, Mandarin vs other L1; no accent should be systematically worse.
5. **Confidence utility.** If you keep the field, test whether “try another reading” on low-confidence groups improves the user's chosen reading; a calibrated uncertainty that nobody acts on is decoration.
6. **Sample-size/decision rules.** Use the repo's suggested n=24–34 (dz 0.5–0.6), α=.05, power .80 for the pilot; success criteria e.g. comprehensibility +0.5 on a 9-point scale or d≥0.4, intelligibility non-inferior (2-point margin), fluency +8% syllables/min or −15% pause ratio, NASA-TLX not worse by >5 points, confidence +0.5 on a 7-point scale, delayed transfer retains at least half the immediate gain. Pre-register these; report effect sizes and 95% CIs, not just p-values.
7. **Do not claim efficacy before (1) and (2).** The copy “An AI first draft, not a grade” is the right register; keep it. The research notes themselves say there is no direct study of “static visual prosody score → L2 reading → listener comprehensibility”; your own study is the missing evidence.

---

## Evaluation critique: `docs/evaluation/annotation-eval.md`

The updated file (04:03) is better than the 03:53 version: it adds an `Anchors` column and an `Anchor problems` check, and it still reports the important invariants. But it is a **linter of the engine's own output**, not an evaluation of prosodic correctness. The zeros are mostly true by construction, and the one new metric (anchors) shows a density problem that the table reports as neutral.

The table has 6 rows: 3 samples (`launch`, `talk`, `interview`) × 2 presets, 91–106 words, 16–22 groups, 4.8–5.7 average, max 8–9, anchors 6–14, anchor problems 0, invalid links 0, weak content 0, fusions 0–1, fallbacks 0–1, 3.8–4.8 s.

| Metric | What it actually measures | Why it is not enough | Replace with |
|---|---|---|---|
| `Content exact` | flattened token text vs paragraph text | **Guaranteed by architecture**: `normalizePlan` builds output from `chunk.tokens`; it cannot change words. It cannot catch the em-dash merge (`everything—the`) because `p.text` is built from the same tokens. It is a round-trip/coverage check, not a model-faithfulness test. | Character-level span equality against the original + adversarial tokenizer tests (em dash, hyphen, quotes, numbers, non-ASCII) |
| `Function endings` | groups ending on a closed-class word, **excluding** groups whose last token ends in `. ! ? … , ; : —` | The exclusion hides exactly the failures found here: `waiting for?`, `afraid of.`, `said no,` all end in punctuation and are not counted. The metric rewards `moveEdges`, which creates those groups. | Gold boundary F1 (±1 token); “stranded preposition/particle at group start/end”; “verb–object split” |
| `Function nuclei` | nuclei on closed-class words | `pickNucleus` actively repairs function-word nuclei, so near-zero is the repair rule, not the model. It is also linguistically wrong: contrastive pronouns/auxiliaries (“**YOU** think…”, “**I'M** not…”, “**CAN** you?”) are legitimate nuclei. | Nucleus gold exact/±1; contrast-pair recall; allow function-word nuclei with a contrast flag |
| `Anchors` / `Anchor problems` | groups with an `anchor`; problems only if the anchor is not a content word or is not before the nucleus | The check is schema-level. It cannot see over-anchoring (66/116 = 57% of groups; 14/22 in `talk·clear`), anchors on 3-word groups (contrary to the prompt's “5–9 words”), anchor + `stress=2` triple marks, or anchor-as-contrast. | Anchor precision/necessity against gold; short-group anchor rate; three-mark rate; anchor/contrast confusion matrix |
| `Invalid links` | a link whose type fails `isPlausibleLink` | Uses the **same predicate** as the engine, so the false geminations (`because everyone`, `the emails`, `but the`) pass both. It can only catch type/index mismatches, not phonetic false positives. | Pronunciation-dictionary link precision/recall; human gold for 50–100 links; false-positive rate by type |
| `Weak content` | content words with `stress=0` | No gold; deaccenting content words is normal for given information. “A few are legitimate” has no threshold, and the metric does not protect negations/numbers/names separately (the code does, but the metric does not measure it). | Weak-form precision/recall vs gold; separate counts for negations/numbers/names; “content word wrongly reduced” rate |
| `Fusions` | whitelist joins | Counts only forms; no context, density, or acceptability. Five fusions in 23 words is reported as “5”, not a warning. | Acceptability rating by L2 readers; fusion density; A/B with join mark/plain |
| `Tones` | counts | Counts only; no gold, no confusion matrix, no discourse appropriateness. | Tone confusion matrix; per-function accuracy (statement/listing/wh-question/yes-no/quote); uncertain-tone agreement |
| `Fallbacks` / latency | one run | 3.8–4.8 s, one sample; no p50/p95, no forced failure, no model/prompt hash, no seed, no cost. | p50/p95 latency; injected failure rate; model+prompt hash; 3 seeds; token/cost |
| Confidence | **absent** | The field is in the schema and UI but not evaluated; no ECE/Brier, no selective accuracy. | Reliability diagram; ECE/Brier; accuracy at confidence thresholds |

Other structural gaps:

- **No gold standard and no human agreement.** The numbers are engine-internal invariants. There is no expert label, no κ, no adjudication, no per-item error analysis, no tolerance window for boundaries, no contrast-recall, no link precision.
- **3 samples, one genre.** All are monologues; none of the phenomena the task asked for (contrast, lists, questions, quotes, numbers, names, long clauses, Chinese-authored English, punctuation, em dash) are represented. The evaluation should be stratified, not the first three `SAMPLES`.
- **Circularity.** `isBoundaryWord`, `isContentWord`, `isWeakable`, `isPlausibleLink` are the engine's own predicates; using them as the evaluator guarantees that the engine's blind spots are invisible. At minimum, freeze an independent gold label set and compute agreement with human labels.
- **No visual evaluation.** The “one group per line” promise, the contour legibility, the anchor dot, the fusion, the pause spacing, and the mobile/teleprompter layouts are not measured at all. The Playwright finding in P0-2 would never appear in this table.
- **No listener outcome.** The table cannot support any claim about clarity, comprehensibility, fluency, confidence, or learning. The repo's own research says this is the missing evidence; the eval should say so explicitly and link to the listener protocol.
- **The “must be zero” framing is wrong.** `Anchor problems` must be zero, `Function nuclei` near zero, `Function endings` near zero: these are rule-compliance checks, not quality criteria. A high anchor count can be a density warning; a function-word nucleus can be correct; a function-word ending can be a legitimate stranded preposition (“What are you waiting **for**?”). The metric encodes a false absolute.
- **The “few legitimate” caveat is not operationalized.** `Weak content` and `Invalid links` have honest caveats in “Reading the numbers”, but the table's zeros are still read as success. Add an explicit “known false-negative examples” section and a gold comparison, or remove the zeros from the headline.

**What a v2 evaluation should look like.** One row per script, columns for: boundary F1 (exact/±1), nucleus exact/±1, contrast-pair recall, tone accuracy (confusion matrix), weak-form P/R, link precision (false positives/100 links), fusion acceptability, anchor precision and density, complement-integrity violations, 2-word-group rate, max group length, wrap rate at 375/1440, confidence ECE, fallback rate, p50/p95 latency, and listener outcomes (comprehensibility, intelligibility, fluency, NASA-TLX). Use 30–40 stratified scripts, 2 experts, 3 seeds, report CIs. The current 6-row table is a smoke test; it is not an evaluation.

---

## Recommended next experiments

Ordered by what unblocks a launch decision.

1. **Boundary-engine repair + regression suite (1–2 days).** Remove the preposition/particle/`no` moves; add verb–object and determiner/adjective–noun checks; preserve `tone`/`pause` in `splitOversized`; soften commas; add the exact failure strings as tests; re-run the API and a human spot-check. This addresses P0-1, P0-3, P1-5 and most of the “bad line” complaints.
2. **One-line layout (1–2 days).** Fit-to-width or re-segment before render; Playwright visual tests at 375/768/1440 and teleprompter 2.8rem; assert one line box per group. This addresses P0-2 and the mobile experience.
3. **Gold-standard annotation study (3–5 days).** 30–40 scripts stratified as above; two experts; κ/ICC; boundary F1, nucleus ±1, tone confusion matrix, link precision, weak-form P/R, anchor precision. Freeze the labels; publish the per-item errors. This is the only way to know whether the engine is right.
4. **Visual decoding study (n=12–16 L2 readers).** Five tones × three layouts (line-end arrow, one-word contour, contour-over-tail + boundary tick), at 17 px and 2.8rem, on desktop and phone. Measure identification accuracy, time, and production; compare the anchor dot vs no dot; test fusion (eye-dialect) vs join mark vs plain. This answers (b) and (c) empirically.
5. **Listener efficacy pilot (n=24–34, within-subject).** Plain vs Clear vs Clear+flow (and Natural separately), matched scripts, blind listeners, comprehensibility/intelligibility/fluency/NASA-TLX/confidence, 1-week transfer. Pre-register success criteria; report effect sizes and CIs. This is the primary outcome; do not claim efficacy before it.
6. **Contrast/anchor experiment.** 20 scripts with explicit contrast pairs (five/forty, stole/borrowed, I/you, can/can't). Compare no anchor, anchor, and a typed `contrast` field; measure nucleus/anchor placement against gold and listener parsing of 7–9-word groups. This answers (a) with data rather than intuition.
7. **Accent fairness.** US/UK × L1 Mandarin/other × names/numbers; measure hint accuracy, link type, peak accuracy, and listener judgments. Add a per-accent lexicon (flap, yod, rhoticity, intrusive r); test `far away`, `idea of`, `new tune`, `better water`. This addresses P1-9 and the accent-bias research in `research/04` §2.3.
8. **Fusion A/B.** Plain vs weak styling vs `I'ma` (eye-dialect) vs join mark; 20 L2 readers; measure article reduction (/ə/ vs /eɪ/), comprehension, naturalness, and preference. This is the direct test the research notes call for; the current design is a hypothesis.
9. **Confidence calibration + “another reading” utility.** Gold labels, reliability diagram, ECE/Brier; test whether low-confidence routing improves the chosen reading. If not, remove the number and keep a simple “try another reading” with no confidence.
10. **Final lengthening / boundary cue.** Skarnitzl's notes say final lengthening is a more reliable boundary cue than pause. Add a minimal end-of-group lengthening marker (e.g., a thin extension or slightly wider spacing on the final stressed syllable) and test it against the current spacing-only pause; this could replace or supplement the `micro/breath/beat` margins, which are subtle and confounded by line wrapping.

---

## Appendix: method, scripts, and limits

**Scripts tested (`natural` and `clear`, US unless noted):**

1. Contrast/negation: “I didn't say he stole the money. I said he borrowed it, and he paid it back.”
2. List/colon: “We need three things for the shoot: a clean backdrop, a steady tripod, and about twenty minutes of quiet.”
3. Questions: “Do you really think this is enough? What happens if the client says no? And who is going to tell them?”
4. Long clause: “When the team finally shipped the feature that we had been arguing about for six weeks, nobody celebrated, because everyone was already thinking about the next deadline.”
5. Quotes + names: “My mentor, Dr. Chen, used to say, “Clarity is kindness.” He said it every Monday, and he meant it.”
6. Numbers + names: “In 2024, we raised $2.5 million from three investors in Shanghai and Berlin, and we hired our first ten engineers.”
7. Chinese-authored English: “I very like this product because it can help me to improve my speaking skill, and also it is very convenient for me to use it.”
8. Sarcasm + quote: “He told me, “I'll be there in five minutes.” That was forty minutes ago.”
9. Em dash + semicolon: “We tried everything—the ads, the emails, the cold calls; nothing worked.”
10. Clitic fusion: “Hi, I'm a product designer. It's a small team, and that's a real advantage. There's a reason for that: what's a better name?”
11. Stranded prepositions: “What are you waiting for? That's what I'm afraid of. She said no, and I said nothing.”
12. Accent pair (US/UK): “The water is better, but the idea of a new tune is far away.”

**Layout measurement.** Playwright Chromium at 1440 × 1200 and 375 × 900, deviceScaleFactor 2, `http://localhost:3000/studio`. At 375 px the `.score` width was 293 px; `.score-line` line-height 26.86 px; the group `most of us don't have a pronunciation problem.` had a box height of 54 px (two lines). At 1440 px, `.score` width 701 px and the same group was one line.

**Direct probes.** `normalizePlan` and `isPlausibleLink` were imported with `tsx` and called with synthetic raw groups to isolate the normalizer behavior (no server, no code change). These probes produced the comma-split/`breath` result, the `because/everyone`, `the/emails`, `but/the` gemination true values, and the contrastive-pronoun nucleus repair.

**Limits.**
- The API is non-deterministic (temperature 0.3; variation 0.72) and the prompt changed mid-review. Quotes are snapshots, not a stable gold set.
- The accent check is a single sentence; it is enough to show the mixed respellings and the absent `rlink`, not to characterize the accent model.
- No listener data; all efficacy statements here are hypotheses. The review deliberately does not claim that the score improves comprehensibility.
- I did not inspect the model provider or keys; no secret was read or printed.

---

# Second-round focused re-review — commit `3027069`

**Snapshot integrity (important):** `HEAD` is `3027069b1dd234556bdf8a78a949753554a7f5f7`, but the checkout is **not clean**. `git status --short` lists 22 modified paths, including `src/lib/score/normalize.ts`, `lexicon.ts`, `prompt.ts`, `fallback.ts`, `globals.css`, and `score-view.tsx`; `git diff` shows `MAX_GROUP_TOKENS` 9→8, a new `noSplit` flag, `moveEdges`/`MOVEABLE_DETERMINERS` changes, fallback cap 8, and the dense-line CSS. The dev server serves this **dirty working tree**, not the commit. I therefore report two evidence streams:

- **(A) working tree / live API** — what a user actually sees now; the 18 fresh API calls below; 
- **(B) commit `3027069`** — files extracted with `git show 3027069:src/lib/score/...` and run directly with `tsx`; these probes isolate the commit's normalizer from the uncommitted changes.

The 1-token `weeks,` split is **working-tree-only** (caused by the uncommitted `MAX_GROUP_TOKENS=8`); do not attribute it to `3027069`. The commit still contains the cross-sentence `pullNextHead`, the late `moveEdges`, the cross-sentence merge, the `Dr. | Chen` split, the three-peak anchor, and the `has said` gemination. **Method:** 18 API calls (9 scripts × natural/clear) + commit probes + `pnpm test` (27/27 pass) + 375/1440 px layout measurement + current eval. The first-round report above is the 04:11 snapshot; this section supersedes its statuses.

## Status table

| Prior finding | Status at 3027069 | Evidence |
|---|---|---|
| **P0-1** `moveEdges` strands prepositions/objects | **Original closed in both commit and working tree; not closed as an invariant.** The reported `waiting | for?`, `afraid | of.`, `said | no,` are fixed. | Working-tree API `r2_stranded`: `What are you waiting for?` / `That's what I'm afraid of.` / `She said no,` intact. Commit probe: same original fix, but still `[What are you waiting for? That] / [is what I am afraid of.]` from `pullNextHead`; the final `moveEdges` also still produces `[I want] / [this. It is good.]`. |
| **P0-2** one thought group per line | **Mitigated; downgraded to P1, not eliminated.** Hanging indent, vertical rule, long-line font shrink, onboarding copy. | Working tree, 375 px: `.score` 293 px; long_clause groups 7/8/1/2/4/5 all one line at 16.8 px; the commit's 9-token group was not measured and may wrap; `.score-line-text` has 1.05em hanging indent; `::before` is a 1 px rule. The landing copy still says “One thought group per line” (`copy.ts:106`). |
| **P0-3** phrase-internal splits | **Original three closed in both; new class open.** `He told | me`, `says | no?`, `a new | tune` are fixed. | Working tree: `He told me,` one 3-token group; `What happens if the client says no?` one 7-token group. Commit `long_clause`: 7 / 9 / 8 / 5 tokens, with no 1-token tail; working tree (uncommitted `MAX_GROUP_TOKENS=8`): 7 / 8 / **1** / 2 / 4 / 5, splitting `six | weeks` and `was already | thinking`. The 1-token tail is working-tree-only; the commit still splits `was already | thinking`. |
| **P1-4** false gemination | **Partially closed.** The three cited pairs fixed. | `because/everyone`, `the/emails`, `but/the` now false; `good day` true. Residual: `has said` true, `was sure` true, `his sister` true — orthographic voicing mismatch. |
| **P1-5** comma over-splitting / metadata | **Partially closed.** Comma threshold and `splitOversized` metadata improved; name/title split remains in both commit and working tree. | `In 2024, we raised...` now one group. `My mentor, Dr.` / `Chen, used to say,` still split; 1-token and 2-token groups remain in the working tree (`long_clause`). |
| **P1-6** attributive-adjective nucleus | **Closed for default non-contrast.** | `a clean backdrop,` → nucleus **backdrop**; `a steady tripod,` → **tripod**; `It's a small team,` → **team**; `real advantage` → **advantage**; `a better name?` → **name**. Contrastive adjectives are still over-corrected (below). |
| **P1-7** contrast/tone semantics | **Open; not addressed.** | `That was forty minutes ago.` (5 tokens) → nucleus **minutes**, `forty` only peak, fall–rise; no anchor (group ≤5). The contrast pair five/forty is not represented. |
| **P1-8** invisible/contradictory `say` | **Closed by removal.** | Prompt says “Do not output a say field”; 18 current outputs contain zero `say` tokens; UI never rendered it. Note: multi-token reductions (`d'ya`, `gonna`) are now not encoded at all. |
| **P1-9** preset/accent controls not enforced | **Open; not addressed.** | Working-tree 9-script set: Natural 35% weak / 11.7 links per 100w / 5 joins; Clear 33% / 11.1 / 5 joins; mean group 4.62 both; Clear still contains `I'm a`, `It's a`, `that's a`, `There's a`, `what's a`. No `rlink` in 18 calls. The commit's preset/accent code is unchanged by the small working-tree diff. |
| **Anchor** capped at one secondary | **Not closed.** The cap still permits two secondary marks when a `stress=2` word precedes the anchor. | `Do you really think this is enough?`: `really*` + `^think*` + `**enough?**` = three marks. Synthetic 7-token group: `already*` + `^next*` + `**deadline.**` = three. |
| **P2-10** confidence | **Open; P2.** | Still 0.80–0.90; no <0.55; eval still has no confidence column. |

## New boundary regressions (release-blocking)

### 1. `pullNextHead` pulls across sentence punctuation (P0)

Actual API, script with uncontracted “That is”:

```text
[live API / working tree; the commit probe reproduces the same pull]
G00  What are you waiting for? That        fall/breath   nucleus That
G01  is what I am afraid of.               fall/breath   nucleus afraid
warning: "split 1 group(s) at punctuation; pulled 1 head word(s) into the previous group"
```

`pullNextHead` (`normalize.ts:163–179`) pulls a determiner/pronoun from the next group when the current group ends in an auxiliary/preposition/conjunction. It does not check that the current group ends with `.?!` or that the next group starts a new sentence. It moved `That` after `?`, splitting `That is` into a group-final subject and a group-initial verb.

Synthetic confirmation:

```text
It was. The end is here.
  -> [It was. The] / [end is here.]        warning: pulled 1 head word(s)

Here is the thing that I wanted to say.
  -> [Here is the thing that I wanted] / [to say.]   (also splits wanted | to say)
```

**Why it is release-blocking (commit and working tree):** it creates an impossible boundary (subject | verb) and merges a question with the subject of the next sentence. This is a new P0, not a P1.

**Fix:** skip `pullNextHead` when `STRONG_END.test(tokens[current.end].text)` or when the next group's first token ends in sentence punctuation; pull the whole NP/head noun (or leave the boundary) rather than only a determiner; add the “That is what I'm afraid of” and “It was. The end…” cases to the regression suite.

### 2. Final `moveEdges` after splitting reintroduces the old bug (P0/P1)

`moveEdges` is still run after `splitOversized` (`normalize.ts:433–437`) and is not followed by a final merge/split repair. It now moves `this/these/those/some/any/her`, which are pronouns or objects in these contexts:

```text
I want this. It is good.
  -> [I want] / [this. It is good.]       warning: shifted 1 more function word(s) after splitting

I already told her. She left.
  -> [I already told her. She left.]      one group spanning two sentences
```

The second case is worse: `mergeBadBoundaries` can merge a group whose next token is a sentence-final `her.` because it checks the previous group's text, not the next group's internal punctuation. The result is one group containing two sentences. The first case is the old “determiner moved to next line” failure, now on `this`.

**Fix:** remove the late `moveEdges` or rerun the full merge/split/repair after it; never move a token whose text ends in `.?!`; require the next group to start with a noun and the current group to end with a prenominal determiner (`the/a/an/my/your/...`), not a demonstrative/quantifier that can be a pronoun. Add both cases as tests.

### 3. Working-tree only: `splitOversized` leaves a 1-token tail (P0 if this tree ships)

The live API (working tree) produced `long_clause · natural`:

```text
G00  When the team finally shipped the feature            7 tokens  level/none
G01  that we had been arguing about for six               8 tokens  fall/micro
G02  **weeks,**                                           1 token   fall-rise/micro
G03  nobody celebrated,                                   2 tokens  fall-rise/micro
G04  because everyone was already                         4 tokens  fall/breath
G05  thinking about the next deadline.                    5 tokens  fall/breath
warning: "repaired 2 mid-phrase group break(s); split an over-long thought group"
```

`G01` ends on `six`; `G02` is the single word `weeks,`; the same split separates `was already | thinking`. Synthetic: `most of us do not have a pronunciation | problem.` (NP split; 1-token tail).

**This is not in commit `3027069`.** The commit's own `long_clause` probe (same 27 tokens, one raw group) gives:

```text
[When the team finally shipped the feature]             7
[that we had been arguing about for six weeks,]          9
[nobody celebrated, because everyone was already]       8
[thinking about the next deadline.]                      5
```

No 1-token tail; the `six | weeks` split is gone. The live working tree has an **uncommitted** `MAX_GROUP_TOKENS=8` (and `noSplit`/`moveEdges` changes) which produces the 7/8/1/2/4/5 shape. So:

- if you ship **commit 3027069**, this specific 1-token tail is **not** a blocker; the commit still splits `was already | thinking` and has no 3-token minimum after a split;
- if you ship the **current working tree**, it is a **new P0**: a one-word thought group, a fragment nucleus (`weeks,`), and a pause inside `six weeks`.

**Why it matters even in the commit:** `was already | thinking` (auxiliary + verb) and `nobody celebrated, because everyone was already` (8 tokens ending on an adverb) remain phrase-internal/cap-driven splits. `splitOversized` still has no remainder≥3 rule and no post-split repair. **Fix:** add both; test `for six weeks,` and `a pronunciation problem.`; add `minGroup`/`groups<3` to the eval; and either revert the uncommitted `MAX_GROUP_TOKENS=8` or test it as a separate change.

**Also working-tree-only:** the uncommitted `noSplit` flag can let a moved determiner leave a group above the cap. Probe:

```text
[I want] / [the big red car with a long roof and doors]   (10 tokens)
warning: "shifted 1 function word(s) across group edges"
```

The working-tree `MAX_GROUP_TOKENS=8` plus `noSplit` means `splitOversized` skips the group entirely; the result is a 10-token group, above the prompt's hard max 9. The commit (no `noSplit`, max 9) would split it. This is a working-tree regression and may explain a max-group 10 observation; it is not in `3027069`.

### 4. `splitAtPunctuation` splits a title from its name (P1, release-blocking for intros)

Actual API, `quote_names · natural` and `clear`:

```text
G00  My mentor, Dr.        3 tokens   nucleus Dr.
G01  Chen, used to say,    4 tokens
```

The new threshold (left ≥3, right ≥3, total ≥6) skips the comma after `mentor,` (left 2) and splits at the period in `Dr.` (left 3, right 4). The title is separated from the name; `Dr.` becomes the nucleus of the first group and gets a breath. The new unit test passes (`≤2` groups, all `≥3`) but the boundary is wrong. **Fix:** treat titles/abbreviations (`Dr.`, `Mr.`, `Ms.`, `Prof.`, `St.`, etc.) as not sentence-final; prefer the comma that follows a clause or the name, not the abbreviation period; add a content-level assertion (no `Dr. | Chen`). This is still a P1 release blocker for the product's own introduction sample.

### 5. Anchor cap still allows three visual peaks (P1, release-blocking if anchor is shipped)

Actual API, `questions · natural`:

```text
Do you really think this is enough?
  really* (stress 2) + ^think* (anchor) + **enough?** (nucleus) = 3 marks
```

Synthetic 7-token group:

```text
we were already thinking about next deadline.
  already (stress 2) + next (anchor, stress 2) + deadline. (nucleus, stress 2)
```

The new anchor loop (`normalize.ts:598–612`) sets the anchor to stress 2 and keeps any earlier `stress=2` as another secondary; it only demotes a second extra **after** the anchor. The lead's “capped at one secondary” is not true for the common order “extra stress before the anchor”. **Fix:** if `group.anchor` exists, demote **all** non-anchor, non-nucleus `stress=2`; or introduce a separate `contrast` field and allow at most one secondary total. Add a test that counts `stress==2` + anchor ≤ 2 per group.

### 6. Residual gemination false positives (P1)

The current rule rejects vowel-final words and `th/sh/ch/ph/wh` onsets, which fixes the three original pairs. It still compares **letters**, so voicing mismatches pass:

```text
isPlausibleLink("gemination","has","said") === true    (/z/ + /s/)
isPlausibleLink("gemination","was","sure") === true    (/z/ + /ʃ/)
isPlausibleLink("gemination","his","sister") === true  (/z/ + /s/)
```

These are not gemination; the UI would draw a “merged” arc. **Fix:** use a pronunciation lexicon for final/initial phonemes, or at minimum exclude function words ending in `s` when the next word begins with a voiceless consonant; test these three.

### 7. P1-7 and P1-9 remain open

- **P1-7 contrast/tone:** the current `That was forty minutes ago.` is 5 tokens, so the anchor is dropped by the `length > 5` rule; `forty` is only a peak, `minutes` is the nucleus, and the tone is fall–rise with a breath. The contrast pair five/forty is not represented. This is the same finding as the first round; it is not fixed by the anchor cap.
- **P1-9 preset/accent:** current metrics remain near-identical (Natural 35% weak, Clear 33%; 11.7 vs 11.1 links/100w; 5 joins each; mean 4.62; min 1). Clear still contains the whitelisted joins; no `rlink` in 18 calls; no `flap`/`yod` representation. If the UI continues to promise “Natural flow” vs “Clear & global” and a US/UK accent, this remains a release-blocking mismatch; if the copy is softened, it is a P1 follow-up.

## What is closed, and what I would release-block on

**Closed as originally reported:** P0-1’s three strandings; P0-3’s `He told | me`, `says | no?`, `a new | tune`; P1-4’s three pairs; P1-6’s default adjective nuclei; P1-8’s `say`; the old comma-metadata bug. These are real improvements — the normalizer is materially better than the 04:11 snapshot.

**Not closed / new:** the cross-sentence `pullNextHead` move (both commit and working tree), the late `moveEdges` after splitting (both), the cross-sentence `mergeBadBoundaries` (both), the commit's `was already | thinking` split, the working tree's 1-token `weeks,` tail, `six | weeks` split, and `noSplit` 10-token group (uncommitted `MAX_GROUP_TOKENS=8`/`noSplit`), the `Dr. | Chen` split (both), the three-peak anchor (both), residual gemination (both), P1-7, and P1-9.

**Release-blocking now (my order):**

1. `pullNextHead` across sentence punctuation and `late moveEdges` — new P0; they create subject|verb splits and merge sentences.
2. `splitOversized`/cap: the **commit** still splits `was already | thinking`; the **working tree** additionally produces the 1-token `weeks,` / `six | weeks` split and a 10-token `noSplit` group. The latter two are P0 only if this dirty tree ships; the former is a P1 in either.
3. `My mentor, Dr. | Chen` — P1, but it breaks the product's own introduction sample.
4. Anchor three-mark cap — P1, but it breaks the “one nucleus + one secondary” promise; fix before showing the anchor as a feature.
5. P1-7 contrast — P1, and release-blocking for any “contrast/meaning” claim; the five/forty case is the clearest test.
6. P1-9 preset/accent — P1; release-blocking only if the UI keeps promising a difference the data does not deliver.

P0-2 is no longer a P0 on the evidence I could reproduce: the working-tree 375 px long-clause groups fit one line at 16.8 px, and the rule + hanging indent + onboarding are real. It is still a P1 because a >52-character group can wrap, the landing copy still says “One thought group per line,” and the continuation is a line break a reader can still interpret as a pause. Fix the landing copy and add a 375 px test with a 9-word/60-character group; then it is closed as P1.

## Eval update

The current `annotation-eval.md` (04:26) was generated from the **dirty working tree**, not commit `3027069` (its max 8 reflects the uncommitted `MAX_GROUP_TOKENS=8`; the commit can produce 9). It is 6 rows, 55/110/102 words, 9–21 groups, avg 5.2–6.1, **max 8**, anchors 4–7, anchor problems 0, function endings 0, function nuclei 0, invalid links 0, fusions “I'm a” in launch natural and clear, 0 fallbacks in the table (the lead reports 1 in another run). It still cannot see any of the new regressions:

- no **minGroup** / 1-token / 2-token rate — the working tree's `weeks,` is invisible; the commit's 8/5 tail is also not measured as a short-group problem;
- no **cross-sentence pull** check — `What are you waiting for? That` is invisible;
- no **name/title** check — `My mentor, Dr.` is invisible;
- no **secondary-stress count** — the three-peak `Do you really…` is invisible;
- `Function endings` still excludes punctuation-final groups and 1-token groups;
- `Invalid links` still uses the engine's own `isPlausibleLink`, so `has said` passes;
- `Anchor problems` still only checks content word + before nucleus; it cannot see the triple;
- no contrast-pair metric, no confidence column, no listener outcome.

Add: `minGroup`, `groups<3`, `groupsWithThreePeaks`, `crossSentenceMoves`, `nameTitleSplits`, `contrastPairRecall`, `fallbackMaxGroup`, `wrapRate375`, `confidenceECE`. Run the exact scripts above, not only the three monologue samples. The 6/6 content exact remains a coverage/round-trip result, not evidence of prosodic correctness.

## Next fixes, in order

1. Guard `pullNextHead` and the late `moveEdges` with sentence punctuation; rerun merge/split after any move; add the four regression strings.
2. Make `splitOversized` leave ≥3 tokens or rebalance; add post-split short-group repair; test `for six weeks,` and `a pronunciation problem.`.
3. Fix `splitAtPunctuation` for titles/abbreviations; test `Dr. Chen` and `My mentor, Dr. Chen, used to say`.
4. If anchor stays: demote all non-anchor `stress=2`; add a count test; separate `contrast` from `anchor`.
5. Fix residual gemination with a pronunciation lexicon; keep `good day` true.
6. P1-7: contrast-pair detection (numbers/names/negations) and force one member to be nucleus; add the five/forty test.
7. P1-9: enforce preset weak/link/join policy; disable joins in Clear; add `rlink`/`flap`/`yod` or soften the accent claim.
8. Update the landing copy (“one thought group per rule/line”), add the 375 px long-group test, and keep the onboarding explanation.

**Verdict:** the commit is materially improved, but **not release-ready**. The original P0-1/P0-3 mechanisms are fixed; the commit still has the cross-sentence `pullNextHead`, late `moveEdges`, cross-sentence merge, `Dr. | Chen` split, three-peak anchor, residual gemination, P1-7, and P1-9. The **dirty working tree** additionally has the 1-token `weeks,` and 10-token `noSplit` cap regressions, so it is worse than the commit for long clauses. P0-2 is appropriately downgraded to P1 with a copy fix. Do not tag either state as release-ready.

---

# Final snapshot `ee80602`

**Snapshot:** `ee80602917e8d28f4029ff43ab136c09f205c6ca`, clean tree (only this review doc is edited by the reviewer). **Checks:** `pnpm test` 34/34 pass; 8 fresh API calls (stranded, quote/names, long clause, questions, fusion natural/clear, sarcasm) against the current server; direct `normalizePlan` probes for sentence-boundary pulls, moves, cap, title, anchor, gemination, and `noSplit`; current eval (04:43) and copy. No code edits.

## Closed (verified)

- **P0-1** original strandings: `What are you waiting for?` / `That is what I'm afraid of.` / `She said no,` are intact. `pullNextHead` no longer crosses `?` (`That is` stays together), and the sentence probe is clean.
- **P0-3** original examples: `He told me,` is one 3-token group; `What happens if the client says no?` is one 7-token group; `a new | tune` is covered by the adjective+noun merge test. Late `moveEdges` is gone; `I want this.` / `It is good.` stays two groups; `I already told her.` does not merge with `She left.`.
- **P1-5** titles: `My mentor, Dr. Chen,` is now one 4-token group; `used to say,` is 3; `Dr.` is not a sentence boundary. (The lead's 5+3 grouping differs by one token, but the failure is fixed.)
- **P1-4** gemination: `has said`, `was sure`, `his sister` now false; `good day` true; `because everyone` false.
- **P1-6** adjective nuclei: `small team` → **team**, `real advantage` → **advantage**, `better name` → **name**; list `clean backdrop`/`steady tripod` → nouns.
- **P1-8** `say` removed; no `say` tokens in current output.
- **Anchor cap:** synthetic `really/think/enough` has exactly 2 stress-2 tokens; `think` is the anchor and `really` is demoted.
- **One-token tails:** the synthetic commit `long_clause` plan is 7 / 9 / 8 / 5; the live API is 7 / 9 / 2 / 4 / 5. No 1-token group; the 2-token group is the complete clause `nobody celebrated,`.
- **P0-2:** copy now says “One thought group per breath” and explicitly says a narrow-screen group may continue; hanging indent + rule + long-line shrink are present. This is no longer a P0; it is an accepted responsive behavior.
- **Clear joins:** `fusion · clear` has no `JOIN` marks; `tryJoin` respects `fuse:false`; launch·clear eval has 0 fusions. This part of P1-9 is fixed.

## Remaining release blockers

### 1. Hard cap is not enforced on the `noSplit` path (P0 code path)

The current normalizer can still produce a **10-token group** under the “cap 8” rule:

```text
[I want] / [the big red car with a long roof and doors]   (10 tokens)
warning: "shifted 1 function word(s) across group edges"
```

`moveEdges` moves the determiner `the` into the next group, sets `next.noSplit = true` because the next group is now >8, and `splitOversized` then skips it. The LLM sample I tried (`I want the big red car…`) did not trigger the 3+9 raw plan, so this is a code-path blocker rather than an observed sample failure — but it is deterministic for a valid model plan, and the eval's max 8 will not catch it. **Fix:** remove the `noSplit` shortcut or rebalance after the move; add the exact 3+9 test. This is a blocker because the product claims a hard cap.

### 2. `was already | thinking` is still split (P0/P1, observed)

Actual API `long_clause · natural`:

```text
G02  **nobody** celebrated,                                  2 tokens  fall-rise/micro
G03  because everyone was **already**                        4 tokens  fall/breath
G04  **thinking** about the next **deadline.**               5 tokens  fall/breath
```

The output pauses after `already` and starts a new group on the lexical verb `thinking`; `was already` is part of the auxiliary phrase and `thinking` is its complement. The user will read “because everyone was already [breath] thinking…”, an unnatural mid-predicate break. The prompt's own HARD RULE 1 forbids breaking an auxiliary from its verb. The `splitOversized` minimum-3 rule fixed the one-token tail but not this syntactic split. **Fix:** in `chooseSplit`/`splitOversized`, penalize a boundary after an auxiliary/degree adverb when the next token is a verb; prefer the comma after `celebrated,` or split before `about`/the PP. Add this exact sentence to the tests and eval (it is not in the three samples). This is release-blocking for long clauses.

### 3. P1-7 is broader than “contrast” (P1, observed; blocker if focus is a product claim)

The current API still puts the nucleus on the verb/earlier word where the complement or contrast is the information focus:

```text
She said no,                         nucleus "said"   (no is the object/focus)
What happens if the client says no?  nucleus "says"   (no is the complement/focus)
That was forty minutes ago.          nucleus "minutes" (forty is the contrast)
And who is going to tell them?       nucleus "tell"   (who is the wh-focus/anchor only)
```

`She said no` and `says no?` are not contrast cases; they are ordinary complement focus. The public copy now says “nuclear and anchor prominence” and the FAQ says the score is an AI first draft; that scopes the promise but does not make the focus correct. If the launch claim is only “a suggested reading, may misread,” this is a P1 known limitation; if the page is sold as a focus/nucleus score, it is a remaining release blocker. The eval still has no nucleus-correctness metric (function-nuclei 0 is not it).

### 4. P1-9 preset descriptions still overclaim (P1, copy)

Clear joins are disabled and the accent copy is honest (“US/UK prompt variants, not two phonetic models”). But `presets.ts` still describes Clear as “fewer reductions, shorter thought groups, more breathing room” while the current natural/clear data are essentially the same weak/link/group-length profile. The selector is public copy; either enforce the preset rules or soften the description. This is not a boundary blocker, but it is not a clean pass.

## Verdict

**Not a pass yet.** The second-round P0-1/P0-3 mechanisms are genuinely closed, the title/anchor/gemination/one-token/P0-2/Clear-join fixes hold, and 34/34 tests pass. Two boundary issues remain release-blocking: the `noSplit` 10-token cap violation and the observed `was already | thinking` split. P1-7 is broader than contrast (ordinary complement/wh focus is also wrong); it is a blocker for a “nucleus/focus score,” and a scoped P1 limitation for an “AI first draft” beta. P1-9 is a copy/enforcement cleanup. I would not tag `ee80602` release-ready until 1 and 2 are fixed; 3 needs either a fix or an explicit copy/feature scope; 4 can ship as a documented limitation.
