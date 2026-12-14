<p align="right"><strong>简体中文</strong> · <a href="./README.md">English</a></p>

<p align="center">
  <a href="https://spokely.z-chen.dev">
    <img src="docs/readme/hero-zh.svg" width="100%" alt="Spokely：你的稿子，本来就会说。给英文稿子标出意群、重音、弱读、连读和语调，一个字不改。">
  </a>
</p>

<h1 align="center">Spokely</h1>

<p align="center"><strong>把英文稿子，标成一页能直接读的稿。一个字不改。</strong><br>
给知道每个词、一开口却像在念的英语非母语者。</p>

<p align="center">
  <a href="https://spokely.z-chen.dev"><img alt="在线试用" src="https://img.shields.io/badge/live-spokely.z--chen.dev-C2412B?style=flat-square"></a>
  <a href="./LICENSE"><img alt="MIT 许可" src="https://img.shields.io/badge/license-MIT-5F7355?style=flat-square"></a>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-191510?style=flat-square">
</p>

<p align="center">
  <a href="#它是什么">它是什么</a> ·
  <a href="#页面怎么读">页面怎么读</a> ·
  <a href="#怎么工作">怎么工作</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#证据与边界">证据与边界</a> ·
  <a href="https://spokely.z-chen.dev/research">研究</a>
</p>

<p align="center">
  <a href="https://spokely.z-chen.dev">
    <img src="docs/readme/studio-zh.png" width="100%" alt="Spokely 工作台：左边是稿子，右边是标出六个意群的标注稿，上面是图层开关，下面是图例。">
  </a>
  <br>
  <sub>工作台里的 37 词示例。标注稿是 AI 初稿，不是评分。</sub>
</p>

---

## 它是什么

大多数 AI 写作工具会改写你的英文。Spokely 反过来：保留你的词、标点和口音，只补上词典不给的那一层——**意群在哪里断、重音落在哪个词、哪些词要退后、声音在哪里连起来。**

词典给每个词一个稳定的形状；真实说话会压缩、连读、重新调节。非母语者常常每个词都认识，读出来还是像在念，因为没人把这一页的韵律标出来。

Spokely 是**开口前的排版层**，不是口音评分。它不给口音打分，不承诺“像母语者”，也不把自己叫口音矫正。

> **不能破的规则：** 模型只返回位置和简短的说明，不返回你的词。页面上的每个词和标点都来自你的原稿；客户端确认完整还原，才显示标注稿。

## 页面怎么读

| 页面上的标记 | 意思 | 怎么读 |
|---|---|---|
| **加粗 + 下面有弧线** | 调核，主要的音高移动 | 让音高落在这里 |
| 带底色的音节 | 词里重读的那个音节 | 多给一点分量 |
| 空心点 | 次峰，更早的第二个重音 | 轻轻抬一下 |
| 偏小偏细的词 | 弱读 | 读得更快、更轻 |
| 词间细弧线 | 连读 | 把前一个词的尾音接到下一个词 |
| 小弧线 + 小号 `a` | 合读（`I'm a`） | 读成一个单位，别重读 `a` |
| 行与行之间多出的空白 | 停顿 | 换气 |
| 小小的 `?` | 不止一种合理读法 | 换一种读法 |
| 小小的 `!` | 这一行的示范音没能确认读对，朗读时跳过了 | 点这一行播放，再试一次 |

一组就是一口气，通常 **4–12 个词**，最多 14 个；能一口气读完的从句不拆开，只在从句和标点处断开。一行是一句话，意群之间用很淡的竖线标出换气处；句子太长时，在行内自然折行。

## 怎么工作

```mermaid
flowchart LR
  A[你的稿子] --> B[分词]
  B --> C[DeepSeek 分段标注]
  C --> D[完整性校验与修复]
  D --> E[标注稿]
  E --> F[工作台 · 提词器 · 打印 · JSON]
```

服务端把稿子分词，用 NDJSON 流式返回标注稿（`start → paragraph* → done`），前面的行会先出现，不用等整篇完成。修复层做的是“无聊”的事：补覆盖、修边界、验连读、限制组长度、选调核、平滑语调；模型失败时退回确定性的离线规则。这样某一段出错，只会让那一段退回离线标注，不会凭空改字。

示范音跟着标注稿走。可以按**全文、段落、句群或意群**播放，全文会边合成边播放，按一次就行；语速在 0.85×–1.5× 之间调，声音和停顿一起变。连续播放时，每段合成一段音频（超过单次请求上限的段落只在句末切开，单句超限时按意群切），语音把整段连着读，在标点处自己停顿；段与段之间插入标注稿标的停顿时长，标点后的 `beat`（刻意的 1.5 秒停顿）也会另起一段音频。每段音频播放或缓存前，服务端用语音识别转写，和原稿逐词比对。对不上就重新合成；仍然对不上的那一行会被跳过并标上 `!`，不会播出来。

