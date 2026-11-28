# Spokely 研究报告 02：二语韵律教学、视觉韵律与认知负荷的证据基础

**版本**：v1.0（2026-11-29）  
**范围**：应用语言学 / CALL / HCI 交叉证据；只讨论"不改变原词、只增加视觉韵律线索"的产品形态。  
**方法**：检索来源包括 Crossref、OpenAlex、Google Scholar 与 ACM Digital Library/CHI；所有关键文献再经 Crossref/OpenAlex 核对题名、作者、年份、期刊、卷期页与 DOI；效应量优先取自摘要或元分析原文，未能核实的具体数字不做转述。证据分级：**A（强）**= 多项对照研究或元分析一致；**B（中）**= 至少一项受控实验，但样本小或复现有限（B+/B− 表示 B 级内的强弱）；**C（弱/初步）**= 小样本、准实验、无对照或相邻人群；**D（未检验/推测）**= 理论推演或工程经验，尚无直接实证。

---

## 执行摘要

1. **"像母语者"不是合理的产品目标。** 二语语音研究反复发现：重口音与"听不听得懂"只是部分相关；口音很重的人仍可能高度可懂（Munro & Derwing, 1995; Derwing & Munro, 1997）。Spokely 应把目标写成"降低听众的加工成本、提升说话者的可执行信心"，而不是"消除口音"或"变得像母语者"（Levis, 2005; Derwing & Munro, 2009）。
2. **韵律教学总体有效，但效应量高度依赖测量方式。** Lee, Jang & Plonsky（2015）对 86 项研究的元分析给出组间 d = 0.80、组内 d = 0.89 的中到大的效应；调节因素包括更长干预、提供反馈、受控测评。Saito & Plonsky（2019）重新分析 77 项研究后指出：教学对"受监控的特定音段/超音段特征"最有效，对"自发言语中的整体可理解度"证据仍不清楚。**这意味着 Spokely 的评估必须同时测受控朗读与迁移任务，不能只测"跟读像不像"。**
3. **超音段并非在所有维度上都优于音段。** 韵律对整体发音评分、流利度和"听懂有多费力"的贡献最大（Anderson-Hsieh et al., 1992; Kang et al., 2010）；但音段准确性主要决定"口音有多重"（Saito et al., 2016），词重音则是跨水平区分可理解度的关键变量（Isaacs & Trofimovich, 2012）。Spokely 能高杠杆地处理意群、核重音、停顿与语速，但不能替代音段纠音——产品文案要诚实。
4. **Lingua Franca Core 对"连读/弱读"是泼冷水的。** Jenkins（2000/2002）把核重音位置与语调单位切分列为国际可理解度的核心，而把弱读、词重音、元音音质、连读/同化/省音、核音节上的调型移动列为非核心。**因此 "Natural Connected Flow" 是风格与社会语用选择，不是清晰度的必要条件；"Intelligibility First" 才应作为默认。**
5. **视觉韵律有初步证据，但远未到"看见就会读"。** 最接近 Spokely 的实证是 Renckens et al.（2021）：38 名 7–19 岁失聪读者中，七类排版线索多数能被正确映射到音量、时长、音高与停顿，但**只有 39% 在没有解释时把线索与"表达性语音"联系起来**；音高位置最难，快速/低音难朗读。de Lacerda Pataca et al.（2023, CHI）发现韵律/情绪可视化能提升失聪/听障用户对强调与情绪的识别，但以可读性下降为代价。**结论：图例、 onboarding、低默认密度不是可选项。**
6. **CAPT 的证据比营销话术弱。** Golonka et al.（2014）综述 350+ 项研究后认为技术整体证据有限，但 ASR/CAPT 是其中最强的一块；Mahdi & Al Khateeb（2019）的 20 项研究元分析给出 d = 0.68，但作者明确说证据质量很低。视觉音高反馈能改善受控产出的音高与时长（Hardison, 2004; Hirata, 2004），迁移到自发言语则证据薄弱（Rehman, 2021）。
7. **认知负荷与排版有可靠的基础结论，但"注释密度"没有直接证据。** 字体 ≥18 pt、约 55 字符/行、避免颜色单编码、保留冗余通道，这些有实验支持（Rello et al., 2016; Dyson & Haselgrove, 2001; Wong, 2011）；"每页标多少条韵律线索最合适"则必须由 Spokely 自己做 A/B，不能引用现成数字。

---

## 1. 三个构念：Spokely 到底该优化什么

### 1.1 定义与操作化

二语语音研究区分三个常被混用的构念（Munro & Derwing, 1995; Derwing & Munro, 2015）：

| 构念 | 英文 | 操作化 | 听者被问什么 | Spokely 的相关性 |
|---|---|---|---|---|
| 可理解性 | intelligibility | 实际解码程度，常用正交转写正确率 | "请把你听到的写下来" | 最终硬指标；不能被"好听"替代 |
| 可理解度/易懂度 | comprehensibility | 听者主观"听懂有多容易"，通常 9 点量表 | "这段话有多容易听懂？" | 最贴近"听众费不费力"的产品价值 |
| 口音程度 | accentedness | 与母语者音系规范的偏离，9 点量表 | "口音有多重？" | 不是产品主目标；可作为副作用监测 |

> 术语提示：本文用"可理解性"对应 intelligibility（是否真的听懂），"可理解度"对应 comprehensibility（听者觉得多容易听懂）；"口音程度"对应 accentedness。中文近义，引用时以英文为准。

Munro & Derwing（1995）让 18 名母语听者转写 10 名普通话母语者与 2 名英语母语者的即兴话语：话语整体高度可懂、可理解度也高，但口音评分分布很宽；更多听者的口音评分与音段/语法错误显著相关，较少与可理解度相关，最少与可理解性相关。Derwing & Munro（1997）用四个 L1 背景、26 名听者重复出类似结论：三者"准独立"。Nagle & Huensch（2020）在二语西班牙语中也发现，comprehensibility 与 intelligibility 显著相关，accentedness 则不然。

**产品含义**：三个 KPI 要分开测。用"口音减轻"做卖点既不符合证据，也会把用户引向错误的练习目标。

### 1.2 重口音 ≠ 听不懂：为什么"native-like"不是正确目标

Levis（2005）把发音教学史概括为"母语者原则"（nativeness principle）与"可理解性原则"（intelligibility principle）的拉扯；Derwing & Munro（2009）进一步主张把口音"放回它该在的位置"——口音是身份与社交信息，不是缺陷。对 Spokely 而言，这不仅是伦理问题，也是产品定位问题：

- 若目标是"像母语者"，产品必须处理音段、音系规则、词汇重音、语调、节奏与长期肌肉记忆，成功标准模糊且不可达成；若目标是"让听众更容易懂、让说话者更敢说"，则意群、核重音、停顿、语速、句末调型这些**可在文本层预先标注**的特征正好可操作。

需要补一个张力：Lev-Ari & Keysar（2010）发现，非母语口音会降低听众对说话者陈述的信任，部分由"加工流畅性"中介。这意味着口音确实有社会代价，"可理解"不等于"不受偏见"。但该研究测的是信任判断，不是 Spokely 的标注效果；**"改善韵律→提升可信度"目前是合理假设，不是已验证结论**。

### 1.3 功能负荷（functional load）：不是所有音段错误都同等重要

Munro & Derwing（2006）让听者对含高/低功能负荷错误的语料评分：高功能负荷对比的错误对"口音程度"和"可理解度"都有较大影响，低功能负荷错误对可理解度影响很小。功能负荷的实践含义是：优先处理"承载大量最小对立对"的对比（如 /l/–/n/、/iː/–/ɪ/、/θ/–/s/ 在某些语境），而不是平均用力。

Spokely 不改词，因此不能"纠正"音段；但它可以在**词重音**与**易混词**上做轻量提示（例如把多音节词的重读音节加粗），并把"音段问题"引导到单独的练习模块，而不是塞进朗读稿。

### 1.4 Lingua Franca Core：国际可理解度的"最小公约数"

Jenkins（2000, 2002）基于英语作为通用语（ELF）的互动语料提出 LFC。其核心主张是：国际交流中真正影响可理解度的特征比"母语标准"少得多。

