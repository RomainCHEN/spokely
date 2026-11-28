# Spokely 研究补充 04：2023–2026 文献时效性审计与反证

**日期**：2026-11-29  
**审计对象**：`01-prosody-notation-and-rules.md`、`02-l2-pedagogy-and-visual-prosody.md`、`03-social-value-and-market.md`  
**方法**：OpenAlex / Crossref / arXiv / Semantic Scholar 检索，限定 2023-01-01 至 2026-11-29；关键词覆盖 prosody annotation、visual prosody、typographic boundaries、CAPT、pronunciation instruction、accent bias、LLM feedback、TTS accent、Mandarin learners、connected speech。新引用均核对标题、作者、年份、期刊/会议与 DOI；可开放获取的 PDF 已实际下载核读摘要/结果段。  
**结论先行**：三份报告的**理论底座足够扎实，但 2023–2026 的时效性不足**；更严重的是，新证据中有 **5 条直接挑战我们原有叙事**。本文件不是“补几篇新文献”，而是对产品主张的修订记录。

---

## 1. 审计结果：现有语料的时间分布

| 报告 | 引用数 | 学术文献最晚年份 | 主要缺口 |
|---|---:|---|---|
| 01 韵律标注与规则 | 58 | 2016（Warren）；大量 1980s–2000s 经典 | 缺 2023–2026 的自动韵律标注、LLM 短语切分、视觉语调实证 |
| 02 二语韵律教学与视觉韵律 | 59 | 2022（参考文献表）；正文提到 2023 CHI 但未入表 | 缺 2023–2026 CAPT 元分析、在线韵律教学、视觉语调直接实验 |
| 03 社会价值与市场 | 59 | 2024（Doshi & Hauser）；市场数据到 2025/26 | 缺 2025 口音偏见元分析、AI 语音公平性、中国“可理解性原则”政策研究 |

**判断**：如果直接拿这三份报告去写 Landing 的“科学依据”，会犯两个错误：  
1. 把 2010 年代的“超音段优先”当成 2026 年的定论；  
2. 把“降低加工成本 → 减少偏见”当成已被证实的因果链。  
新证据对这两点都提出了限制。

---

## 2. 新增关键文献（已核验 DOI）

### 2.1 二语教学、CAPT 与在线韵律训练

| # | 文献 | 关键发现 | 对 Spokely 的含义 |
|---|---|---|---|
| 1 | **Ngo & Chen (2023). The effectiveness of automatic speech recognition in ESL/EFL pronunciation: A meta-analysis.** *ReCALL*. https://doi.org/10.1017/S0958344023000113 | 15 项研究、38 个效应量；ASR 总体 g = 0.69；对**音段**效果大，对**超音段**效果小；短周期训练与无 ASR 无差异。 | 技术反馈对韵律的效应并不自动很大。我们不能把“AI 标注”当成有效性的证明，必须自己测朗读结果。 |
| 2 | **Amrate & Tsai (2024). Computer-assisted pronunciation training: A systematic review.** *ReCALL*. https://doi.org/10.1017/S0958344024000181 | 30 项研究（1999–2022）；CAPT 以音段、listen-and-repeat、read-aloud 为主；很少用 intelligibility/comprehensibility 作为结果指标。 | 我们的“读前标注”是 CAPT 的边缘形态；把结果指标定为 comprehensibility 而不是“像不像”是对的，但证据要自己补。 |
| 3 | **Almusharraf & Mahdi (2024). The effect of settings, educational level and tools on computer-assisted pronunciation training: A meta-analysis.** *JCAL*. https://doi.org/10.1111/jcal.12974 | 31 项研究、42 个效应量；CAPT 总体中等效应；课堂内、学校/机构情境效应更大；视频工具效应大。 | 视觉/视频媒介可能有增益；但“静态标注页”仍未被直接检验。 |
| 4 | **Ramírez-Verdugo (2026). A Research-Informed and Iteratively Refined Model for Online Second-Language Prosody Instruction.** *Journal of Connected Speech*. https://doi.org/10.3138/jcspeech.2025.0006 | 63 名大学生；在线语调课程整合声学可视化、显性教学、多模态反馈；韵律意识、表达性语调、交际信心显著提升；自发互动仍困难。 | 最接近我们产品形态的在线韵律教学模型；支持“可视化 + 显性规则 + 反馈”，但不要承诺迁移到自发口语。 |
| 5 | **Skarnitzl (2026). Four pillars of phrasal prosody: A phrase-centric framework for teaching English prosody.** *Language Teaching*. https://doi.org/10.1017/S0261444826101451 | 以“韵律短语”为中心的四支柱框架；强调短语是连读、重音、语调的交汇单位。 | 支持我们“先意群、后焦点、再语流”的层级；可作为预设规则的理论更新。 |
| 6 | **Luchini & Alves (2026). The Impact of Suprasegmental Instruction on L2 English Comprehensibility and Accentedness.** *Athens Journal of Philology*. https://doi.org/10.30958/ajp.13-2-3 | 短期超音段工作坊；整体感知提升有限；**音段准确度与停顿**被听者反复列为关键。 | 又一次提醒：韵律不是全部；停顿是我们可以高杠杆标注的变量。 |
| 7 | **Šimáčková (2023). Online guided pronunciation practice helps adult EFL learners improve L2 prosody.** *AUC Philologica*. https://doi.org/10.14712/24646830.2022.32 | 一学期在线课程；只有训练组改善了表达性韵律（更宽的音高范围、更慢的语速）。 | 在线、自助、显性练习可以改善韵律；支持产品方向。 |
| 8 | **Chust-Pérez et al. (2026). Integrating music, gamification, and acoustic visualization enhances prosody and comprehensibility in secondary EFL classrooms.** *Frontiers in Education*. https://doi.org/10.3389/feduc.2026.1788875 | 准实验；实验组在语调、节奏、重音与整体 comprehensibility 上显著优于控制组；音段无差异；3 个月后部分保持；动机/自我效能提升、焦虑下降。 | 目前最支持“声学可视化 + 多模态”组合的证据之一；但对象是青少年、课堂干预，不是成人读稿工具。 |
| 9 | **Hirschi (2025). Artificial Intelligence-Generated Feedback for Second Language Intelligibility.** *Language Learning*. https://doi.org/10.1111/lang.12719 | N=90；视觉反馈改善 prominence；**视觉 + ChatGPT 叙述反馈**才改善两项韵律特征与 intelligibility；但叙述反馈组认为练习最没用。 | 支持“视觉 + 少量解释”，反对长篇 AI 说教；我们的 hover 解释/低置信度提示应保持克制。 |
| 10 | **Thomson & Derwing (2026). The Effectiveness of L2 Pronunciation Instruction.** Routledge. https://doi.org/10.4324/9781003763840-23 | 综述 75 项研究；尽管可理解度原则已成主流，**多数研究仍以 native-like 为目标**；音段研究多于超音段；read-aloud 是最常见测评，少测自发话语。 | 直接约束我们的“像母语者一样自然”文案：可以说“native-like flow”是风格目标，但不能说它是教学/研究共识。 |

