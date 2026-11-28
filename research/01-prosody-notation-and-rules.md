# 韵律标注与转写体系：面向 Spokely 的研究报告

> 版本 0.1 · 2026-11-29 · 范围：英语（以 GenAm / GB 为主）· 目标：在不改动原稿一个字的前提下，把韵律结构转成非母语者可在提词器上实时扫读的视觉提示。

## 执行摘要

本报告考察三大类韵律知识：**(A) 描写体系**（ToBI 家族、Halliday、Brazil、Wells、Gilbert、Chomsky/Halle、Bolinger）、**(B) 机器可读标准**（SSML、PLS、EmotionML、IPA/X-SAMPA/ARPAbet、TTS 厂商 JSON）与 **(C) 可操作的连读/弱读规则**。核心结论有五点。

1. **ToBI 是研究仪器，不是界面语言。** 它能精确区分六个基本音高重音（H*, L*, L+H*, L*+H, H+!H*, !H*；另有 L+!H*、L*+!H 等降阶变体）、三个短语重音、三个边界调和 0–4 级断指数 [1][3]，但符号密度、理论负载与音调类别间的一致性都不适合直接搬上提词器。Pitrelli 等人的经典可靠性研究给出 88% 的“某类音调成分有/无”一致性、81% 的“精确音调标签”一致性、92% 的“断指数误差不超过一级”一致性 [4]；音调类别越细，一致性越不稳。
2. **“少即是多”有证据，但“恰好 6 维”没有直接证据。** Rapid Prosody Transcription（RPT）证明未受训练的人也能用一元标签稳定标出“突显”和“边界” [13]；DIMA 用三个相互独立的层级（边界、音调、突显）把德语标注的 κ 做到 0.76–0.89 [11]；RaP 在多项指标上与 ToBI 打平或略优 [7]。但没有任何研究证明“4–6 维”是学习者的最优解。**6 维是工程假设，必须用 A/B 测试验证。**
3. **连读规则可以形式化，但几乎都不是强制规则。** 连读 /r/、侵入 /r/、滑音 /j/ /w/、同化、合并、省音、闪音都受方言、语速、文体、词频和韵律边界制约 [31][32][33][34]。规则引擎应输出 **obligatory / optional / dialect-specific** 三态，而不是“对/错”二态。
4. **标准层“成熟但不够用”。** SSML 1.1 能控制 break、prosody、emphasis、phoneme、mark [46]，PLS 能存发音词典 [47]，EmotionML 能标情绪 [48]；但它们都没有“核心重音/调核”“调群”“连读类型”这类韵律范畴。TTS 厂商的 JSON 只提供词/句/口型时间戳 [53][54][55]。**Spokely 需要自建一层 JSON 中间表示（IR），再把 IR 编译成 SSML 和视觉层。**
5. **产品上最大的风险不是“标得不够”，而是“标得过度且看起来权威”。** 重音、调群、语调含义都存在多种合法读法；把某一种读法画成唯一答案，会误导学习者，也会让引擎的置信度问题变成用户的朗读错误。

**方法与范围。** 本报告优先采用同行评审论文与经典专著；对所有 DOI 条目用 Crossref 精确查询核对标题、作者、年份、venue 与 DOI，并用 OpenAlex / Semantic Scholar 交叉验证；对无 DOI 的书/技术报告，用出版社、档案馆或项目页核对。示例音标以 GB/GenAm 的词典形为基准，语流形是“常见实现”，不是唯一实现；方言、语速、文体都会改变结果。

---

## 1. 现有韵律标注/转写体系

### 1.1 三条技术路线

现有体系大致分三路。**第一路是 Autosegmental-Metrical（AM）传统的 ToBI 家族**：把音高曲线分析成 H/L 目标点组成的音高重音、短语重音和边界调，再配一个独立的断指数层。**第二路是语篇/教学传统**：Halliday 的 tonality–tonicity–tone，Brazil 的 proclaiming/referring、key、termination，Wells 的 3Ts，Gilbert 的 Prosody Pyramid。**第三路是句法/语义传统**：Chomsky & Halle 的 Nuclear Stress Rule（NSR）与 Bolinger 对“重音可预测性”的批评。三路回答的问题不同：ToBI 问“音高事件是什么”，Halliday/Brazil 问“这个调在语篇里做什么”，NSR/Bolinger 问“哪个词该重读”。Gussenhoven 2004 则提供了把音高重音、边界调与焦点类型放在同一类型学框架中比较的现代综述 [30]。

### 1.2 ToBI 家族：符号、粒度与可靠性

| 体系 | 层级/符号 | 粒度 | 一致性证据 | 对非语言学家 | 对 Spokely 的判断 |
|---|---|---|---|---|---|
| **MAIN/MAE ToBI** | 音调层（基本：H*, L*, L+H*, L*+H, H+!H*, !H*；降阶变体：L+!H*, L*+!H；L-, H-, !H-；L%, H%, !H%）+ 断指数层（0–4）+ 词层 + 杂项层 | 音节/词/短语 | 88% 有/无、81% 精确音调、92% 断指 ±1 [4]；类别间差异大 [5] | 几乎不可读；需专门训练 | 作为内部特征集和 QA 参照，不作为 UI |
| **IViE** | 三个平行层：节奏层（P）、目标层（音高对齐）、音调层（音系类别）[9] | 音节/重音实现域 | 以专家标注为主，本报告未发现公开的系统一致性研究 | 比 ToBI 更复杂 | 跨方言比较的设计思想可借用；符号不可借用 |
| **GToBI** | 德语版 ToBI；音调层 + 断指层，有专门的德语标注指南 [10] | 音节/短语 | 有标注指南与传统，但非英语 | 不可直接用于英语 | 仅作“如何为特定语言定制 ToBI”的先例 |
| **RaP** | 节奏层（音节级 beat / prominence 强度）+ 音高层（H/L 目标）[6] | 音节 | 与 ToBI 对比：重音有无 87%/86%、重音类型 80%/80%、边界有无 88%/92%、边界类型 76%/84% [7] | 仍然偏专家 | 音节级“节拍”可视化值得借鉴 |
| **RPT** | 两个一元标签：prominence、boundary；可对每个词算 p-score / b-score | 词 | 未受训练标注者可用；10–22 人规模可得稳定模式 [13] | 最低门槛 | **最适合做弱监督/预标注与置信度** |
| **DIMA** | 三个相互独立层：短语边界、音调（含降阶/升阶/位移）、突显（3 级） | 音节/短语 | 三种语体 κ = 0.76–0.89 [11] | 仍偏专家 | “三层独立 + 三级突显”是很好的 IR 骨架 |
| **IPrA** | 主张两个表征层：宽语音层与音系层，提出基于 AM/ToBI 的跨语言音标提案 | 音系/宽语音 | 不是标注工具，是标准化提案 [12] | 不可读 | 提醒我们：同一符号在不同语言/方言中含义不同 |

**RPT 与 RaP 的定位。** 严格说，RPT 不是 ToBI 的方言，而是一种降低标注负担的方法；RaP 也不是 ToBI 的变体，而是另一套以节奏和相对音高为核心的标注系统 [6][7][13]。把它们列在“ToBI 家族”表里，是为了比较“同一任务的不同粒度”，不是否认它们的独立性。

**关键细节。** MAIN ToBI 的断指数 0–4 中，0/1 是词内/词间最弱边界，2 通常表示“词边界强但无短语重音”的不匹配情形，3 是中间短语（intermediate phrase），4 是语调短语（intonational phrase）[1][2]。这套“边界强度”与“音调事件”分离的思想，直接对应 Spokely 的“停顿层级”和“群末调型”两个字段。ToBI 的标注指南明确说明，它最初只覆盖 General American、标准澳大利亚英语和南方英式英语，不覆盖格拉斯哥等变体 [2]——这对产品的“方言预设”是重要提醒。

**ToBI 的真实可靠性。** Pitrelli 等人的 81% 是“精确音调类别”的平均一致性，不代表每个对立都同样可靠。后续研究反复发现 **H\* 与 L+H\* 是最难分的一对**：IPrA 的作者直接把这对对立列为跨体系分歧的来源，并引用 Pitrelli、Syrdal、Escudero 等人的证据 [12]。Syrdal & McGory 在“训练、监督、设备都较理想”的条件下发现“有些类别高、有些类别低” [5]；Escudero 等对 Cat_ToBI 的分析也把一致性差异归因于具体类别 [58]。这意味着：**如果 Spokely 要显示“调型”，就不应显示六个基本 ToBI 重音，而应显示少数几个对学习者可操作的调型。**

### 1.3 语篇与教学传统：把“调”翻译成“意图”

