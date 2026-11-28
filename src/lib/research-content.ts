export interface EvidenceCard {
  tag: string;
  title: string;
  body: string;
  source: string;
  href: string;
}

export interface ResearchCopy {
  eyebrow: string;
  title: string;
  intro: string;
  stats: { value: string; label: string }[];
  summaryTitle: string;
  summary: string[];
  evidenceTitle: string;
  evidenceIntro: string;
  evidence: EvidenceCard[];
  counterTitle: string;
  counterIntro: string;
  counter: EvidenceCard[];
  principlesTitle: string;
  principles: { n: string; title: string; body: string }[];
  questionsTitle: string;
  questions: string[];
  evalTitle: string;
  evalBody: string;
  evalSteps: string[];
  refsTitle: string;
  refsIntro: string;
  notesTitle: string;
  notesIntro: string;
  notes: { label: string; href: string; note: string }[];
  caveat: string;
  cta: string;
}

export const RESEARCH: { en: ResearchCopy; zh: ResearchCopy } = {
  en: {
    eyebrow: "Research notes · v1.0",
    title: "The research behind the score.",
    intro:
      "Spokely is a design hypothesis built on prosody research, not a proven treatment. This page separates what the evidence supports, what it does not, and what we still have to test.",
    stats: [
      { value: "176", label: "references in the first three notes" },
      { value: "40", label: "2023–2026 works added in the audit" },
      { value: "5", label: "counter-findings we designed around" },
    ],
    summaryTitle: "The short version",
    summary: [
      "Prosody instruction generally helps, but the effect depends on what you measure. Technology feedback is stronger for segments than for suprasegmentals (Ngo & Chen, 2023).",
      "Grouping and nuclear prominence are the best-supported dimensions. Weak forms, linking, and tone are style layers whose clarity benefit is not established (Jenkins; Munro & Derwing).",
      "Visual prosody is promising but not self-explanatory. Stylized contours with sparse stress marks perform best; extra symbols can cause overload (Fischer et al., 2026; Pataca et al., 2023).",
      "Accent bias is real, and a 2025 meta-analysis finds it is not explained by comprehensibility. Clarity helps communication; it does not cure prejudice (Maindidze & Randall, 2025).",
    ],
    evidenceTitle: "What we build from",
    evidenceIntro:
      "Each preset is a set of prosodic priorities. The cards below are the load-bearing evidence — and the source of every “why” in the studio.",
    evidence: [
      {
        tag: "Grouping",
        title: "Tonality · tonicity · tone",
        body: "Every line is three decisions: where to split, where to land, and how to leave. Wells’ three Ts remain the clearest teaching frame.",
        source: "Wells, 2006 · English Intonation",
        href: "/research#references",
      },
      {
        tag: "Meaning",
        title: "Intonation is communication",
        body: "Brazil’s discourse intonation links pitch to new vs. shared information and to who holds the floor. It is information, not decoration.",
        source: "Brazil, 1997 · Discourse Intonation",
        href: "/research#references",
      },
      {
        tag: "Teaching",
        title: "The Prosody Pyramid",
        body: "Thought group → focus word → stress → peak vowel. A four-level ladder that maps cleanly to progressive disclosure.",
        source: "Gilbert, 2008 · Teaching Pronunciation",
        href: "/research#references",
      },
      {
        tag: "Visual",
        title: "Stylized contours, sparse stress",
        body: "In a three-study comparison, the stylized “hat pattern” and a contour + sparse stress design beat symbolic notation. More information was not better.",
        source: "Fischer et al., 2026 · Speech Communication",
        href: "https://doi.org/10.1016/j.specom.2026.103391",
      },
      {
        tag: "Phrasing",
        title: "Short phrases, two peaks",
        body: "English prosodic phrases are typically about four words, rarely longer than seven, and usually carry one or two prominences (nucleus + anchor).",
        source: "Skarnitzl, 2026 · Language Teaching",
        href: "https://doi.org/10.1017/S0261444826101451",
      },
      {
        tag: "Typography",
        title: "Line breaks are cues",
        body: "In four pronoun-resolution experiments, typographic boundaries additively affected how readers integrated clauses. Layout is part of the meaning.",
        source: "Buchholz & Hoek, 2026 · Dialogue & Discourse",
        href: "https://doi.org/10.5210/dad.2026.103",
      },
      {
        tag: "Chunking",
        title: "Segmentation helps reading",
        body: "Text segmentation improves L2 reading fluency, and phrase-cued text supports fluency gains. We apply the same logic to the clitic join (I’m a shown as one unit).",
        source: "Yamashita, 2010; LeVasseur et al., 2007",
        href: "https://doi.org/10.64152/10125/66841",
      },
      {
        tag: "Clitics",
        title: "Function words attach",
        body: "Clitics and weak words are prosodically dependent on a host. Removing the visual space is a typographic cue to that dependency, not a spelling change.",
        source: "Wynne et al., 2017; Zingler, 2022",
        href: "https://doi.org/10.1016/j.jml.2017.08.001",
      },
    ],
    counterTitle: "What the evidence does not support",
    counterIntro:
      "A credible research page is mostly a list of limits. These findings forced us to change claims, not just citations.",
    counter: [
      {
        tag: "Counter 01",
        title: "Prosody is not the whole story",
        body: "Quamer et al. (2025) disentangled segmental and prosodic channels and found segmental features can have a larger effect on comprehensibility than prosody. We do not fix individual sounds.",
        source: "Quamer et al., 2025 · IEEE TASLP",
        href: "https://doi.org/10.1109/TASLPRO.2025.3592320",
      },
      {
        tag: "Counter 02",
        title: "Clarity does not erase bias",
        body: "A 2025 meta-analysis of hiring interviews found a standard-accent advantage (d = 0.46) that was not moderated by comprehensibility. We can make the signal more predictable; whether that reduces effort is an open question, and we cannot fix the listener.",
        source: "Maindidze & Randall, 2025 · IJSA",
        href: "https://doi.org/10.1111/ijsa.12519",
      },
      {
        tag: "Counter 03",
        title: "AI feedback can be confidently wrong",
        body: "In a study of LLM pronunciation feedback (not Spokely), 39.6% of judgments contained internally coherent reasoning that supported a wrong rating. Our confidence marker and alternative reading exist because of this general risk.",
        source: "Wang & Sun, 2026 · arXiv",
        href: "https://arxiv.org/abs/2606.15325",
      },
      {
        tag: "Counter 04",
        title: "More cues can hurt",
        body: "Visual prosody can improve emphasis recognition while reducing readability. Fischer et al. found extra stress information could increase errors; sparse presentation helped. The staged-introduction idea is our design hypothesis, not a tested finding from that study.",
        source: "Pataca et al., 2023; Fischer et al., 2026",
        href: "https://doi.org/10.1145/3544548.3581511",
      },
      {
        tag: "Counter 05",
        title: "Native-like is a style target",
        body: "A 2026 review chapter on L2 pronunciation instruction notes that many studies still use native-like targets, while intelligibility research argues against making them the goal. We use native-like flow as a style preset, not a promise of accent change.",
        source: "Thomson & Derwing, 2026; Levis, 2024",
        href: "https://doi.org/10.4324/9781003763840-23",
      },
    ],
    principlesTitle: "Design principles",
    principles: [
      {
        n: "01",
        title: "Group first",
        body: "Phrasing is the base of the pyramid. Target 3–8 words per line, hard cap 9; split at clause and punctuation boundaries.",
      },
      {
        n: "02",
        title: "One nucleus, plus an anchor",
        body: "Most spoken English phrases have one or two peaks. We mark the nucleus and, when the phrase supports it, an earlier anchor. Never three.",
      },
      {
        n: "03",
        title: "Put the tone on the nucleus",
        body: "A stylized contour sits under the word where the pitch moves — not at the end of the line, where the last word would steal it.",
      },
      {
        n: "04",
        title: "Fuse clitics visually",
        body: "I’m a is displayed as one unit (a small join arc, no added letters), but the tokens stay I’m + a. Only a curated whitelist joins; copy/export preserves original spacing.",
      },
      {
        n: "05",
        title: "Layer, don’t dump",
        body: "Structure → focus → weak/chunks → links/tone. The user chooses how much of the score to see.",
      },
      {
        n: "06",
        title: "Pauses are space",
        body: "We do not print pause dots that can be mistaken for punctuation. Extra leading is the pause; the JSON keeps the millisecond value.",
      },
      {
        n: "07",
        title: "No accent score",
        body: "We do not grade accentedness or promise a native identity. We mark the prosody of the script; the accent stays the speaker’s.",
      },
      {
        n: "08",
        title: "Show uncertainty",
        body: "Low-confidence groups get a marker, and any score can be regenerated as another reading. A plausible plan is not the only plan.",
      },
    ],
    questionsTitle: "Open questions",
    questions: [
      "Does visual clitic fusion actually make learners produce weaker /ə/ and faster function words?",
      "Does a contour under the nucleus beat a line-end arrow on read-aloud fluency and listener comprehensibility?",
      "What cue density helps B1–B2 learners without increasing NASA-TLX?",
      "Do gains transfer to a new, unmarked script one week later?",
      "Can the LLM avoid L1/name stereotypes in prosody plans, and how do we audit that?",
    ],
    evalTitle: "How we evaluate",
    evalBody:
      "Before claiming efficacy, we run three gates. The first two are cheap and continuous; the third is a small study.",
    evalSteps: [
      "Golden set: 20–30 scripts with expert boundary, nucleus, weak-form, and link labels; measure precision/recall and content reconstruction.",
      "Simulated users: first-time, mobile, Chinese, low-vision, and expert personas complete paste → score → rehearse → export; record task success, time, SUS, and confusion points.",
      "Read-aloud pilot: within-subject plain vs structure+focus vs full flow; listener ratings of comprehensibility, fluency measures, confidence, and NASA-TLX.",
    ],
    refsTitle: "References",
    refsIntro:
      "A selected list; the full notes contain all 176+ references and the 2023–2026 audit. DOIs resolve to the publisher.",
    notesTitle: "Full notes",
    notesIntro:
      "The working documents are public in the repository. They include methods, effect sizes, contradictions, and the list of papers we could not access.",
    notes: [
      { label: "01 · Prosody notation and rules", href: "https://github.com/RomainCHEN/spokely/blob/main/research/01-prosody-notation-and-rules.md", note: "ToBI, Wells, Brazil, Gilbert, connected speech, SPL IR" },
      { label: "02 · L2 pedagogy and visual prosody", href: "https://github.com/RomainCHEN/spokely/blob/main/research/02-l2-pedagogy-and-visual-prosody.md", note: "CAPT, visual cues, cognitive load, evaluation protocol" },
      { label: "03 · Social value and market", href: "https://github.com/RomainCHEN/spokely/blob/main/research/03-social-value-and-market.md", note: "accent bias, pricing, competitors, positioning" },
      { label: "04 · 2023–2026 recency audit", href: "https://github.com/RomainCHEN/spokely/blob/main/research/04-recency-audit.md", note: "counter-evidence, fusion theory, updated claim matrix" },
    ],
    caveat:
      "This page is a design rationale, not a clinical claim. If a future study contradicts a principle, the principle changes — the citations are there so you can check.",
    cta: "Open the studio",
  },
  zh: {
    eyebrow: "研究笔记 · v1.0",
    title: "谱面背后的研究。",
    intro:
      "Spokely 是一个建立在韵律研究上的设计假设，不是已经被证明的疗法。这一页分开写：证据支持什么、不支持什么、我们还需要验证什么。",
    stats: [
      { value: "176", label: "前三份笔记的引用" },
      { value: "40", label: "时效性审计新增的 2023–2026 文献" },
      { value: "5", label: "我们据此调整设计的反证" },
    ],
    summaryTitle: "一句话版本",
    summary: [
      "韵律教学总体有效，但效应取决于测什么。技术反馈对音段的效果强于超音段（Ngo & Chen, 2023）。",
      "意群切分与调核是证据最强的维度。弱读、连读、语调是风格层，其清晰度收益尚未被证实（Jenkins；Munro & Derwing）。",
      "视觉韵律有希望，但不是自明的。风格化轮廓 + 稀疏重音点表现最好；符号堆多了反而增加负荷（Fischer et al., 2026；Pataca et al., 2023）。",
      "口音偏见真实存在，而 2025 年的元分析发现它并不能由可理解度解释。清晰帮助沟通，不消除偏见（Maindidze & Randall, 2025）。",
    ],
    evidenceTitle: "我们依据什么",
    evidenceIntro:
      "每个预设都是一组韵律优先级。下面这些卡片是承重证据，也是 Studio 里每一个“为什么”的来源。",
    evidence: [
      {
        tag: "分组",
        title: "调群 · 调核 · 调型",
        body: "每一行都是三个决定：在哪断、落在哪、怎么收。Wells 的三个 T 仍是最清楚的教学框架。",
        source: "Wells, 2006 · English Intonation",
        href: "/research#references",
      },
      {
        tag: "意义",
        title: "语调是交际",
        body: "Brazil 的语篇语调把音高与“新信息/共识信息”以及“谁在掌握话轮”连起来。它是信息，不是装饰。",
        source: "Brazil, 1997 · Discourse Intonation",
        href: "/research#references",
      },
      {
        tag: "教学",
        title: "韵律金字塔",
        body: "意群 → 焦点词 → 重音 → 核心元音。四级台阶，正好对应渐进式图层。",
        source: "Gilbert, 2008 · Teaching Pronunciation",
        href: "/research#references",
      },
      {
        tag: "视觉",
        title: "风格化轮廓，稀疏重音",
        body: "三项研究比较六种记谱：风格化的“帽子”轮廓与“轮廓 + 稀疏重音点”优于符号系统。信息更多不等于更好。",
        source: "Fischer et al., 2026 · Speech Communication",
        href: "https://doi.org/10.1016/j.specom.2026.103391",
      },
      {
        tag: "短语",
        title: "短短语，两个突显",
        body: "英语韵律短语通常约 4 词，很少超过 7 词；通常只有 1–2 个突显（nucleus + anchor）。",
        source: "Skarnitzl, 2026 · Language Teaching",
        href: "https://doi.org/10.1017/S0261444826101451",
      },
      {
        tag: "排版",
        title: "换行本身是线索",
        body: "四项代词消解实验发现，排版边界会可加性地影响读者对从句的整合。版式是意义的一部分。",
        source: "Buchholz & Hoek, 2026 · Dialogue & Discourse",
        href: "https://doi.org/10.5210/dad.2026.103",
      },
      {
        tag: "组块",
        title: "分段帮助阅读",
        body: "文本分段能改善二语阅读流利度，phrase-cued text 也支持流利度增益。我们把同一逻辑用到 clitic 贴合（I’m a 显示成一个单位）。",
        source: "Yamashita, 2010; LeVasseur et al., 2007",
        href: "https://doi.org/10.64152/10125/66841",
      },
      {
        tag: "clitic",
        title: "功能词会依附",
        body: "clitic 与弱读词在韵律上依附宿主。去掉视觉空格，是在提示这种依附，不是改写拼写。",
        source: "Wynne et al., 2017; Zingler, 2022",
        href: "https://doi.org/10.1016/j.jml.2017.08.001",
      },
    ],
    counterTitle: "证据不支持什么",
    counterIntro:
      "可信的研究页，大半是一份限制清单。下面这些发现迫使我们改口径，而不只是加引用。",
    counter: [
      {
        tag: "反证 01",
        title: "韵律不是全部",
        body: "Quamer et al. (2025) 分离音段与韵律通道，发现音段特征对 comprehensibility 的影响可以大于韵律。我们不纠正单个音素。",
        source: "Quamer et al., 2025 · IEEE TASLP",
        href: "https://doi.org/10.1109/TASLPRO.2025.3592320",
      },
      {
        tag: "反证 02",
        title: "清晰不消除偏见",
        body: "2025 年招聘面试元分析发现标准口音优势 d = 0.46，且不被 comprehensibility 调节。我们能做的是让信号更可预测；它是否降低加工费力仍是开放问题，而且修不好听者。",
        source: "Maindidze & Randall, 2025 · IJSA",
        href: "https://doi.org/10.1111/ijsa.12519",
      },
      {
        tag: "反证 03",
        title: "AI 会“自信地错”",
        body: "在一项关于 LLM 发音反馈的研究中（不是 Spokely），39.6% 的判定是“内部自洽但支持错误评分”的推理。置信度标记与“换一种读法”就是为这类普遍风险而存在。",
        source: "Wang & Sun, 2026 · arXiv",
        href: "https://arxiv.org/abs/2606.15325",
      },
      {
        tag: "反证 04",
        title: "提示过多会反噬",
        body: "视觉韵律能提升强调识别，却可能损害可读性。Fischer et al. 发现重音信息过多会增加错误；稀疏呈现有帮助。分步引入是我们的设计假设，不是该研究验证过的结论。",
        source: "Pataca et al., 2023; Fischer et al., 2026",
        href: "https://doi.org/10.1145/3544548.3581511",
      },
      {
        tag: "反证 05",
        title: "“像母语者”是风格目标",
        body: "2026 年一篇关于二语发音教学的综述章节指出，许多研究仍以 native-like 为目标；而可理解度研究反对把它当成学习目标。我们把 native-like flow 当作风格预设，不承诺换口音。",
        source: "Thomson & Derwing, 2026; Levis, 2024",
        href: "https://doi.org/10.4324/9781003763840-23",
      },
    ],
    principlesTitle: "设计原则",
    principles: [
      {
        n: "01",
        title: "先分组",
        body: "意群是金字塔底座。每行目标 3–8 词，硬上限 9；在从句和标点边界切开。",
      },
      {
        n: "02",
        title: "一个调核，加一个次峰",
        body: "英语口语短语通常只有一到两个峰。我们标出调核，并在合适时标出更早的次峰（anchor）。绝不会有第三个。",
      },
      {
        n: "03",
        title: "把语调放在调核上",
        body: "风格化轮廓画在音高真正移动的那个词下面，而不是行尾——行尾会让最后一个词偷走它。",
      },
      {
        n: "04",
        title: "视觉融合 clitic",
        body: "页面上 I’m a 显示成一个单位（一条小弧线，不添加字母），但数据层仍是 I’m + a。只对白名单生效；复制/导出保留原空格。",
      },
      {
        n: "05",
        title: "分层，而不是倾倒",
        body: "结构 → 焦点 → 弱读/贴合 → 连读/语调。用户决定看多少。",
      },
      {
        n: "06",
        title: "停顿是留白",
        body: "我们不再打印可能被误认成标点的停顿点。行距就是停顿；JSON 仍保留毫秒值。",
      },
      {
        n: "07",
        title: "不给口音打分",
        body: "我们不评 accentedness，不承诺母语者身份。我们标注稿子的韵律；口音仍然属于说话者。",
      },
      {
        n: "08",
        title: "把不确定显示出来",
        body: "低置信度的行有标记，任何谱面都可以“换一种读法”。一个合理方案不是唯一方案。",
      },
    ],
    questionsTitle: "开放问题",
    questions: [
      "视觉 clitic 融合真的能让学习者把 /ə/ 读得更弱、功能词读得更快吗？",
      "调核下方的轮廓，是否真的比行尾箭头更能提升朗读流利度与听者可理解度？",
      "对 B1–B2 学习者，什么提示密度有帮助而不增加 NASA-TLX？",
      "一周后换一篇没有标注的新稿，增益还在吗？",
      "LLM 能否避免 L1/姓名刻板印象？我们怎样审计？",
    ],
    evalTitle: "我们怎么评估",
    evalBody:
      "在宣称有效之前，我们跑三道门。前两道便宜且持续；第三道是小样本研究。",
    evalSteps: [
      "金标准：20–30 条脚本，由专家标注边界、调核、弱读、连读；测 precision/recall 与原文重建。",
      "模拟用户：首次使用、移动端、中文、低视力、专家五类 persona 完成 粘贴 → 打谱 → 排练 → 导出；记录任务成功、耗时、SUS、困惑点。",
      "朗读 pilot：被试内 plain vs 结构+焦点 vs 全语流；听者评 comprehensibility，测流利度、信心与 NASA-TLX。",
    ],
    refsTitle: "参考文献",
    refsIntro:
      "这是精选列表；完整笔记含 176+ 条引用与 2023–2026 审计。DOI 会跳转到出版社。",
    notesTitle: "完整笔记",
    notesIntro:
      "工作文档在仓库公开，包含方法、效应量、矛盾点，以及我们拿不到全文的论文清单。",
    notes: [
      { label: "01 · 韵律标注与规则", href: "https://github.com/RomainCHEN/spokely/blob/main/research/01-prosody-notation-and-rules.md", note: "ToBI、Wells、Brazil、Gilbert、连读、SPL IR" },
      { label: "02 · 二语教学与视觉韵律", href: "https://github.com/RomainCHEN/spokely/blob/main/research/02-l2-pedagogy-and-visual-prosody.md", note: "CAPT、视觉线索、认知负荷、评估方案" },
      { label: "03 · 社会价值与市场", href: "https://github.com/RomainCHEN/spokely/blob/main/research/03-social-value-and-market.md", note: "口音偏见、定价、竞品、定位" },
      { label: "04 · 2023–2026 时效性审计", href: "https://github.com/RomainCHEN/spokely/blob/main/research/04-recency-audit.md", note: "反证、融合理论、更新后的主张矩阵" },
    ],
    caveat:
      "这一页是设计依据，不是临床声明。如果未来的研究推翻某条原则，原则就改——引用放在这里，就是让你能查。",
    cta: "进入工作台",
  },
};

