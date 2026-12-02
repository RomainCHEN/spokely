# Annotation v2 hard cases: M4 baseline

Measured 2026-12-02 on branch `feat/annotation-v2` at `2b77279`, with `src/` unmodified. Model `deepseek-flash` (the `ANNOTATION_MODEL` default), accent `us`, `deep: false`, so annotation runs at temperature 0.3. Everything below comes from real DeepSeek calls through `annotateScript`: 67 of the 70 allowed provider calls (5 context, 30 annotation, 32 review, 0 parse retries). Full outputs, raw model responses and prompts are in `.tmp/v2/hardcases-baseline.json`.

Files: `scripts/hardcases.ts` (cases, data only), `scripts/eval-hardcases.ts` (`--check`, `--run`, `--report`). `--report` rescores the saved JSON without any network call.

## Case design

42 cases in 14 categories, three per category, each a spoken-script passage of 1 to 3 sentences with a preset. Four more entries repeat a passage under the Clear preset so Natural and Clear can be compared on identical text. They are defined in `scripts/hardcases.ts` and were not run, because the call cap ran out (see Limits).

| Category | What it tests | Cases (dev / holdout) | Example |
|---|---|---:|---|
| aux-verb | auxiliary or modal, an adverb between, and the verb stay in one group | 2 / 1 | `We will probably need a bigger room` |
| verb-complement | verb + object pronoun, phrasal verb + particle, infinitive `to`, preposition + object | 2 / 1 | `put it away`, `read it out loud` |
| complement-focus | nucleus on the object or complement, not on the verb | 2 / 1 | `She said no,` `What happens if the client says no?` |
| wh-focus | the wh-word carries the nucleus when the rest of the clause is given | 2 / 1 | `Everybody agrees … And who is going to tell them?` |
| contrast | the contrasted word carries the nucleus, a pro-form `one` does not | 2 / 1 | `That was forty minutes ago.` `the red one, not the blue one` |
| given-new | a repeated noun or a repeated final adverbial loses the nucleus | 2 / 1 | `send the feedback before Friday` after `ends on Friday` |
| lists | items stay whole; a non-final item does not fall; the last item falls | 2 / 1 | `a tripod, a lamp, and a good microphone` |
| titles-names | title + name, multi-word names, `Dr.` `St.` `Ms.` | 2 / 1 | `My mentor, Dr. Chen, used to say` |
| numbers-units | number + unit, currency, clock time, dates | 2 / 1 | `12 percent to $4.5 million`, `3:30 p.m.` |
| questions | boundaries inside questions; yes/no and wh tones as preferred only | 2 / 1 | `Do you have a minute to talk about the schedule?` |
| reported-speech | nucleus inside the quote, reporting clause attached and deaccented | 2 / 1 | `"We are running late," she said, "so please start without us."` |
| long-clauses | 17 to 27 token sentences that must be cut without cutting a phrase | 2 / 1 | the `was already | thinking` sentence, verbatim |
| dashes-parentheticals | dash and bracket asides do not split the phrases around them | 2 / 1 | `The plan — which took us three months to write — fits on one page.` |
| contractions-negation | contracted negation stays with its verb; contrast across a negation | 2 / 1 | `I don't want a longer meeting, I want a shorter one.` |

The open review items from `docs/evaluation/expert-prosody-review.md` (final snapshot) are included verbatim and flagged `openItem`: `was already | thinking` (long-1), `She said no` (cfocus-1), `says no?` (cfocus-2), the wh-focus question (wh-1), `forty minutes ago` after `five minutes` (contrast-1). The preset-description item has no case of its own: it is covered by the Presets section below, and its same-text comparison (the preset twins) was not run.

### Expectations

Only claims that a trained phonetics teacher would accept whatever the reading style. Every entry carries a one-line `basis` naming the rule and its source.