| 体系 | 核心区分 | 符号/术语 | 对学习者的可操作性 | 对 Spokely 的价值 |
|---|---|---|---|---|
| **Halliday** | tonality（切分为 tone group）、tonicity（tonic 落在哪个词）、tone（主调 1–5） | 调群、tonic、fall/rise/level/fall-rise/rise-fall | 高：三个问题——“在哪断？”“重音落哪？”“升还是降？” | 产品主流程的天然骨架 [20][21] |
| **Brazil** | proclaiming vs referring；key（高/中/低）；termination（高/中/低）；prominence | 调单位、突显音节、key、termination | 中高：把语调与“新信息/共识信息/话轮”绑定 | 场景预设（汇报/闲聊/说服）的理论依据 [22][23] |
| **Wells 3Ts** | tonality、tonicity、tone；五种基本调 | fall, rise, fall-rise, rise-fall, level | 高：教学书结构清晰，例子多 | UI 文案与“调型选择器”的直接参照 [24] |
| **Gilbert** | Thought Group → Focus Word → Stress → Peak Vowel | 四层金字塔 | 很高：每层只问一个问题 | 视觉层级与渐进式图层的直接参照 [25] |
| **Chomsky & Halle** | Nuclear Stress Rule：核心重音默认落在最右实词；复合词左重 | NSR、CSR | 中：给出“默认值”，但例外多 | 可作为“无上下文时的默认调核”基线 [26] |
| **Bolinger** | 重音位置由语义/信息价值决定，不是句法自动推导 | accent、semantic prominence | 高：解释为什么同一句可有两种读法 | 防止“每句都按 NSR 标”的误导 [27] |
| **Pierrehumbert & Hirschberg** | 音高重音与边界调是篇章意义的“语素” | H*/L*、boundary tone、discourse meaning | 低：理论强，教学弱 | 为“调型→语用功能”提供语义依据 [8] |
| **Beckman & Ayers** | ToBI 的实操标注指南 | 符号约定、示例、练习 | 低：专家手册 | 内部标注规范与质检流程 [2] |

**Halliday 与 Wells 的关系要讲清。** Halliday 1967 提出的是“tonality / tonicity / tone”这三个系统 [20]；Wells 2006 用同样的三个词组织一本教学书，并把音调缩减为五种基本调 [24]。二者的术语相同，但理论承诺不同：Halliday 的 tone 与语法/语篇功能绑定，Wells 更偏向“形式—意义”的教学描写。Spokely 若在 UI 上用“断句 / 重音 / 升降调”三个词，实际上是在用 Wells 的教学化版本，而不是严格的 Halliday 系统。

**Brazil 的三个维度。** 每个调单位通常有一个突显音节；**proclaiming tone**（降、升降）把信息呈现为“新”的，**referring tone**（升、降升）把信息呈现为“双方已知/共享”的 [22][23]。**key** 指调单位首个突显音节的相对音高（高/中/低），**termination** 指调单位末尾的相对音高（高/中/低）；key 与 termination 的组合表达“添加、对比、收束”等篇章关系 [22]。这套系统对“面试/路演/自我介绍”的场景预设特别有用，但它的“高/中/低”是相对说话人自己音域的，不是绝对 Hz——可视化时只能画相对位置，不能画固定音高。

**Gilbert 的 Prosody Pyramid。** 从下到上是 thought group → focus word → stress → peak vowel；核心思想是“先分组，再选焦点词，再处理重音，最后才是元音质量” [25]。这与 Spokely 的渐进式图层（先断句，再重音，再连读/弱读，最后语调）高度同构，是最适合产品化的教学模型。

**Thought group 的操作化。** 在 Gilbert 的体系里，thought group 是金字塔的底座：一组词构成一个语义/呼吸单元，通常只承载一个焦点词 [25]。在 Halliday/Wells 的术语里，它对应 tone group；在 Brazil 的术语里，它对应 tone unit。可操作的边界线索包括：停顿、句末延长、音高重置、弱读音节加速；但**没有固定的词数或时长**，也不能用逗号/句号直接替代。Spokely 的默认切分应以句法从句 + 语义完整性为起点，再用“一个调核”约束，而不是按标点机械切分。

**Chomsky/Halle 与 Bolinger 的争论。** NSR 给出一个强默认：句末最右实词承载核心重音；复合词则左重 [26]。但 Bolinger 1972 的著名反驳指出，重音位置取决于说话人认为听者需要什么信息，因而“可预测”只在“能读心”的意义上成立 [27]。Gussenhoven 1983 进一步把核心重音位置与 focus、mode（语用模式）联系起来 [28]。Ladd 2008 总结：重音 placement 是多重因素（句法、信息结构、韵律重量、语篇）交互的结果，不存在单一的句法算法 [29]。**产品含义：默认调核可以按 NSR/句末实词给出，但必须允许用户改，且引擎要显示置信度。**

### 1.4 其他工具：自动标注、对齐与标注容器

| 工具/格式 | 做什么 | 不做什么 | 对 Spokely 的用途 |
|---|---|---|---|
| **AuToBI** | 自动预测美式英语 ToBI 标签；特征提取 + 分类器 [15] | 不保证音调类别准确；需人工校正 | 冷启动预标注、内部特征参考 |
| **MAUS** | 自动分段、G2P、强制对齐，输出 Praat TextGrid；有 Web 服务 [16] | 不输出“重音/调型”这类高层范畴 | 生成词/音节时间戳，驱动“跟读高亮” |
| **Montreal Forced Aligner** | Kaldi 系、可训练、词/音素级对齐 [17] | 同上 | 多口音、多说话人的时间对齐 |
| **Praat TextGrid** | 区间层/点层的事实标准容器 [18] | 不是韵律理论，不约束标签集 | 内部标注、QA、导出给语言学家 |
| **ELAN** | 多模态标注，层级化 tier，EAF XML [19] | 重、复杂，不适合运行时 | 研究合作、金标准语料建设 |

**强制对齐的边界。** 对齐工具给的是“词/音素在音频中的位置”，不是“这个词是否重读”。把对齐结果直接当成重音证据，是常见的工程错误：重音是感知/音系范畴，需要 F0、时长、强度、元音质量、信息结构共同判断 [14][57]。Shattuck-Hufnagel & Turk 1996 的教程对“音系范畴 vs 声学线索”的区分，仍是避免这类混淆的最好入口 [56]。

---

## 2. 机器可读的韵律/语音标记标准

### 2.1 标准清单与成熟度

| 标准 | 编码对象 | 成熟度 | 对 Spokely 的可用性/缺口 |
|---|---|---|---|
| **SSML 1.1（W3C Rec）** | 合成控制：`prosody`（pitch/contour/range/rate/volume）、`break`（none/x-weak/weak/medium/strong/x-strong）、`emphasis`、`phoneme`、`say-as`、`mark`、`sub`、`lexicon` [46] | 成熟；但厂商只实现子集，`prosody` 的语义（Hz/%/相对值）因引擎而异 | 可把 IR 编译成 SSML 生成示范音频；**不能**表达“调核/调群/连读类型” |
| **PLS 1.0（W3C Rec）** | 发音词典：`lexeme`、`grapheme`、`phoneme`、`alias` [47] | 成熟但采用有限 | 可存“弱读/强读/专名”发音 |
| **EmotionML 1.0（W3C Rec）** | 情绪：category、dimension、appraisal、action-tendency [48] | 规范成熟，工业采用有限 | 可用于“语气预设”的元数据，但不解决韵律标注 |
| **Web Speech API（W3C CG Draft）** | `SpeechSynthesisUtterance`：rate、pitch、volume、voice、lang；`boundary` 事件给 charIndex/elapsedTime [49] | 不成熟：浏览器实现差异大，SSML 支持不稳定 | 可做轻量试听；不能作为生产级 TTS 基线 |
| **IPA（2020 版）** | 音段：辅音、元音、超音段符号、附加符 [50] | 成熟；Unicode IPA Extensions（U+0250–U+02AF）稳定 | 精确但认知负荷高；只适合“专家层”或弱读/连读的按需提示 |
| **Unicode IPA** | IPA 字符的 Unicode 编码（IPA Extensions + 组合附加符） | 成熟 | 可跨平台显示 IPA；但 ToBI 的 `H*`/`!H*` 不是 Unicode 标准韵律符号，需自定义序列 |
| **X-SAMPA（1995）** | IPA 的 ASCII 映射 [51] | 成熟但渐被 Unicode IPA 取代 | 适合日志/URL/老系统；不适合用户界面 |
| **ARPAbet / CMUdict（CMU 版）** | 39 个基本音素 + 元音 0/1/2 重音数字；十万级词条 [52] | 事实标准（ASR/NLP） | 适合词典查询与强制对齐；不适合音段细节与连读描写 |
| **Amazon Polly SSML + speech marks** | SSML 子集；speech marks 为行分隔 JSON：`time`、`type`（word/sentence/viseme/ssml）、`start`、`end`、`value`；`start/end` 是字节偏移，且与 voice 相关 [53] | 成熟 | 可做“词级高亮 + 口型”同步；不提供韵律范畴 |
| **Azure Speech SSML** | SSML + `mstts` 扩展；`phoneme` 支持 ipa/sapi/ups；bookmark/viseme 事件 [54] | 成熟 | 中文/多语场景强；英语韵律范畴仍需自建 |
| **Google Cloud TTS SSML** | SSML 子集；`phoneme` 支持 ipa/x-sampa；`<mark>` 返回 timepoints [55] | 成熟 | 与 Polly 类似；适合做“示范音频 + 时间戳” |
| **JSON 韵律模式** | 无通用标准 | **不成熟/空白** | Spokely 必须自建 schema；可参考 Polly speech marks 的字段设计 |

### 2.2 哪些部分成熟，哪些不成熟

**成熟的部分：** 音段层的 IPA/Unicode、词典层的 ARPAbet/CMUdict、合成控制层的 SSML/PLS、时间戳层的 speech marks/word boundaries。它们足以支撑“发音词典 + 示范音频 + 词级高亮”这条工程链。

**不成熟的部分：** (a) **韵律范畴没有标准**：SSML 的 `prosody` 是声学参数控制，不是“调核/调群/调型”的音系标注；没有标准告诉引擎“这句话的 nucleus 是哪个词”。(b) **方言与风格没有标准**：同一个 SSML 在 GenAm/GB 语音上实现不同；`emphasis` 的强度没有跨引擎可比的语义。(c) **连读没有标准**：SSML 无法表示“linking r / intrusive r / coalescence”，只能靠 `phoneme` 逐词硬编码，失去可解释性。(d) **置信度没有标准**：所有标准都假设标注是确定的，而韵律标注天然有歧义 [12][13]。(e) **视觉映射没有标准**：没有任何 W3C/ISO 规范定义“重音在屏幕上如何显示”。

