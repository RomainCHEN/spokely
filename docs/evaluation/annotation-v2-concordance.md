# Score and voice concordance: baseline

How far the reference audio agrees with the page's reading marks, measured on real paragraph clips. Measures M1 (pause), M2 (nucleus) and M3 (tone) of `docs/plans/annotation-v2.md`. Two machine outputs are compared, so a disagreement says one of them differs, and listening decides which. Run instructions are at the top of `scripts/eval-concordance.ts`; the signal measures are in `scripts/prosody_features.py`.

Every number is computed per take (take 1, 2 and 3 of each paragraph) and written as mean [min–max] across the three takes.

## Input

| Item | Value |
|---|---|
| Scores | `.tmp/v2/scores-baseline.json`: the 11 captured DeepSeek plans of `.tmp/raw-corpus.json` (launch, talk, interview, demo) through the current `normalizePlan` and `passageChunks`. Each paragraph is one request. 54 groups per take. |
| Audio | 33 clips, 3 takes of each paragraph, requests exactly as the app sends them (preset `clear`, hints and last-group prosody from `passageChunks`, style from `styleForRequest`), verified by the length check and MiMo recognition. Fresh synthesis against the provider, no cache. |
| Reused clips | Take 1 of interview 0–3 and talk 0–3 (8 clips) come from the earlier A/B runs. Their text, hints and prosody equal the current request (checked against the pre-`448e2e8` normalizer and the current code); style text and preset are unchanged. |
| Word timings | Groq `whisper-large-v3-turbo` word timestamps. Interview 3 take 3 and demo 0 take 3 have none (call cap), so take 3 covers 9 of 11 paragraphs. |
| Calls | MiMo 67 provider calls of 80 (25 new clips, 8 reused; 17 of the 67 calls were retries inside the app's verification loop: appended words, a 38 s clip for 15 words, transcript mismatches). Groq 40 of 40: 30 transcriptions and 10 rate-limit retries; one more transcription was copied from an earlier run. |
| Alignment | 863 of 866 score word tokens (99.7%) and 860 of 861 Groq words (99.9%). The only unaligned token is `percent.` in interview 2 (Whisper writes "30%"). |

## Method

- **Alignment.** Needleman-Wunsch over lower-cased units (hyphen parts, digits spoken out, no punctuation). Similar spellings score as matches (`ok`/`okay`, `toward`/`towards`). Unmatched words are skipped. A score boundary is measured only when both neighbouring words are aligned to adjacent Groq words.
- **M1 pause.** Silence is measured on the waveform: the longest run of 10 ms frames under the clip's 95th-percentile level minus 30 dB (about −44 dB), between the midpoints of the two words. A voice pause is a silence of at least 0.25 s; 0.15 s is reported too. Whisper gaps are not used for lengths.
- **M2 nucleus.** Per word: F0 peak in semitones above the clip's median voiced F0 (`f0`), the same peak above the group's own declination line (`f0d`), mean RMS dB over the word's active frames (`rms`), peak RMS dB (`rmspk`), active duration z-scored per syllable-count bucket over the run (`dur`). F0 and RMS are z-scored within the clip. `combinedAll` is the mean of `f0`, `rms` and `dur`. `kept` is the mean of the components that pass the sanity rule below. Candidates are the group's aligned content words plus the marked nucleus. Agreement means the top candidate is the marked nucleus. Groups need an aligned nucleus and two candidates (46 of 51 groups per take).
- **M3 tone.** Slope of the F0 line (Theil-Sen) over the last voiced 250 ms of the group's final voiced stretch, in semitones; and the change from the nucleus's F0 peak to the median of the group's last five voiced frames. Fall below −2 st, rise above +2 st, else level. Scored for marked fall, rise and level. Fall-rise and rise-fall are tabulated only. The page marks no `rise` and no `rise-fall` anywhere in this corpus (take 1: 26 fall, 17 fall-rise, 11 level).
- **Take-to-take ceiling.** For a boundary or group measured in all three takes: the share of take pairs that agree, and the best agreement a fixed prediction could reach against a random take (mean of the majority share).

## Instrument validation

**Pitch tracker** (YIN on 16 kHz audio, 25 ms hop 10 ms, F0 60–450 Hz, frames more than 10 st under the clip median dropped). Generated harmonic signals, 1.2 s, noise added to the stated SNR:

| Signal | Median error (cents) | 95th percentile (cents) | Octave errors |
|---|---|---|---|
| steady 180 Hz, clean / 20 dB / 10 dB | 0.06 / 0.13 / 0.99 | 0.06 / 0.28 / 3.7 | 0 |
| rise 150→250 Hz, clean / 20 dB / 10 dB | 4.5 / 4.6 / 5.4 | 5.8 / 5.7 / 9.3 | 0 |
| fall 250→150 Hz, clean / 20 dB / 10 dB | 4.2 / 4.2 / 3.5 | 5.5 / 5.6 / 7.2 | 0 |
| steady 120 Hz, clean / 20 dB / 10 dB | 0.06 / 0.22 / 2.1 | 0.06 / 0.57 / 4.4 | 0 |
| steady 300 Hz, clean / 20 dB / 10 dB | 0.34 / 0.42 / 0.77 | 0.34 / 0.74 / 4.4 | 0 |

White noise alone is never voiced. The 250 ms tail slope recovers the true value (rise +1.84 st, fall −1.84 st, level 0) to within 0.006 st for the glides and 0.06 st for the noisy level cases. The glides show a constant bias of 4 to 5 cents.

**Real clips.** `.tmp/v2/f0-launch-1.t3.png`, `.tmp/v2/f0-demo-0.t2.png` and `.tmp/v2/f0-interview-2.t1.png` plot waveform, RMS and F0 with the Whisper word starts. On all three the F0 track is continuous inside voiced stretches, absent in silences and consonants, and falls at phrase ends where the waveform shows it. Two failure modes appear and are handled or stated:

- Creak at phrase ends drops to about 80 Hz in a 215 Hz voice (octave-down). Frames more than 10 st under the clip median are treated as unvoiced. Before this rule tail slopes of −15 to −25 st appeared; afterwards the tail slopes of sentence-final falls lie between −10 and +11 st.
- Fast rising onsets reach 400 to 450 Hz (+10 to +12 st). They look like genuine expressive peaks and are kept. They inflate the `f0` peak of word-initial words.

There is no ground truth F0 for real clips. The error on real speech is therefore not stated as a number. Of the groups, 22% (tail) and 8% (nucleus to end) have too few voiced frames and are left out of M3.

**Silence.** On a generated signal with true 0.15 s gaps the measured silences are 0.13–0.14 s. Against ffmpeg `silencedetect` at the same threshold on 10 real boundaries (4 over 0.4 s, 3 between 0.15 and 0.4 s, 3 under 0.1 s): mean absolute difference 0.044 s, largest 0.18 s (`this: | I`, mine 0.37 s, ffmpeg 0.19 s). ffmpeg tests single samples, so soft sounds near the threshold split a silence there; the RMS frames merge it. Whisper gaps are narrower than the measured silence by a median 0.25 s (mean 0.19 s, 10th to 90th percentile −0.10 to +0.41 s over 81 pauses of at least 0.25 s). Whisper's word end is later than the voice's offset by a median 0.11 s. Whisper gaps are not used for pause lengths for this reason.

**Prominence measures.** A generated five-word sequence with the third word accented (+4 st, +6 dB, 1.5 times longer) under a falling baseline, with 80 ms of edge error on every word span: `f0`, `f0d`, `rms`, `rmspk` and `dur` each rank the accented word first.

**Component sanity on the voice.** The test uses the language only. A component is kept when the word it ranks first is a function word less often than a random word of the group (44%) and the marked nucleus ranks better than a random candidate (mean rank under 2.12).

| Component | Top word is a function word | Marked nucleus mean rank | Decision |
|---|---|---|---|
| `f0` | 0.35 | 2.54 | dropped |
| `f0d` | 0.34 | 2.20 | dropped |
| `rms` | 0.67 | 2.29 | dropped |
| `rmspk` | 0.37 | 2.18 | dropped |
| `dur` | 0.25 | 1.65 | kept |

`rms` prefers function words, so it is unreliable. The F0 and peak-level components pick content words but rank the marked nucleus no better than chance, so they carry no usable evidence for the marked word. `dur` is confounded by phrase-final lengthening: its top word is the last content word in 53% of groups. The marked nucleus is the last content word in 76% of groups, so agreement on `dur` partly measures position. M2 numbers are the weakest of the three measures. Whisper word spans (offset by up to 0.2 s) and the absence of forced alignment are the limit; local ASR is not used.

## M1 pause agreement

Boundaries per take: 28–33 marked (micro 16–19, breath 12–14, beat none), 7–9 `none`, 207–250 pairs of words inside a line.

| | voice pause ≥ 0.25 s | voice pause ≥ 0.15 s |
|---|---|---|
| Recall, all marked boundaries | 0.65 [0.58–0.70] | 0.78 [0.73–0.85] |
| Recall, micro | 0.50 [0.42–0.56] | 0.70 [0.63–0.79] |
| Recall, breath | 0.85 [0.79–0.93] | 0.87 [0.83–0.93] |
| Marked boundaries with punctuation | 0.66 [0.59–0.72] | 0.79 [0.75–0.88] |
| Marked boundary without punctuation (1 boundary, measured in 2 takes) | 0.00 | 0.00 |
| Precision (voice pauses at a marked boundary) | 0.76 [0.68–0.89] | 0.52 [0.46–0.57] |
| `none` boundaries where the voice paused | 0.07 [0.00–0.11] | 0.20 [0.14–0.22] |
| Voice pauses per take | 27.0 [26–28] | 46.7 [45–49] |
| of which at a marked boundary | 20.3 [19–23] | 24.3 [21–28] |
| of which at a `none` boundary | 0.7 [0–1] | 1.7 [1–2] |
| of which inside a line | 6.0 [2–9] | 20.7 [19–24] |
| Pair accuracy (marked = pause predicted) | 0.935 [0.925–0.955] | 0.892 [0.868–0.911] |

Silence by the page's pause type (seconds; page durations micro 0.22, breath 0.65):

| Page pause | Median | Mean | 90th percentile | Share ≥ 0.25 s | Share ≥ 0.15 s |
|---|---|---|---|---|---|
| none (8 per take) | 0.05 [0.03–0.07] | 0.11 | 0.24 | 0.07 | 0.20 |
| micro (18) | 0.25 [0.17–0.30] | 0.27 | 0.49 | 0.50 [0.42–0.56] | 0.70 |
| breath (13) | 0.66 [0.65–0.68] | 0.57 | 0.84 | 0.85 [0.79–0.93] | 0.87 |
| inside a line (236) | 0.04 [0.03–0.04] | 0.05 | 0.14 | 0.03 | 0.09 |

Every breath boundary and 52 of the 54 micro boundaries across the takes sit at punctuation, so the page's marks and the voice's pauses share a cause. Breath at a sentence end is nearly always paused (31 boundaries over the three takes, 29 paused). Micro at a comma is paused at 0.25 s in half the cases and its median silence (0.25 s) is close to the page's 0.22 s. The one micro boundary without punctuation (interview 3, `kind of work | at a larger scale`) was not paused in the 2 takes that measured it.

Voice pauses of at least 0.25 s inside a line, each with the take and silence:

| Context (`|` marks the pause) | Takes (s) |
|---|---|
| by thirty percent. Not \| by working harder, but | 1 (0.37), 3 (0.26) |
| story is this: I \| started in finance, moved | 1 (0.32) |
| the messy part, the \| part where the data | 1 (0.32) |
| while others, with better \| grammar, get interrupted? | 1 (0.26) |
| erase your accent; we're \| here to show you | 1 (0.27) |
| shape the line. A \| script can carry the | 1 (0.45) |
| Hi, \| I'm Maya, and I'm | 1 (0.26) |
| Maya, and I'm a \| senior finance major at | 2 (0.25) |
| I worked with spent \| three years listening. They | 2 (0.28) |
| Hi, \| I'm Maya, and I'm (launch 0) | 3 (0.26) |
| words and the delivery \| at the same time. | 3 (0.28) |
| and the delivery at \| the same time. | 3 (0.36) |
| in a meeting, while \| others, with better grammar, | 3 (0.34) |
| a meeting, while others, \| with better grammar, get | 3 (0.25) |
| meeting, while others, with \| better grammar, get interrupted? | 3 (0.25) |
| with better grammar, get \| interrupted? | 3 (0.42) |
| do with rhythm, with \| where the speaker paused, | 3 (0.36) |

Take 3 of the talk paragraph chops one line into four pieces; takes 1 and 2 read it through. Only the pause after `Not` repeats in two takes.

## M2 nucleus agreement

46 [40–49] of 51 [45–54] groups per take are eligible. A random candidate would be right in 0.35 [0.34–0.35] of them. The marked nucleus is the last content word in 0.76 [0.72–0.78]. Function words are 0.44 of a group's words.

| Component | Agreement | Nucleus or anchor | Mean rank of the marked nucleus | Rank ≤ 2 | Top = last content word | Top is a function word |
|---|---|---|---|---|---|---|
| `f0` | 0.21 [0.14–0.27] | 0.34 | 2.54 | 0.52 | 0.21 | 0.34 |
| `f0d` | 0.34 [0.28–0.47] | 0.47 | 2.21 | 0.65 | 0.34 | 0.34 |
| `rms` | 0.27 [0.25–0.31] | 0.35 | 2.30 | 0.67 | 0.25 | 0.67 |
| `rmspk` | 0.32 [0.29–0.37] | 0.44 | 2.18 | 0.67 | 0.24 | 0.37 |
| `dur` (= `kept`) | 0.49 [0.42–0.53] | 0.52 [0.47–0.55] | 1.66 [1.57–1.77] | 0.87 [0.82–0.92] | 0.53 | 0.26 [0.18–0.30] |
| `combinedAll` | 0.37 [0.31–0.42] | 0.45 | 2.24 | 0.63 | 0.37 | 0.27 |

The combination used is `kept` = `dur`. Split by position: the last group of each request is the only one that carries a prosody instruction (nucleus, weak words, tone). Pooled over the takes, its nucleus agreement on `dur` is 15 of 31 groups (0.48); the earlier groups reach 53 of 107 (0.50). The instruction does not raise agreement.

## M3 tone agreement

| | Last 250 ms | Nucleus to end |
|---|---|---|
| Groups with enough voicing | 0.78 [0.76–0.81] | 0.92 [0.91–0.93] |
| Agreement, scored tones | 0.40 [0.33–0.43] | 0.55 [0.48–0.64] |
| Same agreement if every group were marked fall | 0.41 [0.33–0.50] | 0.66 [0.63–0.69] |
| Agreement where marked fall | 0.46 [0.42–0.53] | 0.67 [0.61–0.73] |
| Agreement where marked level | 0.28 [0.18–0.43] | 0.32 [0.22–0.45] |
| Measured fall / level / rise | 0.37 / 0.28 / 0.35 | 0.60 / 0.31 / 0.09 |
| Sentence-final groups | 0.46 [0.39–0.50] | 0.68 [0.67–0.70] |
| Clause-final groups | 0.39 [0.00–0.67] | 0.47 [0.25–0.67] |

Confusion, groups per take (marked tone in rows, measured class in columns):

| Marked | Last 250 ms: fall / level / rise | Nucleus to end: fall / level / rise |
|---|---|---|
| fall | 8.0 / 6.3 / 3.0 | 13.7 / 6.3 / 0.3 |
| level | 3.0 / 2.3 / 3.7 | 6.7 / 3.3 / 0.3 |
| fall-rise (reported only) | 4.0 / 2.3 / 7.0 | 8.0 / 5.0 / 3.3 |

The last group of a request carries the tone instruction ("end with a falling pitch"). Pooled over the takes, 14 of 24 of these groups agree with the marked fall on the last 250 ms (0.58) and 21 of 25 on nucleus-to-end (0.84), against 0.31 and 0.45 for the earlier groups. Every request's last group also ends a sentence, so instruction and position are not separated here.

## Take-to-take ceiling

The best any score can reach against a random take.

| Measure | Take pairs that agree | Ceiling | Score on the same items |
|---|---|---|---|
| Pause at ≥ 0.25 s (242 boundaries measured in 3 takes) | 0.93 | 0.96 | 0.94 |
| Pause at ≥ 0.15 s | 0.87 | 0.94 | 0.89 |
| Peak word, `dur` (40 groups) | 0.67 | 0.83 | 0.48 |
| Peak word, `combinedAll` | 0.68 | 0.84 | 0.36 |
| Peak word, `f0` / `f0d` / `rms` / `rmspk` | 0.63 / 0.48 / 0.73 / 0.41 | 0.80 / 0.72 / 0.86 / 0.68 | 0.21 / 0.32 / 0.27 / 0.31 |
| Tone class, last 250 ms (23 groups) | 0.57 | 0.77 | not applicable |

At 0.25 s a boundary is paused in all 3 takes in 5% of cases, in none in 84%, and in some takes only in 11%. At 0.15 s the mixed share is 19%.

## The ten most telling disagreements

1. **A sentence end marked `none`** (demo 0): `…the hard part is the delivery. | We're not here to erase…`. The score marks no pause after the period. The voice is silent for 0.70 s in both takes with word timings.
2. **A breath the voice does not make** (talk 3): `So today, | I'm going to show you…`. The score marks `breath` (0.65 s). The voice leaves 0.09, 0.03 and 0.01 s.
3. **A micro that is half a second** (talk 1): `Prosody was part of the answer | — not the whole answer.` The score marks `micro` (0.22 s); the voice pauses 0.43, 0.53 and 0.46 s at the dash.
4. **A colon the voice stretches by take** (talk 1): `…asked listeners one question: | how much effort did that take?` Marked `micro`; the silence is 0.73, 0.40 and 0.29 s.
5. **A voice pause inside a line** (interview 2): `…by thirty percent. Not | by working harder, but…`. The page shows no boundary after `Not`; the voice pauses 0.37 s (take 1) and 0.26 s (take 3).
6. **One line chopped into pieces** (talk 0, take 3): `…in a meeting, while | others, with | better grammar, get | interrupted?`. Pauses of 0.34, 0.25, 0.25 and 0.42 s inside lines the page draws without a boundary; takes 1 and 2 have none there.
7. **Peak on the wrong word** (launch 1): `We're not here to erase your accent;` is marked on `erase`. The longest word is `accent;` in all three takes (`erase` ranks third of its candidates).
8. **Peak on an early word** (interview 2): `Last year, our team cut delivery time` is marked on `time`. The longest word is `year,` in all three takes.
9. **A rise on a level line** (launch 1): `we're here to show you one` is marked `level`. The last 250 ms rise by +5.4, +9.3 and +5.0 st.
10. **Three contours for one line** (interview 2): `and we rebuilt the route plan around them.` is marked `fall`. The last 250 ms move +5.6, +1.5 and −5.1 st in the three takes, a rise, a level and a fall for the same text and request.

## What the numbers say about the first changes

- **Score, pause.** Pair accuracy is 0.935 against a ceiling of 0.964, because every marked boundary already sits on punctuation. The one deterministic gap is a sentence-final group with pause `none` (disagreement 1, 0.70 s in 2 of 2 measured takes); the voice pauses at 29 of 31 sentence-final breath boundaries. A sentence end gets at least `breath`.
- **Voice request, pause.** The one micro boundary without punctuation was not paused in 2 of 2 takes. The 17 inside-line pauses are spread over the takes (7, 2 and 8) and only one repeats. A comma added to the TTS text at such boundaries is the lever with evidence. This corpus has too few of them to measure a gain; the hard-case set supplies them.
- **Voice request, prosody.** The instructed last group does not reach higher nucleus agreement than the uninstructed groups (0.48 against 0.50), and the voice's peak word differs between takes in a third of groups (pair agreement 0.67). Describing every line's nucleus has no support in this baseline. Re-measure it on the same scores before building it.
- **Score, nucleus.** The marked nucleus is the last content word in 76% of groups. In 8 of 40 groups all three takes put the longest word on the same word that is not the marked nucleus (disagreements 7 and 8 are two of them). Which side is right needs listening.
- **Instrument.** `dur` is the only usable M2 component and it is confounded by final lengthening. Forced alignment would replace Whisper word spans. Until then M2 can show that a change moves nothing, and cannot show that it works.