### 2.2 视觉韵律、排版与界面

| # | 文献 | 关键发现 | 对 Spokely 的含义 |
|---|---|---|---|
| 11 | **Fischer et al. (2026). Intuitive visualization of intonation for foreign language learners.** *Speech Communication*. https://doi.org/10.1016/j.specom.2026.103391 | 三项研究比较 6 种记谱；**带少量重音点的风格化语调轮廓**错误最少；两步呈现（先结构、后细节）更好。 | 直接支持我们的“细箭头 + 稀疏焦点 + 图层渐进”；也支持把完整曲线降级为可选层。 |
| 12 | **Buchholz & Hoek (2026). It matters how you combine your clauses: Effects of syntactic subordination, connectives, and typographic and prosodic boundaries on the prominence of referents.** *Dialogue & Discourse*. https://doi.org/10.5210/dad.2026.103 | 四项代词消解实验；**排版边界**与句法从属、连接词**可加性地**影响概念整合与指称显著性；韵律边界与句法有意外交互。 | 这是“换行本身就是语义线索”的最接近实验证据；支持我们把意群换行当作核心层，而不是装饰。 |
| 13 | **Pataca et al. (2023). Visualization of Speech Prosody and Emotion in Captions.** *CHI 2023*. https://doi.org/10.1145/3544548.3581511 | 8 名 dhh 用户访谈 + 三种字幕可视化设计；韵律/情绪可视化提升识别，但可能损害可读性。 | 视觉线索有收益也有代价；图例、低默认密度、可关闭是硬要求。 |
| 14 | **Irvin (2023). Captioning Prosody: Experience as a Basis for Typographic Representations.** 硕士论文. https://doi.org/10.32920/ryerson.14647611 | 七套字体分别表达喊、耳语、快、慢、紧张、放松、颤抖；以身体经验隐喻为理论基础。 | 字重/字宽/间距的“体验隐喻”可作为我们视觉语法的设计参考，但论文不是疗效证据。 |
| 15 | **Mas et al. (2026). Automatic Prediction of Prominence and Boundary Strength from Text.** *LREC 2026*. https://doi.org/10.63317/3k3ii2w38tnj | 比较三种文本预测策略；BERT + 音素化音节的 BIPP 最佳。 | 说明“从文本预测突显/边界”是成熟任务；我们的 LLM 方案应与专用预测器对比，而不是假定最优。 |
| 16 | **Wang et al. (2023). Assessing Phrase Break of ESL Speech with Pre-trained Language Models and Large Language Models.** *Interspeech 2023*. https://doi.org/10.21437/interspeech.2023-910 | PLM 微调可减少标注依赖；ChatGPT 在短语切分评估上有潜力但需改进。 | 用 LLM 做短语切分是可行路线，但需要规则校验与金标准评估（我们已加）。 |
| 17 | **Dhamne et al. (2025). Predicting Prosodic Boundaries for Children’s Texts.** *EMNLP 2025*. https://doi.org/10.18653/v1/2025.emnlp-main.1623 | 基于文本预测儿童朗读的停顿时点；强调 read-aloud 的韵律短语能力。 | 与我们的“意群=呼吸指令”同构；可作为边界预测的对照基线。 |
| 18 | **AutoRPT (2026). A Tool for Bootstrapping Prosodic Annotation.** *LREC 2026*. https://doi.org/10.63317/25i8wpabeno4 | LSTM 基于 F0/强度自动预标 prominence/boundary，输出 0–1 连续分数。 | 未来可做“文本预测 + 音频预标”的双通道；MVP 仍以文本 + 规则为主。 |

### 2.3 口音偏见、AI 与社会价值