### 2.3 对 Spokely 的直接含义

1. **不要把 SSML 当 IR。** SSML 是“给合成器的指令”，不是“给渲染器和编辑器的数据模型”。正确的分层是：`文本 → 韵律 IR（JSON）→ {视觉渲染, SSML, 时间戳对齐, 质检}`。
2. **用 PLS 存发音例外。** 专名、缩写、弱读变体放进 PLS 或自有 lexicon，避免把 IPA 硬编码进脚本。
3. **用厂商 JSON 只做同步。** Polly 的字节偏移、Google 的 timepoints、Azure 的 word boundary 都可用于“读到哪高亮到哪”，但不要把它们的 `type` 当成韵律标签。
4. **标准缺口就是产品壁垒。** 谁定义了“学习者可读的韵律 IR + 视觉语法”，谁就拥有可复用的标注资产；但这需要公开 schema 和验证器，否则只是内部格式。

---

## 3. 连读现象：可操作规则与例子

> 记号：`#` 词界，`$` 音节界，`V` 元音，`C` 辅音，`∅` 插入/删除，`/ _` 环境。所有规则都默认“同一调群内、非强调、非句末、非停顿前”。**规则输出三态：obligatory（必现）/ optional（常见但可不变）/ dialect-specific（方言限定）。**

### 3.1 核心规则表

| 现象 | 可操作规则 | 例子（词典形 → 语流形） | 视觉提示 | 限制/风险 |
|---|---|---|---|---|
| **辅音—元音连读** | `C # V → C $ V`（最大音节首原则，跨词） | *an apple* /ən ˈæpəl/ → [əˈnæpəl]；*pick it up* → [pɪkɪtʌp] | 词间细弧线 ‿；不显示 IPA | 跨调群不连；重读元音前可减弱 |
| **连读 /r/** | 非儿化音系中，词末拼写 r 在元音前发音：`r → r / _ #V` | *far away* → [fɑːr əˈweɪ]；*her own* → [hɜːr əʊn] | 弧线 + 极小 `r` 上标（专家层） | GenAm 本就读 /r/，规则不适用；不是“加音” |
| **侵入 /r/** | 非儿化音系中，`∅ → r / {ə, ɑː, ɔː} _ #V` | *idea of* → [aɪˈdɪər əv]；*law and order* → [lɔːr ənd ɔːdə] | 谨慎：默认不标，专家层提示 | 规范态度分歧；GenAm 不适用；可能被视为“错误口音” |
| **连读 /j/** | `∅ → j / {iː, ɪ, eɪ, aɪ, ɔɪ} _ #V` | *see it* → [siːjɪt]；*my uncle* → [maɪjʌŋkl] | 细弧线，不写上标 | 不是所有词都触发；语速快时更常见 |
| **连读 /w/** | `∅ → w / {uː, ʊ, əʊ, aʊ} _ #V` | *go out* → [ɡəʊwaʊt]；*too often* → [tuːwɒfən] | 同上 | 同上 |
| **同化（部位）** | `[+cor, -cont] → [αplace] / _ C[αplace, -son]`；/n/ 同化到双唇/软腭 | *ten boys* → [tem bɔɪz]；*good girl* → [ɡʊɡ ɡɜːl]；*ten cars* → [teŋ kɑːz] | 不直接画；可在专家层用“变音”小标 | 常为部分同化；正式语体减弱 |
| **同化（清浊）** | 清辅音前的浊 obstruent 可清化：`[-son, +voice] → [-voice] / _ C[-voice]` | *of course* → [əf kɔːs]；*have to* → [hæftə]；*used to* → [juːstə] | 不画；只在“发音提示”里给 | 受词频/语法化影响；不是普遍规则 |
| **合并（yod coalescence）** | `{t,d,s,z} + j → {tʃ, dʒ, ʃ, ʒ}` | *don't you* → [dəʊntʃuː]；*did you* → [dɪdʒuː]；*miss you* → [mɪʃuː] | 词间“合并”符号或上标 `d'you` | 语速快/口语；正式语体可保留 /tj/ |
| **省音（t/d）** | `t,d → ∅ / C _ #C`（三辅音簇简化） | *next day* → [neks deɪ]；*handbag* → [hæmbæɡ] | 不画；避免教“吞音” | 不是所有簇都省；可能影响可理解度 |
| **省音（schwa）** | 非重读 `ə → ∅ / _ [+son]`（词内，尤其 /r,l,n/ 前后） | *camera* → [ˈkæmrə]；*family* → [ˈfæmli]；*chocolate* → [ˈtʃɒklət] | 弱读音节缩小/变灰 | 与拼写差异大；过度省音会不清楚 |
| **h-dropping** | 非重读功能词 `h → ∅`（him/her/has/have/had） | *tell him* → [tel ɪm]；*her own* → [ər əʊn] | 弱读灰化即可，不标 h | 只限功能词；实词 h 不掉 |
| **叠音/去叠音** | 相同辅音跨词界 → 单辅音（可略长），英语无区分性长短对立 | *big game* → [bɪɡ ɡeɪm]；*that time* → [ðæt taɪm] | 不画；避免“双辅音”误导 | 语音上可能略长；不是音系叠音 |
| **闪音（AmE）** | `t,d → ɾ / V[+stress] _ V[-stress]` | *water* → [ˈwɔɾɚ]；*city* → [ˈsɪɾi]；*what is it* → [wʌɾɪzɪt] | 默认不标；专家层 `ɾ` | 方言限定；正式/慢速可保留 [t] |
| **鼻闪音** | `nt → ɾ̃ / V _ V[-stress]`（AmE，可选） | *winter* → [ˈwɪɾ̃ɚ]；*winner* 同音化 | 不标 | 会造成 winter/winner 同音，教学需谨慎 |
| **辅音簇简化** | 词末三辅音簇 `C1C2C3 → C1C2` 或 `C1C3` | *texts* → [teks]；*months* → [mʌns]；*asked* → [ɑːst]；*strengths* → [streŋs] | 不画；用“慢速/清晰”预设保留 | 与清晰度目标冲突；正式演讲可保留 |

### 3.2 弱读：最高频的约 50 个功能词

弱读不是“随便读轻”，而是**词项有强/弱两套音系形式，弱读形式在非重读、非句末、非对比焦点时出现** [33][34][35]。下表给出常见强读→弱读（RP/GB 基准；GenAm 元音略有差异）。**注意：弱读是梯度现象，表中是典型形式，不是每个词每次都弱读。**

| 词 | 强读 | 弱读 / 例 |
|---|---|---|
| a | /eɪ/ | /ə/ — *a book* |
| an | /æn/ | /ən/ — *an apple* |
| the | /ðiː/ | /ðə/（辅音前）, /ði/（元音前） |
| and | /ænd/ | /ənd/, /ən/, /n̩/ — *bread and butter* |
| but | /bʌt/ | /bət/ |
| that | /ðæt/ | /ðət/（连词/关系词） |
| than | /ðæn/ | /ðən/ |
| as | /æz/ | /əz/ |
| some | /sʌm/ | /səm/ |
| any | /ˈeni/ | /əni/ |
| not | /nɒt/ | /nət/（或 clitic /nt/） |
| can | /kæn/ | /kən/ |
| could | /kʊd/ | /kəd/ |
| shall | /ʃæl/ | /ʃəl/ |
| should | /ʃʊd/ | /ʃəd/ |
| will | /wɪl/ | /wəl/, /l/ |
| would | /wʊd/ | /wəd/, /d/ |
| must | /mʌst/ | /məst/, /məs/ |
| have | /hæv/ | /həv/, /əv/, /v/ |
| has | /hæz/ | /həz/, /əz/, /z/ |
| had | /hæd/ | /həd/, /əd/, /d/ |
| do | /duː/ | /də/, /du/ |
| does | /dʌz/ | /dəz/ |
| did | /dɪd/ | /dəd/ |
| am | /æm/ | /əm/, /m/ |
| is | /ɪz/ | /z/, /s/ |
| are | /ɑː/ | /ə/ |
| was | /wɒz/ | /wəz/ |
| were | /wɜː/ | /wə/ |
| be | /biː/ | /bi/ |
| been | /biːn/ | /bɪn/ |
| he | /hiː/ | /hi/, /i/ |
| she | /ʃiː/ | /ʃi/ |
| we | /wiː/ | /wi/ |
| me | /miː/ | /mi/ |
| him | /hɪm/ | /ɪm/ |
| her | /hɜː/ | /hə/, /ə/ |
| his | /hɪz/ | /ɪz/ |
| them | /ðem/ | /ðəm/, /əm/ |
| us | /ʌs/ | /əs/, /s/ |
| you | /juː/ | /jə/, /ju/ |
| your | /jɔː/ | /jə/ |
| at | /æt/ | /ət/ |
| for | /fɔː/ | /fə/ |
| from | /frɒm/ | /frəm/ |
| of | /ɒv/ | /əv/, /ə/ |
| to | /tuː/ | /tə/（辅音前）, /tu/（元音前） |
| into | /ˈɪntuː/ | /ˈɪntə/ |
| there | /ðeə/ | /ðə/（存在句 *there is*） |

**使用条件（必须写进引擎）。** 弱读形式的触发至少需要：① 该词不是调群核心/对比焦点；② 不在句末或停顿前；③ 不是引述/强调/纠正语境；④ 语速与文体足够“流利”（正式慢速演讲可减少弱读）[33][40]。**产品上不能把“弱读”画成所有功能词的默认状态**：新闻播报、学术报告、面试自我介绍中的弱读强度不同；过度灰化会让用户读得含糊，反而降低可理解度 [40]。

### 3.3 缩约、can/can't、节奏与元音弱化

**缩约（contractions）。** 缩约不是弱读的同义词：它删除了音段/音节，形成新的词形。常见链：*I'm, you're, he's, she's, it's, we're, they're, I've, you've, we've, they've, I'll, you'll, he'll, she'll, it'll, we'll, they'll, I'd, you'd, he'd, she'd, it'd, we'd, they'd, isn't, aren't, wasn't, weren't, don't, doesn't, didn't, can't, couldn't, won't, wouldn't, shouldn't, hasn't, haven't, hadn't, mustn't, needn't*。其中 *won't* /wəʊnt/、*can't* /kɑːnt/（GB）或 /kænt/（GenAm）、*aren't* /ɑːnt/（GB）不是简单的“弱读”，而是历史合并的结果。**Spokely 的第一条产品约束是“不改字”：缩约只能标注，不能展开或替换。**

**can vs can't。** *can* 的弱读是 /kən/，强读是 /kæn/；*can't* **没有弱读形式**，GB 为 /kɑːnt/，GenAm 为 /kænt/，口语中常以喉塞/不除阻的 [kæʔ] 收尾 [33][34]。感知上，听者主要依赖**元音时长、鼻音共振、句法位置、重音**来区分，而不是只靠词尾 /t/。**视觉提示必须把否定词当成“高信息量词”而非弱读词**：给 *can't* 一个明确的“否定/停止”标记（如加粗 + 短横），给非焦点 *can* 灰化；绝不能只靠颜色区分，否则色觉障碍用户无法读取。

**重音定时节奏（stress-timed rhythm）。** 英语常被描述为“重读音节之间的间隔趋于相等”，非重读音节被压缩；汉语常被描述为“音节定时”。这一对比在教学上非常有用，但**声学上并不严格**：Dauer 1983 对英语、泰语、西班牙语、意大利语、希腊语的研究发现，英语的重音间隔并不比“音节定时语言”更等时；所谓“节奏类型”的差异更多来自音节结构、元音弱化和重音实现方式 [36]。Grabe & Low 2002 用 durational variability 指标（如 nPVI）量化节奏，发现不同语言/方言是一个连续谱，而不是二分 [37]。**产品含义：可以用“节拍点/间距”帮助用户感受节奏，但不要宣称英语“每个重音间隔等长”，也不要把汉语说成“每个音节等长”。**

**元音弱化。** 非重读音节的元音常变为 /ə/ 或 /ɪ/，例如 *banana* /bəˈnɑːnə/、*photograph* /ˈfəʊtəɡrɑːf/ vs *photography* /fəˈtɒɡrəfi/ [33][35]。但弱化不是全规则：词源、拼写、形态边界、方言都会阻止弱化（如 *abstract* 名词/动词的重音与元音差异）。**不要把“非重读=schwa”写成硬规则**；它只适用于词汇化程度高的词，且需要词典支持。

**辅音簇。** 英语允许复杂的词首/词末簇（*strengths* /streŋθs/、*texts* /teksts/），但在快速语流中常简化。简化规则受**最大可接受音节首/尾**、**清浊**、**词频**制约；对二语者，保留簇通常更清晰，简化簇更“地道”但更容易听不懂 [33][34]。**产品应提供“清晰优先/自然优先”两档，而不是默认简化。**

### 3.4 三个必须写进规格的“反规则”

1. **连读不是越多越好。** 在调群边界、停顿、强调、慢速清晰语体中，连读会被抑制。把每个辅音—元音交界都画弧线，会让用户在不该连的地方连读，破坏信息结构 [33][34]。
2. **同化/省音不是“标准发音”。** 它们是语速与文体的函数；在正式演讲、面试、学术报告中，过度同化会显得含糊。规则引擎应把“语体”作为输入，而不是输出固定答案 [34][40]。
3. **闪音/侵入 r 是方言现象。** GenAm 的闪音、GB 的侵入 r 都不能跨方言硬套；对以“国际可理解度”为目标的用户，优先教“清晰音段 + 正确重音/断句”，而不是这些低回报细节 [38][39][40]。

---

## 4. 需要多少区分：全 ToBI，还是 4–6 维“教学韵律层”？

### 4.1 证据拼图

| 研究/系统 | 区分数量 | 可靠性证据 | 对“减少维度”的含义 |
|---|---|---|---|
| **完整 ToBI** | 6 个基本音高重音（+降阶变体）+ 3 短语重音 + 3 边界调 + 5 级断指 | 精确音调 81%、有/无 88%、断指 ±1 92% [4]；H\*/L+H\* 是分歧热点 [12][58] | 维度越多，类别间一致性越差；不是所有对立都对学习者有用 |
| **RPT** | 2 个一元标签（prominence、boundary） | 未受训练者可用；10–22 人规模可得稳定模式；输出连续 p/b score [13] | 高层“突显/边界”可以用极低维度稳定获得 |
| **DIMA** | 3 个独立层：边界、音调、突显（3 级） | 三种语体 κ = 0.76–0.89 [11] | 三层独立、三级突显是可复制的工程骨架 |
| **RaP** | 节奏（beat 强度）+ 音高（H/L） | 与 ToBI 对比：边界类型 84% vs 76%，其余接近 [7] | 音节级节拍不必然比 ToBI 差 |
| **Brazil** | 2 种调（proclaiming/referring）+ 3 key + 3 termination | 本报告未发现公开一致性数据；教学传统 | 语用维度可以压缩到很少的类别，但需要语境 |
| **Wells 3Ts** | 3 个系统 + 5 种基本调 | 教学书，本报告未发现标注一致性数据 | 5 种调是“可教”的上限，不是“可标”的上限 |
| **Gilbert** | 4 层（thought group → focus → stress → peak vowel） | 教学模型，本报告未发现标注一致性数据 | 4 层是最适合 UI 的认知分层 |
| **IPrA** | 2 个表征层（宽语音/音系） | 标准化提案 [12] | 同一符号在不同语言/方言中不可直接搬用；IR 应存“表层”与“范畴”两套 |