**导出。** 工作台把标注稿存成 JSON、打印成排练稿，也可以把标注稿和它的示范音装进一个自包含的 `.svg`——「会说话的谱」。用浏览器打开这个文件，它会逐行播放示范音并高亮当前行；没有音频时，它就是一份完整可打印的谱。

<details>
<summary><strong>项目结构</strong></summary>

```text
src/app
  ├─ page.tsx                 首页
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

## 快速开始

```bash
git clone https://github.com/RomainCHEN/spokely.git
cd spokely
pnpm install
cp .env.example .env.local
# 填入 DEEPSEEK_API_KEY 和 MIMO_API_KEY
pnpm dev
```

打开 <http://localhost:3000>。首页是静态的；工作台会请求 API。`pnpm lint` 跑类型检查，`pnpm build` 跑生产构建。

### 检查

改动进入 `main` 前先跑这些检查：

```bash
pnpm lint   # 类型检查
pnpm test   # Vitest 单元测试
pnpm build  # 生产构建
pnpm e2e    # Playwright（chromium）；在独立端口启动自己的 dev server
```

`pnpm e2e` 会按测试进程推导端口，启动一个私有的 Next.js dev server，且绝不复用已有 server，因此不同 worktree 的并行运行不会共用一个端口。设置 `PLAYWRIGHT_BASE_URL=http://host:port` 可改为对现有 server 运行（不再启动任何 server），设置 `PLAYWRIGHT_PORT=4400` 可固定它启动的端口。

第一次先装浏览器：`pnpm exec playwright install chromium`。这些检查都不需要 provider key；e2e 会把 API 路由 stub 掉。

有一项测试刻意不打桩：`LIVE_SMOKE_URL=https://spokely.z-chen.dev pnpm smoke:live` 会在已部署的实例上用真实服务标注一段两句话的稿子，并播放其中一段，每次约 1 次标注和 1–2 次语音请求。它使用独立的 `playwright.live.config.ts`，不启动本地 server，因此默认的 `pnpm e2e` 不会运行它；不设置 `LIVE_SMOKE_URL` 时该测试会干净地跳过。

### 环境变量

| 变量 | 必填 | 用途 |
|---|---|---|
| `DEEPSEEK_API_KEY` | 是 | 韵律标注 |
| `MIMO_API_KEY` | 需要示范音时 | 参考音 |

Key 只放在服务端，不要加 `NEXT_PUBLIC_`。

<details>
<summary>可选设置</summary>

| 变量 | 默认值 | 用途 |
|---|---|---|
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | 标注接口 |
| `ANNOTATION_MODEL` | `deepseek-flash` | 标注模型 |
| `MIMO_BASE_URL` | `https://api.xiaomimimo.com/v1` | 语音接口 |
| `TTS_MODEL` / `TTS_VOICE` | `mimo-v2.5-tts` / `Mia` | 工作台提供女声 `Mia`、`Chloe` 和男声 `Milo`、`Dean`；旧值 `TTS_VOICE=mimo_default` 视为 `Mia`；未知值回退 `Mia` 并告警 |
| `ASR_MODEL` | `mimo-v2.5-asr` | 核对每段示范音的语音识别模型 |
| `DAILY_WORD_BUDGET` | 60,000 | 单实例演示额度，按词计 |
| `RATE_LIMIT_REQUESTS_PER_HOUR` | 40 | 每个 IP 每小时的标注请求数 |
| `RATE_LIMIT_WORDS_PER_DAY` | 20,000 | 每个 IP 每天的标注字数 |
| `TTS_REQUESTS_PER_HOUR` | 240 | 每个 IP 每小时的语音服务调用数，缓存命中不计 |
| `DAILY_TTS_BUDGET` | 2,000 | 单实例每天的语音服务调用额度，缓存命中与并入进行中请求的调用不计。一段示范音通常算 2 次（合成 + 核对），重试时最多 10 次 |

</details>

> **在自己的反向代理后面自建时：** `clientIp()` 只在 Vercel 自己的边缘网络上信任 `x-vercel-forwarded-for`（客户端在那里无法设置它）。离开 Vercel 后，它会退回到 `x-real-ip` / `x-forwarded-for`，而直连的客户端**可以**伪造这两个头，除非你的反向代理先删掉入站请求里的这两个头，再写入自己的值。按 IP 限流的可信度取决于这层代理配置；即使客户端伪造 IP，共享的 `DAILY_WORD_BUDGET` 仍然有效。