- **核心（core）**：多数辅音音位（/θ/、/ð/、暗 /l/ 等除外）、词首辅音丛、元音长短对立、**核重音的位置**、**话语/语调单位的切分**。
- **非核心（non-core）**：元音音质、弱读、连读/同化/省音、词重音、核音节上的调型移动（升降）。

这套清单有争议：Levis 等认为词重音与节奏并非可有可无；Jenkins 后来也把 LFC 视为特定阶段的产物，而非固定规范。**但对产品设计，它的价值在于排序**：如果只能保留两类标注，应保留"意群切分 + 核重音"；弱读灰化、连读弧线、升降箭头属于"表达风格"层，不能宣称为"清晰度所必需"。

### 1.5 超音段 vs 音段：一个更准确的结论

把这组证据拆开看，结论不是"超音段更重要"，而是"不同结果变量由不同层面主导"：

- **整体发音评分/口音印象**：Anderson-Hsieh et al.（1992）分析 60 份 SPEAK 口试样本，音段、韵律、音节结构都显著，但**韵律的效应最强**；Kang et al.（2010）用 26 份 TOEFL iBT 样本、188 名听者，语速、停顿、语调等超音段指标合计解释**50%** 的口语能力/可理解度评分方差。
- **可理解度的提升**：Derwing et al.（1998）12 周教学实验中，接受"整体口语习惯与韵律"教学的小组在即兴叙述的可理解度与流利度上显著进步；纯音段组只在句子层面进步。Gordon & Darcy（2016）3 周、约 4 小时教学中，显性超音段组被评得更可理解，无显性教学组没有显著进步。
- **口音程度**：Saito et al.（2016）对 120 名日语母语者的研究发现，可理解度与所有语言层面相关，而口音程度主要与音段（及韵律）相关；Trofimovich & Isaacs（2012）也发现口音独特地关联音系层面（节奏、音段、音节结构），可理解度则更多关联语法与词汇丰富度。
- **词重音是桥梁**：Isaacs & Trofimovich（2012）用 19 项语音/流利度/词汇/语法/语篇测量与 60 名听者评分，发现**词重音错误能区分所有可理解度水平**。

**产品含义**：Spokely 的强项是"可理解度"与"流利度"，不是"口音消除"。把"词重音"纳入标注（哪怕只是加粗重读音节）比堆叠连读符号更有跨水平价值。

### 1.6 本节结论

| 问题 | 证据回答 | Spokely 决策 |
|---|---|---|
| 母语者口音是目标吗？ | 否；重口音可与高可懂共存 | 不做"口音消除"承诺 |
| 先优化什么？ | 意群切分、核重音、停顿、语速 | 默认层只放这四类 |
| 弱读/连读是清晰度必需吗？ | LFC 列为非核心；对国际听众甚至可能有害 | 放入可选"语流风格"层 |
| 音段重要吗？ | 对 accentedness 重要，对高阶可理解度也重要 | 不替代纠音；引流到专项练习 |
| 词重音值得标吗？ | 跨水平区分可理解度 | 作为"焦点层"的一部分 |

---

## 2. 韵律教学：什么有效，效应量多大

### 2.1 元分析的总图景

**Lee, Jang & Plonsky（2015）**：86 项独立报告，组内 d = 0.89、组间 d = 0.80；更长干预、提供反馈、受控结果测量产生更大效应。按二语研究的领域基准，这属于中等偏大的效应（Plonsky & Oswald, 2014）。

**Saito & Plonsky（2019）**：77 项研究（1982–2017），提出"构念 × 评分方式 × 知识类型"的测量框架。结论是：教学对**受监控的、特定音段或超音段特征**最有效；当结果测量是"整体、主观、人类评分"，尤其是**自发言语**时，效果仍不清楚。这不是说教学无效，而是说"效应量"会随测量方式大幅缩水。

**Thomson & Derwing（2015）** 的叙述性综述与 **Saito（2012）** 对 15 项准实验的综合都支持"教学有效但研究质量参差"的判断。对 Spokely 的直接含义是：**不要用"朗读一段标注稿更像母语者"来证明"口语变好了"**；前者是受控任务，后者是迁移任务。

### 2.2 显性教学与反馈：最强、也最一致的发现

- **Derwing et al.（1998）**：12 周课程，三组（音段、整体/韵律、无发音教学）。句子层面，两个发音组都改善了口音与可理解度；**即兴叙述层面，只有整体/韵律组改善了可理解度与流利度**。这说明"把注意力放在全局韵律"比"逐个音纠"更容易迁移到真实话语。
- **Gordon & Darcy（2016）**：ESL 学习者三组各 12 人，约 4 小时、3 周，教学序列相同，只有显性信息不同。显性超音段组可理解度显著提升；无显性组没有显著提升。样本小，但设计干净，说明**短时显性韵律教学也可能有效**。
- **Saito & Lyster（2012）**：65 名日语母语者，4 小时聚焦 /ɹ/ 的 FFI；提供纠正性反馈的组在受控与自发言语中都出现 F3 下降，仅 FFI 组与对照组不显著；但迁移到新词仍不清楚。**反馈是效应放大的关键。**
- **Saito（2013）**：49 名学习者，FFI 前加入显性语音信息（夸张示范 + 发音规则），不仅效应更大，还能迁移到不熟悉的词汇语境。说明"先解释、再练习、再反馈"的顺序有价值；这里的显性语音信息可视为一种元语言解释。

**产品含义**：AI 参考音频不应只是"给你听一遍"，而应指出"核重音在哪、为什么、你刚才把哪个词读平了"，并给可执行对比。**没有解释的示范，效应会小很多。**

### 2.3 影子跟读、模仿与朗读

- **Foote & McDonough（2017）**：16 名学习者用 iPod 做 8 周影子跟读，每周至少 4 次、每次 ≥10 分钟；模仿任务、即兴口语的可理解度与流利度都显著改善，**口音程度没有显著改善**。样本小，但这是少数直接测"听者感知"的研究。
- **Hamada（2016）**：43 名日本 EFL 学习者、9 节课；低/中水平组的音素感知都提升，但只有低水平组在听力理解上进步。说明影子跟读的收益可能集中在"自下而上的感知"，且受水平调节。
- **Pennington & Ellis（2000）**：30 名高级粤语母语者对"韵律区分意义"的句子记忆普遍较差；即使提示注意语调，也只有"对比重音 vs 中性语调"一类显著改善。**韵律的"可注意性"是瓶颈**，这既是视觉标注的切入点，也说明标注必须把"对比"显性化。

### 2.4 朗读流利度、重复阅读与迁移问题

- **Kuhn & Stahl（2003）** 综述认为，指导性重复口头朗读对单词识别、流利度与理解有持续正向作用（主要是 L1 证据）。
- **Gorsuch & Taguchi（2008）** 在越南 EFL 语境中发现，重复阅读配合理解任务能提升阅读速度与理解。

但要注意两点：第一，这些是**阅读流利度**，不是**口语流利度**；第二，Spokely 的任务是"看着标注稿朗读"，属于**表演支持（performance support）**，不是学习干预。它可以立即改善这一次的产出，但不能自动证明用户"学会了韵律"。**要证明学习，必须做延迟后测 + 无标注新稿迁移。**

### 2.5 意群、停顿与节奏：理论强、直接因果证据弱

- 理论框架：Brazil（1997）的话语语调、Wells（2006）的 tonality/tonicity/tone 三层、Gilbert（2008）的"韵律金字塔"（thought group → focus word → stress → peak vowel）都主张"先切意群，再定焦点，再选调型"。这些是教学法框架，不是因果实验。
- 相邻实证：Kang et al.（2010）发现语速、停顿、语调合计解释 50% 的评分方差；Trofimovich & Baker（2006）发现**停顿时长与语速**比"重音计时/峰值对齐"更能预测口音；Derwing et al.（1998）的整体韵律教学也包含停顿与节奏。
- **直接证据缺口**：我们未找到"随机分配受试者看/不看意群换行，测朗读可理解度"的对照实验。**这是 Spokely 最核心的功能，却是证据链上最需要自己补的一环。**

### 2.6 教学证据总表

