# Annotation evaluation

Generated: 2026-11-28T20:20:45.841Z

| Sample | Preset | Words | Groups | Avg group | Max | Content exact | Function endings | Function nuclei | Anchors | Anchor problems | Invalid links | Weak content | Fusions | Fallbacks | Latency |
|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---|---:|---:|
| launch | natural | 58 | 9 | 6.4 | 9 | yes | 0 | 0 | 4 | 0 | 0 | 1 | 1 | 0 | 3242 ms |
| launch | clear | 58 | 9 | 6.4 | 9 | yes | 0 | 0 | 4 | 0 | 0 | 1 | 1 | 0 | 2164 ms |
| talk | natural | 110 | 19 | 5.8 | 9 | yes | 0 | 0 | 7 | 0 | 0 | 1 | 0 | 0 | 4616 ms |
| talk | clear | 110 | 19 | 5.8 | 9 | yes | 0 | 0 | 7 | 0 | 0 | 1 | 0 | 0 | 4342 ms |
| interview | natural | 102 | 18 | 5.7 | 8 | yes | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 3929 ms |
| interview | clear | 102 | 17 | 6 | 10 | yes | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 1 | 4362 ms |

## Details

### launch · natural
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: like
- fusions: I'm a
- anchors: 4 (problems: none)
- tones: {"rise":2,"fall":6,"fall-rise":1}

### launch · clear
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: like
- fusions: I'm a
- anchors: 4 (problems: none)
- tones: {"fall-rise":2,"fall":5,"level":2}

### talk · natural
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: —
- fusions: none
- anchors: 7 (problems: none)
- tones: {"fall":10,"fall-rise":7,"rise":1,"level":1}

### talk · clear
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: —
- fusions: none
- anchors: 7 (problems: none)
- tones: {"fall":11,"fall-rise":6,"rise":1,"level":1}

### interview · natural
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: none
- fusions: none
- anchors: 4 (problems: none)
- tones: {"fall":12,"level":1,"fall-rise":4,"rise":1}

### interview · clear
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: none
- fusions: none
- anchors: 5 (problems: none)
- tones: {"fall":10,"level":4,"fall-rise":3}

## Reading the numbers
- `Content exact` compares the flattened token text with the submitted paragraph. It must always be yes.
- `Function endings` counts groups ending on a closed-class word; a healthy score should be near zero.
- `Function nuclei` counts nuclei on closed-class words; near zero is expected.
- `Anchors` counts groups with a secondary peak; `Anchor problems` must stay at zero.
- `Invalid links` is an orthographic plausibility check, not a phonetic gold standard.
- `Weak content` counts content words marked stress 0. A few deaccented content words are legitimate; many are a warning.
- `Fusions` lists only the whitelisted clitics.