| # | 文献 | 关键发现 | 对 Spokely 的含义 |
|---|---|---|---|
| 19 | **Maindidze & Randall (2025). A Meta-Analysis of Accent Bias in Employee Interviews.** *IJSA*. https://doi.org/10.1111/ijsa.12519 | k=41、N=7,596（多层 k=120、N=20,873）；标准口音候选人被偏好 **d = 0.46**；对女性更强；**不被 comprehensibility、accentedness、面试形式等显著调节**；由“能力/温暖”刻板印象预测。 | **最重要的一条反证**：口音偏见不是“听不懂”造成的，改善可理解度不必然减少偏见。社会价值必须改写。 |
| 20 | **Kuyucu & Erden (2026). To Hire or Not to Hire: The Influence of Accents on Hiring Decisions.** *IJSA*. https://doi.org/10.1111/ijsa.70044 | 391 名土耳其大学生评英语/数学辅导岗位；标准美音在**数学**岗位也被认为更能干、更受偏好。 | 口音是“地位线索”，不只在语言相关任务；不要承诺“专业能力会被公平评价”。 |
| 21 | **Dollmann & Kogan (2024). When your accent betrays you.** *JEMS*. https://doi.org/10.1080/1369183X.2024.2305278 | 用 CILS4EU 客观口音测量，发现口音与少数族裔青年的学校到工作过渡相关。 | 社会价值有现实基础，但机制是结构性的，不是单个说话者能单独修复的。 |
| 22 | **Jackson & Denis (2025). Same script, different sway.** *JMMD*. https://doi.org/10.1080/01434632.2024.2440561 | 南安大略招聘评价中存在族群-口音等级；性别与听者性别交互。 | 交叉性框架；产品文案避免“只要说清楚就能公平”的暗示。 |
| 23 | **Hideg (2024). Hear, hear! A review of accent discrimination at work.** *Current Opinion in Psychology*. https://doi.org/10.1016/j.copsyc.2024.101906 | 综述：刻板印象/污名与加工流畅性两条解释；新兴议题包括交叉性、组织语言政策、更多口音/语言。 | 我们的“加工流畅性”叙事只是两条机制之一，不能单因化。 |
| 24 | **Gnevsheva (2025). Assessing language-based discrimination in Australia.** *Australian Journal of Linguistics*. https://doi.org/10.1080/07268602.2025.2453927 | 153 名听者；女性说话者的口音效应更强；听者性别也交互。 | 目标用户中的女性、交叉身份需要被看见；不要用单一“非母语者”标签。 |
| 25 | **Wolf (2026). Immediate and Long-Term Effects of Prejudice Control Instructions to Reduce Accent Discrimination.** *IJAL*. https://doi.org/10.1111/ijal.70414 | 349 名听者；意识提升指令即时改善评价，但 12 周后消失、也不迁移到新说话者。 | 改变听者偏见很难；产品应把重点放回说话者的可执行工具与能动性。 |
| 26 | **Greene & Hopkins (2026). The Prevalence and Landscape of Accent Reduction Programs at US Institutions of Higher Education.** *JCIHE*. https://doi.org/10.64899/2151-0407.1912 | 口音矫正项目在高校持续扩张，被批评为“掠夺性、缺陷化、语言种族主义”。 | Spokely 必须与 accent reduction 明确切割；不能把“像母语者”包装成“修正缺陷”。 |
| 27 | **Levis (2024). Challenging Native-Speakerism: Embracing the Intelligibility Principle.** *JALT Journal*. https://doi.org/10.37546/JALTJJ46.2-4 | 系统论证：母语口音不应是学习目标；可理解性原则适用于更广的口语教学。 | 与用户选择的“像母语者一样自然”有张力；我们把它限定为“风格层的 native-like flow”。 |
| 28 | **Wang (2023). Nativeness versus intelligibility as goal of English pronunciation teaching in China.** *Asian-Pacific Journal of Second and Foreign Language Education*. https://doi.org/10.1186/s40862-023-00189-2 | 中国 1949 以来教学大纲长期隐含母语者原则；2010 年代后可理解性原则权重上升，但课堂影响有限。 | 中文市场教育背景：用户想要“像母语者”，但研究/政策在转向可理解度；产品要两种语言都说清。 |
| 29 | **Xue (2026). Is English pronunciation teaching in China ready for the Intelligibility Principle?** *Language Teaching*. https://doi.org/10.1017/S0261444826101347 | 5W1H 框架；建议中国教学转向可理解度；明确警告 **AI 反馈可能带口音偏见**。 | 对中国市场，Clear & global 作为默认更稳；AI 反馈需防偏。 |
| 30 | **Michel et al. (2025). “It’s not a representation of me”: Accent Bias and Digital Exclusion in Synthetic AI Voice Services.** *FAccT 2025*. https://doi.org/10.1145/3715275.3732018 | 两个 TTS 服务在五种英语口音上技术表现不均；可能强化语言特权与数字排斥。 | 我们的示范音是美音；必须标注“这是一个参考音，不是标准答案”，未来提供多口音。 |
| 31 | **Srivastava et al. (2026). The Cost of Sounding Different: Accent Bias in Audio Language Models.** *EMNLP 2026*. https://doi.org/10.18653/2026.emnlp-main.1612 | 六个音频 LM 在五种口音上的评估存在系统性差异。 | 若未来做自动评分/反馈，必须先做口音公平性评估；MVP 不做口音评分。 |
| 32 | **Johnson et al. (2026). The ghost in the machine speaks with an American accent.** *AI and Ethics*. https://doi.org/10.1007/s43681-026-01038-x | 早期 GPT-3 在多语言/文化材料上出现“价值漂移”，偏向美国式框架。 | LLM 的“地道”建议可能隐含美国中心；我们的 preset/voice 要显式标注口音。 |