| 干预 | 代表研究 | 设计/样本 | 关键结果 | 证据级 |
|---|---|---|---|---|
| 发音教学总体 | Lee et al. 2015 | 86 项元分析 | d = 0.80（组间）/0.89（组内） | A |
| 教学对自发言语的迁移 | Saito & Plonsky 2019 | 77 项再分析 | 特定特征有效；整体主观评分/自发语 unclear | A（但结论是"不确定"） |
| 显性超音段教学 | Gordon & Darcy 2016 | 3 组 × 12 人，4 h | 超音段组可理解度↑；无显性组无变化 | B |
| 整体/韵律 vs 音段 | Derwing et al. 1998 | 3 组，12 周，48 名听者 | 只有整体组在叙述上改善可理解度/流利度 | B+ |
| 纠正性反馈 | Saito & Lyster 2012 | 65 人，4 h | FFI+CF 组受控/自发均改善；迁移不清 | B |
| 显性语音信息 | Saito 2013 | 49 人，4 h | 大效应且迁移到新词 | B |
| 影子跟读 | Foote & McDonough 2017 | 16 人，8 周 | 模仿、可理解度、流利度↑；口音不变 | C |
| 影子跟读（听力） | Hamada 2016 | 43 人，9 课 | 音素感知↑；听力仅低水平组↑ | C |
| 重复阅读 | Kuhn & Stahl 2003; Gorsuch & Taguchi 2008 | 综述 + EFL 实验 | 阅读流利度/理解↑ | B（但非口语） |
| 意群换行 | 无直接 RCT | — | 理论 + 相邻证据 | D |

---

## 3. 计算机辅助发音训练（CAPT）：视觉反馈能做什么、不能做什么

### 3.1 ASR 反馈：参与度证据强于测量效度

- **Golonka et al.（2014）** 综述 350+ 项技术用于外语学习的研究，总体判断是"证据有限"，但明确把 **CAPT/ASR** 列为支持最强的一类：ASR 能促进练习并提供有效反馈。
- **Mahdi & Al Khateeb（2019）** 元分析：20 项研究、1014 名受试，CAPT 相对传统教学的合并效应 d = 0.68；但对初学者/中级者更有效，对高级者较弱；作者强调研究数量少、质量低、多为同机构、测评与干预高度绑定，**只能算"指示性"证据**。
- **Neri et al.（2002）** 批评商业 CAPT 系统"技术新颖性压过教学法"：反馈多集中在声学参数匹配，缺少对"意义—焦点—调型"的解释。
- **McCrocklin（2016）** 从学习者自主性角度讨论 ASR：它能提供低风险、可重复的练习机会；该研究以自主性为焦点，不是效果量证据。

**产品含义**：ASR 适合做"练习循环"和"参与度"，不适合直接充当"可理解度分数"。把 ASR 的置信度、音素匹配度包装成"清晰度 87 分"是**测量越界**。

### 3.2 视觉音高/波形反馈：受控产出有效，迁移有限

- **Hardison（2004）**：英语母语者学法语，3 周实时音高曲线训练（同时提供母语示范音频，属视听联合反馈）；母语者评分显示韵律显著改善，并**泛化到新句子与音段准确性**；记忆任务中，学习者能仅凭韵律线索识别约 80% 的训练句内容。样本小、无长期追踪，但"视觉音高 → 韵律产出"的链条是清楚的。
- 视觉反馈的形式包括波形、基频曲线、共振峰（如 Praat/CSL）以及发音器官成像；**Hirata（2004）** 用基频曲线训练英语母语者的日语音高与时长对比；训练组在词与句中的产出、听辨都显著优于对照组。说明视觉反馈对**有明确声学目标**的特征最有效。
- **Ouni（2013）** 研究舌位控制与发音训练，代表"发音器官层面"的另一条路线：靶点越明确（舌位、音段），越容易验证；但它不直接回答韵律问题。
- **Rehman（2021）**：实时共振峰可视化训练 8 个英语元音，实验组 11 人、对照组 8 人，9 次 × 30 分钟；训练词与未训练词的音质改善在延迟后测仍保留，但**自发言语没有改善**。这是"受控迁移 ≠ 自发迁移"的又一例证。

**关键区分**：上述研究是**实时生物反馈**（用户发声，系统立刻显示曲线），Spokely 是**预先标注**（用户还没出声，文本上已有线索）。两者共享"把不可见的韵律变成可见"的理念，但**不能把 Hardison/Hirata 的效应量直接搬到静态标注上**。Spokely 需要自己的实验。

### 3.3 游戏化与动机

Golonka et al.（2014）对动机/情感等非结果变量只给"中等支持"；游戏化能提升参与度，但没有证据表明它能替代发音结果测量。把打卡/金币当学习效果证据是营销偷换。**游戏化可以作为留存手段，但不能替代结果测量。**

### 3.4 CAPT 证据总表

| 技术 | 代表研究 | 结果 | 证据级 | 对 Spokely 的可用性 |
|---|---|---|---|---|
| ASR 反馈 | Golonka 2014; Mahdi & Al Khateeb 2019 | 总体 d = 0.68，但质量低 | B− | 可用于练习循环，不可当清晰度分数 |
| 实时音高曲线 | Hardison 2004 | 韵律↑，迁移到新句/音段 | B | 可做"AI 参考音高轨迹"叠加 |
| 实时基频反馈 | Hirata 2004 | 产出+感知↑ | B | 同上，适合音高/时长专项 |
| 实时共振峰 | Rehman 2021 | 词内保留，自发不改善 | C | 不宜承诺"日常口语提升" |
| 商业 CAPT | Neri 2002 | 教学法弱、反馈表层 | 评论 | 避免"技术堆叠" |
| 游戏化 | Golonka 2014 | 动机中等支持 | C | 留存可以，效果另测 |

---

## 4. 视觉韵律与排版：哪些有实证，哪些只是好看

### 4.1 直接证据：排版韵律（typographic prosody）

**Renckens et al.（2021, Visible Language）** 是目前最接近 Spokely 的实证。研究设计：

- 38 名 7–19 岁失聪/听障读者（平均 12.21 岁），荷兰语材料；
- 七类线索：字重（粗=响）、字宽（宽=慢/长）、基线上下移（高=高音）、词间距（宽=停顿）等；方法为问卷 + 朗读测试 + 比例检验。

结果：多数线索能被映射到目标语音变化，**六类语音线索中有四类产生统计显著的预期朗读效果**；但——

- **只有 39% 的参与者在第一次接触时把视觉韵律与"表达性语音"联系起来**；
- 基线抬高/降低这条线索一开始最难理解；
- "更快"和"更低音"最难被实际朗读出来；
- 斜体被误读为"更慢"，与设计意图相反。

**设计含义**：（1）视觉韵律不是自明的，必须有图例/教学/示例音频；（2）并非所有维度都同样直觉，字重、字宽、间距比"基线升降"更可靠；（3）"看得懂"不等于"读得出"，要用朗读任务验证，而不是偏好问卷。

### 4.2 字幕中的韵律可视化

**de Lacerda Pataca et al.（2023, CHI）** 访谈 8 名失聪/听障用户，开发三种字幕模型（韵律、情绪、混合），再让 16 名失聪/听障参与者与常规字幕对比。情绪模型在"传达情绪与强调"上优于传统字幕，但**可读性有中等程度下降**。这是"信息增益 vs 可读性成本"的直接证据：**加得越多，读得越慢**。Spokely 应把"可读性"作为一等公民指标，而不是只看"信息是否更丰富"。

### 4.3 动态排版、karaoke 与"看得见的语调"

- **Rosenberger & MacNeil（1999, CHI EA）** 的 Prosodic Font 把音高、时长、响度映射为字形变化；初步用户测试显示人们能识别出不同的韵律变化。但这是**可行性/感知**证据，不是学习效果证据。
- **Ford et al.（1997, CHI EA）** 的 kinetic typography 用动态文字表达强调与情绪，属于表现力设计，没有教学结果测量。
- **Karaoke 式逐词高亮**：我们未找到针对二语韵律的对照实验；现有阅读辅助研究结果混合。**把"高亮=自动学会连读"当卖点，目前是未检验主张。**

### 4.4 排版可读性的硬约束

