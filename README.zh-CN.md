<p align="right"><strong>简体中文</strong> · <a href="./README.md">English</a></p>

<p align="center">
  <a href="https://spokely.z-chen.dev">
    <img src="docs/readme/hero-zh.svg" width="100%" alt="Spokely：你的稿子，本来就会说。给英文稿子标出意群、重音、弱读、连读和语调，一个字不改。">
  </a>
</p>

<h1 align="center">Spokely</h1>

<p align="center">
  <strong>把英文稿子，标成一页能直接读的稿。一个字不改。</strong><br>
  意群、调核、弱读、连读、语调，全部标在页面上。给知道每个词、但一开口就像在念的人。
</p>

<p align="center">
  <a href="https://spokely.z-chen.dev"><img alt="在线试用" src="https://img.shields.io/badge/live-spokely.z--chen.dev-C2412B?style=flat-square"></a>
  <a href="https://github.com/RomainCHEN/spokely/releases"><img alt="最新版本" src="https://img.shields.io/github/v/release/RomainCHEN/spokely?style=flat-square&amp;color=191510"></a>
  <a href="./LICENSE"><img alt="MIT 许可" src="https://img.shields.io/badge/license-MIT-5F7355?style=flat-square"></a>
  <img alt="测试" src="https://img.shields.io/badge/tests-191%20unit%20%C2%B7%2031%20e2e-5F7355?style=flat-square">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-191510?style=flat-square">
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> ·
  <a href="#页面怎么读">页面怎么读</a> ·
  <a href="#怎么工作">怎么工作</a> ·
  <a href="#证据与边界">证据与边界</a> ·
  <a href="https://github.com/RomainCHEN/spokely/tree/main/research">研究笔记</a>
</p>

<p align="center">
  <a href="https://spokely.z-chen.dev">
    <img src="docs/screenshots/studio-zh.png" width="100%" alt="Spokely 工作台：左边是稿子，右边是标出六个意群的标注稿，上面是图层开关，下面是图例。">
  </a>
  <br>
  <sub>工作台里的 37 词示例。标注稿是 AI 初稿，不是评分。</sub>
</p>

---

## 它是什么

大多数 AI 写作工具会改写你的英文。Spokely 反过来：保留你的词、标点和口音，只补上词典不给的那一层——**意群在哪里断、重音落在哪个词、哪些词要退后、声音在哪里连起来。**

词典给每个词一个稳定的形状；真实说话会压缩、连读、重新调节。非母语者常常每个词都认识，读出来还是像在念，因为没人把这一页的韵律标出来。

Spokely 是**开口前的排版层**，不是口音评分。它不给口音打分，不承诺“像母语者”，也不把自己叫口音矫正。

示范音可以按**全文、段落、句群或意群**播放。全文会边生成边播放，不用一行行点播放键。语速可以在 0.85×–1.5× 之间调，声音和停顿一起变。

> **不能破的规则：** 模型只能返回词的下标。页面上的每个词和标点都来自你的原稿；客户端确认完整还原之后，才会显示标注稿。

## 页面怎么读

| 页面上的标记 | 意思 | 怎么读 |
|---|---|---|
| **加粗 + 下面有弧线** | 调核，主要的音高移动 | 让音高落在这里 |
| 空心点 | 次峰，更早的第二个重音 | 轻轻抬一下 |
| 偏小偏细的词 | 弱读 | 读得更快、更轻 |
| 词间细弧线 | 连读 | 把前一个词的尾音接到下一个词 |
| 小弧线 + 小号 `a` | 合读（`I'm a`） | 读成一个单位，别重读 `a` |
| 行与行之间多出的空白 | 停顿 | 换气 |
| 小小的 `?` | 不止一种合理读法 | 换一种读法 |
| 小小的 `!` | 这一行的示范音没能确认读对，朗读时跳过了 | 点这一行播放，再试一次 |

一组就是一口气，目标 **3–8 个词**。只有在怎么切都会切断短语时，才允许放到 9 个词。窄屏上长意群可能续到第二行，左侧竖线表示它还是同一组。

## 快速开始

```bash
git clone https://github.com/RomainCHEN/spokely.git
cd spokely
pnpm install
cp .env.example .env.local
# 填入 DEEPSEEK_API_KEY 和 MIMO_API_KEY
pnpm dev
```

打开 <http://localhost:3000>。落地页是静态的；工作台会请求 API。

### 环境变量

