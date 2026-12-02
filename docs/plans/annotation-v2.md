# Annotation v2: a score the voice can follow, and a voice the score can describe

Branch `feat/annotation-v2`. Started 2026-12-02. Owner: the coding agent; the
user accepts the result at the end.

## Goal

The page and the reference audio describe the same reading. Where the voice
pauses, the page shows a boundary; where the page marks a nucleus or a tone,
the voice does it, as far as a prompt-driven TTS can be made to. Every visual
cue has a stated basis in the project's research (`research/01`, `research/02`)
and every claim about agreement is measured on real audio.

## Starting point (measured, 2026-12-02)

- Continuous playback sends one TTS request per paragraph. The voice places its
  own pauses at punctuation (0.3–0.9 s, measured). The score's pauses are
  inserted only between clips.
- A paragraph request carries only the LAST group's prosody: on the talk sample
  the page marks 5 nuclei (question, completely, meeting, grammar, interrupted)
  and the voice is told only "strongest stress: interrupted".
- Word-level stress/tone instructions are a weak nudge: 12 repeat calls in an
  earlier robustness check did not separate prosody-on from prosody-off
  (`docs/handoff-2026-12-01.md` §3.5). Punctuation and text are the levers the
  voice reliably follows.
- Open review items (`docs/evaluation/expert-prosody-review.md`, final
  snapshot): the model's own `was already | thinking` split still survives
  (reproduced in `.tmp/probe-v2.ts`); complement and wh-focus nuclei are wrong
  (`She said no` → nucleus on "said"); preset descriptions claim differences the
  output does not show. The `noSplit` 10-token cap violation no longer
  reproduces.
- Visual layer: defaults are focus, links, tones and pauses on; weak forms and
  joins off. Weak forms render at `#5e5446`, 0.86 em, weight 390. No density
  limit, no audit of how many cues one word carries, no dark-mode-specific rule.

## Measures (the loop runs on these)

All measured on the fixed sample scripts (interview, talk, launch, demo) plus a
hard-case set. External calls are bounded per iteration and reported.

| ID | Measure | How | Target |
|---|---|---|---|
| M1 | Pause agreement | Groq word timestamps on real paragraph clips. Voice pause = inter-word gap ≥ 250 ms. Precision and recall of voice pauses against score boundaries whose pause is micro/breath/beat; also the share of `none` boundaries where the voice paused. | Set after baseline; recall and precision both up, no regression on naturalness (user preferred paragraph flow). |
| M2 | Nucleus agreement | Per group, the word with the highest prominence (RMS energy × duration × F0 excursion over the word span from Groq timestamps, numpy only). Agreement = that word is the marked nucleus (or the anchor, reported separately). | Baseline, then up. |
| M3 | Tone agreement | F0 slope over the final voiced part of each group's last stressed word vs the marked tone (fall / rise / level; fall-rise and rise-fall reported but not scored). | Baseline, then up. |
| M4 | Annotation correctness | Hard-case set with expected boundaries and nuclei (aux+verb, verb+complement, complement focus, wh-focus, contrast, lists, titles, numbers, questions). Real DeepSeek calls. | All boundary cases pass; nucleus pass rate reported. |
| M5 | Visual grammar | Automated audit over rendered scores: cues per 100 words, visual dimensions per word, weak-form contrast in light and dark themes (WCAG ≥ 4.5:1), no hue-only encoding, print/greyscale survival. | Every rule in `research/02` §5 that the product adopts is checked by a test. |
| M6 | Invariants | `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm e2e`; flattened tokens equal input. | Always green. |

M1–M3 are agreement between two machine outputs, not correctness. A
disagreement can mean the score is wrong or the voice is; the loop decides
which side to move from listening and from the research, not from the number
alone.

## Workstreams

1. **Measurement harness (M1–M3).** `scripts/eval-concordance.ts` plus a small
   Python/numpy prominence and F0 helper. Low local compute: no local ASR,
   numpy pitch only, one process.
2. **Push the score into the voice.** Candidates, each A/B-measured on M1–M3 and
   by ear before adoption:
   - Passage prosody that describes every line (all nuclei, per-line tones),
     not the last group only.
   - Voice-facing punctuation: add a comma to the TTS text (never the page) at a
     score boundary marked micro/breath where the text has none, so the voice
     pauses where the page says. Verification ignores punctuation, so it still
     checks words.
   - Keep what fails out; record negative results.
3. **Make the score match how English is spoken (M4).** Boundary rules
   (aux/degree adverb + verb, verb + complement), complement and wh-focus
   nuclei, prompt and deterministic repair, preset rules that are real or copy
   that stops claiming them.
4. **Visual grammar (M5).** A written spec (`docs/visual-grammar.md`) mapping
   each dimension to its encoding and its evidence grade, then the code:
   density budget, one nucleus + one tone mark per line, weak-form contrast
   floor and no opacity-only weak forms in dark mode, confidence-aware
   rendering, a legend that matches what is drawn.
5. **Close the loop for the reader.** During paragraph playback the page should
   still show which line is being spoken. Estimate line timing from the clip
   (no runtime ASR) and verify the estimate against Groq timestamps offline.

6. **Chinese name for the artifact.** The zh UI calls the output 谱面 / 韵律谱
   (about 50 strings in `copy.ts`, `research-content.ts`, `README.zh-CN.md`).
   谱面 is rhythm-game and sheet-music jargon, and 韵律 reads as poetic rhyme to
   most readers. What the user gets is their own script with reading marks, so
   the zh noun becomes 标注稿 (the marks: 标注; the action: 开始标注). English
   "score" stays. One commit, so the user can drop it at acceptance.

## Loop

Each iteration: pick the measure furthest from target → hypothesis → smallest
change → measure (bounded real calls) → listen where audio changed → keep or
revert → record the numbers in `docs/evaluation/annotation-v2-log.md`.

Budgets per iteration unless stated: DeepSeek ≤ 60 calls, MiMo ≤ 60 provider
calls, Groq ≤ 60 calls. Local work runs one heavy process at a time under
`nice`.

## Rules

- The text is never changed on the page; voice-facing punctuation exists only
  in the TTS request and is covered by tests.
- No claim in copy or docs that the voice follows word-level stress; only what
  is measured.
- Defaults the user already chose stay unless the user changes them: paragraph
  playback, links on by default (control of, reword and).
- Commit per change on this branch; no push to `main` until the user accepts.