- **字号**：Rello et al.（2016）眼动实验，104 名参与者，字号 10–26 pt；字号越大，平均注视时间越短、可读性越高；18 pt 与 26 pt 的理解题正确率显著更高。**建议正文 ≥18 pt**（屏幕阅读场景）。
- **行宽**：Dyson & Haselgrove（2001）发现约 **55 字符/行** 在正常与快速阅读下理解最好，且比短行读得快、比 100 字符/行快。Dyson（2004）综述认为"每行字符数"是行宽研究的关键变量，但受滚动、阅读模式影响。
- **行距**：Rello et al.（2016）发现 0.8 与 1.8 两个极端都损害可读性，默认行距反而更稳；不要为了"呼吸感"把行距拉到极端。
- **颜色**：Wong（2011）指出红绿色盲约占北欧裔男性的 8%；**任何仅靠色相区分的信息编码都不可靠**。Spokely 的"弱读=灰、焦点=高亮"必须同时有字重/字号/下划线/弧线等冗余通道。

### 4.5 多媒体学习、认知负荷与冗余原则

- **Sweller（1988）** 的认知负荷理论：工作记忆有限，教学设计应减少与任务无关的加工。朗读时用户同时处理解码、发音、看镜头、表情管理，**任何需要二次解码的符号都会挤占发音控制资源**。
- **Mayer & Moreno（2003）** 中与 Spokely 直接相关的是：冗余（避免多通道重复）、一致性（删无关信息）、信号（线索指引注意）、空间/时间邻近（线索靠近对象）。
- **Mayer et al.（2001）**：动画 + 旁白 + 同屏重复文字会降低保持与迁移。**但 Spokely 的文字是主任务，不是旁白重复**，经典"冗余效应"不能直接套用；真正要防的是**视觉通道内部拥挤**（bold + fade + arc + arrow 叠加）与**线索/对象分离**。
- **Kalyuga et al.（2003）** 的"专长逆转效应"：对新手有效的详细支架，对熟练者可能变成干扰。**这直接支持"图层可关闭 + 高级用户淡出"的设计。**

### 4.6 视觉/排版证据总表

| 主张 | 证据 | 级别 | 备注 |
|---|---|---|---|
| 排版线索可映射韵律 | Renckens 2021 | C | 失聪读者、无 L2、无对照 |
| 韵律可视化提升强调/情绪识别 | de Lacerda Pataca 2023 | B− | n=16；可读性下降 |
| 字体 ≥18 pt 更易读 | Rello 2016 | B | 104 人眼动 |
| 约 55 字符/行较优 | Dyson & Haselgrove 2001 | B− | 屏幕阅读，任务相关 |
| 颜色不可单独编码 | Wong 2011 | A（原则） | 色盲比例明确 |
| 双重编码提升学习 | Paivio 1991 | A（理论） | 不能直接推及排版韵律 |
| 冗余/一致性/信号原则 | Mayer & Moreno 2003 | A（多媒体） | 迁移到静态标注需验证 |
| 专长逆转 | Kalyuga 2003 | A（实验） | 支持图层淡出 |
| Karaoke 高亮改善韵律 | 未找到对照实验 | D | 不要宣称 |
| 动态排版提升朗读 | Rosenberger 1999 | C | 仅感知可行性 |

---

## 5. 认知负荷与界面设计含义

### 5.1 注释密度：没有魔数，只有可测试的参数

现有文献没有"每 100 词标多少条"的阈值；可把"密度"定义为可操纵变量，用结果变量反推：

- **候选指标**：cues/100 words（CPW）、每行权重变化与箭头数、弱读灰化占比。
- **起点假设**（需 A/B 验证，不是证据）：B1–B2 默认 ≤8 CPW；C1+ ≤12 CPW；每行最多 1 个核重音 + 1 个边界箭头；同一词不同时承载 3 种以上视觉维度。
- **测量**：朗读时长、停顿次数、错读/回读率、NASA-TLX、自评信心、听者可理解度。

### 5.2 图层与渐进披露

建议三层，默认只开前两层：

1. **结构层**（默认开）：意群换行、段间留白、句末轻箭头（只提示停/连，不教调型）。解决"在哪停、怎么断"。
2. **焦点层**（默认开）：核重音加粗、词重音加粗、对比重音。解决"哪里重"。
3. **语流层**（默认关）：弱读灰化、连读弧线、口语拟音上标、完整调型曲线。解决"像不像母语者"。

前两层对应 LFC 核心，第三层对应非核心。**默认值应跟证据强度一致，而非视觉炫技。**

### 5.3 新手 vs 高级：用"专长逆转"做分层

Kalyuga et al.（2003）的专长逆转效应意味着：同一套详细标注，对 B1 是脚手架，对 C1 可能是噪音。产品上可做：

- 新手：三层逐步解锁，每层配 30 秒图例 + 示例音频；中级：默认结构 + 焦点，语流层按需；高级：提供"淡出模式"（只保留换行与句末箭头），按使用次数/自评触发简化；任何自动简化都可撤销。

### 5.4 颜色 vs 形状：可访问性是硬约束

- 不要用"红=升调、蓝=降调"的色相单编码；用箭头、线型、字重、位置共同编码；灰度打印与色盲模拟作为发布前检查。
- 弱读灰化设下限：不低于 60% 不透明度或 4.5:1 对比度；否定词、情态词、数字、专名**不灰化**——它们承载命题意义。

### 5.5 打印/PDF、暗色模式

- **打印/PDF**：弧线、箭头、加粗必须矢量化；不要依赖背景色；灰度下"灰化"可能变成"消失"，应改用字号缩小或下划线。
- **暗色模式**：没有直接证据表明暗色更适合朗读；对比度极性研究结果混合，且受环境光影响。可行做法是：暗色下不用透明度表达弱读（黑底上降低不透明度会迅速低于对比度阈值），改用字号/字重；保持 WCAG AA；上线前做可读性 A/B。

### 5.6 提词器距离、字号与眼-口跨度

这部分没有直接的"提词器距离"实验，以下是**几何推算 + 阅读研究**，应标注为工程建议：

- 视角：正文 18–20 pt 在 60 cm 距离约等于 0.6–0.7° 视角；若距离拉到 2.5–3 m，要维持同样视角，字号需放大约 4–5 倍（约 75–100 pt），或把屏幕放大。
- 行宽：纯文本阅读以约 55 字符/行为稳健起点；朗读稿因意群换行通常更短（35–55 字符）。远距提词器可更宽，但需要更大的行距与更少的前瞻行数。
- 前瞻：Laubrock & Kliegl（2015）发现眼-口跨度（eye-voice span）由注视时长与回视调节，跨度太大时读者会用回视"追赶"；Falé et al.（2016）发现眼与声音都对句法/语篇复杂度敏感。**产品含义**：保持 2–3 行可视前瞻，关键标注不要放在当前朗读行之外太远；换行应与句法/意群边界一致，减少回视。
- 不要承诺"任何距离都清晰"；给出"距离—字号—行宽"的推荐表，并允许用户校准。

### 5.7 眼动证据的边界

LeFebvre et al.（2022）的"提词器式幻灯片"引发更多注视，但测的是幻灯片设计，不是朗读。更相关的是 Laubrock & Kliegl（2015）与 Falé et al.（2016）：**朗读时眼睛领先于声音，跨度受工作记忆与句法复杂度调节**。这支持意群换行的合理性，但不等于它一定提升可理解度——仍需行为实验。

---

## 6. 基于证据的预设矩阵

预设按"沟通目标 + 证据等级"命名，三条主线对应三个研究构念，并明确标注证据强度。

### 6.1 预设总表

| 预设 | 研究构念 | 核心用户 | 默认图层 | 关键规则 | 证据级 |
|---|---|---|---|---|---|
| **Intelligibility First** | comprehensibility + LFC 核心（tone unit、nuclear stress） | 国际会议、学术报告、跨国团队 | 结构 + 焦点 | 意群换行；每意群 1 个核重音；句末箭头提示终结/继续（默认降，非强制）；不灰化、不连读；停顿留白 | B（组件有证据，组合待测） |
| **Natural Connected Flow** | connected speech、弱读、连读；LFC 非核心 | Vlog、播客、短视频 | 结构 + 焦点 + 语流 | P1 + 虚词灰化 + C-V 连读弧 + 高频拟音上标；密度上限 | C（风格证据，清晰度非必需） |
| **Executive Presence** | discourse intonation、contrastive stress、floor-holding | 面试、Pitch、自我介绍 | 结构 + 焦点（+ 少量调型） | P1 + 新旧信息对比重音 + 句末调型选择 + 主张前停顿 | D（语用理论强，结果证据弱） |