export interface Reference {
  year: string;
  authors: string;
  title: string;
  venue: string;
  doi?: string;
}

export const REFERENCES: Reference[] = [
  { year: "2006", authors: "Wells, J. C.", title: "English Intonation: An Introduction", venue: "Cambridge University Press" },
  { year: "1997", authors: "Brazil, D.", title: "The Communicative Value of Intonation in English", venue: "Cambridge University Press" },
  { year: "2008", authors: "Gilbert, J. B.", title: "Teaching Pronunciation: Using the Prosody Pyramid", venue: "Cambridge University Press" },
  { year: "1995", authors: "Munro, M. J., & Derwing, T. M.", title: "Foreign accent, comprehensibility, and intelligibility in the speech of second language learners", venue: "Language Learning", doi: "10.1111/j.1467-1770.1995.tb00963.x" },
  { year: "2015", authors: "Derwing, T. M., & Munro, M. J.", title: "Pronunciation Fundamentals", venue: "John Benjamins", doi: "10.1075/lllt.42" },
  { year: "2023", authors: "Ngo, T. T.-N., & Chen, H. H.-J.", title: "The effectiveness of automatic speech recognition in ESL/EFL pronunciation: A meta-analysis", venue: "ReCALL", doi: "10.1017/S0958344023000113" },
  { year: "2024", authors: "Amrate, M., & Tsai, P.-H.", title: "Computer-assisted pronunciation training: A systematic review", venue: "ReCALL", doi: "10.1017/S0958344024000181" },
  { year: "2026", authors: "Fischer, K., Niebuhr, O., Alm, M., & Schümchen-Schram, N.", title: "Intuitive visualization of intonation for foreign language learners", venue: "Speech Communication", doi: "10.1016/j.specom.2026.103391" },
  { year: "2026", authors: "Skarnitzl, R.", title: "Four pillars of phrasal prosody", venue: "Language Teaching", doi: "10.1017/S0261444826101451" },
  { year: "2026", authors: "Buchholz, T., & Hoek, J.", title: "It matters how you combine your clauses", venue: "Dialogue & Discourse", doi: "10.5210/dad.2026.103" },
  { year: "2023", authors: "Pataca, C. de L., et al.", title: "Visualization of Speech Prosody and Emotion in Captions", venue: "CHI 2023", doi: "10.1145/3544548.3581511" },
  { year: "2025", authors: "Maindidze, H. T., & Randall, J. G.", title: "A Meta-Analysis of Accent Bias in Employee Interviews", venue: "IJSA", doi: "10.1111/ijsa.12519" },
  { year: "2010", authors: "Lev-Ari, S., & Keysar, B.", title: "Why don’t we believe non-native speakers?", venue: "Journal of Experimental Social Psychology", doi: "10.1016/j.jesp.2010.05.025" },
  { year: "2025", authors: "Quamer, W., et al.", title: "Disentangling Segmental and Prosodic Factors to Non-Native Speech Comprehensibility", venue: "IEEE TASLP", doi: "10.1109/TASLPRO.2025.3592320" },
  { year: "2025", authors: "Hirschi, K.", title: "Artificial Intelligence-Generated Feedback for Second Language Intelligibility", venue: "Language Learning", doi: "10.1111/lang.12719" },
  { year: "2026", authors: "Wang, R., & Sun, K.", title: "Prior over Evidence: Stereotype-Driven Diagnosis in LLM-Based L2 Pronunciation Feedback", venue: "arXiv", doi: "10.48550/arXiv.2606.15325" },
  { year: "2025", authors: "Michel, S., et al.", title: "“It’s not a representation of me”: Accent Bias and Digital Exclusion in Synthetic AI Voice Services", venue: "FAccT 2025", doi: "10.1145/3715275.3732018" },
  { year: "2026", authors: "Greene, S., & Hopkins, K.", title: "The Prevalence and Landscape of Accent Reduction Programs at US Institutions", venue: "JCIHE", doi: "10.64899/2151-0407.1912" },
  { year: "2024", authors: "Levis, J. M.", title: "Challenging Native-Speakerism: Embracing the Intelligibility Principle", venue: "JALT Journal", doi: "10.37546/JALTJJ46.2-4" },
  { year: "2010", authors: "Yamashita, J.", title: "Examining reading fluency in a foreign language: Effects of text segmentation", venue: "Reading in a Foreign Language", doi: "10.64152/10125/66841" },
  { year: "2017", authors: "Wynne, H. S. Z., et al.", title: "Compounds, phrases and clitics in connected speech", venue: "Journal of Memory and Language", doi: "10.1016/j.jml.2017.08.001" },
  { year: "2022", authors: "Zingler, T.", title: "Clitics, anti-clitics, and weak words", venue: "Language and Linguistics Compass", doi: "10.1111/lnc3.12453" },
  { year: "2021", authors: "Seifart, F., et al.", title: "The extent and degree of utterance-final word lengthening in spontaneous speech from 10 languages", venue: "Linguistics Vanguard", doi: "10.1515/lingvan-2019-0063" },
  { year: "2026", authors: "Xue, X.", title: "Is English pronunciation teaching in China ready for the Intelligibility Principle?", venue: "Language Teaching", doi: "10.1017/S0261444826101347" },
  { year: "2000", authors: "Jenkins, J.", title: "The Phonology of English as an International Language", venue: "Oxford University Press" },
  { year: "1988", authors: "Sweller, J.", title: "Cognitive load during problem solving: Effects on learning", venue: "Cognitive Science", doi: "10.1207/s15516709cog1202_4" },
  { year: "2007", authors: "LeVasseur, V. M., et al.", title: "Promoting gains in reading fluency: A comparison of three approaches", venue: "Reading and Writing", doi: "10.1007/s11145-007-9070-1" },
  { year: "2026", authors: "Thomson, R. I., & Derwing, T. M.", title: "The Effectiveness of L2 Pronunciation Instruction", venue: "Routledge", doi: "10.4324/9781003763840-23" },
];