| Kind | Meaning | Count |
|---|---|---:|
| `noBreak` | two adjacent words that must not be separated by a group boundary | 265 |
| `nucleus` | the named group's nucleus must be one of the listed words (the group is identified by a word it contains) | 24 |
| `notNucleus` | words that must not carry the nucleus of the named group | 21 |
| `tone`, hard | list items only: a non-final item is `rise`, `level` or `fall-rise`, the last item is `fall` | 9 |
| `tone`, preferred | yes/no question `rise`, wh-question `fall`; reported separately | 7 |
| content | the flattened tokens of each case equal its input | every case |

Sources used in the `basis` lines: Gilbert (2008) thought groups and Prosody Pyramid (`research/01` §4.1); Wells (2006) tonality, tonicity and tone; the nuclear stress rule (Chomsky & Halle 1968) with its information-structure exceptions (Bolinger 1972, Ladd 2008, `research/01` §6.1); Halliday (1967) given and new; Roach (2009) weak forms; Cruttenden (1997) on reporting clauses; `research/01` §3.2, §3.3 and §4.4; `research/02` §6.2 (P1 no break inside a phrase, P3 new and given contrast).

Tone follows `research/01` §4.4, which rejects "statement = fall, question = rise" as a rule. Question tones are therefore `preferred` and never mixed into the hard numbers. A list-item tone applies only when the item ends its group, because a group's tone describes its final boundary; an item inside a group is not applicable and is not counted.

### Split

Each category has two `dev` cases and one `holdout` case (28 dev, 14 holdout). The five open review items are always `dev`: they are public failures, and the holdout has to stay unseen. The holdout failure listing is in `.tmp/v2/hardcases-holdout-failures.md`, apart from this document, and is not to be read while tuning. This document gives holdout numbers in aggregate only, and the failure causes ranked below come from dev.

### How the run is built

Annotating each case separately costs at least two calls (one context call plus one annotation call), so 42 cases alone would exceed the 70-call cap. Cases are therefore packed two per paragraph (one annotation chunk) and batched by preset into one `annotateScript` run per batch, which gives one context call per batch and one annotation call per chunk. Pairs are chosen across categories so that neighbouring cases share no vocabulary. The context brief and the neighbouring-chunk context the annotator sees therefore include other cases' text, which is also what a multi-paragraph script gives it in production.

The six variance cases (aux-1, cfocus-1, wh-1, contrast-1, title-1, long-1; all `dev`, all `natural`) form their own batch, run once for the baseline and three more times with the same script. The context brief is cached in-process, so the repeats share it.

### Scoring

- `noBreak` violation: a group boundary falls between the two words.
- Nucleus pass rate: share of `nucleus` expectations whose named group's nucleus is an allowed word.
- `notNucleus` violation: the named group's nucleus is a forbidden word.
- Tone hard pass: list-item expectations. Tone preferred agreement: question expectations.
- Fallback cases: cases whose chunk used the offline fallback instead of the model.
- Origin of a failure: the same expectation is checked on the model's raw JSON plan, on `normalizePlan(raw)`, and on the final output (after any review pass). A failure present in the raw plan has origin `model`; one that appears only after `normalizePlan` has origin `normalizer`; one that appears only after the review pass has origin `review`.

## Provider calls

| Run | Preset | Cases | Chunks | Context | Annotate | Parse retry | Review | Calls | Fallback chunks | Seconds | Note |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| natural-var#0 | natural | 6 | 3 | 1 | 3 | 0 | 3 | 7 | 0 | 12.4 |  |
| natural-var#1 | natural | 6 | 3 | 0 | 3 | 0 | 3 | 6 | 0 | 8.6 |  |
| natural-var#2 | natural | 6 | 3 | 0 | 3 | 0 | 3 | 6 | 0 | 8.9 |  |
| natural-var#3 | natural | 6 | 3 | 0 | 3 | 0 | 3 | 6 | 0 | 7.6 |  |
| natural#0 | natural | 12 | 6 | 1 | 6 | 0 | 7 | 14 | 0 | 18.6 |  |
| clear#0 | clear | 12 | 6 | 1 | 6 | 0 | 6 | 13 | 0 | 16.9 |  |
| executive#0 | executive | 8 | 4 | 1 | 4 | 0 | 4 | 9 | 0 | 16.1 |  |
| story#0 | story | 4 | 2 | 1 | 2 | 0 | 3 | 6 | 0 | 13.4 |  |
| clear-twins#0 | clear | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.0 | skipped: only 3 calls left for 2 chunks |
| **total** | | | | 5 | 30 | 0 | 32 | **67** | | | |