### 6.2 具体标注规则

**P1 Intelligibility First（默认）**

- 换行：每个语调单位一行；每行 5–8 词；不在名词短语/动词短语内部断行；关系从句、并列连词、话语标记前可断。
- 焦点：每个语调单位 1 个核重音（默认最后一个实词；对比语境覆盖默认）；每行加粗不超过 2 处。
- 调型：只在主要边界标 1 个箭头；句末 ↘ 表终结，↗ 表未完/继续；不标每个词。
- 弱读/连读：默认关闭。
- 停顿：段间空行；目标停 0.3–0.5 秒；不插入"//"符号。
- 排版：18–20 pt；每行 5–8 词（约 35–55 字符）；左对齐；1.5 倍行距。

**P2 Natural Connected Flow**

- 在 P1 基础上，灰化功能词（冠词、介词、助动词、代词、连词）至 60–70% 不透明度或 0.9 em；**否定词、情态词、数字、专名不灰化**。
- 连读弧：只标辅音—元音连接与 /t, d + j/ 融合；每 8–10 词最多 1 条；不标可选的 intrusive /r/。
- 拟音上标：只对高频、透明度低的缩读（gonna, wanna, d'ya, kinda）使用；不堆 IPA。
- 调型：每个语调单位最多 1 个箭头。
- 明示：该预设是"风格"而非"清晰度必需"；对国际听众可能降低可理解度。

**P3 Executive Presence**

- 在 P1 基础上，标"新旧信息对比"：新信息/对比项加粗，旧信息不重复加粗；每句最多 2 个对比焦点。
- 调型：主张/结论用降调；保留话轮、列举未完、礼貌异议用降升/升调；每个句末最多 1 个。
- 停顿：关键主张前留 0.5–0.8 秒；段首停顿略长。
- 语速：给出目标区间（如 110–130 wpm），但以用户自然音色为准，不强制。
- 证据说明：Brazil（1997）与 Warren（2016）提供语用/社会语音学依据，但"这样更能控场"尚无对照实验；应作为"风格实验"而非"科学保证"。

### 6.3 预设与证据的对应关系

| 预设 | 有直接证据的部分 | 只有间接/理论研究的部分 | 不应宣称的部分 |
|---|---|---|---|
| P1 | 意群/停顿与流利度相关；核重音与可理解度相关；显性韵律教学有效 | 静态换行本身能否提升可理解度 | "保证听众听懂" |
| P2 | 弱读/连读是真实语流特征；影子跟读可改善可理解度 | 灰化/弧线能否让用户读得更自然 | "连读越多越清晰" |
| P3 | 调型承载语用信息；uptalk 有社会意义 | 预设调型能否改变听众对"自信"的判断 | "升调=不自信" |

---

## 7. 如何测量 Spokely 是否有效

### 7.1 构念与指标

| 构念 | 指标 | 工具/操作化 | 时点 |
|---|---|---|---|
| 可理解性 | 正交转写正确率（严格/宽松） | 3 名听者独立转写；按词匹配 | 朗读后 |
| 可理解度 | 9 点量表（1=极难懂，9=极易懂） | Munro & Derwing 传统 | 朗读后 |
| 口音程度 | 9 点量表 | 同上 | 朗读后 |
| 流利度 | 语速（音节/分）、发音速率、平均语流长度、停顿比（>250 ms）、填充停顿/100 音节 | Praat/强制对齐 | 朗读后 |
| 信心 | 自评 1–7（"我能在镜头前清楚地读完这段"） | 3 题，前后测 | 任务前后 |
| 认知负荷 | NASA-TLX 六维 | Hart（2006） | 任务后 |
| 阅读行为 | 注视时长、回视率、眼-口跨度 | 眼动（可选） | 任务中 |
| 学习/迁移 | 1 周后新稿、无标注朗读 | 延迟后测 | 第 2 次 |

### 7.2 设计原则

- **被试内**：同一人看三种版本（plain / P1 / P1+P2），避免个体差异淹没效应；P3 另做后续实验。
- **拉丁方平衡**：条件与文本顺序双重平衡，防止疲劳/练习效应。
- **盲评**：听者不知道条件；刺激随机化；20% 双评做 ICC。
- **匹配材料**：三篇稿件词数（150–180）、句长、生词率、genre 接近，并用可读性与人工难度双重匹配。
- **proximal vs distal**：朗读任务是近端结果；1 周后无标注新稿是远端迁移。**两者都测，才能区分"表演支持"与"学习"。**
- **统计**：线性混合模型（条件、水平、顺序为固定效应；被试、听者为随机截距）；报告效应量与 95% CI；对"无差异"做等效性检验，而不是只看 p。

### 7.3 样本量与成功标准（建议）

- 主实验：n = 24（dz = 0.6）至 34（dz = 0.5），被试内，α = .05，power = .80。
- 试点：n = 12–16，先跑通流程与评分一致性。
- 成功标准（示例，需预注册）：
  - 可理解度：P1 比 plain 高 ≥0.5 分（9 点）或 d ≥ 0.4；
  - intelligibility：不下降（非劣效，margin = 2 个百分点）；
  - 流利度：音节/分 +8%，或停顿比 −15%；
  - 认知负荷：NASA-TLX 不比 plain 差超过 5 分；
  - 信心：+0.5（7 点）；
  - 延迟迁移：1 周后无标注新稿至少保留一半的即时增益。

---

## 8. 证据分级与伪科学警示

### 8.1 主张—证据对照

| 主张 | 证据状态 | 说明 |
|---|---|---|
| 发音教学总体有效 | 强 | 元分析 d≈0.80；但测量方式调节大 |
| 超音段教学改善可理解度 | 中—强 | 多项受控实验，样本偏小 |
| 教学迁移到自发言语 | 混合/不清 | Saito & Plonsky 2019 明确保留 |
| 影子跟读改善可理解度 | 弱—中 | 16 人 8 周；口音未变 |
| 视觉音高反馈改善音高产出 | 中 | 受控任务；自发迁移弱 |
| 排版韵律可被理解 | 弱 | 失聪读者；39% 首遇识别率 |
| 韵律可视化提升强调识别 | 中—弱 | n=16；可读性下降 |
| 意群换行提升朗读可理解度 | 未检验 | Spokely 核心，需自测 |
| 弱读灰化提升自然度 | 未检验 | 风格层；可能损害清晰度 |
| 预设调型提升"自信"感知 | 未检验 | 语用理论 + 社会语音学 |
| 暗色模式更适合朗读 | 未检验 | 无直接证据 |
| 提词器距离/字号建议 | 工程推算 | 非实验结论 |

### 8.2 需要明确拒绝的伪科学说法

1. **"21 天/30 天消除口音"**：口音是正常现象；可理解度可改善，口音消除不可承诺。
2. **"AI 发音分数 = 可理解度"**：ASR 分数多反映声学匹配，未与听者评分校准前不能当可理解度指标。
3. **"看着标注就能自动学会"**：标注是 performance support；学习需要延迟迁移测试。
4. **"彩色音标/IPA 降低认知负荷"**：没有证据；对非专业用户，符号解码本身增加负荷。
5. **"听背景音/潜意识习得"**：伪科学。
6. **"视觉型学习者"**：学习风格假说缺乏证据，不应作为分层依据。
7. **"卡拉 OK 高亮自动改善韵律"**：未检验；不要作为核心卖点。
8. **"语速越快越流利"**：流利度是多维构念（语速、停顿、修复、衔接）；单纯加速会损害可理解度。
9. **"连读越多越地道、越清晰"**：LFC 把连读列为非核心；对国际听众，过度连读可能降低清晰度。
10. **"升调=不自信"**：uptalk 的意义随语境、性别、权力关系变化（Warren, 2016）；不能做一刀切判断。

### 8.3 本报告的限制

- 这是叙述性证据评估，不是系统综述；检索以英文主流期刊为主，可能遗漏中文/日文研究。
- 视觉韵律直接证据少，多来自失聪读者/字幕/排版；教学与 CAPT 效应量多来自受控任务与小样本，外推需谨慎。