### 4.2 论证：为什么 6 维是合理假设

**先说明证据边界。** 我们没有找到直接检验“学习者需要几个韵律维度”的实验研究；最接近的四类证据是：RPT 的非专家标注 [13]、DIMA 的欠指定与三层独立 [11]、IPrA 的两层表征 [12]、以及 Brazil/Wells/Gilbert 的教学传统 [22][24][25]。因此下文的“6 维”是从这些证据推出的设计假设，不是文献结论。

**第一，可靠性与“可操作性”最高的是分组和调核。** Pitrelli 的 92% 是“断指误差不超过一级”，88% 是“某类音调成分有/无”；这两项都比“精确音调类别”的 81% 高 [4]。RPT 进一步证明，连未受训练的人都能稳定判断“哪个词突显”“哪里断” [13]。对学习者而言，“在哪停、哪个词重”直接决定可理解度；具体是 H\* 还是 L+H\* 则很难听辨，也很难教。

**第二，音调类别是可靠性瓶颈。** H\* 与 L+H\* 的分歧在多个 ToBI 体系中被反复报告 [12][58]；DIMA 之所以把音调层做成“欠指定”（只标 H/L 目标与升降阶，不强行区分 leading/trailing tone），就是为了绕开这类争议 [11]。**产品若把六个基本 ToBI 重音画成六种图标，等于把学术争议转嫁给用户。**

**第三，弱读与连读是“局部、可选、可分层”的。** 它们不改变调群结构，适合作为第二层/第三层提示；而分组、调核、调型是“全局”的，必须先确定。Gilbert 的金字塔顺序（thought group → focus word → stress → peak vowel）也支持这个优先级 [25]。

**第四，L2 研究支持“超音段优先”，但不支持“固定 6 维”。** Chun 2002 已经把 Brazil 的语篇语调系统地用于二语课堂与语篇语调教学 [41]。Munro & Derwing 的经典结论是：口音强度、可理解度、理解难度是部分独立的维度；重口音不等于听不懂 [38]。Derwing & Munro 进一步主张教学应优先可理解度，而非“像母语者” [39]；Levis 2018 把这一原则系统化为“intelligibility-based pronunciation teaching” [40]。这些文献支持“减少维度、聚焦功能”，但没有给出“6 维最优”的实验证据。**因此，6 维是设计假设，不是科学结论。**

### 4.3 建议的 6 维主干

| 维度 | 取值 | 默认视觉编码 | 是否默认显示 | 证据/风险 |
|---|---|---|---|---|
| **1. 分组（grouping）** | 边界强度 0–4（渲染映射到 3 级）；pause_ms | 换行 + 段间距；强度用留白大小 | 是 | 断指 ±1 一致性 92% [4]；但调群边界本身有多种合法切分 |
| **2. 调核（nucleus）** | 每群 0/1 个 token id | 加粗 + 轻微放大 + 下划线 | 是 | 调核位置受信息结构影响，文本单凭句法无法唯一确定 [27][28] |
| **3. 重音等级（stress）** | 0–3（弱/中/强/焦点） | 字号/字重/透明度四级（焦点另加下划线） | 是 | 词级重音可靠；音节级需词典，错误率高 |
| **4. 弱读（weak）** | 是/否 + 弱读类型 | 变灰 + 缩小；不改变字形 | 是（可关） | 弱读是梯度，过度灰化会降低清晰度 [40] |
| **5. 连读（link）** | c-v / linking-r / intrusive-r / j / w / assimilation / coalescence / elision / flap / degemination | 词间细弧线；类型只在专家层显示 | 否（默认关） | 多数为 optional/dialect-specific [31][32][33][34] |
| **6. 边界调（tone）** | fall / rise / fall-rise / level / rise-fall（5 类） | 群末小箭头 ↘ / ↗ / ↘↗ / → / ↗↘ | 是 | 5 类比 ToBI 的 6 个基本重音 + 3 个边界调更可教；但语义仍 contested [22][42] |