### 2.4 汉语母语者的英语韵律

| # | 文献 | 关键发现 | 对 Spokely 的含义 |
|---|---|---|---|
| 33 | **Chen et al. (2024). L2 comprehension of focus-to-prosody mapping by Mandarin learners of English.** *Speech Prosody 2024*. https://doi.org/10.21437/speechprosody.2024-24 | 高级/中级各 36/30 人；考察 only 焦点与韵律映射的理解。 | 我们的“焦点词”标注正好训练这一映射；但理解≠产出，需练习。 |
| 34 | **Zhang & Yao (2026). Effect of explicit instruction on Mandarin EFL learners’ prosodic resolution of English syntactic ambiguity.** *Phonetica*. https://doi.org/10.1515/phon-2025-0064 | 6 个月显性语音教学；实验组在相对从句歧义的韵律消解上改善。 | 支持“显性规则 + 长期练习”；一次生成不够，产品应有复练。 |
| 35 | **Fang et al. (2026). Perceptual overshooting in second language prosody.** *Acta Psychologica*. https://doi.org/10.1016/j.actpsy.2026.107468 | 汉语-英语学习者对停顿、F0 等边界线索的感知呈非线性重构。 | 我们的停顿层级（micro/breath/beat）要避免过细；三类足够。 |
| 36 | **Deng & Lin (2026). Associations between music perception and lexical stress in Mandarin learners of English.** *Applied Psycholinguistics*. https://doi.org/10.1017/S0142716426100745 | 音乐旋律/节奏感知与英语词重音产出相关。 | “像乐谱”的隐喻不只是美学，可能与用户的节奏加工有关；但别承诺音乐能力。 |
| 37 | **Rattanasak (2025). Phonological processes in English connected speech.** *Cogent Education*. https://doi.org/10.1080/2331186X.2025.2472474 | 系统梳理 linking、intrusion、assimilation、elision 等；强调其对 L2 听说的影响。 | 支持连读规则层；但多数规则是 optional/dialect-specific，不能标成“对/错”。 |

### 2.5 LLM 反馈的风险

| # | 文献 | 关键发现 | 对 Spokely 的含义 |
|---|---|---|---|
| 38 | **Wang & Sun (2026). Prior over Evidence: Stereotype-Driven Diagnosis in LLM-Based L2 Pronunciation Feedback.** arXiv:2606.15325. https://arxiv.org/abs/2606.15325 | 1,800 条 L2-Arctic、6 种 L1、3 个音频 LLM、5 种证据条件；**39.6% 的判定单元有“内部自洽但支持错误评分”的推理**；音素级反馈收敛到固定的“难音清单”，跨 L1 复现。 | 我们的韵律标注也可能“看起来合理但错”。必须保留规则校验、低置信度、替代读法、人工复核入口；不要把 AI 输出包装成权威。 |
| 39 | **Parikh et al. (2026). Rubric-Guided Fine-tuning of SpeechLLMs for Multi-Aspect, Multi-Rater L2 Reading-Speech Assessment.** arXiv:2603.16889. https://arxiv.org/abs/2603.16889 | 用评分量表 + 多评分者 + 不确定性校准；在流利度/韵律上更稳，准确度仍难。 | 如果未来做评分，必须用 rubric + 不确定性；MVP 不做总分是正确的。 |
| 40 | **Wolf et al. (2023). Quantifying the redundancy between prosody and text.** *EMNLP 2023*. https://doi.org/10.18653/v1/2023.emnlp-main.606 | LLM 嵌入可预测相当一部分韵律信息，说明文本确实携带韵律线索。 | 支持“从文本预测韵律”的可行性；但不等于预测是唯一的、正确的。 |

---

## 3. 五条必须写进产品叙事的反证

### 3.1 韵律不是可理解度的唯一杠杆
Quamer et al. (2025) 用可控的重音转换系统分离音段与韵律，发现**音段特征对 comprehensibility 的影响大于韵律**——与早期“超音段优先”的部分文献相反。  
**修正**：Spokely 的定位是“让稿子更像话”，不是“解决所有可理解度问题”。Landing/FAQ 要明确：我们不纠正单个音素；如果你的瓶颈是 /θ/、/l/–/n/、辅音簇，真人教练或音段工具更合适。

### 3.2 口音偏见不会被“说清楚”自动消除
Maindidze & Randall (2025) 的元分析发现，标准口音偏好 **d = 0.46**，且**不被 comprehensibility 显著调节**；偏见由能力/温暖刻板印象预测。  
**修正**：删除任何“改善韵律 → 减少偏见/提升可信度”的因果承诺。社会价值改写为：降低听众的**沟通成本**、提升说话者的**能动性与参与感**；同时承认偏见是结构性的，产品不修复听者。

### 3.3 技术对超音段的效应并不自动很大
Ngo & Chen (2023)：ASR 对音段效果大，对超音段效果小；短周期训练与无 ASR 无差异。  
**修正**：不要把“AI 驱动”当成疗效。把产品说成“读前排版/排练工具”，把疗效主张留给自己的对照实验。

### 3.4 “像母语者”是风格目标，不是研究共识
Levis (2024)、Wang (2023)、Xue (2026)、Thomson & Derwing (2026) 都显示：可理解度原则已成主流，但“native-like”仍是很多课堂/研究的隐性目标；两者有张力。  
**修正**：保留用户想要的“native-like flow”作为 **Natural flow 预设的风格目标**，但在同一屏加一句“不是换口音、不是 accent reduction；你的口音和每个字都保留”。把 Clear & global 设为默认（已按用户选择执行）。