---

## 9. 参考文献（已核对；DOI 链接）

> 核验说明：以下条目于 2026-11-29 通过 Crossref `works/{DOI}`、OpenAlex `works` 与 OpenLibrary 逐条核对题名、作者、年份、期刊/出版社、卷期页；55 条有 DOI，4 本专著无 DOI（已核对出版社与年份）。未核实的数字不写入正文；效应量均取自摘要或元分析原文。

### A. 构念、语音学与可理解度

- Munro, M. J., & Derwing, T. M. (1995). Foreign accent, comprehensibility, and intelligibility in the speech of second language learners. *Language Learning, 45*(1), 73–97. https://doi.org/10.1111/j.1467-1770.1995.tb00963.x — 三构念准独立性的奠基研究。
- Derwing, T. M., & Munro, M. J. (1997). Accent, intelligibility, and comprehensibility: Evidence from four L1s. *Studies in Second Language Acquisition, 19*(1), 1–16. https://doi.org/10.1017/S0272263197001010 — 四语种重复验证，支持口音≠听不懂。
- Derwing, T. M., & Munro, M. J. (2009). Putting accent in its place: Rethinking obstacles to communication. *Language Teaching, 42*(4), 476–490. https://doi.org/10.1017/S026144480800551X — 主张以可理解度而非母语口音为教学目标。
- Levis, J. M. (2005). Changing contexts and shifting paradigms in pronunciation teaching. *TESOL Quarterly, 39*(3), 369. https://doi.org/10.2307/3588485 — "母语者原则 vs 可理解性原则"的经典论述。
- Munro, M. J., & Derwing, T. M. (2006). The functional load principle in ESL pronunciation instruction: An exploratory study. *System, 34*(4), 520–531. https://doi.org/10.1016/j.system.2006.09.004 — 高功能负荷错误影响大，低负荷影响很小。
- Jenkins, J. (2002). A sociolinguistically based, empirically researched pronunciation syllabus for English as an international language. *Applied Linguistics, 23*(1), 83–103. https://doi.org/10.1093/applin/23.1.83 — LFC 的实证与教学法表述。
- Anderson-Hsieh, J., Johnson, R., & Koehler, K. (1992). The relationship between native speaker judgments of nonnative pronunciation and deviance in segmentals, prosody, and syllable structure. *Language Learning, 42*(4), 529–555. https://doi.org/10.1111/j.1467-1770.1992.tb01043.x — 韵律对整体发音评分的效应最强。
- Kang, O., Rubin, D., & Pickering, L. (2010). Suprasegmental measures of accentedness and judgments of language learner proficiency in oral English. *The Modern Language Journal, 94*(4), 554–566. https://doi.org/10.1111/j.1540-4781.2010.01091.x — 语速/停顿/语调解释 50% 评分方差。
- Isaacs, T., & Trofimovich, P. (2012). Deconstructing comprehensibility: Identifying the linguistic influences on listeners' comprehensibility ratings. *Studies in Second Language Acquisition, 34*(3), 475–505. https://doi.org/10.1017/S0272263112000150 — 词重音错误可区分所有可理解度水平。
- Trofimovich, P., & Isaacs, T. (2012). Disentangling accent from comprehensibility. *Bilingualism: Language and Cognition, 15*(4), 905–916. https://doi.org/10.1017/S1366728912000168 — 口音独特关联音系，可理解度更多关联语法/词汇。
- Saito, K., Trofimovich, P., & Isaacs, T. (2016). Second language speech production: Investigating linguistic correlates of comprehensibility and accentedness for learners at different ability levels. *Applied Psycholinguistics, 37*(2), 217–240. https://doi.org/10.1017/S0142716414000502 — 可理解度关联全层面，口音主要关联音段。
- Lev-Ari, S., & Keysar, B. (2010). Why don't we believe non-native speakers? The influence of accent on credibility. *Journal of Experimental Social Psychology, 46*(6), 1093–1096. https://doi.org/10.1016/j.jesp.2010.05.025 — 口音降低可信度，加工流畅性部分中介。
- Nagle, C. L., & Huensch, A. (2020). Expanding the scope of L2 intelligibility research: Intelligibility, comprehensibility, and accentedness in L2 Spanish. *Journal of Second Language Pronunciation, 6*(3), 329–351. https://doi.org/10.1075/jslp.20009.nag — 三构念关系在英语之外复现。

### B. 发音/韵律教学、流利度与迁移

- Lee, J., Jang, J., & Plonsky, L. (2015). The effectiveness of second language pronunciation instruction: A meta-analysis. *Applied Linguistics, 36*(3), 345–366. https://doi.org/10.1093/applin/amu040 — 86 项研究，d = 0.80/0.89；反馈与更长干预调节效应。
- Saito, K., & Plonsky, L. (2019). Effects of second language pronunciation teaching revisited: A proposed measurement framework and meta-analysis. *Language Learning, 69*(3), 652–708. https://doi.org/10.1111/lang.12345 — 77 项再分析；对自发/整体结果的效应仍不清楚。
- Thomson, R. I., & Derwing, T. M. (2015). The effectiveness of L2 pronunciation instruction: A narrative review. *Applied Linguistics, 36*(3), 326–344. https://doi.org/10.1093/applin/amu076 — 叙述性综述，强调研究方法限制。
- Saito, K. (2012). Effects of instruction on L2 pronunciation development: A synthesis of 15 quasi-experimental intervention studies. *TESOL Quarterly, 46*(4), 842–854. https://doi.org/10.1002/tesq.67 — 15 项准实验综合：有效但异质性大。
- Derwing, T. M., Munro, M. J., & Wiebe, G. (1998). Evidence in favor of a broad framework for pronunciation instruction. *Language Learning, 48*(3), 393–410. https://doi.org/10.1111/0023-8333.00047 — 整体/韵律教学迁移到叙述的可理解度与流利度。
- Gordon, J., & Darcy, I. (2016). The development of comprehensible speech in L2 learners: A classroom study on the effects of short-term pronunciation instruction. *Journal of Second Language Pronunciation, 2*(1), 56–92. https://doi.org/10.1075/jslp.2.1.03gor — 4 小时显性超音段教学即可提升可理解度。
- Saito, K., & Lyster, R. (2012). Effects of form-focused instruction and corrective feedback on L2 pronunciation development of /ɹ/ by Japanese learners of English. *Language Learning, 62*(2), 595–633. https://doi.org/10.1111/j.1467-9922.2011.00639.x — 纠正性反馈是发音教学效应放大的关键。
- Saito, K. (2013). Reexamining effects of form-focused instruction on L2 pronunciation development: The role of explicit phonetic information. *Studies in Second Language Acquisition, 35*(1), 1–29. https://doi.org/10.1017/S0272263112000666 — 显性语音信息带来更大效应与词汇迁移。
- Foote, J. A., & McDonough, K. (2017). Using shadowing with mobile technology to improve L2 pronunciation. *Journal of Second Language Pronunciation, 3*(1), 34–56. https://doi.org/10.1075/jslp.3.1.02foo — 8 周影子跟读改善可理解度/流利度，但不改善口音。
- Hamada, Y. (2016). Shadowing: Who benefits and how? Uncovering a booming EFL teaching technique for listening comprehension. *Language Teaching Research, 20*(1), 35–52. https://doi.org/10.1177/1362168815597504 — 影子跟读的听力收益主要见于低水平者。
- Kuhn, M. R., & Stahl, S. A. (2003). Fluency: A review of developmental and remedial practices. *Journal of Educational Psychology, 95*(1), 3–21. https://doi.org/10.1037/0022-0663.95.1.3 — 重复口头朗读对阅读流利度的证据综述。
- Gorsuch, G., & Taguchi, E. (2008). Repeated reading for developing reading fluency and reading comprehension: The case of EFL learners in Vietnam. *System, 36*(2), 253–278. https://doi.org/10.1016/j.system.2007.09.009 — EFL 重复阅读提升阅读速度与理解。
- Trofimovich, P., & Baker, W. (2006). Learning second language suprasegmentals: Effect of L2 experience on prosody and fluency characteristics of L2 speech. *Studies in Second Language Acquisition, 28*(1), 1–30. https://doi.org/10.1017/S0272263106060013 — 停顿时长与语速比重音计时更能预测口音。
- Plonsky, L., & Oswald, F. L. (2014). How big is "big"? Interpreting effect sizes in L2 research. *Language Learning, 64*(4), 878–912. https://doi.org/10.1111/lang.12079 — 二语研究效应量基准。
- Pennington, M. C., & Ellis, N. C. (2000). Cantonese speakers' memory for English sentences with prosodic cues. *The Modern Language Journal, 84*(3), 372–389. https://doi.org/10.1111/0026-7902.00075 — 韵律线索的记忆较弱；明确注意只对对比重音有效。

