# Simulated user round 1

Generated: 2026-11-28T19:57:59.157Z

| Scenario | Success | Time | Key metrics | Console errors |
|---|---:|---:|---|---:|
| A-desktop-first-time | yes | 1551 ms | {"landingTime":191,"scoreTime":94,"lines":7,"contours":8,"fused":1,"dialog":1,"closed":true} | 0 |
| B-mobile-zh | yes | 2295 ms | {"overflow":0,"smallTargets":24,"h1":"稿子进来。谱子出去。"} | 0 |
| C-keyboard-teleprompter | yes | 1141 ms | {"focused":"Exit rehearsal","closed":true} | 0 |
| D-narrow-720 | yes | 1133 ms | {"overflow":0} | 0 |
| E-zh-research | yes | 2096 ms | {"hasCounter":1,"overflow":0} | 0 |

## Notes
- The annotation API is mocked with the demo score for repeatability; real-model latency is measured separately in annotation-eval.md.
- A = desktop first-time; B = mobile Chinese; C = keyboard teleprompter; D = narrow 720px viewport (200% zoom equivalent); E = Chinese research page.
- Screenshots: round1-desktop-studio.png, round1-mobile-zh.png, round1-narrow.png, round1-zh-research.png.

## Raw
```json
[
  {
    "name": "A-desktop-first-time",
    "elapsed": 1551,
    "errors": [],
    "success": true,
    "landingTime": 191,
    "scoreTime": 94,
    "lines": 7,
    "contours": 8,
    "fused": 1,
    "dialog": 1,
    "closed": true
  },
  {
    "name": "B-mobile-zh",
    "elapsed": 2295,
    "errors": [],
    "success": true,
    "overflow": 0,
    "smallTargets": 24,
    "h1": "稿子进来。谱子出去。"
  },
  {
    "name": "C-keyboard-teleprompter",
    "elapsed": 1141,
    "errors": [],
    "success": true,
    "focused": "Exit rehearsal",
    "closed": true
  },
  {
    "name": "D-narrow-720",
    "elapsed": 1133,
    "errors": [],
    "success": true,
    "overflow": 0
  },
  {
    "name": "E-zh-research",
    "elapsed": 2096,
    "errors": [],
    "success": true,
    "hasCounter": 1,
    "overflow": 0
  }
]
```