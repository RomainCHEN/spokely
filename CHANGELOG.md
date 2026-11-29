# Changelog

## v0.1.2 — 2026-11-29

Small-print cleanup.

- Removed the duplicated studio promise block and the separate top intro; the page title and the form now carry the workflow.
- Removed decorative card metadata, the floating “rehearsal aid” badge, the hero’s third repeated promise, the demo note, the plain-view note, and the “or paste your own” helper.
- Merged the latency and privacy lines into one, and folded the TTS voice disclosure into the single AI-draft note.
- Shortened the B/C/D evidence legend and removed the legend hover hint.
- Kept the disclosures that do real work: fictional samples, the DeepSeek request notice, the AI-draft/voice caveat, the evidence legend, and onboarding.

## v0.1.1 — 2026-11-29

Chinese-language quality pass and UI polish.

- Rewrote the Chinese interface as Chinese, not a translation of the English: "场合" instead of "房间", "生成韵律谱" instead of "打谱", "合读" instead of "贴合", "精读模式" instead of "深度阅读".
- Standardized terms: 韵律谱 / 谱面 / 意群 / 调核 / 次峰 / 弱读 / 合读 / 连读 / 语调.
- Rewrote the Chinese research page, FAQ, privacy page, preset descriptions, and sample hints; removed literal "承重证据", "可加性", "comprehensibility", "native-like" and similar calques from the Chinese prose.
- Fixed the "精读模式" switch knob: it now has an explicit left inset and stays inside its track in both states.
- Restored visibility of every citation row in the homepage "证据" cards (opacity 40% → 70%, 9px → 10px); the Sweller card no longer looks empty.
- Added a compact mobile onboarding summary so the first score is visible without a clipped card.
- Added a sticky mobile "生成韵律谱" action, with the duplicate desktop button hidden on small screens.
- All 34 unit tests, 5 Playwright tests, and the production build pass.

## v0.1.0 — 2026-11-29

First public beta.

- Paste an English script, get a streaming prosody score without changing a word.
- Four presets: Natural flow, Clear & global, Executive presence, Storyteller.
- US / UK annotation models; layer controls for focus, weak forms, chunks, links, tone, pauses.
- Clitic display (`I'm a` → `I'm‿a`) with a curated whitelist; original spacing preserved in copy/export.
- Stylized pitch contour under the nucleus; short thought groups (target 3–8, cap 9).
- Per-line reference audio (MiMo), full-screen teleprompter, print/PDF, copy, JSON export.
- Confidence marker + “Try another reading”.
- Bilingual UI (EN / 中文), research page, privacy page.
- Unit tests, mocked E2E tests, and a real-model annotation evaluation.
