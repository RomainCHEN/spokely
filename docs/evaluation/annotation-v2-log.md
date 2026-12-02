# Annotation v2 loop log

One entry per iteration: what changed, what it was measured on, the numbers,
and whether it was kept. Plan: `docs/plans/annotation-v2.md`.

## Baseline (2026-12-02)

Inputs: 11 captured DeepSeek paragraphs (`.tmp/v2/scores-baseline.json`), 3
fresh MiMo takes each; 42 hard cases (28 dev, 14 holdout).

| Measure | Baseline | Ceiling / note |
|---|---|---|
| M1 pause pair accuracy (≥ 0.25 s) | 0.935 [0.925–0.955] | take-to-take ceiling 0.964 |
| M1 recall breath / micro | 0.85 / 0.50 | 52 of 54 micro and all breath boundaries sit on punctuation |
| M1 precision | 0.76 [0.68–0.89] | 17 voice pauses inside lines over 3 takes, 1 repeats |
| M2 nucleus agreement (duration) | 0.49 [0.42–0.53] | chance 0.35; only duration is usable, confounded by final lengthening |
| M3 tone agreement (nucleus to end) | 0.55 | "all fall" scores 0.66; corpus marks no rise |
| M4 noBreak violations | 5 / 265 (dev 3, holdout 2) | target 0 |
| M4 nucleus pass | 19 / 24 (dev 14/16, holdout 5/8) | |
| M4 notNucleus violations | 5 / 21 | |
| M4 list tones / preferred question tones | 6/6, 4/7 | |
| Review pass share of DeepSeek calls | 48% (32 of 67) | changed no dev expectation |

Calls: MiMo 67, Groq 40, DeepSeek 67.

Decisions from the baseline:

- Not building "describe every line's nucleus" in the paragraph request yet:
  the instructed last group scored no better than uninstructed groups (0.48 vs
  0.50). Re-measure before building.
- M2 and M3 can show that a change moves nothing; they cannot show that one
  works. Listening decides those.
- Round 1 targets M4 (normalizer merge/split, clause-boundary cuts, wh and
  given-word nuclei, question tones, sentence end ≥ breath, review trigger)
  and M5 (visual grammar spec and checks).

## Round 1a: normalizer and prompt (commit `434fe11`, kept)

Changes: merge/split consistency (infinitive "to", cap on merges, number +
unit, aux + verb and verb + preposition penalties), clause-boundary cuts,
given-word and wh-word nucleus repair, wh/yes-no question tone defaults,
sentence end ≥ breath, narrower review trigger. Prompt examples use new
sentences, not the dev case texts.

| Measure (dev, 28 cases) | Baseline | Offline replay of baseline raw plans | Real run (28 calls) |
|---|---|---|---|
| noBreak violations | 3 / 175 | 0 / 175 | 0 / 175 |
| nucleus | 14 / 16 | 16 / 16 | 15 / 16 |
| notNucleus violations | 2 / 13 | 0 / 13 | 1 / 13 |
| preferred question tones | 3 / 5 | 3 / 5 | 5 / 5 |
| fallbacks | 0 | 0 | 0 |
| review share of DeepSeek calls | 48% | n/a | 29% |

Remaining dev failure: `What happens if the client says no?` puts the
nucleus on "says" (model; it passed in the baseline, so one run cannot tell
the prompt change from sampling noise).

Corpus effect (`.tmp/v2/scores-r1.json` vs baseline, 55 groups): demo
`The hard part is the delivery.` none/level → breath/fall; talk-2 splits
`the delivery was one thing | that did the convincing.` No nucleus changed.
Paragraph TTS requests: 11, identical texts, the 8 approved requests still
match. Breath-group chunk report: 26 → 27 requests, 0 mid-phrase clip ends.

Not done: holdout not opened; one dev run only (baseline had 4).

Checks: `tsc` clean and 223/223 unit tests on the commit in a clean worktree.

## Round 1b: visual grammar (commit `345f8e3`, kept)

Spec `docs/visual-grammar.md` (rules R1–R10), one implementation in
`src/lib/score/cues.ts`, checks in `tests/visual-grammar.test.ts` (reads
`globals.css`) and `tests/e2e/visual-grammar.spec.ts`.

| Rule | Before | After |
|---|---|---|
| ≤ 2 visual dimensions per word (default layers) | 4 words had 3 | 0 |
| Modals, negation, numbers, names never weak | "can" weak in 3 of 3 samples | 0 |
| Line-end "?" contrast on the rehearsal stage | 3.36:1 | 12.30:1 |
| Stressed-syllable tint in print | dropped | kept |
| Legend lists everything drawn | missing pause, ?, ! (compact: peak) | complete, uses page classes |
| Weak-form text contrast (light / stage / print) | 6.37–6.88 / 9.63 / 7.46 | unchanged, passes |
| Cue density, default layers (per 100 words) | 64.9–75.7 | unchanged; research's 8–12 is untested and below one nucleus per group |

Screenshots: `docs/evaluation/screenshots/visual-grammar/` (before/after,
light, stage, print, 390 px).

Checks on the working tree: `tsc`, 309/309 unit, build, 32/32 e2e.

Page pause durations and the voice agree already: micro 0.22 s on the page
vs 0.25 s median in the voice, breath 0.65 s vs 0.66 s.