| 变量 | 必填 | 用途 |
|---|---|---|
| `DEEPSEEK_API_KEY` | 是 | 韵律标注 |
| `DEEPSEEK_BASE_URL` | 否 | 默认 `https://api.deepseek.com` |
| `ANNOTATION_MODEL` | 否 | 默认 `deepseek-flash` |
| `MIMO_API_KEY` | 需要示范音时 | 参考音 |
| `MIMO_BASE_URL` | 否 | 默认 `https://api.xiaomimimo.com/v1` |
| `TTS_MODEL` / `TTS_VOICE` | 否 | 默认 `mimo-v2.5-tts` / `mimo_default` |
| `ASR_MODEL` | 否 | 核对每段示范音的语音识别模型，默认 `mimo-v2.5-asr` |
| `DAILY_WORD_BUDGET` | 否 | 单实例演示额度，默认 60,000 |
| `RATE_LIMIT_REQUESTS_PER_HOUR` | 否 | 每个 IP 每小时的标注请求数，默认 40 |
| `RATE_LIMIT_WORDS_PER_DAY` | 否 | 每个 IP 每天的标注字数，默认 20,000 |
| `TTS_REQUESTS_PER_HOUR` | 否 | 每个 IP 每小时的语音服务调用数，默认 240（缓存命中不计） |
| `DAILY_TTS_BUDGET` | 否 | 单实例每天的语音服务调用额度，默认 2,000（缓存命中与并入进行中请求的调用不计）。一段示范音通常算 2 次（合成 + 核对），重试时最多 6 次 |

Key 只放在服务端，不要加 `NEXT_PUBLIC_`。

> **在自己的反向代理后面自建时：** `clientIp()` 只在 Vercel 自己的边缘网络上信任 `x-vercel-forwarded-for`（客户端在那里无法设置它）。离开 Vercel 后，它会退回到 `x-real-ip` / `x-forwarded-for`，而直连的客户端**可以**伪造这两个头，除非你的反向代理先删掉入站请求里的这两个头，再写入自己的值。按 IP 限流的可信度取决于这层代理配置；即使客户端伪造 IP，共享的 `DAILY_WORD_BUDGET` 仍然有效。

> **字数额度不等于 provider 调用次数。** 一次 1,000 词的标注会切成约 10–12 个 chunk；每个 chunk 最多包含一次主调用、两轮 review 和一次 JSON 重试，另加一次整篇 context 调用，因此一次请求最多可能触发约 40–50 次 DeepSeek 调用（实际通常更少，review 与重试只在需要时发生）。评估自建成本时按这个倍数估算；`DAILY_WORD_BUDGET` 限制的是文本量，不是 provider 调用次数。

### 常用命令

| 命令 | 作用 |
|---|---|
| `pnpm dev` | 开发服务器 |
| `pnpm build` | 生产构建 |
| `pnpm lint` | TypeScript 检查 |
| `pnpm test` | 191 个 Vitest 单元测试（标注引擎、朗读单元、标注编排、播放分段，以及 TTS 核对与并发） |
| `pnpm e2e` | 31 个 Playwright 界面测试（标注与语音 API 均为模拟） |
| `pnpm eval` | 真实模型评估，写入 `docs/evaluation/annotation-eval.md` |

## 怎么工作

```mermaid
flowchart LR
  A[你的稿子] --> B[分词]
  B --> C[DeepSeek 分段标注]
  C --> D[完整性校验与修复]
  D --> E[标注稿]
  E --> F[工作台 · 提词器 · 打印 · JSON]
```

服务端先把稿子分词。模型只标词的下标，不返回文字。客户端用 NDJSON 流式接收（`start → paragraph* → done`），所以前面的行会先出现，不用等整篇完成。

修复层做的是“无聊”的事：补覆盖、修边界、验连读、限制组长度、选调核、平滑语调；模型失败时退回确定性的离线规则。这样某一段出错，只会让那一段退回离线标注，不会凭空改字。

示范音跟着标注稿走。连续播放时，每段合成一段音频，语音把整段连着读，在标点处自己停顿。段与段之间插入标注稿标的停顿时长；标点后的 `beat`（刻意的 1.5 秒停顿）也会另起一段音频。超过单次请求上限的段落只在句末切开。每段音频在播放或缓存之前，服务端会先用语音识别转写，再和原稿逐词比对。对不上就重新合成；仍然对不上的那一行会被跳过并标上 `!`，不会播出来。

<details>
<summary><strong>项目结构</strong></summary>