> **字数额度不等于 provider 调用次数。** 一次 1,000 词的标注会切成约 10–12 个 chunk；每个 chunk 最多包含四次 DeepSeek 调用（两次主调用尝试，加最多两轮 review，或一次 JSON 重试），另加一次整篇 context 调用，因此一次请求最多可能触发约 50 次 DeepSeek 调用（实际通常更少，review 与重试只在需要时发生）。评估自建成本时按这个倍数估算；`DAILY_WORD_BUDGET` 限制的是文本量，不是 provider 调用次数。

## 证据与边界

2026-11-28 的六轮评估（3 篇稿子 × 2 个预设）检查的是**原文完整性和标注合理性**，不是专家基准：

| 检查 | 结果 |
|---|---|
| 原文完全还原 | 6/6 |
| 功能词结尾 | 0 |
| 功能词调核 | 0 |
| 无效连读 | 0 |
| 出现三个重音的组 | 0 |
| 离线兜底 | 0 |
| 组长 | 目标 3–8；talk 的两轮各有一个 2 词组和一个 9 词组 |
| 延迟 | 55–113 词约 1.9–3.5 秒 |

也要说清楚边界：

- **还没有听者实验。** 还没有做过被试内实验，不声称标注能提高可理解度。
- **调核和对比只是建议。** 模型会看错；最后用耳朵判断。
- **重读音节的底色是保守的。** 只有多音节词才画。单音节词、发音词典里重音落在别的音节上的词、词典没有收录的词，一律不画。现有测试语料里 58 个 peak 丢掉 18 个（约 31%），保留 40 个；demo 的 3 个 peak 全部保留。宁可少画，不标错。
- **韵律只是一层。** 音段准确度也影响理解（Quamer et al., 2025）。
- **说清楚消不掉偏见。** 2025 年元分析发现，可理解度高时口音偏见仍在（Maindidze & Randall, 2025）。
- **示范音有四种合成通用美音**：女声 Mia、Chloe，男声 Milo、Dean。每种都是一种读法，不是要模仿的标准口音。
- **示范音可能读错词。** 它偶尔会把首字母缩写读乱（NYU），或把不常见的词换掉（prosody）。每段音频播放前都会用语音识别和原稿核对，对不上就重新生成。反复核对不过的片段会拆成更小的片段重读（段落拆成句群，再拆成句子，最后拆成意群）；每次朗读最多重读 12 个片段，仍然对不上、或超出这个上限的片段，对应的行会被跳过并在标注稿上标 `!`。较长的段落从一开始就按句群朗读，不再整段合成；连续三个段落的所有片段都没能播放时，朗读会停止。
- **限流按服务器实例计算**；托管版每次最多 1,000 词。

[研究页](https://spokely.z-chen.dev/research) 里有反证和这些边界背后的效应量。引用放在那里，是让人查的。

## 隐私

- 没有账号，也没有服务器端稿件数据库。上一次会话留在浏览器的 `localStorage`，点“清空这次会话”就能删。
- 开始标注时，稿子会发给 DeepSeek。播放示范音时，所选音色名和所播段落的文字会发给小米 MiMo 合成语音，合成出的音频会再发回 MiMo 做语音识别。服务商按各自条款处理。请不要贴机密材料。
- 托管版面向 16 岁及以上用户。需要纯本地部署，可以自建。

完整说明见[线上隐私页](https://spokely.z-chen.dev/privacy)。

## 部署

托管版（`spokely.z-chen.dev`）通过 Vercel 的 Git 集成从 `main` 自动部署。每次预览和生产部署都会先跑 `pnpm lint` 和 `pnpm test`，再跑 `pnpm build`，所以类型检查或单元测试失败会挡住这次部署；端到端测试仍只在本地和 PR 检查里跑。部署树会保留 `tests/` 和 `vitest.config.mts`，门禁才跑得到这些测试；`playwright.config.ts` 和端到端测试不参与部署。下面的手动命令用于自建项目，或没有启用 Git 集成的部署：

```bash
pnpm build
vercel --prod
```

环境变量放在 Vercel 项目里，不要提交进仓库。`/api/annotate` 流式返回 NDJSON，`/api/tts` 一次返回一段音频，两者的 `maxDuration` 都是 60，不需要数据库。自建时用 `pnpm build && pnpm start`，前面的反向代理不要缓冲 NDJSON。

## 用到的技术

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Motion · Zod · DeepSeek · 小米 MiMo · Vercel。

## 参与

欢迎 issue 和聚焦的 PR。

## 许可

MIT。见 [`LICENSE`](LICENSE)。

<p align="center"><sub>如果这页对你有用，点个 Star。让更多人找到一个更安静的排练方式。</sub></p>