**停顿放哪？** 停顿不是第 7 维，而是“分组强度”的渲染参数：`boundary.strength` 决定换行/留白，`pause_ms` 决定具体毫秒数（用于 TTS 与动画）。这样避免“边界”和“停顿”两套标签互相矛盾。

**如果只能保留 4 维：** 分组、调核、弱读、边界调。这四维覆盖“可理解度”的主要来源；重音等级可以由调核 + 词典重音推导，连读可以后置为可选层。

**如果要做“完整 ToBI”：** 只在内部质检/研究模式保留；不要进入默认 UI。即便内部，也建议只保留“音高重音有无、调核位置、边界强度、边界调”四类，把 H\* vs L+H\* 降为可选特征。

### 4.4 反证与边界条件

- **“少”不等于“准”。** RPT 的高一致性是“感知突显”的一致性，不是“音系类别”的一致性；把 p-score 当成“重音真值”会把感知分数误当音系事实 [13][14]。
- **“多”不等于“清楚”。** 认知负荷理论预测：当标注密度超过工作记忆容量时，额外信息会变成外在负荷，反而降低朗读流畅度 [43]。但“多少算多”取决于用户水平、屏幕尺寸、字体、图层开关；没有通用阈值。
- **“调型”不能脱离语境。** 同样的降调可以表示“结论”，也可以表示“不耐烦”；升调可以是疑问、礼貌、话轮维持（uptalk）[42]。把“降=陈述、升=疑问”写成硬映射，是教学中最常见的过度简化。

---

## 5. Spokely 的机器可读中间表示（JSON）

### 5.1 设计原则

1. **文本不可变。** IR 只存 span（start/end）与原文切片，不存“规范化后的句子”；不得做 Unicode 归一化，大小写、标点、空格都必须保留原始码点。
2. **分层而不嵌套。** token、group、link、tone 各自是数组，pause 挂在 group 的 `boundary` 上，用 id 引用；避免“token 里嵌 group、group 里嵌 token”的循环结构。
3. **封闭枚举 + 扩展位。** 所有类别字段用 enum；厂商/实验性取值用 `x-` 前缀，便于向后兼容。
4. **方言/语体是输入，不是输出。** `source.dialect`（GenAm/GB/ELF）与 `style`（clear/natural/formal）参与规则选择；同一文本在不同设置下可以产生不同 IR。
5. **每个标签带置信度。** 低置信度不渲染强提示；UI 可以把“不确定”显示为浅色/虚线，而不是假装确定。
6. **表层与范畴分开。** 仿照 IPrA 的两层思想：`surface_ipa` 存实际音值，`type`/`tone` 存音系范畴 [12]。

### 5.2 字段表

| 对象 | 字段 | 类型 | 约束/说明 |
|---|---|---|---|
| **source** | `text` | string | 原文，逐码点保留 |
| | `lang` / `dialect` | enum | `en-US`/`en-GB`；`GenAm`/`GB`/`ELF` |
| | `style` | enum | `clear`/`natural`/`formal`；影响弱读、连读与停顿强度 |
| | `normalization` | enum | 固定 `"none"`；禁止 NFC/NFKC 改写 |
| | `sha256` | string | 原文 UTF-8 的哈希；用于校验“未改一字” |
| | `suffix` | string | 最后一个 token 之后的原文（通常是空或换行） |
| **token** | `id` | string | 稳定、唯一；建议 `t{index}` |
| | `start` / `end` | int | Unicode 码点偏移；`text[start:end] === surface`（JS 需从 UTF-16 转换） |
| | `lead` | string | 上一个 token 结束到本 token 开始的**原文**（空格/换行/标点） |
| | `surface` | string | 原样切片，含附着标点（如 `it,`） |
| | `lexeme` | string | 去标点/小写后的词典形，仅用于查询 |
| | `syllables` | array | `{stress: 0-3}`；可选；多音节词才需要 |
| | `prominence` | enum | `none`/`weak`/`normal`/`focus` |
| | `accent` | enum | `none`/`H*`/`L*`/`L+H*`/`L*+H`/`!H*`/`H+!H*`/`L+!H*`/`L*+!H`；内部可选 |
| | `weak` | object/null | `{is_weak, strong_ipa, weak_ipa}`；仅功能词 |
| | `confidence` | float | 0–1 |
| **group** | `id` | string | 唯一 |
| | `token_ids` | array | 连续、非空、互不重叠；覆盖全部 token |
| | `nucleus_token_id` | string/null | 可为 null（无调核群）；非 null 时必须是本组 token，且 `accent != none` |
| | `boundary` | object | `{strength: 0-4, pause_ms: int, tone: fall/rise/fall-rise/level/rise-fall, tone_tobi?: string}` |
| | `function` | enum | `statement`/`question`/`continuation`/`list`/`quote`/`x-*` |
| | `confidence` | float | 0–1 |
| **link** | `id` | string | 唯一 |
| | `from` / `to` | string | 相邻 token；同组内；`from.end <= to.start` |
| | `type` | enum | `c-v`/`linking-r`/`intrusive-r`/`j`/`w`/`assimilation`/`coalescence`/`elision`/`flap`/`degemination` |
| | `surface_ipa` | string | 可选；连读后的实际音值 |
| | `status` | enum | `obligatory`/`optional`/`dialect-specific` |
| | `confidence` | float | 0–1 |
| **meta** | `annotator` / `version` / `created_at` | string | 可追溯；模型版本必须记录 |

### 5.3 JSON 示例（合法、可回放）

```json
{
 "schema": "spokely.prosody/0.1",
 "source": {"text": "Most of us can do it.", "lang": "en-US", "dialect": "GenAm",
            "style": "natural", "normalization": "none", "suffix": "",
            "sha256": "efd685805dd637ae4c4ba1b03715bc6ddbb40b4947b5d11d58adae6d2f7b43ea"},
 "tokens": [
  {"id":"t0","start":0,"end":4,"lead":"","surface":"Most","lexeme":"most","syllables":[{"stress":1}],
   "prominence":"focus","accent":"H*","weak":null,"confidence":0.95},
  {"id":"t1","start":5,"end":7,"lead":" ","surface":"of","lexeme":"of","syllables":[{"stress":0}],
   "prominence":"weak","accent":"none","weak":{"is_weak":true,"strong_ipa":"ɒv","weak_ipa":"əv"},"confidence":0.95},
  {"id":"t2","start":8,"end":10,"lead":" ","surface":"us","lexeme":"us","syllables":[{"stress":0}],
   "prominence":"weak","accent":"none","weak":{"is_weak":true,"strong_ipa":"ʌs","weak_ipa":"əs"},"confidence":0.95},
  {"id":"t3","start":11,"end":14,"lead":" ","surface":"can","lexeme":"can","syllables":[{"stress":0}],
   "prominence":"weak","accent":"none","weak":{"is_weak":true,"strong_ipa":"kæn","weak_ipa":"kən"},"confidence":0.95},
  {"id":"t4","start":15,"end":17,"lead":" ","surface":"do","lexeme":"do","syllables":[{"stress":1}],
   "prominence":"normal","accent":"none","weak":null,"confidence":0.95},
  {"id":"t5","start":18,"end":21,"lead":" ","surface":"it.","lexeme":"it","syllables":[{"stress":1}],
   "prominence":"normal","accent":"none","weak":null,"confidence":0.95}
 ],
 "groups": [
  {"id":"g0","token_ids":["t0","t1","t2","t3","t4","t5"],"nucleus_token_id":"t0",
   "boundary":{"strength":4,"pause_ms":420,"tone":"fall","tone_tobi":"L-L%"},"function":"statement","confidence":0.9}
 ],
 "links": [
  {"id":"l0","from":"t0","to":"t1","type":"c-v","surface_ipa":"ˈməʊstəv","status":"optional","confidence":0.9},
  {"id":"l1","from":"t4","to":"t5","type":"w","surface_ipa":"duːwɪt","status":"optional","confidence":0.8}
 ],
 "meta": {"annotator":"spokely-engine","version":"0.1.0","created_at":"2026-11-29T02:00:00Z"}
}
```

### 5.4 校验约束（必须可执行）