```text
src/app
  ├─ page.tsx                 落地页
  ├─ studio/page.tsx          粘贴 → 预设 → 标注稿 → 图层 → 提词器 → 导出
  ├─ research/page.tsx        证据、反证、参考文献
  ├─ privacy/page.tsx         存了什么、什么会离开浏览器
  └─ api
      ├─ annotate/route.ts    流式 DeepSeek 标注
      └─ tts/route.ts         经过核对的 MiMo 示范音，带内存缓存

src/lib/score
  ├─ tokenize.ts              保留原词，切段落和 chunk
  ├─ annotate.ts              逐 chunk 编排、review、兜底
  ├─ prompt.ts                系统与用户提示词、预设、变体
  ├─ normalize.ts             修覆盖和边界，校验连读与合读
  ├─ fallback.ts              确定性的节奏规则
  ├─ assemble.ts              统计、最终标注稿、停顿时长
  ├─ playback.ts              按意群切示范音、停顿间隔
  └─ tts-prosody.ts           给语音的逐组重音与语调说明

src/lib
  ├─ ai/mimo.ts               合成、核对重试、缓存
  ├─ ai/mimo-asr.ts           语音识别客户端
  ├─ speech-verify.ts         转写与原稿比对
  ├─ speech.ts                只作用于音频的文本规范化、请求切分
  ├─ audio-trim.ts            在浏览器里裁掉每段首尾静音
  ├─ playback-speed.ts        语速档位；停顿随语速缩放
  ├─ rate-limit.ts            按 IP 限流与每日额度
  └─ origin-guard.ts          拒绝跨站浏览器请求

src/components/studio
  ├─ studio-client.tsx        工作台状态、标注流、播放
  └─ teleprompter.tsx         按目标时长控制滚动的提词器
```

</details>

## 证据与边界

最新六轮评估（3 篇稿子 × 2 个预设）检查的是**原文完整性和标注合理性**，不是专家基准：

| 检查 | 结果 |
|---|---|
| 原文完全还原 | 6/6 |
| 功能词结尾 | 0 |
| 功能词调核 | 0 |
| 无效连读 | 0 |
| 出现三个重音的组 | 0 |
| 离线兜底 | 0 |
| 组长 | 目标 3–8；无法安全切分时允许一个 9 词 |
| 延迟 | 55–113 词约 1.9–3.5 秒 |

完整结果在 [`docs/evaluation/annotation-eval.md`](docs/evaluation/annotation-eval.md)。也要说清楚边界：

- **还没有听者实验。** 在做过被试内实验之前，不声称标注能提高可理解度。
- **调核和对比只是建议。** 模型会看错；最后用耳朵判断。
- **韵律只是一层。** 音段准确度也影响理解（Quamer et al., 2025）。
- **说清楚消不掉偏见。** 2025 年元分析发现，可理解度高时口音偏见仍在（Maindidze & Randall, 2025）。
- **示范音只有一种合成通用美音。** 是一种读法，不是要模仿的标准口音。
- **示范音可能读错词。** 它偶尔会把首字母缩写读乱（NYU），或把不常见的词换掉（prosody）。每段音频播放前都会用语音识别和原稿核对，对不上就重新生成；反复核对不过的那一行会被跳过，而不是被修好。
- **限流按服务器实例计算**；托管版每次最多 1,000 词。

研究页和 [`research/`](research/) 里有反证、效应量和我们拿不到全文的论文。引用放在那里，是让人查的。

## 隐私

- 没有账号，也没有服务器端稿件数据库。上一次会话留在浏览器的 `localStorage`，点“清空这次会话”就能删。
- 开始标注时，稿子会发给 DeepSeek；点播放时，一行会发给小米 MiMo。服务商按各自条款处理。请不要贴机密材料。
- 托管版面向 16 岁及以上用户。需要纯本地部署，可以自建。

完整说明见[线上隐私页](https://spokely.z-chen.dev/privacy)。

## 部署

托管版（`spokely.z-chen.dev`）通过 Vercel 的 Git 集成从 `main` 自动部署。下面的手动命令用于自建项目，或没有启用 Git 集成的部署：

```bash
pnpm build
vercel --prod
```

环境变量放在 Vercel 项目里，不要提交进仓库。`/api/annotate` 和 `/api/tts` 的 `maxDuration = 60`，流式返回，不需要数据库。自建时用 `pnpm build && pnpm start`，前面的反向代理不要缓冲 NDJSON。

## 技术栈

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Motion · Zod · Vitest · Playwright · DeepSeek · 小米 MiMo · Vercel。

## 参与

欢迎 issue 和聚焦的 PR。先看 [`CONTRIBUTING.md`](CONTRIBUTING.md)。改标注引擎时跑单元测试；改界面时跑 Playwright。改产品说法时，顺手改对应的研究笔记。

## 许可

MIT。见 [`LICENSE`](LICENSE)。

## 致谢

研究笔记覆盖语音学、二语发音、CALL、HCI 和社会心理学，并明确写出证据**不支持**什么。发现错误请开 issue；引用就是拿来核对的。

<p align="center"><sub>如果这页对你有用，点个 Star。让更多人找到一个更安静的排练方式。</sub></p>
