# Chinese copy and UI review

**Date:** 2026-11-29  
**Scope:** all Chinese strings in `src/lib/copy.ts`, `research-content.ts`, `presets.ts`, `samples.ts`, `privacy/page.tsx`, and `research/page.tsx`; Chinese desktop and mobile layouts.

## Method

I extracted every Chinese string and checked it against three questions:

1. Does it sound like Chinese written for this product, or like an English sentence with Chinese words?
2. Does it use one term consistently (韵律谱 / 谱面 / 意群 / 调核 / 次峰 / 弱读 / 合读 / 连读 / 语调)?
3. Does the claim survive translation, or did the English hedge disappear?

I also applied the general lessons from the `lieflat-less-ai-tone` corpus study: avoid literal Europeanized constructions, dense enumeration, mechanical "不是 A 而是 B" repetition, and punctuation that only exists because the English had it.

## Decisions

| Before | After | Why |
|---|---|---|
| 房间 / 选择房间 | 场合 / 选择场合 | "Room" is a product metaphor; Chinese "房间" reads as a physical room. |
| 深度阅读 | 精读模式 | "Deep read" is a slower annotation pass, not reading deeply. |
| 给这段稿子打谱 / 打谱 | 生成韵律谱 / 生成谱面 | "打谱" is niche music jargon; the action should be obvious. |
| 贴合 | 合读 | "贴合" literally means physically sticking; "合读" says what the reader does. |
| Spokely 乐谱 | Spokely 韵律谱 | The artifact is a prosody score, not a musical score. |
| 你的稿子，被认真对待。 | 稿子是你的，处理方式要讲清楚。 | Removes the passive translationese and says what the page does. |
| 不是玄学，是语音学。 | 每条标注，都有研究出处。 | The new claim is narrower and true: sources, not proof. |
| 承载信息，不只是装饰。 | 它承载信息，不只是装饰。 | Keeps the point but makes the subject explicit. |
| 我们修不好听者。 | 听者不是我们能修好的。 | Less literal, more natural spoken Chinese. |
| 强初稿 | 初稿 | "Strong draft" is an English sales phrase; the caveat is already clear. |

## The "精读模式" switch

The knob previously had no explicit `left` inset, so its static position sat at the right of the track and the checked state translated it outside the 44 px track. It now uses `left-0.5` plus a 20 px translate. Measured at 1440 px: track `x=460, w=44`; knob `x=463…483, w=18`; both states stay inside.

## Empty-looking citations

The homepage "证据" cards use `text-paper/40` at 9px for the source row on `#1e1a15`. The Sweller row in particular read as an empty box. Changed to `text-paper/70` at 10px and a stronger divider; all six citations now have visible text. The card body was also raised from `paper/55` to `paper/70`.

## Mobile first run

- Added a compact onboarding paragraph for screens under 640 px; the full explanation stays on desktop.
- Added a sticky bottom "生成韵律谱" action. The in-flow button is hidden on mobile until a score exists, so there is exactly one action and no duplicate tab stop.
- The sticky action disappears once a score exists; "重新生成" and "换一种读法" remain in the score area.

## Verification

- 1440 / 1200 / 1024 / 390 / 375 / 320 px: no horizontal overflow on `/`, `/studio`, `/research`, `/privacy`.
- All six homepage citation rows have non-empty text and 70% opacity.
- Switch knob inside track in both states.
- `pnpm test` 34/34; `pnpm exec playwright test` 5/5; `pnpm build` passes.
- Real live annotation returns six score lines with no console errors.

## Remaining English terms

`Wells`, `Brazil`, `Gilbert`, `NASA-TLX`, `SUS`, `B1–B2`, `LLM`, `DOI`, and citation titles stay in English because they are proper names or standard research terms. "Vlog" stays because it is the word Chinese creators actually use.