### 3.5 LLM 的“合理”不等于“正确”
Wang & Sun (2026) 发现 LLM  pronunciation feedback 中大量“自洽但错误”的推理；音频 LM 也存在口音偏见（Srivastava et al., 2026）。  
**修正**：已加入 confidence、Try another reading、规则校验（连读合法性、边界修复、调核校验）。上线前还要做：
- 20–30 条金标准脚本的专家标注对比；
- 不同 L1 姓名/主题的偏差测试；
- 错误率、覆盖率、回退率公开在 README。

---

## 4. 更新后的“可说 / 不可说”清单

| 主张 | 证据状态 | 对外口径 |
|---|---|---|
| “把你的稿子变成可读的韵律谱” | 产品功能，可验证 | ✅ 直接说 |
| “基于语音学与二语研究” | 理论与相邻实证强 | ✅ 说，附引用与证据等级 |
| “帮助你更清楚地被听懂” | 合理假设；本产品未直接验证 | ⚠️ 说“aims to / designed to”，不说“proven to” |
| “像母语者一样自然” | 风格层证据 C；native-like 目标有争议 | ⚠️ 限定为“native-like flow”，紧邻“不换口音” |
| “减少口音偏见/提升可信度” | 元分析不支持由 comprehensibility 中介 | ❌ 不说 |
| “纠正发音/消除口音” | 不做，也不该做 | ❌ 明确拒绝 |
| “替代真人教练” | 无证据 | ❌ 不说 |
| “提高可理解度” | 需自己的听者盲评 | 🧪 作为待验证的 primary outcome |

---

## 5. 仍需全文的文献（可请用户协助）

以下论文的摘要/元数据已核验，但出版社拦截或需要机构权限。若方便，可提供 PDF；不提供也不阻塞 MVP，但会影响我们做更细的规则对照。

1. **Maindidze & Randall (2025)**，IJSA，Wiley，DOI 10.1111/ijsa.12519（需要 moderators 全表）
2. **Hirschi (2025)**，Language Learning，Wiley，DOI 10.1111/lang.12719（需要干预材料与反馈文本）
3. **Fischer et al. (2026)**，Speech Communication，Elsevier，DOI 10.1016/j.specom.2026.103391（需要 6 种记谱的实际图形与错误率）
4. **Skarnitzl (2026)**，Language Teaching，Cambridge，DOI 10.1017/S0261444826101451（需要四支柱的具体规则）
5. **Hideg (2024)**，Current Opinion in Psychology，Elsevier，DOI 10.1016/j.copsyc.2024.101906（综述全文）
6. **Michel et al. (2025)**，FAccT，ACM，DOI 10.1145/3715275.3732018（TTS 口音差异的具体维度）
7. **Greene & Hopkins (2026)**，JCIHE，DOI 10.64899/2151-0407.1912（口音矫正项目的伦理批判细节）
8. **Almusharraf & Mahdi (2024)**，JCAL，Wiley，DOI 10.1111/jcal.12974（调节变量全表）
9. **Jackson & Denis (2025)**，JMMD，Taylor & Francis，DOI 10.1080/01434632.2024.2440561（交叉性结果）
10. **Zhang & Yao (2026)**，Phonetica，De Gruyter，DOI 10.1515/phon-2025-0064（6 个月教学的具体任务）

已可开放获取、无需协助：Ngo & Chen 2023、Amrate & Tsai 2024、Quamer et al. 2025（arXiv）、Buchholz & Hoek 2026、Chust-Pérez et al. 2026、Xue 2026、Levis 2024、Wang 2023、Kuyucu & Erden 2026（ Manchester repository）、Ramírez-Verdugo 2026（handle）。

---

## 6. 研究充分性判断

- **做 MVP：足够。** 理论骨架（Wells/Brazil/Gilbert）、二语教学证据、视觉韵律的相邻实验、口音偏见与社会价值、竞品/市场都已有；新增 2023–2026 文献补上了时效性与反证。
- **做“疗效声明”：不够。** 没有任何研究直接检验“静态视觉韵律谱 → 二语者朗读 → 听者可理解度提升”。这是我们的核心假设，必须用上线前的小型被试内实验或至少专家盲评来验证。产品文案应保持“designed to / aims to”。
- **做“像母语者”承诺：不够，也不建议。** 证据支持“更自然、更清晰的语流”，不支持“变成母语者”。我们保留这个营销钩子，但把它限定为风格层，并明确“不换口音”。
- **下一步**：  
  1. 用 20–30 条脚本做专家标注 vs 引擎标注的一致性评估（边界、调核、弱读、连读）；  
  2. 做 5–8 名用户的模拟朗读测试（可用 LLM persona + 真人试读）；  
  3. 若时间允许，做 12–16 人的被试内 pilot：plain vs P1 vs P1+P2，测朗读时长、停顿、自评信心、听者 comprehensibility；  
  4. 把结果写进 `docs/evaluation/`，再决定 Landing 的措辞强度。

---

## 7. 参考（本节新增，均核验）