## Baseline: dev

| Category | Cases | noBreak violations | Nucleus pass | notNucleus violations | Tone hard pass (lists) | Tone preferred agreement | Fallback cases | Content exact |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| aux-verb | 2 | 0/12 (0%) | – (–) | – | – | – | 0 | 2/2 |
| verb-complement | 2 | 0/12 (0%) | – (–) | – | – | – | 0 | 2/2 |
| complement-focus | 2 | 0/7 (0%) | 2/2 (100%) | 0/2 | – | – | 0 | 2/2 |
| wh-focus | 2 | 0/11 (0%) | 1/2 (50%) | 1/2 | – | 1/2 | 0 | 2/2 |
| contrast | 2 | 0/12 (0%) | 3/3 (100%) | 0/2 | – | – | 0 | 2/2 |
| given-new | 2 | 0/8 (0%) | 1/2 (50%) | 1/2 | – | – | 0 | 2/2 |
| lists | 2 | 0/13 (0%) | 2/2 (100%) | – | 4/4 | – | 0 | 2/2 |
| titles-names | 2 | 0/9 (0%) | – (–) | 0/2 | – | – | 0 | 2/2 |
| numbers-units | 2 | 1/11 (9%) | – (–) | – | – | – | 0 | 2/2 |
| questions | 2 | 1/17 (6%) | – (–) | – | – | 2/3 | 0 | 2/2 |
| reported-speech | 2 | 0/12 (0%) | 3/3 (100%) | 0/1 | – | – | 0 | 2/2 |
| long-clauses | 2 | 1/24 (4%) | – (–) | – | – | – | 0 | 2/2 |
| dashes-parentheticals | 2 | 0/13 (0%) | – (–) | – | – | – | 0 | 2/2 |
| contractions-negation | 2 | 0/14 (0%) | 2/2 (100%) | 0/2 | – | – | 0 | 2/2 |
| **all** | 28 | 3/175 (2%) | 14/16 (88%) | 2/13 | 4/4 | 3/5 | 0 | 28/28 |

## Baseline: holdout

| Category | Cases | noBreak violations | Nucleus pass | notNucleus violations | Tone hard pass (lists) | Tone preferred agreement | Fallback cases | Content exact |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| aux-verb | 1 | 0/5 (0%) | – (–) | – | – | – | 0 | 1/1 |
| verb-complement | 1 | 0/9 (0%) | – (–) | – | – | – | 0 | 1/1 |
| complement-focus | 1 | 0/5 (0%) | 2/2 (100%) | 0/2 | – | – | 0 | 1/1 |
| wh-focus | 1 | 0/4 (0%) | 0/1 (0%) | 1/1 | – | 0/1 | 0 | 1/1 |
| contrast | 1 | 0/4 (0%) | 0/2 (0%) | 2/2 | – | – | 0 | 1/1 |
| given-new | 1 | 0/4 (0%) | 1/1 (100%) | 0/1 | – | – | 0 | 1/1 |
| lists | 1 | 0/5 (0%) | 1/1 (100%) | – | 2/2 | – | 0 | 1/1 |
| titles-names | 1 | 0/8 (0%) | – (–) | 0/1 | – | – | 0 | 1/1 |
| numbers-units | 1 | 1/6 (17%) | – (–) | – | – | – | 0 | 1/1 |
| questions | 1 | 0/7 (0%) | – (–) | – | – | 1/1 | 0 | 1/1 |
| reported-speech | 1 | 0/8 (0%) | 1/1 (100%) | 0/1 | – | – | 0 | 1/1 |
| long-clauses | 1 | 1/12 (8%) | – (–) | – | – | – | 0 | 1/1 |
| dashes-parentheticals | 1 | 0/6 (0%) | – (–) | – | – | – | 0 | 1/1 |
| contractions-negation | 1 | 0/7 (0%) | – (–) | – | – | – | 0 | 1/1 |
| **all** | 14 | 2/90 (2%) | 5/8 (63%) | 3/8 | 2/2 | 1/2 | 0 | 14/14 |

