# Annotation evaluation

Generated: 2026-11-28T20:51:57.393Z

| Sample | Preset | Words | Groups | Avg | Min | Max | <3 | 3-peak | Content exact | Function endings | Function nuclei | Anchors | Anchor problems | Invalid links | Weak content | Fusions | Fallbacks | Latency |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---|---:|---:|
| launch | natural | 55 | 9 | 6.1 | 3 | 8 | 0 | 0 | yes | 0 | 0 | 4 | 0 | 0 | 0 | 1 | 0 | 2640 ms |
| launch | clear | 55 | 9 | 6.1 | 3 | 8 | 0 | 0 | yes | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 1918 ms |
| talk | natural | 113 | 20 | 5.7 | 2 | 9 | 1 | 0 | yes | 0 | 0 | 6 | 0 | 0 | 1 | 0 | 0 | 3512 ms |
| talk | clear | 113 | 20 | 5.7 | 2 | 9 | 1 | 0 | yes | 0 | 0 | 7 | 0 | 0 | 1 | 0 | 0 | 3104 ms |
| interview | natural | 102 | 18 | 5.7 | 3 | 8 | 0 | 0 | yes | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 | 3115 ms |
| interview | clear | 102 | 18 | 5.7 | 3 | 8 | 0 | 0 | yes | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 | 3208 ms |

## Details

### launch · natural
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: none
- fusions: I'm a
- anchors: 4 (problems: none)
- group sizes: min 3, max 8, <3: 0, 3-peak: 0
- tones: {"fall-rise":3,"fall":5,"rise":1}

### launch · clear
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: none
- fusions: none
- anchors: 5 (problems: none)
- group sizes: min 3, max 8, <3: 0, 3-peak: 0
- tones: {"fall-rise":2,"fall":5,"level":2}

### talk · natural
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: —
- fusions: none
- anchors: 6 (problems: none)
- group sizes: min 2, max 9, <3: 1, 3-peak: 0
- tones: {"fall":10,"fall-rise":7,"rise":2,"level":1}

### talk · clear
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: —
- fusions: none
- anchors: 7 (problems: none)
- group sizes: min 2, max 9, <3: 1, 3-peak: 0
- tones: {"fall":10,"level":3,"fall-rise":6,"rise":1}

### interview · natural
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: none
- fusions: none
- anchors: 6 (problems: none)
- group sizes: min 3, max 8, <3: 0, 3-peak: 0
- tones: {"fall":12,"level":1,"fall-rise":5}

### interview · clear
- function-word group endings: none
- nuclei on function words: none
- invalid links: none
- weak content words: none
- fusions: none
- anchors: 6 (problems: none)
- group sizes: min 3, max 8, <3: 0, 3-peak: 0
- tones: {"fall":11,"fall-rise":5,"level":2}

## Reading the numbers
- `Content exact` compares the flattened token text with the submitted paragraph. It must always be yes.
- `Function endings` counts groups ending on a closed-class word; a healthy score should be near zero.
- `Function nuclei` counts nuclei on closed-class words; near zero is expected.
- `Anchors` counts groups with a secondary peak; `Anchor problems` must stay at zero.
- `Min`, `<3`, and `3-peak` expose one-token tails and three-peak groups that averages hide. A 2-token group is acceptable when it is a complete short clause (`get interrupted?`, `I'm Wei,`), not when it is a stranded tail.
- `Invalid links` is an orthographic plausibility check, not a phonetic gold standard.
- `Weak content` counts content words marked stress 0. A few deaccented content words are legitimate; many are a warning.
- `Fusions` lists only the whitelisted clitics.