1. Ngo, T. T.-N., & Chen, H. H.-J. (2023). *ReCALL*. https://doi.org/10.1017/S0958344023000113  
2. Amrate, M., & Tsai, P.-H. (2024). *ReCALL*. https://doi.org/10.1017/S0958344024000181  
3. Almusharraf, A. M., & Mahdi, H. S. (2024). *JCAL*. https://doi.org/10.1111/jcal.12974  
4. Ramírez-Verdugo, M. D. (2026). *Journal of Connected Speech*. https://doi.org/10.3138/jcspeech.2025.0006  
5. Skarnitzl, R. (2026). *Language Teaching*. https://doi.org/10.1017/S0261444826101451  
6. Luchini, P. L., & Alves, U. K. (2026). *Athens Journal of Philology*. https://doi.org/10.30958/ajp.13-2-3  
7. Šimáčková, Š. (2023). *AUC Philologica*. https://doi.org/10.14712/24646830.2022.32  
8. Chust-Pérez, V. et al. (2026). *Frontiers in Education*. https://doi.org/10.3389/feduc.2026.1788875  
9. Hirschi, K. (2025). *Language Learning*. https://doi.org/10.1111/lang.12719  
10. Thomson, R. I., & Derwing, T. M. (2026). Routledge. https://doi.org/10.4324/9781003763840-23  
11. Fischer, K. et al. (2026). *Speech Communication*. https://doi.org/10.1016/j.specom.2026.103391  
12. Buchholz, T., & Hoek, J. (2026). *Dialogue & Discourse*. https://doi.org/10.5210/dad.2026.103  
13. Pataca, C. de L. et al. (2023). *CHI 2023*. https://doi.org/10.1145/3544548.3581511  
14. Irvin, C. (2023). Ryerson/TMU thesis. https://doi.org/10.32920/ryerson.14647611  
15. Mas, P. et al. (2026). *LREC 2026*. https://doi.org/10.63317/3k3ii2w38tnj  
16. Wang, Z. et al. (2023). *Interspeech 2023*. https://doi.org/10.21437/interspeech.2023-910  
17. Dhamne, M. et al. (2025). *EMNLP 2025*. https://doi.org/10.18653/v1/2025.emnlp-main.1623  
18. Heiney, S., et al. (2026). *LREC 2026*. https://doi.org/10.63317/25i8wpabeno4  
19. Maindidze, H. T., & Randall, J. G. (2025). *IJSA*. https://doi.org/10.1111/ijsa.12519  
20. Kuyucu, I., & Erden, H. (2026). *IJSA*. https://doi.org/10.1111/ijsa.70044  
21. Dollmann, J., & Kogan, I. (2024). *JEMS*. https://doi.org/10.1080/1369183X.2024.2305278  
22. Jackson, S., & Denis, D. (2025). *JMMD*. https://doi.org/10.1080/01434632.2024.2440561  
23. Hideg, I. (2024). *Current Opinion in Psychology*. https://doi.org/10.1016/j.copsyc.2024.101906  
24. Gnevsheva, K. (2025). *Australian Journal of Linguistics*. https://doi.org/10.1080/07268602.2025.2453927  
25. Wolf, L. (2026). *IJAL*. https://doi.org/10.1111/ijal.70414  
26. Greene, S., & Hopkins, K. (2026). *JCIHE*. https://doi.org/10.64899/2151-0407.1912  
27. Levis, J. M. (2024). *JALT Journal*. https://doi.org/10.37546/JALTJJ46.2-4  
28. Wang, Y. (2023). *Asian-Pacific Journal of Second and Foreign Language Education*. https://doi.org/10.1186/s40862-023-00189-2  
29. Xue, X. (2026). *Language Teaching*. https://doi.org/10.1017/S0261444826101347  
30. Michel, S. et al. (2025). *FAccT 2025*. https://doi.org/10.1145/3715275.3732018  
31. Srivastava, A. et al. (2026). *EMNLP 2026*. https://doi.org/10.18653/2026.emnlp-main.1612  
32. Johnson, R. L. et al. (2026). *AI and Ethics*. https://doi.org/10.1007/s43681-026-01038-x  
33. Chen, A. et al. (2024). *Speech Prosody 2024*. https://doi.org/10.21437/speechprosody.2024-24  
34. Zhang, Y., & Yao, C. (2026). *Phonetica*. https://doi.org/10.1515/phon-2025-0064  
35. Fang, L. et al. (2026). *Acta Psychologica*. https://doi.org/10.1016/j.actpsy.2026.107468  
36. Deng, X., & Lin, C. (2026). *Applied Psycholinguistics*. https://doi.org/10.1017/S0142716426100745  
37. Rattanasak, S. (2025). *Cogent Education*. https://doi.org/10.1080/2331186X.2025.2472474  
38. Wang, R., & Sun, K. (2026). arXiv:2606.15325. https://arxiv.org/abs/2606.15325  
39. Parikh, A. K. et al. (2026). arXiv:2603.16889. https://arxiv.org/abs/2603.16889  
40. Wolf, L. et al. (2023). *EMNLP 2023*. https://doi.org/10.18653/v1/2023.emnlp-main.606  

---

## 8. 微观设计补记：为什么把 “I’m a” 显示成 “I’m‿a”

这一节来自对用户补充全文的阅读（Fischer et al. 2026；Skarnitzl 2026），以及相邻证据的交叉核对。它不是“已证实的疗效”，而是**有理论依据的设计假设**。

### 8.1 现象：词界不是韵律界

在连贯语流里，功能词通常不是独立的韵律词（prosodic word），而是依附于前一个宿主：

- `I’m a` → /aɪmə/，书写上仍是 `I’m` + `a`，但韵律上是一个单位；
- `it’s a`、`that’s a`、`there’s a` 同理；
- `do you` → /dʒə/、`going to` → /ɡənə/、`want to` → /wɒnə/ 则需要新的字母，不能只靠“去空格”。