## Baseline: all

| Category | Cases | noBreak violations | Nucleus pass | notNucleus violations | Tone hard pass (lists) | Tone preferred agreement | Fallback cases | Content exact |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| aux-verb | 3 | 0/17 (0%) | – (–) | – | – | – | 0 | 3/3 |
| verb-complement | 3 | 0/21 (0%) | – (–) | – | – | – | 0 | 3/3 |
| complement-focus | 3 | 0/12 (0%) | 4/4 (100%) | 0/4 | – | – | 0 | 3/3 |
| wh-focus | 3 | 0/15 (0%) | 1/3 (33%) | 2/3 | – | 1/3 | 0 | 3/3 |
| contrast | 3 | 0/16 (0%) | 3/5 (60%) | 2/4 | – | – | 0 | 3/3 |
| given-new | 3 | 0/12 (0%) | 2/3 (67%) | 1/3 | – | – | 0 | 3/3 |
| lists | 3 | 0/18 (0%) | 3/3 (100%) | – | 6/6 | – | 0 | 3/3 |
| titles-names | 3 | 0/17 (0%) | – (–) | 0/3 | – | – | 0 | 3/3 |
| numbers-units | 3 | 2/17 (12%) | – (–) | – | – | – | 0 | 3/3 |
| questions | 3 | 1/24 (4%) | – (–) | – | – | 3/4 | 0 | 3/3 |
| reported-speech | 3 | 0/20 (0%) | 4/4 (100%) | 0/2 | – | – | 0 | 3/3 |
| long-clauses | 3 | 2/36 (6%) | – (–) | – | – | – | 0 | 3/3 |
| dashes-parentheticals | 3 | 0/19 (0%) | – (–) | – | – | – | 0 | 3/3 |
| contractions-negation | 3 | 0/21 (0%) | 2/2 (100%) | 0/2 | – | – | 0 | 3/3 |
| **all** | 42 | 5/265 (2%) | 19/24 (79%) | 5/21 | 6/6 | 4/7 | 0 | 42/42 |

## Open review items

| Group | Cases | noBreak violations | Nucleus pass | notNucleus violations | Tone hard pass (lists) | Tone preferred agreement | Fallback cases | Content exact |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| complement-focus | 2 | 0/7 (0%) | 2/2 (100%) | 0/2 | – | – | 0 | 2/2 |
| wh-focus | 1 | 0/7 (0%) | 1/1 (100%) | 0/1 | – | 0/1 | 0 | 1/1 |
| contrast | 1 | 0/6 (0%) | 1/1 (100%) | 0/1 | – | – | 0 | 1/1 |
| long-clauses | 1 | 1/13 (8%) | – (–) | – | – | – | 0 | 1/1 |
| **all** | 5 | 1/33 (3%) | 4/4 (100%) | 0/4 | – | 0/1 | 0 | 5/5 |

## Where dev failures arise (raw model plan, normalizePlan, review)

