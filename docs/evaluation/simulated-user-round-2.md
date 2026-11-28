# Simulated user round 2 — after P0 fixes

**Date:** 2026-11-29 04:30 CST  
**Target:** working tree at 04:29 (committed as the next `fix:` snapshot)  
**Method:** Playwright/Chromium, one real annotation call plus a mocked demo on mobile. No interviewer, no listener study; this is a task/regression pass, not efficacy evidence.

## Scenarios and results

| Scenario | Result |
|---|---|
| Landing, EN | No “native-like” / “像母语者”; hero reads “A natural, connected flow — in your own accent.” Card is labelled “STYLE EXAMPLE · NATURAL FLOW”. |
| Studio first run | Clear & global is selected by default. A visible boundary line says “A rehearsal aid, not a grading tool…”. |
| Real score, 24 words | 4 lines, fallback-free, anchor + join mark present. Score line text reconstructs the script exactly (`Hi, I'm Maya,` / `and I'm a senior finance major at NYU.` / `Most of us can write the words.` / `The hard part` / `is the music.`). |
| Copy original | Clipboard equals the submitted script byte-for-byte. |
| Preset change after score | Stale banner appears (“The script or settings changed…”). |
| Teleprompter | Focus token `rgb(247,240,228)` on `rgb(15,13,10)` ≈ 16:1; previous focus restored to Rehearse after Escape. |
| Mobile 375 px | All 6 demo groups render on one physical line; no horizontal overflow. Dense 8-word group uses the 0.82em fit rule. Hanging indent still exists for real long groups that wrap. |
| Chinese landing | No “像母语者”; “你自己的口音” present; horizontal overflow 0. |
| Console | No page errors; no hydration mismatch. |
| Privacy | “No account, no server-side script database”; providers’ retention/training terms disclosed; audio cache and 16+ disclosed; private security advisory link; no public deletion request. |

## Residual risks (not hidden)

- One real call is not a sample. The latest six-run eval is 6/6 content exact, 0 function endings, 0 function nuclei, 0 invalid links, 0 fallbacks, max 8 words except one deliberate 9-word group when every break would cut a phrase; that is still an invariant/plausibility check, not an expert gold standard.
- Mobile dense lines can drop to ~13.8 px on a 375 px screen. That is a readability tradeoff for keeping one group on one line; the hanging indent is the fallback when a real long group still wraps.
- Anchor and contrast are not yet separately typed. The current cap allows one secondary mark; a contrast that should move the nucleus can still be displayed as an anchor.
- No listener pilot; no claim that the score improves comprehensibility.
- TTS audio is a synthetic General American voice, disclosed as a reference model, not a neutral standard.