### C. 计算机辅助发音训练（CAPT）

- Hirata, Y. (2004). Computer assisted pronunciation training for native English speakers learning Japanese pitch and durational contrasts. *Computer Assisted Language Learning, 17*(3–4), 357–376. https://doi.org/10.1080/0958822042000319629 — 基频视觉反馈改善产出的音高与时长。
- Hardison, D. M. (2004). Generalization of computer assisted prosody training: Quantitative and qualitative findings. *Language Learning & Technology, 8*(1), 34–52. https://doi.org/10.64152/10125/25228 — 3 周音高曲线训练，泛化到新句与音段。
- Neri, A., Cucchiarini, C., Strik, H., & Boves, L. (2002). The pedagogy-technology interface in computer assisted pronunciation training. *Computer Assisted Language Learning, 15*(5), 441–467. https://doi.org/10.1076/call.15.5.441.13473 — 商业 CAPT 技术驱动、教学法薄弱。
- Ouni, S. (2013). Tongue control and its implication in pronunciation training. *Computer Assisted Language Learning, 27*(5), 439–453. https://doi.org/10.1080/09588221.2012.761637 — 视觉发音器官反馈路线；靶点是音段而非韵律。
- Golonka, E. M., Bowles, A. R., Frank, V. M., Richardson, D. L., & Freynik, S. (2014). Technologies for foreign language learning: A review of technology types and their effectiveness. *Computer Assisted Language Learning, 27*(1), 70–105. https://doi.org/10.1080/09588221.2012.700315 — 350+ 研究综述；ASR/CAPT 证据最强。
- Mahdi, H. S., & Al Khateeb, A. A. (2019). The effectiveness of computer-assisted pronunciation training: A meta-analysis. *Review of Education, 7*(3), 733–753. https://doi.org/10.1002/rev3.3165 — 20 项研究，d = 0.68，但质量很低。
- McCrocklin, S. M. (2016). Pronunciation learner autonomy: The potential of Automatic Speech Recognition. *System, 57*, 25–42. https://doi.org/10.1016/j.system.2015.12.013 — ASR 促进自主练习，属质性/设计论证。
- Rehman, I. (2021). Real-time visual acoustic feedback in computer-assisted pronunciation training. *The Journal of the Acoustical Society of America, 150*(4_Supplement), A45. https://doi.org/10.1121/10.0007575 — 共振峰可视化：词内保留、自发不改善。

### D. 视觉韵律、排版与可读性

- Renckens, M., De Raeve, L., Nuyts, E., Pérez Mena, M., & Bessemans, A. (2021). Visual prosody supports reading aloud expressively for deaf readers. *Visible Language, 55*(1). https://doi.org/10.34314/vl.v55i1.4603 — 七类排版韵律线索；首遇识别率仅 39%。
- de Lacerda Pataca, C., Watkins, M., Peiris, R., Lee, S., & Huenerfauth, M. (2023). Visualization of speech prosody and emotion in captions: Accessibility for deaf and hard-of-hearing users. *Proceedings of the 2023 CHI Conference on Human Factors in Computing Systems*, 1–15. https://doi.org/10.1145/3544548.3581511 — 韵律可视化提升强调/情绪识别，但损害可读性。
- Rosenberger, T., & MacNeil, R. L. (1999). Prosodic font: Translating speech into graphics. *CHI '99 Extended Abstracts on Human Factors in Computing Systems*, 252. https://doi.org/10.1145/632716.632872 — 动态字形映射韵律的早期可行性探索。
- Ford, S., Forlizzi, J., & Ishizaki, S. (1997). Kinetic typography. *CHI '97 Extended Abstracts on Human Factors in Computing Systems*, 269. https://doi.org/10.1145/1120212.1120387 — 动态文字表达强调与情绪，但无学习结果测量。
- Rello, L., Pielot, M., & Marcos, M.-C. (2016). Make it big! The effect of font size and line spacing on online readability. *Proceedings of the 2016 CHI Conference on Human Factors in Computing Systems*, 3637–3648. https://doi.org/10.1145/2858036.2858204 — 104 人眼动；≥18 pt 更易读，行距极端有害。
- Dyson, M. C., & Haselgrove, M. (2001). The influence of reading speed and line length on the effectiveness of reading from screen. *International Journal of Human-Computer Studies, 54*(4), 585–612. https://doi.org/10.1006/ijhc.2001.0458 — 约 55 字符/行理解最佳。
- Dyson, M. C. (2004). How physical text layout affects reading from screen. *Behaviour & Information Technology, 23*(6), 377–393. https://doi.org/10.1080/01449290410001715714 — 行宽研究综述；每行字符数是关键变量。
- Wong, B. (2011). Points of view: Color blindness. *Nature Methods, 8*(6), 441. https://doi.org/10.1038/nmeth.1618 — 红绿色盲在男性中约 8%，禁止颜色单编码。

### E. 认知负荷、多媒体学习与眼动

- Sweller, J. (1988). Cognitive load during problem solving: Effects on learning. *Cognitive Science, 12*(2), 257–285. https://doi.org/10.1207/s15516709cog1202_4 — 认知负荷理论奠基。
- Mayer, R. E., & Moreno, R. (2003). Nine ways to reduce cognitive load in multimedia learning. *Educational Psychologist, 38*(1), 43–52. https://doi.org/10.1207/S15326985EP3801_6 — 冗余、一致性、信号、邻近原则。
- Mayer, R. E., Heiser, J., & Lonn, S. (2001). Cognitive constraints on multimedia learning: When presenting more material results in less understanding. *Journal of Educational Psychology, 93*(1), 187–198. https://doi.org/10.1037/0022-0663.93.1.187 — 同屏重复文字损害保持/迁移（适用边界需注意）。
- Kalyuga, S., Ayres, P., Chandler, P., & Sweller, J. (2003). The expertise reversal effect. *Educational Psychologist, 38*(1), 23–31. https://doi.org/10.1207/S15326985EP3801_4 — 对新手有效的支架可能干扰熟练者，支持图层淡出。
- Paivio, A. (1991). Dual coding theory: Retrospect and current status. *Canadian Journal of Psychology, 45*(3), 255–287. https://doi.org/10.1037/h0084295 — 双重编码理论；对排版韵律只是类比支持。
- Laubrock, J., & Kliegl, R. (2015). The eye-voice span during reading aloud. *Frontiers in Psychology, 6*, 1432. https://doi.org/10.3389/fpsyg.2015.01432 — 眼-口跨度由注视/回视调节，支持意群前瞻设计。
- Falé, I., Costa, A., & Luegi, P. (2016). Reading aloud: Eye movements and prosody. *Speech Prosody 2016*, 826–830. https://doi.org/10.21437/speechprosody.2016-169 — 眼与声音均对句法/语篇复杂度敏感。
- LeFebvre, L., Parsons, M., Entwistle, C., Boyd, R., & Allen, M. (2022). Rethinking PowerPoint slide design for multimedia learning. *Journal of Educational Technology Systems, 50*(4), 503–520. https://doi.org/10.1177/00472395221077628 — 提词器式幻灯引发更多注视；相邻证据。
- Hart, S. G. (2006). NASA-Task Load Index (NASA-TLX); 20 years later. *Proceedings of the Human Factors and Ergonomics Society Annual Meeting, 50*(9), 904–908. https://doi.org/10.1177/154193120605000909 — 认知负荷测量工具。

### F. 专著（已核对出版社/年份）