| Kind | Expectations | Fail on the model's raw plan | Fail after normalizePlan | Fail in the final output | Normalizer rescues | Normalizer introduces | Review rescues | Review introduces |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| noBreak | 175 | 3 | 3 | 3 | 2 | 2 | 0 | 0 |
| nucleus | 16 | 4 | 2 | 2 | 2 | 0 | 0 | 0 |
| notNucleus | 13 | 2 | 2 | 2 | 0 | 0 | 0 | 0 |

Origin of the failures that remain in the final output:

- noBreak: model 1, normalizer 2
- nucleus: model 2
- notNucleus: model 2

Dev expectations whose outcome changes between stages:

- question-1 noBreak talk | about: raw pass, after normalizePlan FAIL, final FAIL
- title-2 noBreak in | St.: raw FAIL, after normalizePlan pass, final pass
- dash-2 noBreak (the | one: raw FAIL, after normalizePlan pass, final pass
- num-2 noBreak $4.5 | million: raw pass, after normalizePlan FAIL, final FAIL
- contrast-2 nucleus group with "price" carries price or not: raw FAIL, after normalizePlan pass, final pass
- report-2 nucleus group with "end" carries end: raw FAIL, after normalizePlan pass, final pass

## Where holdout failures arise (aggregate only)

| Kind | Expectations | Fail on the model's raw plan | Fail after normalizePlan | Fail in the final output | Normalizer rescues | Normalizer introduces | Review rescues | Review introduces |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| noBreak | 90 | 2 | 1 | 2 | 2 | 1 | 0 | 1 |
| nucleus | 8 | 1 | 3 | 3 | 0 | 2 | 0 | 0 |
| notNucleus | 8 | 2 | 3 | 3 | 1 | 2 | 0 | 0 |

Origin of the failures that remain in the final output:

- noBreak: review 1, normalizer 1
- nucleus: normalizer 2, model 1
- notNucleus: normalizer 2, model 1

## Variance

Runs compared: 4 (natural-var#0, natural-var#1, natural-var#2, natural-var#3). Same script, same preset, same process.

| Case | Groupings (distinct / runs) | Nucleus sets (distinct) | Expectations that flip | Pass rate per run |
|---|---:|---:|---:|---|
| aux-1 | 1/4 | 3 | 0/6 | 6/6, 6/6, 6/6, 6/6 |
| contrast-1 | 1/4 | 1 | 0/8 | 8/8, 8/8, 8/8, 8/8 |
| cfocus-1 | 1/4 | 1 | 0/5 | 5/5, 5/5, 5/5, 5/5 |
| title-1 | 1/4 | 1 | 0/5 | 5/5, 5/5, 5/5, 5/5 |
| wh-1 | 1/4 | 1 | 0/10 | 9/10, 9/10, 9/10, 9/10 |
| long-1 | 1/4 | 3 | 0/13 | 12/13, 12/13, 12/13, 12/13 |

- Cases with an identical grouping in every run: 6/6.
- Cases with identical nuclei in every run: 4/6.
- Expectations whose outcome changes between runs: 0/47 (0%).
- Expectation pass rate per run (all kinds, strict): natural-var#0 45/47 (96%); natural-var#1 45/47 (96%); natural-var#2 45/47 (96%); natural-var#3 45/47 (96%).

## Presets

Per run, all cases in the run (different texts per preset, so only a rough profile):

| Run | Words | Groups | Words per group | Groups under 3 tokens | Weak-marked / 100 words | Links / 100 words | Joins | Pauses (none/micro/breath/beat) | Tones |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| natural-var#0 (natural) | 91 | 14 | 6.50 | 0 | 40.7 | 4.4 | 0 | 2/3/8/1 | fall-rise 6, fall 5, rise 1, level 2 |
| natural#0 (natural) | 154 | 29 | 5.31 | 1 | 37.0 | 14.3 | 0 | 3/12/13/1 | rise 1, fall 14, fall-rise 11, level 3 |
| clear#0 (clear) | 148 | 26 | 5.69 | 0 | 35.1 | 9.5 | 0 | 3/6/17/0 | fall-rise 8, fall 15, level 2, rise 1 |
| executive#0 (executive) | 115 | 19 | 6.05 | 0 | 38.3 | 12.2 | 0 | 1/8/8/2 | fall-rise 10, fall 8, level 1 |
| story#0 (story) | 59 | 11 | 5.36 | 1 | 40.7 | 10.2 | 0 | 3/3/3/2 | fall 5, rise 2, fall-rise 2, level 2 |

## Dev failures

**wh-1** (wh-focus, natural, open review item)

- Text: Everybody agrees that the client has to be told. And who is going to tell them?
- Produced: [Everybody agrees that the ^client has to be **told.**] fall/breath  [And **who** is going to tell them?] rise/breath
- preferred tone: group with "who" tone in {fall}: tone rise. Origin: n/a.

**long-1** (long-clauses, natural, open review item)

- Text: When the team finally shipped the feature that we had been arguing about for six weeks, nobody celebrated, because everyone was already thinking about the next deadline.
- Produced: [When the ^team finally **shipped** the feature] level/none  [that we had been **arguing** about for six weeks,] fall-rise/micro  [nobody celebrated, because everyone was already **thinking**] level/none  [about the next **deadline.**] fall/breath
- noBreak: thinking | about: boundary between the two words. Origin: model.

**question-1** (questions, natural)

- Text: Do you have a minute to talk about the schedule? I think we need to move it.
- Produced: [Do you have a minute to **talk**] level/none  [about the **schedule?**] fall/breath  [I think we need to **move** it.] fall/breath
- noBreak: talk | about: boundary between the two words. Origin: normalizer.
- preferred tone: group with "schedule" tone in {rise}: tone fall. Origin: n/a.

**wh-2** (wh-focus, clear)

- Text: Somebody deleted the shared folder last night. Who deleted it?
- Produced: [Somebody deleted the shared ^folder last **night.**] fall/breath  [Who **deleted** it?] fall/breath
- nucleus: group with "who" carries who: nucleus on "deleted". Origin: model.
- notNucleus: group with "who" must not carry deleted#2: nucleus on "deleted". Origin: model.

**given-2** (given-new, clear)

- Text: Our trial ends on Friday. Please send the feedback before Friday.
- Produced: [Our trial ends on **Friday.**] fall/breath  [Please send the ^feedback before **Friday.**] fall/breath
- nucleus: group with "feedback" carries feedback: nucleus on "Friday.". Origin: model.
- notNucleus: group with "feedback" must not carry friday#2: nucleus on "Friday.". Origin: model.

**num-2** (numbers-units, executive)

- Text: Revenue grew 12 percent to $4.5 million in the third quarter.
- Produced: [Revenue grew 12 percent to **$4.5**] level/none  [million in the third **quarter.**] fall/breath
- noBreak: $4.5 | million: boundary between the two words. Origin: normalizer.

## Reading the numbers

- Boundaries: 5 of 265 `noBreak` expectations are violated (98.1% pass), spread over 5 of the 42 cases (37 pass every boundary expectation). The M4 target "all boundary cases pass" is not met. Dev has 3 violations in 175, holdout 2 in 90.
- Nucleus: 19 of 24 pass overall (dev 14 of 16, holdout 5 of 8); `notNucleus` is violated 5 times in 21 (dev 2 of 13, holdout 3 of 8). The counts are small, so a single case moves a percentage by several points. The two weak categories on dev are wh-focus and given-new, one case each.
- Lists: all 6 applicable hard tone expectations pass. Preferred question tones agree 4 of 7 (dev 3 of 5, holdout 1 of 2).
- No chunk fell back to the offline rules (0 of 23 main-run chunks) and every case reproduces its input exactly (42 of 42).
- Open review items (dev, five cases): the nucleus on `no` (cfocus-1, cfocus-2), on `who` (wh-1) and on `forty` (contrast-1) is correct in this run, and `was already | thinking` is not split in any of the 4 runs. The same sentence is cut at `thinking | about` in 4 of 4 runs, so the class of failure (a cap-driven cut inside a clause) remains. The wh-question in wh-1 ends in a rise where a fall is preferred.

## Failure causes, ranked by dev failures

Seven hard dev expectations fail (3 `noBreak`, 2 `nucleus`, 2 `notNucleus`, in 5 cases) plus 2 preferred tones. Code locations are in `src/lib/score`.

1. **`normalizePlan` turns correct model boundaries into wrong ones (2 `noBreak`: question-1 `talk | about`, num-2 `$4.5 | million`).** In both cases the model's raw plan was correct, and rerunning `normalizePlan` on the saved raw plan reproduces the final output exactly. `shouldMerge` (`normalize.ts:403`) merges any group that starts with a word in `PREPOSITIONS`, and that set contains infinitive `to` and `in` (`normalize.ts:350`, merge rule at line 421). It merges up to 11 tokens, but the group cap is 8 (`normalize.ts:8`), so `splitOversized` cuts the merged group again. In question-1 the model's `[Do you have a minute] [to talk about the schedule?]` becomes one 10-token group, and `chooseSplit` (`normalize.ts:166`) prefers a cut after `talk` (about 7 tokens in, `about` is only a weak penalty for the next word) over the model's own cut after `minute`. In num-2 three groups merge into 11 tokens and the cut lands after `$4.5`, because `million` is penalized only as the word before a cut and never as the word after it, and `NUMBER_WORDS` (`normalize.ts:390`) holds spelled-out numbers only. `chooseSplit` has no penalty for a verb followed by its preposition (`talk | about`). The normalizer also does real work: on dev it rescues 4 expectations the raw plan failed (title-2, dash-2, contrast-2, report-2) and introduces 2, so the fix is to make merge and split agree, not to remove either.
2. **The prompt has no rule for a wh-word as focus or for a given final word (2 cases, 4 expectations: wh-2 `Who deleted it?`, given-2 `before Friday`).** The model's raw plan puts the nucleus on the given word (`deleted`, `Friday`) and nothing downstream corrects it. `prompt.ts:43` (rule 2) says "move it earlier for contrast, givenness, or emphasis" but gives no wh-question or repeated-adverbial case, and the Clear preset text (`presets.ts:91`) says to default to the final content word. The same model gets wh-1 right and wh-2 wrong, so it follows the rule when the context is strong and not otherwise.
3. **A cap-driven cut falls inside a clause (1 `noBreak`: long-1 `thinking | about`).** The raw plan already contains it: `nobody celebrated, because everyone was already thinking` (7 tokens) then `about the next deadline.` Rule 1 (`prompt.ts:42`) says to split an over-long group "at a clause boundary", and the model cuts at its length budget instead of before `because`. The normalizer reproduces the cut: `shouldMerge` joins the two groups into 11 tokens, and `chooseSplit` cuts again after `thinking`. It starts at the third token of a group, so the comma after `celebrated,` is never a candidate, and among the remaining cuts every earlier one lands on an auxiliary, an adverb or a conjunction and is penalized.
4. **Question tones (2 preferred failures).** The model gives `rise` to the wh-question `And who is going to tell them?` and `fall` to the yes/no question `Do you have a minute … schedule?` Rule 5 (`prompt.ts:46`) names only "a genuine yes/no question" as a rise and says nothing about wh-questions. `defaultTone` (`normalize.ts:53`) returns `rise` for any token ending in `?`, so a forced split inside a wh-question also rises. Preferred only, so it does not enter the hard numbers.

Not a failure cause, but a cost: the review pass makes 32 calls for 30 annotation calls (48% of all 67 calls). On dev it rescues 0 expectations and introduces 0; on the holdout it rescues 0 and introduces 1 (aggregate). The audit that triggers it flags groups that start on `When`, `that` or `about` and groups that end on `them?` (`audit.ts:20` and `audit.ts:24`: any boundary word counts, whatever the punctuation), which are correct groupings. Output properties outside these expectations (anchors, tones) can still change in review and are not measured here.

Holdout, aggregate only: the normalizer introduces 2 `nucleus` and 2 `notNucleus` failures there and rescues 0 and 1, the opposite of dev. Look at that path (`pickNucleus`, `normalize.ts:471`, and `findNucleus`, `lexicon.ts:71`) when the holdout is opened after tuning.

## Three changes expected to fix the most dev failures

1. Make merge and split consistent in `normalize.ts`: stop treating infinitive `to` as a preposition in `shouldMerge`, skip a merge whose result exceeds `MAX_GROUP_TOKENS`, add a verb + preposition penalty and a digit/currency/ordinal unit rule to `chooseSplit`. Targets question-1 and num-2: 2 hard failures.
2. Add two nucleus rules with one example each to `prompt.ts` rule 2 and the Clear preset text: a wh-word takes the nucleus when the rest of the clause is already given; a word or final adverbial repeated from the previous sentence is deaccented. Targets wh-2 and given-2: 4 hard failures, so the largest single gain.
3. In rule 1 and in `chooseSplit`, prefer a cut before a subordinating conjunction (`because`, `when`, `that`) over a cut at the length budget. Targets long-1: 1 hard failure and the open `was already | thinking` class. Question tones (cause 4) follow as a small prompt and `defaultTone` change.

Together these cover all 7 hard dev failures. Changes 1 and 3 touch the normalizer, which also rescues 4 dev expectations today, so the dev table has to be rerun after each of them.

## Limits of this baseline

- **Budget.** 67 of 70 calls were used. Review calls took 48% of them. The four preset twins (`~clear` entries) were skipped because 3 calls were left for 2 chunks plus a context call. The preset comparison in the Presets section therefore compares different texts per preset.
- **Packed runs, not isolated cases.** Two cases share a chunk and a batch shares one context brief. The review reported the open items failing in isolation on `ee80602`. Since then the context pass and review loop (`4c4c7df`), the pause and tone rule (`448e2e8`) and the forced-split rule (`1a4e73f`) have landed, and this run packs cases, so the open items passing here does not show which of these made the difference. Running the five open items one by one needs about 10 calls.
- **Variance.** 4 runs of 6 cases. The raw model responses differ in every call (0 of 9 annotation and 0 of 9 review responses in runs 1 to 3 match run 0), but the final grouping is identical in all 6 cases and no expectation changes (0 of 47). Nuclei differ between runs in aux-1 and long-1, on words no expectation covers. `normalizePlan` absorbs the sampling noise for these expectations. The context brief is cached in the process, so its own variance is excluded. This is a lower bound on variance, from a set that is mostly boundary expectations.
- **Small expectation counts.** 24 `nucleus`, 21 `notNucleus`, 9 list tones (6 applicable) and 7 preferred tones. The `noBreak` set is large (265) but its violation rate is 2%, so a single failure moves it by about 0.4 points.
- **Expectation coverage.** Cases check boundaries and nucleus placement where a teacher would agree. They do not check anchors, tone on non-list groups, weak forms or links, so a clean table does not mean the whole annotation is right.
- **Preset claims.** `normalizePlan` takes one input that depends on the preset, `fuse` (`annotate.ts` passes `preset !== "clear"`). Every other difference between presets comes from prompt text. On these texts Clear groups are not shorter (5.69 words per group against 5.31 and 6.50 for the two Natural runs) and are not followed by a pause more often (23 of 26 groups against 26 of 29 and 12 of 14). The Clear prompt asks for at most one link per group, yet 2 of 26 Clear groups carry two, because the deterministic link fill (`normalize.ts:709` to `728`) allows two per group in every preset. The texts differ per preset, so this is a profile and not a test of the preset descriptions in `presets.ts`; the twins would settle it.