| 编号 | 约束 | 失败处理 |
|---|---|---|
| **V1** | JSON Schema 2020-12 校验通过 | 拒绝入库 |
| **V2** | `source.text` 的 UTF-8 SHA-256 等于 `sha256` | 拒绝，标记“文本被改动” |
| **V3** | 对每个 token：`text[start:end] === surface` 且 `text[start-len(lead):start] === lead` | 拒绝 |
| **V4** | 回放：`tokens.map(t => t.lead + t.surface).join("") + suffix === text` | 拒绝 |
| **V5** | token 的 `start` 严格递增，`lead` 不重叠；无未覆盖字符 | 拒绝 |
| **V6** | group 按顺序划分 token：每个 token 恰好属于一个 group；group 内 token 连续 | 拒绝 |
| **V7** | `nucleus_token_id` 为 null，或属于本组且 `accent != "none"`；非 null 时每组最多一个 | 警告/拒绝（可配置） |
| **V8** | `boundary.strength ∈ 0..4`；`pause_ms >= 0`；`tone` 在 5 类内；`tone_tobi` 若存在则须匹配 ToBI 边界调正则 | 拒绝 |
| **V9** | link 的 `from`/`to` 存在、相邻、同组；`from.end <= to.start` | 拒绝 |
| **V10** | `weak.is_weak=true` 时，`weak_ipa` 非空，且 `lexeme` 在弱读词表内 | 拒绝 |
| **V11** | 所有 `confidence ∈ [0,1]`；`function`/`type` 在枚举内（`x-` 除外） | 拒绝 |
| **V12** | 同一 `schema` 版本下，重新标注不得改变 token 边界（幂等性） | 告警，进入人工复核 |

**pause 字段。** 本 schema 把停顿放在 `group.boundary.pause_ms` 与 `group.boundary.strength` 中；若需要标注边界外的犹豫/换气，可加 `pause` 对象 `{before_ms, after_ms, level}`，但不得与 `boundary.pause_ms` 同时使用，以免两套停顿互相矛盾。

**V4 是“绝不改字”的硬保证。** 只要回放等式成立，任何渲染器、编辑器、导出器都不可能悄悄改字；即使前端做了富文本，也必须以 token 的 `surface` 为准，不能用 `lexeme` 替换显示。

### 5.5 取舍

| 决策 | 选项 A | 选项 B | 建议 |
|---|---|---|---|
| **重音粒度** | 词级 prominence | 音节级 stress + peak vowel | 词级为主；多音节实词才存音节级；避免为每个词做音节切分 |
| **调型库存** | 完整 ToBI（6+3+3） | 5 类教学调 | 存 5 类 + 可选 `accent` 原始标签；UI 只显示 5 类 |
| **停顿层级** | 0–4 断指 | 3 级视觉停顿（微/呼吸/段） | IR 存 0–4；渲染映射到 3 级；两者用显式映射表 |
| **音段显示** | IPA | 重拼（respelling） | 默认不显示；专家层用 IPA；弱读提示可用重拼 |
| **连读标注** | 全量规则 | 只标高频、可选的 6 类 | 默认只标 c-v / linking-r / coalescence；其余进专家层 |
| **置信度** | 每个字段 | 每个 group | token 级 + group 级都存；渲染取最小值 |
| **方言** | 单一 GenAm | 多方言 | 至少要 GenAm/GB 两套规则；`dialect` 必填 |

---

## 6. 复用与发明：能力地图与争议清单

| 能力 | 可以复用 | 必须自建 | 主要风险 |
|---|---|---|---|
| **韵律范畴** | ToBI/IViE/DIMA 的层级与符号 | 学习者可读的 6 维映射 | 范畴本身有理论争议；跨方言不可移植 [12] |
| **突显/边界预标注** | RPT 的一元标签与 p/b score | 置信度校准、与人工金标准对齐 | RPT 测的是感知突显，不是音系真值 [13][14] |
| **调型语义** | Brazil 的 proclaiming/referring、Pierrehumbert & Hirschberg 的篇章语义 | 面向学习者的 5 类调型说明 | 调型与语义不是一一对应；uptalk 等功能复杂 [42] |
| **发音词典** | CMUdict/ARPAbet、PLS | 弱读词表、专名/缩写、方言变体 | 词典覆盖不足；弱读形式依赖语境 [33][52] |
| **示范音频** | SSML、Polly/Azure/Google | IR→SSML 编译器、时间戳对齐 | 厂商只支持子集；`prosody` 语义不可移植 [46][53][54][55] |
| **时间对齐** | MFA/MAUS | 音节级可视化、口型/高亮同步 | 对齐错误在快速语流中放大 [16][17] |
| **标注/质检** | Praat TextGrid、ELAN | JSON IR、验证器、版本化 | 无通用 JSON 韵律标准；工具间转换有损 [18][19] |
| **视觉呈现** | 排版/认知负荷研究 | 视觉语法、图层、无障碍 | 视觉韵律的疗效缺乏大样本证据 [43][44][45] |
| **评估** | 可理解度/理解难度范式 | 朗读流畅度、编辑率、眼动/注视指标 | “流畅”缺少公认操作定义 [38][39][40] |

### 6.1 科学上仍有争议、产品不能假装确定的地方

- **“英语是重音定时语言”**：Dauer 1983 与 Grabe & Low 2002 都表明这是连续谱而非二分 [36][37]。可以说“重音更突出、非重读更压缩”，不能说“间隔等长”。
- **核心重音的句法默认值**：NSR 给出强默认，但 Bolinger/Gussenhoven/Ladd 证明信息结构与语用会覆盖它 [26][27][28][29]。默认值只能作为“建议”，不能作为“答案”。
- **调型语义**：降调≠总是“确定”，升调≠总是“疑问”；Brazil 的 proclaiming/referring 是语篇功能，不是情绪标签 [22][42]。
- **H\* vs L+H\***：跨体系分歧；不要把它做成用户可见的必选项 [12][58]。
- **侵入 r / 闪音 / h-dropping**：方言与语体现象；对 ELF 用户可能不适用，甚至有害 [31][32]。
- **弱读的教学价值**：弱读提升自然度，但过度弱读降低清晰度；对初学者应“先清晰、后自然” [40]。
- **视觉韵律的疗效**：Hardison 2004 与 Levis & Pickering 2004 支持“可视化反馈有帮助”，但样本小、任务窄，不能直接外推到“提词器实时朗读” [44][45]。

### 6.2 Spokely 必须发明的五件事

1. **Spokely Prosody Layer（SPL）JSON + 验证器**：不是又一个 ToBI，而是“可回放、可置信、可分层”的 IR；公开 schema 才能形成标注资产。
2. **视觉语法（visual grammar）**：把 6 维映射为字号、字重、透明度、留白、弧线、箭头；需要设计规范 + 可访问性约束，而不是每个工程师各自拍脑袋。
3. **置信度感知渲染**：低置信度的调核/调型用虚线/浅色/“可切换”提示；不要把模型的犹豫画成确定。
4. **“不改字”编辑器**：所有编辑操作只改 IR 的 span/标签，不改 `surface`；保存时跑 V1–V12。
5. **评估协议**：以“可理解度、朗读流畅度、编辑率、认知负荷”为指标，做 within-subject A/B；不要只用“用户满意度”。

---

## 参考文献

> 说明：以下 58 条按可核查的元数据整理；有 DOI 的条目均以 Crossref 精确查询核对过标题、作者、年份、venue 与 DOI（2026-11-29），链接统一用 `https://doi.org/...`。无 DOI 的经典书/技术报告给出版社、档案馆或项目页，并标注“无 DOI”；此类条目无法用 DOI 验证，读者应以出版社/馆藏记录为准。