- Derwing, T. M., & Munro, M. J. (2015). *Pronunciation Fundamentals: Evidence-based Perspectives for L2 Teaching and Research*. John Benjamins. https://doi.org/10.1075/lllt.42 — 二语语音教学与研究的证据综合。
- Warren, P. (2016). *Uptalk: The Phenomenon of Rising Intonation*. Cambridge University Press. https://doi.org/10.1017/CBO9781316403570 — uptalk 的社会语音学；调型判断需语境化。
- Jenkins, J. (2000). *The Phonology of English as an International Language*. Oxford University Press. — LFC 的完整理论表述（无 DOI）。
- Brazil, D. (1997). *The Communicative Value of Intonation in English*. Cambridge University Press. — 话语语调的 proclaiming/referring 框架（无 DOI）。
- Wells, J. C. (2006). *English Intonation: An Introduction*. Cambridge University Press. — tonality/tonicity/tone 三层分析（无 DOI）。
- Gilbert, J. B. (2008). *Teaching Pronunciation: Using the Prosody Pyramid*. Cambridge University Press. — thought group→focus word→stress 的教学法框架（无 DOI）。

## 设计启示

1. **默认只开"结构层 + 焦点层"，语流层折叠。** 意群换行、核重音、句末箭头是 LFC 核心与可理解度证据的交集；弱读灰化、连读弧、完整调型曲线属于风格层，默认关闭。首屏用 30 秒图例 + 前后对比音频说明每种符号的作用。
2. **把"注释密度"做成可调参数并内建实验。** 以 cues/100 words 为指标，B1–B2 默认 ≤8，C1+ ≤12；每行最多 1 个核重音 + 1 个边界箭头；同一词最多承载 2 种视觉维度。用 A/B 验证，不把假设写成"科学标准"。
3. **颜色只做冗余通道。** 升/降调用箭头方向与线型，弱读用字号/字重/下划线，焦点用加粗；发布前跑灰度打印 + 红绿色盲模拟。任何"仅靠颜色"的编码都视为 bug。
4. **弱读灰化设硬下限。** 不低于 60% 不透明度或 4.5:1 对比度；否定词、情态词、数字、专名不灰化。灰化是"读得快"的提示，不是"可以吞掉"的许可。
5. **连读弧线少而准。** 只标辅音—元音连接与 /t, d + j/ 融合，密度 ≤1/8 词；点击弧线显示"为什么连、怎么连"的 1 句话解释 + 可选的慢速示范，不堆 IPA。
6. **预设按目标命名，并在选择页标证据等级。** "Intelligibility First / Natural Connected Flow / Executive Presence" 分别对应可理解度、语流风格、语用语调；每个预设旁边用一句话说明"哪些有研究、哪些是风格实验"，避免把 D 级主张包装成科学。
7. **用"专长逆转"做渐进披露。** 新手三层逐步解锁；高级用户可一键"淡出"到只保留换行与句末箭头；系统根据使用次数/自评提示简化，但始终允许撤销。不要一次性把全部符号倒给新用户。
8. **提词器模式给"距离—字号—行宽"推荐表，而不是固定字号。** 60 cm 用 18–20 pt、35–55 字符/行（意群行）、2–3 行前瞻；2.5–3 m 按视角放大约 4–5 倍。换行与句法/意群边界一致，减少回视；不承诺"任意距离都清晰"。
9. **暗色模式与 PDF 单独设计。** 暗色下不用透明度表达弱读，改用字号/字重；PDF 导出保留矢量弧线与箭头，检查灰度与打印对比度；导出前提示"颜色在打印中可能丢失"。
10. **把评估做进产品，而不是放在营销页。** 每次练习记录语速、停顿、信心、NASA-TLX；随机开放 A/B；ASR 分数只用于练习反馈。对外统一写"帮助你更清楚地被听懂"，不写"消除口音"。

---

## 可执行的评估方案

### 研究标题

**"视觉韵律标注能否提升二语朗读的可理解度与流利度？——一项被试内、听者盲评的混合设计"**

### 研究问题

- RQ1：与纯文本相比，P1（结构+焦点）是否提升听众的 comprehensibility，而不降低 intelligibility？
- RQ2：P1 是否改善流利度（语速、停顿）并降低认知负荷？
- RQ3：加入 P2（弱读/连读）是增益还是干扰？是否因水平而异？
- RQ4：即时增益能否在 1 周后、无标注新稿上保留（学习 vs 表演支持）？

### 设计

- 被试内，3 条件 × 3 文本，拉丁方平衡（条件顺序与文本顺序双平衡）。
- 条件：A = plain（仅排版，无韵律标注）；B = P1；C = P1 + P2。
- 被试：24–34 名中文母语英语学习者，B1–C1（CEFR），18–35 岁，无言语/听力障碍；试点 12–16 人。
- 听者：12–15 名英语母语或近母语者，盲评，随机呈现，20% 双评。
- 材料：3 篇 150–180 词的口播稿（自我介绍/产品介绍/观点陈述），词频、句长、生词率匹配；每篇 3 版（A/B/C），仅标注不同。

### 流程（单次约 60 分钟）

1. 知情同意 + 背景问卷（CEFR 自评、英语使用、镜头经验）。
2. 基线：读一篇无标注练习稿，熟悉麦克风与流程（不进入分析）。
3. 图例与 onboarding（5 分钟）：解释每类符号 + 一条示范音频；涉及 P2 的条件额外解释弱读/连读。
4. 三条件朗读：每篇给 2 分钟默读预览，然后一次成稿朗读；条件间 3 分钟 filler（问卷/休息）。
5. 每次朗读后立即：自评信心（1–7）、NASA-TLX、对标注的主观有用性/干扰性（1–7）。
6. 录音：同一麦克风、44.1 kHz、安静房间；保留原始 WAV。
7. 延迟后测（第 7 天，线上）：读一篇**新稿**，无任何标注；重复信心与负荷问卷。

### 测量与评分

- **Intelligibility**：3 名听者独立正交转写；按词计算正确率（严格：完全匹配；宽松：可识别变形）。评分者间 ICC ≥ .75。
- **Comprehensibility / Accentedness**：9 点量表；每个刺激 12–15 名听者；随机顺序；注意力检查项。
- **Fluency**：Praat 脚本或强制对齐提取音节/分、发音速率、平均语流长度、≥250 ms 停顿比、填充停顿/100 音节。
- **Confidence**：3 题自评（清晰度、镜头前舒适度、可完成度），Cronbach α 报告。
- **Cognitive load**：NASA-TLX 六维加权/原始分。
- **Optional eye-tracking**：注视时长、回视率、眼-口跨度；用于解释"为什么某些标注更费力"。

### 分析

- 线性混合模型：`outcome ~ condition * proficiency + order + (1|participant) + (1|listener)`；朗读任务与延迟任务分开建模。
- 报告固定效应估计、95% CI、标准化效应量；对非劣效/等效性做相应检验（margin 预先注册）。
- 评分者信度：ICC(2,k)；缺失数据多重插补；α = .05，FDR 校正探索性比较。
- 质性：每条件后开放题（"哪条标注最有用/最碍事"），主题分析用于迭代设计。

### 样本量与决策规则

- 主实验 n = 24（dz = 0.6）至 34（dz = 0.5），power = .80；试点 n = 12–16 先跑流程。
- 决策：
  - 若 B 的 comprehensibility ≥ A + 0.5（9 点）且 intelligibility 非劣（差距 < 2 个百分点），且 NASA-TLX 不显著变差 → P1 可默认上线。
  - 若 C 相对 B 只在"自然度"自评上更好、但 comprehensibility 或负荷变差 → P2 保持可选，不做默认。
  - 若延迟后测增益 < 即时增益的一半 → 对外称"朗读辅助"，不称"口语提升"。
  - 若效应集中在低水平者 → 做水平分层默认，而不是全员同一套。

### 时间线与伦理

- 第 1 周材料匹配/评分培训/预注册；第 2–3 周采集；第 4 周听者评分；第 5 周分析。伦理：知情同意、可退出、音频匿名化；听者保密。开放科学：公开标注规则、脚本模板与分析代码。

---

**一句话结论**：Spokely 最值得押注的，不是"让用户像母语者"，而是"用最少的视觉线索，把意群、核重音、停顿和语速变成可执行的朗读指令"；这件事有坚实的相邻证据，但核心组合仍需用听者盲评的对照实验自己证明。