**理论依据**：
- **Clitic / prosodic word**：Wynne et al. (2017) 用 connected-speech 语料证明 clitic 与宿主在语音上融合；Zingler (2022) 系统梳理 clitic、anti-clitic、weak word 的依附类型。Schiering (2010) 提醒“prosodic word 不是普遍范畴，而是涌现的”，所以我们不应该把它当成绝对规则，只作为视觉提示。
- **Text segmentation / chunking**：Yamashita (2010) 发现文本分段能改善二语阅读流利度；LeVasseur et al. (2007) 的 phrase-cued text 研究支持“按短语切块”的阅读干预；Godde et al. (2019) 综述阅读韵律的发展。把 `I’m a` 视觉上合成一个块，是同一逻辑的微观应用。
- **Formulaic sequences**：Wood (2006)、Ellis (2008)、Nekrasova-Beker (2009)、Jeong (2018) 都支持高频多词序列作为整体加工单位；`I’m a` 是典型的高频框架，视觉上合成有助于整体提取。
- **阅读时的眼-口跨度**：Falé et al. (2016) 与 Godde et al. (2019) 提示，朗读时眼睛领先于声音，短语切块可以减少回视；把 `I’m a` 合成一个视觉单位，理论上能减少“先读 I’m、再单独处理 a”的二次决策。

**必须承认的边界**：没有直接研究检验“视觉 clitic fusion 能否让二语者把 a 读得更弱”。这是一个可检验的产品假设，必须用 A/B 或小样本朗读实验验证，不能写成“科学证明”。

### 8.2 设计决策：视觉融合，而不是改写

- 数据层永远保留 `I’m` 和 `a` 两个 token；只移除它们之间的**视觉空格**，并把 `a` 缩小、降权。
- 页面显示为 `I’m‿a`（一个中性连接符），但复制/导出/无障碍文本仍然是 `I’m a`；底层 token 仍是 `I’m` + `a`。
- 只对**白名单**内的自然融合生效：`I’m‿a`、`it’s‿a`、`that’s‿a`、`there’s‿a`、`here’s‿a`、`he’s‿a`、`she’s‿a`、`what’s‿a`。`have a` → `havea`、`building a` → `buildinga` 这类不自然的形式一律拒绝。
- **为什么不是 `I’ma`**：伦理评审指出，`I’ma` 在 AAVE/嘻哈/网络书写中主要是 “I’m going to” 的标记形式，与 “I’m a” 形成同形异义；把它作为默认视觉，是把一种被标记的方言当作设计装饰。中性 tie 保留了“读成一个单位”的洞察，去掉了方言拼写的误读风险。若未来要提供 `I’ma` 作为可选的“casual respelling”，必须单独标注 register、默认关闭，并先咨询 AAVE/Black language scholars。
- 默认只在 Natural / Story 预设开启（`chunks` 图层）；Clear / Executive 默认关闭，避免在正式场景里制造“随意”的印象。
- 这是**可选图层**，用户可以一键关掉；关掉后回到正常的词间距。

### 8.3 语调轮廓：从“行尾箭头”改为“调核下方曲线”

Fischer et al. (2026) 的三项研究给出一个很具体的结论：

- 在六种记谱中，**风格化的“帽子”轮廓**（只画少数转折点）错误最少、一致性最高、主观评价最好；
- 符号系统（GToBI、GAT2）最差；
- 把重音信息**同时**塞进轮廓会增加错误（认知负荷），但把“风格化轮廓 + 稀疏重音点”整合成 pattern7 后，错误最少、最受偏好；**两步呈现**（先重音、后轮廓）对产出有帮助，但也有人觉得多余。
- 这说明：**轮廓要风格化、重音要稀疏、信息要能分步**。

Skarnitzl (2026) 进一步指出：每个韵律短语通常只有**一个或两个**突显（nucleus + anchor），其余词 deaccented；短语约 4 词，很少超过 7 词；边界靠**调核旋律 + 句末减速**，停顿只是可选特征。

**我们的落地**：
1. 调核不再用行尾箭头，而是在**调核词下方**画一条风格化轮廓（fall / rise / fall-rise / rise-fall / level）。这符合“nuclear melody 在调核上”的语言学事实，也避免“行尾箭头 = 最后一个词”的误读。
2. 默认只保留**一个调核 + 至多一个对比焦点**；不把每个实词都加粗。
3. 短语上限从 14 词收紧到 **9 词**（目标 3–8），并在提示词里明确“4 词左右、很少超过 7 词”的研究依据。
4. 图层可逐步开启：结构/焦点 → 弱读/贴合 → 连读/语调；这是 Fischer 所说“two-step”的产品化版本。
5. **Anchor（第二突显）** 是下一步：Skarnitzl 的四支柱明确要求“nucleus + anchor”。当前 MVP 用“调核 + 可选对比焦点”近似，但还没有稳定的 anchor 字段；这是 v1.1 的首要语言学改进。
6. **句末减速（final lengthening）** 也还没画。Skarnitzl 认为它比停顿更可靠；下一步可以在行末加一个极简的“延音”标记，而不是只画停顿点。

### 8.4 新增参考（全文已读或已核验）