1. Silverman, K., Beckman, M., Pitrelli, J., Ostendorf, M., Wightman, C., & Price, P. (1992). *TOBI: A standard for labeling English prosody*. ICSLP 1992. [10.21437/ICSLP.1992-260](https://doi.org/10.21437/ICSLP.1992-260) — ToBI 的原始宣言，定义了音调层与断指层的分工。
2. Beckman, M. E., & Ayers Elam, G. (1997). *Guidelines for ToBI Labelling* (v3). Ohio State University. [项目页](https://www.ling.ohio-state.edu/research/phonetics/E_ToBI/)（无 DOI）— 最实用的标注手册；明确 ToBI 只覆盖 GenAm/澳式/南英式。
3. Beckman, M. E., Hirschberg, J., & Shattuck-Hufnagel, S. (2005). The original ToBI system and the evolution of the ToBI framework. In S.-A. Jun (Ed.), *Prosodic Typology*. Oxford University Press. [10.1093/acprof:oso/9780199249633.003.0002](https://doi.org/10.1093/acprof:oso/9780199249633.003.0002) — 对 ToBI 设计 rationale 与历史最权威的回顾。
4. Pitrelli, J. F., Beckman, M. E., & Hirschberg, J. (1994). Evaluation of prosodic transcription labeling reliability in the ToBI framework. *ICSLP 1994*, 123–126. [10.21437/ICSLP.1994-34](https://doi.org/10.21437/ICSLP.1994-34) — 给出 88%/81%/92% 的经典一致性数字，本报告“维度可靠性”论证的基石。
5. Syrdal, A. K., & McGory, J. (2000). Inter-transcriber reliability of ToBI prosodic labeling. *ICSLP 2000*. [10.21437/ICSLP.2000-521](https://doi.org/10.21437/ICSLP.2000-521) — 在较优条件下仍发现“类别间一致性差异大”。
6. Dilley, L. C., & Brown, M. (2005). *The RaP (Rhythm and Pitch) Labeling System*. Unpublished manuscript. [项目页](https://speechlab.cas.msu.edu/rap-system.htm)（无 DOI）— RaP 的原始教程；强调音节级节拍与相对音高。
7. Dilley, L., Breen, M., Bolivar, M., Kraemer, J., & Gibson, E. (2006). A comparison of inter-transcriber reliability for two systems of prosodic annotation: RaP and ToBI. *Interspeech 2006*. [10.21437/Interspeech.2006-111](https://doi.org/10.21437/Interspeech.2006-111) — 直接对比 RaP/ToBI 的 TSP 与 kappa，支撑“边界类型可更可靠”。
8. Grabe, E., Post, B., Nolan, F., & Farrar, K. (2000). Pitch accent realization in four varieties of British English. *Journal of Phonetics, 28*(2), 161–185. [10.1006/jpho.2000.0111](https://doi.org/10.1006/jpho.2000.0111) — IViE 的实证基础；说明“同一音系类别在不同方言中实现不同”。
9. Grabe, E. (2001). *The IViE Labelling Guide* (v3). Oxford. [PDF](https://llds.ling-phil.ox.ac.uk/llds/xmlui/bitstream/handle/20.500.14106/2458/IViE_LabellingGuide.pdf?isAllowed=y&sequence=5)（无 DOI）— 三层（节奏/目标/音调）设计，跨方言可比。
10. Grice, M., Baumann, S., & Benzmüller, R. (2005). German intonation in autosegmental-metrical phonology. In S.-A. Jun (Ed.), *Prosodic Typology*. Oxford University Press. [10.1093/acprof:oso/9780199249633.003.0003](https://doi.org/10.1093/acprof:oso/9780199249633.003.0003) — GToBI 的标准说明；展示如何为单一语言定制 ToBI。
11. Kügler, F., Smolibocki, B., Arnold, D., Baumann, S., Braun, B., Grice, M., … Wagner, P. (2015). DIMA – Annotation guidelines for German intonation. *ICPhS 2015*. [PDF](https://www.internationalphoneticassociation.org/icphs-proceedings/ICPhS2015/Papers/ICPHS0317.pdf)（无 DOI）— 三层独立 + 三级突显 + κ 0.76–0.89，最接近“可工程化”的标注体系。
12. Hualde, J. I., & Prieto, P. (2016). Towards an International Prosodic Alphabet (IPrA). *Laboratory Phonology, 7*(1), 5. [10.5334/labphon.11](https://doi.org/10.5334/labphon.11) — 论证“宽语音层 vs 音系层”两套表征，并直指 ToBI 标签跨语言不可移植。
13. Cole, J., & Shattuck-Hufnagel, S. (2016). New methods for prosodic transcription: Capturing variability as a source of information. *Laboratory Phonology, 7*(1), 8. [10.5334/labphon.29](https://doi.org/10.5334/labphon.29) — RPT 的权威说明：非专家、一元标签、p/b score、变异性即信息。
14. Cole, J., Mo, Y., & Hasegawa-Johnson, M. (2010). Signal-based and expectation-based factors in the perception of prosodic prominence. *Laboratory Phonology, 1*(2). [10.1515/labphon.2010.022](https://doi.org/10.1515/labphon.2010.022) — 证明突显感知同时受声学线索与自上而下预期影响。
15. Rosenberg, A. (2010). AuToBI – A tool for automatic ToBI annotation. *Interspeech 2010*. [10.21437/Interspeech.2010-71](https://doi.org/10.21437/Interspeech.2010-71) — 首个公开的自动 ToBI 标注工具；说明自动标注的可用性与局限。
16. Kisler, T., Reichel, U. D., & Schiel, F. (2017). Multilingual processing of speech via web services. *Computer Speech & Language, 45*, 326–347. [10.1016/j.csl.2017.01.005](https://doi.org/10.1016/j.csl.2017.01.005) — MAUS 的 Web 服务化与多语处理；给出自动分段/对齐的工程路径。
17. McAuliffe, M., Socolof, M., Mihuc, S., Wagner, M., & Sonderegger, M. (2017). Montreal Forced Aligner: Trainable text-speech alignment using Kaldi. *Interspeech 2017*. [10.21437/Interspeech.2017-1386](https://doi.org/10.21437/Interspeech.2017-1386) — 可训练、可扩展的强制对齐基线。
18. Boersma, P., & Weenink, D. (2024). *Praat: Doing phonetics by computer* (v6.x). [https://www.fon.hum.uva.nl/praat/](https://www.fon.hum.uva.nl/praat/)（软件，无 DOI）— TextGrid 的事实标准；区间层/点层是标注容器的典范。
19. Wittenburg, P., Brugman, H., Russel, A., Klassmann, A., & Sloetjes, H. (2006). ELAN: A professional framework for multimodality research. *LREC 2006*. [ACL Anthology](https://aclanthology.org/L06-1153/)（无 DOI）— 多模态层级标注与 EAF XML；适合研究合作，不适合运行时。
20. Halliday, M. A. K. (1967). *Intonation and Grammar in British English*. Mouton. [10.1515/9783111357447](https://doi.org/10.1515/9783111357447) — tonality/tonicity/tone 三个系统的源头。
21. Halliday, M. A. K., & Greaves, W. S. (2008). *Intonation in the Grammar of English*. Equinox. [书目记录](https://search.library.yale.edu/catalog/8612558)（无 DOI）— 把语调纳入系统功能语法的最新综合表述。
22. Brazil, D. (1997). *The Communicative Value of Intonation in English* (rev. ed.). Cambridge University Press. [出版社页](https://www.cambridge.org/az/cambridgeenglish/catalog/teacher-training-development-and-research/communicative-value-intonation-english-book/)（无 DOI）— proclaiming/referring、key、termination 的完整理论。
23. Brazil, D., Coulthard, M., & Johns, C. (1980). *Discourse Intonation and Language Teaching*. Longman. [Internet Archive](https://archive.org/details/discourseintonat0000braz)（无 DOI）— 把语篇语调转化为课堂教学的早期经典。
24. Wells, J. C. (2006). *English Intonation: An Introduction*. Cambridge University Press. [目录 PDF](https://assets.cambridge.org/97805218/65241/toc/9780521865241_toc.pdf)（无 DOI）— 3Ts 与五种基本调的最清晰教学表述。
25. Gilbert, J. B. (2008). *Teaching Pronunciation: Using the Prosody Pyramid*. Cambridge University Press. [书目记录](https://archive.org/details/teachingpronunci0000gilb)（无 DOI）— thought group → focus word → stress → peak vowel 的四层模型。
26. Chomsky, N., & Halle, M. (1968). *The Sound Pattern of English*. Harper & Row. [MIT Press 版](https://mitpress.mit.edu/9780262534062/the-sound-pattern-of-english/)（无 DOI）— Nuclear Stress Rule / Compound Stress Rule 的源头。
27. Bolinger, D. (1972). Accent is predictable (if you're a mind-reader). *Language, 48*(3), 633–644. [10.2307/412039](https://doi.org/10.2307/412039) — 对“重音由句法自动决定”的经典批评；重音取决于信息价值。
28. Gussenhoven, C. (1983). Focus, mode and the nucleus. *Journal of Linguistics, 19*(2), 377–417. [10.1017/S0022226700007799](https://doi.org/10.1017/S0022226700007799) — 把调核位置与 focus/mode 联系起来，超越纯句法 NSR。
29. Ladd, D. R. (2008). *Intonational Phonology* (2nd ed.). Cambridge University Press. [10.1017/CBO9780511808814](https://doi.org/10.1017/CBO9780511808814) — AM 理论的标准综合；对重音/边界多重因素交互的权威总结。
30. Gussenhoven, C. (2004). *The Phonology of Tone and Intonation*. Cambridge University Press. [10.1017/CBO9780511616983](https://doi.org/10.1017/CBO9780511616983) — 音高重音与边界调的类型学框架。
31. Cruttenden, A. (2014). *Gimson's Pronunciation of English* (8th ed.). Routledge. [10.4324/9780203784969](https://doi.org/10.4324/9780203784969) — 英语发音的权威教科书；连读/同化/省音的 standard description。
32. Wells, J. C. (1982). *Accents of English* (3 vols.; Vol. 1 DOI). Cambridge University Press. [10.1017/CBO9780511611759](https://doi.org/10.1017/CBO9780511611759) — 方言差异（rhoticity、linking/intrusive r、h-dropping、flapping）的经典参照。
33. Roach, P. (2009). *English Phonetics and Phonology: A Practical Course* (4th ed.). Cambridge University Press. [出版社页](https://www.cambridge.org/us/cambridgeenglish/catalog/teacher-training-development-and-research/english-phonetics-and-phonology-4th-edition)（无 DOI）— 弱读词表、同化、省音、连读的教学标准来源。
34. Brown, G. (1990/2017). *Listening to Spoken English* (2nd ed.; Routledge 2017 reissue). [10.4324/9781315538518](https://doi.org/10.4324/9781315538518) — 真实口语中的音段简化与语流特征；区分“正式/自然”语体。
35. Celce-Murcia, M., Brinton, D. M., & Goodwin, J. M. (2010). *Teaching Pronunciation: A Course Book and Reference Guide* (2nd ed.). Cambridge University Press. [出版社页](https://www.cambridge.org/hk/cambridgeenglish/catalog/teacher-training-development-and-research/teaching-pronunciation-2nd-edition/)（无 DOI）— 把弱读/连读/节奏转化为课堂活动的标准教材。
36. Dauer, R. M. (1983). Stress-timing and syllable-timing reanalyzed. *Journal of Phonetics, 11*(1), 51–62. [10.1016/S0095-4470(19)30776-4](<https://doi.org/10.1016/S0095-4470(19)30776-4>) — 用跨语言数据反驳严格等时性；本报告“节奏连续谱”的关键证据。
37. Grabe, E., & Low, E. L. (2002). Durational variability in speech and the rhythm class hypothesis. In *Laboratory Phonology 7* (pp. 515–546). Mouton de Gruyter. [10.1515/9783110197105.515](https://doi.org/10.1515/9783110197105.515) — nPVI/rPVI 等节奏指标的经典来源；支持“节奏是连续变量”。
38. Munro, M. J., & Derwing, T. M. (1995). Foreign accent, comprehensibility, and intelligibility in the speech of second language learners. *Language Learning, 45*(1), 73–97. [10.1111/j.1467-1770.1995.tb00963.x](https://doi.org/10.1111/j.1467-1770.1995.tb00963.x) — 口音强度、可理解度、理解难度部分独立的经典实证。
39. Derwing, T. M., & Munro, M. J. (2015). *Pronunciation Fundamentals: Evidence-based Perspectives for L2 Teaching and Research*. John Benjamins. [10.1075/lllt.42](https://doi.org/10.1075/lllt.42) — 以可理解度为核心的教学原则；支持“超音段优先”。
40. Levis, J. M. (2018). *Intelligibility, Oral Communication, and the Teaching of Pronunciation*. Cambridge University Press. [10.1017/9781108241564](https://doi.org/10.1017/9781108241564) — 把可理解度原则系统化；本报告“弱读不能过度”的依据。
41. Chun, D. M. (2002). *Discourse Intonation in L2: From Theory and Research to Practice*. John Benjamins. [10.1075/lllt.1](https://doi.org/10.1075/lllt.1) — 把 Brazil 的语篇语调用于二语教学与语音可视化。
42. Warren, P. (2016). *Uptalk: The Phenomenon of Rising Intonation*. Cambridge University Press. [10.1017/CBO9781316403570](https://doi.org/10.1017/CBO9781316403570) — 升调不限于疑问；话轮维持、礼貌、性别/年龄差异的权威综述。
43. Sweller, J. (1988). Cognitive load during problem solving: Effects on learning. *Cognitive Science, 12*(2), 257–285. [10.1207/s15516709cog1202_4](https://doi.org/10.1207/s15516709cog1202_4) — 认知负荷理论；支持“标注密度过高会反噬”。
44. Hardison, D. M. (2004). Generalization of computer assisted prosody training: Quantitative and qualitative findings. *Language Learning & Technology, 8*(1), 34–52. [10.64152/10125/25228](https://doi.org/10.64152/10125/25228) — 实时音高显示训练可迁移到新句；视觉反馈有效的早期证据。
45. Levis, J., & Pickering, L. (2004). Teaching intonation in discourse using speech visualization technology. *System, 32*(4), 505–524. [10.1016/j.system.2004.09.009](https://doi.org/10.1016/j.system.2004.09.009) — 把语篇语调与可视化结合的教学研究；对“视觉韵律”设计有直接启发。
46. W3C. (2010). *Speech Synthesis Markup Language (SSML) Version 1.1* (Recommendation). [https://www.w3.org/TR/speech-synthesis11/](https://www.w3.org/TR/speech-synthesis11/) — SSML 的权威规范；本报告关于 break/prosody/phoneme/mark 的描述均出自此。
47. W3C. (2008). *Pronunciation Lexicon Specification (PLS) Version 1.0* (Recommendation). [https://www.w3.org/TR/pronunciation-lexicon/](https://www.w3.org/TR/pronunciation-lexicon/) — 发音词典的 XML 标准；适合存弱读/专名。
48. W3C. (2014). *Emotion Markup Language (EmotionML) 1.0* (Recommendation). [https://www.w3.org/TR/emotionml/](https://www.w3.org/TR/emotionml/) — 情绪标注标准；规范成熟但工业采用有限。
49. W3C. (n.d., living draft; accessed 2026-11-29). *Web Speech API* (Community Group Draft). [https://webaudio.github.io/web-speech-api/](https://webaudio.github.io/web-speech-api/) — 浏览器语音合成/识别 API；SSML 支持因实现而异，不宜作为生产基线。
50. International Phonetic Association. (2020). *IPA Chart*. [https://www.internationalphoneticassociation.org/content/ipa-chart-archive](https://www.internationalphoneticassociation.org/content/ipa-chart-archive) — IPA 的官方图表；音段标注的基准。
51. Wells, J. C. (1995). *Computer-coding the IPA: A proposed extension of SAMPA* (X-SAMPA). University College London. [存档页](https://web.archive.org/web/2023/https://www.phon.ucl.ac.uk/home/sampa/x-sampa.htm)（无 DOI）— X-SAMPA 的原始定义；ASCII 环境下的 IPA 映射。
52. Weide, R. (1998). *The CMU Pronouncing Dictionary*. Carnegie Mellon University. [http://www.speech.cs.cmu.edu/cgi-bin/cmudict](http://www.speech.cs.cmu.edu/cgi-bin/cmudict) — ARPAbet + 重音数字的十万级词典；工程上最常用的发音资源。
53. Amazon Web Services. (n.d., accessed 2026-11-29). *Amazon Polly: SSML tags and speech marks*. [SSML 支持](https://docs.aws.amazon.com/polly/latest/dg/supportedtags.html)；[speech marks](https://docs.aws.amazon.com/polly/latest/dg/speechmarks.html) — 工业级 TTS 的 SSML 子集与词/口型时间戳；JSON 字段可用于同步。
54. Microsoft. (n.d., accessed 2026-11-29). *Azure AI Speech: SSML markup*. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-synthesis-markup](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-synthesis-markup) — Azure 的 SSML 扩展与事件模型；`phoneme` 支持 ipa/sapi/ups。
55. Google Cloud. (n.d., accessed 2026-11-29). *Text-to-Speech: SSML reference*. [https://cloud.google.com/text-to-speech/docs/ssml](https://cloud.google.com/text-to-speech/docs/ssml) — Google 的 SSML 子集；`phoneme` 支持 ipa/x-sampa，`<mark>` 可返回 timepoints。
56. Shattuck-Hufnagel, S., & Turk, A. E. (1996). A prosody tutorial for investigators of auditory sentence processing. *Journal of Psycholinguistic Research, 25*(2), 193–247. [10.1007/BF01708572](https://doi.org/10.1007/BF01708572) — 韵律结构的经典教程；区分音系范畴与声学线索。
57. Wagner, M., & Watson, D. G. (2010). Experimental and theoretical advances in prosody: A review. *Language and Cognitive Processes, 25*(7–9), 905–945. [10.1080/01690961003589492](https://doi.org/10.1080/01690961003589492) — 韵律短语与突显的多因素综述；支持“没有单一算法”。
58. Escudero, D., Aguilar, L., Vanrell, M. del M., & Prieto, P. (2012). Analysis of inter-transcriber consistency in the Cat_ToBI prosodic labeling system. *Speech Communication, 54*(4), 566–582. [10.1016/j.specom.2011.12.002](https://doi.org/10.1016/j.specom.2011.12.002) — 具体类别的一致性分析；与 [12] 一起支撑“H*/L+H* 是分歧热点”。

---

---

## 设计启示

1. **先分组，后重音，再连读/弱读，最后调型。** 这是 Gilbert 金字塔的顺序，也是可靠性从高到低的顺序 [25][4][13]。
2. **每群只给一个调核（无调核群除外）。** 多核心等于没核心；用户需要的是“这口气里最该重读的一个词”。
3. **用“视觉权重”而不是“符号”表达重音。** 加粗/放大/下划线 > `H*`/`L+H*`；非语言学家不该被要求学一套音系字母表。
4. **弱读用“降权”而非“删字”。** 变灰、缩小、降低对比度即可；不要用删除线或空白，否则用户会以为可以不读。
5. **连读只在“同群、跨词、可发音”处标。** 细弧线 + 可选上标；默认关闭侵入 r、闪音、h-dropping。
6. **调型只用 5 类 + 群末箭头。** fall / rise / fall-rise / level / rise-fall；不要在每个词上画 F0 曲线。
7. **停顿用留白和换行，不用 `//`。** 段落间距与呼吸一致；`pause_ms` 只用于 TTS/动画，不直接显示数字。
8. **每个标签带置信度，低置信度不强行渲染。** 让用户看到“引擎不确定”，比让用户盲目相信更安全。
9. **方言/语体是设置，不是隐含假设。** GenAm/GB/ELF 三套规则；清晰/自然两档；同一稿件可切换。
10. **文本零改动是硬约束，不是卖点。** 用 span + lead + SHA-256 + 回放校验（V1–V12）保证；任何“优化”都不能重写原句。

## 开放问题

1. **“正确”的韵律是谁的韵律？** 同一句话可有多种合法读法；产品应给“建议”还是“唯一答案”？需要用户研究。
2. **文本能否预测调核？** 仅凭句法/词频的默认值在多大比例上与人声一致？需要与母语者标注对比。
3. **6 维是否最优？** 4 维、6 维、8 维对朗读流畅度/可理解度的影响，需要 within-subject 实验。
4. **调型语义如何教？** Brazil 的语篇功能 vs 传统“降=陈述、升=疑问”，哪种对 Mandarin 学习者更有效？
5. **弱读的边界在哪里？** 多少弱读能提升自然度而不损害清晰度？是否需要按水平自适应？
6. **方言政策**：GenAm、GB、ELF 三套规则如何共存？侵入 r/闪音是否应该默认隐藏？
7. **TTS 与视觉的一致性**：示范音频的韵律与视觉标注不一致时，用户信哪个？如何保证同源？
8. **评估指标**：除了可理解度/流畅度，是否要测“眼动回归”“编辑率”“朗读时长”？
9. **无障碍**：仅靠颜色/透明度编码强弱，对色觉障碍/低视力用户是否可用？需要字形/间距冗余。
10. **标准化**：SPL 是否要公开为 JSON Schema + 测试集？不公开则无法形成生态，公开则面临锁定风险。

---

*本报告中的 DOI 链接与元数据核对日期：2026-11-29。经典书籍/技术报告无法提供 DOI 的，已用出版社、档案馆或项目页替代并明确标注。*