41. Fischer, K., Niebuhr, O., Alm, M., & Schümchen-Schram, N. (2026). Intuitive visualization of intonation for foreign language learners. *Speech Communication, 180*, 103391. https://doi.org/10.1016/j.specom.2026.103391  
42. Skarnitzl, R. (2026). Four pillars of phrasal prosody: A phrase-centric framework for teaching English prosody. *Language Teaching*, 1–14. https://doi.org/10.1017/S0261444826101451  
43. Skarnitzl, R., & Bořil, T. (2024). Training of English prosody with acoustically modified voices. *Journal of Second Language Pronunciation, 10*(3), 375–403. https://doi.org/10.1075/jslp.24041.ska  
44. Wynne, H. S. Z., et al. (2017). Compounds, phrases and clitics in connected speech. *Journal of Memory and Language*. https://doi.org/10.1016/j.jml.2017.08.001  
45. Zingler, T. (2022). Clitics, anti-clitics, and weak words: Towards a typology of prosodic and syntagmatic dependence. *Language and Linguistics Compass*. https://doi.org/10.1111/lnc3.12453  
46. Yamashita, J. (2010). Examining reading fluency in a foreign language: Effects of text segmentation on L2 readers. *Reading in a Foreign Language*. https://doi.org/10.64152/10125/66841  
47. LeVasseur, V. M., et al. (2007). Promoting gains in reading fluency: A comparison of three approaches. *Reading and Writing*. https://doi.org/10.1007/s11145-007-9070-1  
48. Godde, E., et al. (2019). A review of reading prosody acquisition and development. *Reading and Writing*. https://doi.org/10.1007/s11145-019-09968-1  
49. Wood, D. (2006). Uses and functions of formulaic sequences in second language speech. *Canadian Modern Language Review*. https://doi.org/10.3138/cmlr.63.1.13  
50. Ellis, N. C. (2008). Formulaic language in native and second language speakers. *TESOL Quarterly*. https://doi.org/10.1002/j.1545-7249.2008.tb00137.x  
51. Nekrasova-Beker, T. (2009). English L1 and L2 speakers’ knowledge of lexical bundles. *Language Learning*. https://doi.org/10.1111/j.1467-9922.2009.00520.x  
52. Jeong, H. (2018). Representation and processing of lexical bundles: Evidence from word monitoring. *System*. https://doi.org/10.1016/j.system.2018.11.009  
53. Schiering, R. (2010). The prosodic word is not universal, but emergent. *Journal of Linguistics*. https://doi.org/10.1017/S0022226710000216  
54. Falé, I., et al. (2016). Reading aloud: Eye movements and prosody. *Speech Prosody 2016*. https://doi.org/10.21437/speechprosody.2016-169  
55. Seifart, F., et al. (2021). The extent and degree of utterance-final word lengthening in spontaneous speech from 10 languages. *Linguistics Vanguard*. https://doi.org/10.1515/lingvan-2019-0063  
56. Harrington Stack, C., & Watson, D. G. (2023). Pauses and parsing: Testing the role of prosodic chunking in sentence processing. *Languages, 8*, 157. https://doi.org/10.3390/languages8030157  
57. Phillips, S., Aguilar Perez, A., Alt, H., & Darcy, I. (2022). Pause for thought (groups): Non-native pausing behavior and ease of processing of L2 speech. *PSLLT*. https://doi.org/10.31274/psllt.13355  
58. Levis, J., & Muller Levis, G. (2018). Teaching high-value pronunciation features: Contrastive stress for intermediate learners. *CATESOL Journal, 30*(1), 139–160. https://doi.org/10.5070/B5.35968  
59. Gilbert, J. (2001). Six pronunciation priorities for the beginning student. *CATESOL Journal, 13*(1), 173–182. https://doi.org/10.5070/B5.36445  
60. Cauldwell, R. (2013). *Phonology for listening: Teaching the stream of speech*. Speech In Action.  


---

## 9. Retraction log

- **Sonsaat-Hegelheimer, S., & Levis, J. (2025). Is intonation learnable in the classroom? Evidence from Turkish learners of English. *Language Teaching Research*. https://doi.org/10.1177/13621688241312502** — reported retracted by the user on 2026-11-29. It was not used in the product or the research notes. Crossref’s record did not expose an `update-to` relation at the time of this audit; if the publisher notice becomes available, add the notice DOI here. **Do not cite as evidence until the retraction is resolved.**

## 10. 2026-11-29 伦理评审后的 P0 修订

The ethics review (`docs/evaluation/expert-ethics-review.md`) led to these changes:

1. Hero no longer promises “native-like”; it says “A natural, connected flow — in your own accent.”
2. The stress-timed vs syllable-timed binary is removed from the landing facts.
3. “The melody, not the sounds” is replaced with “the melody and the sounds both matter; prosody is one channel.”
4. The mission headline is normative, not empirical: “Accent should not cost you credibility — but it often does.”
5. Clear & global is now the studio default and the API fallback; a visible “not a grading tool / not accent reduction” line sits above the score.
6. The Clear preset no longer promises “any room”; it describes what the preset does.
7. Clitic fusion is displayed as `I’m‿a`, not `I’ma`; copy/export preserves original spacing.
8. “No scripts stored” became “no server-side script database”; the studio note says the script stays in the browser until you score.
9. The privacy page explains the in-memory cache, browser cache, provider processing, and private reporting channel; it no longer sends deletion requests to a public issue.
10. “All four research-backed presets” became “four presets with visible evidence labels — two evidence-informed, two experimental.”
11. The demo/sample copy is labelled fictional and no longer claims that prosody is the only channel.
12. Anchor prominence is now rendered as a hollow dot, based on Dickerson’s two-peak profile and Skarnitzl’s fourth pillar.
