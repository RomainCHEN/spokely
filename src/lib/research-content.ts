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
        body: "We do not print pause dots that can be mistaken for punctuation. Extra leading is the pause; the JSON keeps the pause category.",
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
      "These are the gates we would use before claiming efficacy. The first two are cheap and continuous; the third is planned. Current status: three scripts were scored with two presets each to check score completeness and plausibility. The 20–30-script expert annotation set and the listener study have not been run.",
    evalSteps: [
      "Expert annotation set: 20–30 scripts with expert boundary, nucleus, weak-form, and link labels; measure precision/recall and content reconstruction.",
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
    title: "标注背后的研究。",
    intro:
      "Spokely 的标注建立在韵律研究上，但它还是一个设计假设，还没被证明有效。",
    stats: [
      { value: "176", label: "前三份笔记的引用" },
      { value: "40", label: "时效性审计新增的 2023–2026 文献" },
      { value: "5", label: "让我们调整设计的反证" },
    ],
    summaryTitle: "先说结论",
    summary: [
      "韵律教学总体有帮助，但效果取决于测什么。技术反馈对单个音更有效，对语调、重音这些层面则没那么稳定（Ngo & Chen, 2023）。",
      "意群和调核是证据最扎实的两块。弱读、连读、语调更像风格选择，它们能不能提高清晰度，目前还没有定论（Jenkins；Munro & Derwing）。",
      "视觉提示有潜力，但不能代替解释。用简化的语调线，配少量重音标记，效果最好；符号一多，反而增加负担（Fischer et al., 2026；Pataca et al., 2023）。",
      "口音偏见确实存在。2025 年的元分析发现，它不能只用可理解度来解释；说得清楚有帮助，但消不掉偏见（Maindidze & Randall, 2025）。",
    ],
    evidenceTitle: "我们依据什么",
    evidenceIntro:
      "每个预设背后都是一组取舍。下面这些研究，是这套标注每条规则的出处。",
    evidence: [
      {
        tag: "分组",
        title: "意群、调核、调型",
        body: "每一行都在决定三件事：在哪儿断、重音落在哪儿、句尾怎么收。Wells 提出的三个 T，至今仍是最清楚的教学框架。",
        source: "Wells, 2006 · English Intonation",
        href: "/research#references",
      },
      {
        tag: "意义",
        title: "语调是交际",
        body: "Brazil 把音高和“新信息 / 双方已知的信息”以及“现在谁在说”连在一起。语调本身就在传递信息，不只是装饰。",
        source: "Brazil, 1997 · Discourse Intonation",
        href: "/research#references",
      },
      {
        tag: "教学",
        title: "韵律金字塔",
        body: "意群 → 重音词 → 重读音节 → 核心元音。四级台阶，也正好对应可以一层层打开的标记。",
        source: "Gilbert, 2008 · Teaching Pronunciation",
        href: "/research#references",
      },
      {
        tag: "视觉",
        title: "语调线要简化，重音要少",
        body: "三项研究比较了六种标注方式：简化的语调线，以及“语调线加少量重音标记”，都比成套符号更好用。信息多，不一定更好读。",
        source: "Fischer et al., 2026 · Speech Communication",
        href: "https://doi.org/10.1016/j.specom.2026.103391",
      },
      {
        tag: "短语",
        title: "短语要短，重音要少",
        body: "英语的韵律短语通常四个词左右，很少超过七个；每个短语通常只有一到两个重音（调核和次峰）。",
        source: "Skarnitzl, 2026 · Language Teaching",
        href: "https://doi.org/10.1017/S0261444826101451",
      },
      {
        tag: "排版",
        title: "换行本身就是提示",
        body: "四项代词消解实验发现，排版边界会影响读者怎样把从句连起来。版式也在参与表达。",
        source: "Buchholz & Hoek, 2026 · Dialogue & Discourse",
        href: "https://doi.org/10.5210/dad.2026.103",
      },
      {
        tag: "组块",
        title: "分段能帮人读得更顺",
        body: "把文本按短语分段，能改善二语阅读流利度；“短语提示文本”也有类似效果。我们把同样的思路用到弱读词的合读上（I’m a 会连在一起显示）。",
        source: "Yamashita, 2010; LeVasseur et al., 2007",
        href: "https://doi.org/10.64152/10125/66841",
      },
      {
        tag: "附着词",
        title: "弱读词会依附前面的词",
        body: "有些小词在语流里会依附前面的词。去掉视觉空格，是提示这种关系，不是改写拼写。",
        source: "Wynne et al., 2017; Zingler, 2022",
        href: "https://doi.org/10.1016/j.jml.2017.08.001",
      },
    ],
    counterTitle: "研究不支持什么",
    counterIntro:
      "一份可信的研究说明，重点往往在限制条件。下面这些发现让我们改了说法，不只是加了引用。",
    counter: [
      {
        tag: "反证 01",
        title: "韵律不是全部",
        body: "Quamer et al. (2025) 把单个音和语调分开看，发现单个音对理解的影响有时比语调更大。我们不纠正单个音。",
        source: "Quamer et al., 2025 · IEEE TASLP",
        href: "https://doi.org/10.1109/TASLPRO.2025.3592320",
      },
      {
        tag: "反证 02",
        title: "说清楚，消不掉偏见",
        body: "2025 年一项招聘面试的元分析发现，标准口音带来 d = 0.46 的优势，而且这种优势不随可理解度消失。我们能做的是让表达更稳定；它能不能减少听者的费力，还没有答案。听者的偏见不是我们能消除的。",
        source: "Maindidze & Randall, 2025 · IJSA",
        href: "https://doi.org/10.1111/ijsa.12519",
      },
      {
        tag: "反证 03",
        title: "AI 也可能说得很肯定，却是错的",
        body: "在一项关于大语言模型（LLM）发音反馈的研究里（不是 Spokely），39.6% 的判断虽然推理自洽，结论却是错的。那个小问号和“换一种读法”，就是为这种风险加的。",
        source: "Wang & Sun, 2026 · arXiv",
        href: "https://arxiv.org/abs/2606.15325",
      },
      {
        tag: "反证 04",
        title: "提示太多会帮倒忙",
        body: "视觉提示能帮助听出重音，却可能让页面更难读。Fischer et al. 发现，重音信息给得太多会增加错误；少量、分散的提示更有帮助。把提示分层显示，是我们的设计假设，不是这项研究验证过的结论。",
        source: "Pataca et al., 2023; Fischer et al., 2026",
        href: "https://doi.org/10.1145/3544548.3581511",
      },
      {
        tag: "反证 05",
        title: "“像母语者”只是一种风格",
        body: "2026 年一篇关于二语发音教学的综述章节指出，许多研究仍把“接近母语者”当作目标；可理解度研究则认为不该把它当成学习目标。我们把接近母语者的语流当作一种语气风格，不承诺换口音。",
        source: "Thomson & Derwing, 2026; Levis, 2024",
        href: "https://doi.org/10.4324/9781003763840-23",
      },
    ],
    principlesTitle: "设计原则",
    principles: [
      {
        n: "01",
        title: "先划分意群",
        body: "意群是基础。一行目标 3–8 个词；只有实在找不到合适断点时，才允许到 9 个词。优先在从句和标点处断开。",
      },
      {
        n: "02",
        title: "一个调核，加一个次峰",
        body: "英语口语短语通常只有一到两个重音。我们标出调核，合适时再标出更早的次峰。一组里不会出现第三个。",
      },
      {
        n: "03",
        title: "语调画在调核上",
        body: "语调线画在音高真正移动的那个词下面，不画在行尾。画在行尾，最后一个词会把重音抢走。",
      },
      {
        n: "04",
        title: "合读，但不改拼写",
        body: "页面上 I’m a 会连在一起显示，用一条小弧线提示合读，不添加字母；文字本身仍是 I’m + a。只有少数固定搭配会这样显示，复制和导出仍保留原空格。",
      },
      {
        n: "05",
        title: "分层显示，不一次全给",
        body: "结构 → 调核 → 弱读 / 合读 → 连读 / 语调。看多少层，由用户决定。",
      },
      {
        n: "06",
        title: "停顿用留白表示",
        body: "我们不打印可能被误认成标点的停顿点。行距就是停顿；导出 JSON 里保留的是停顿类别。",
      },
      {
        n: "07",
        title: "不给口音打分",
        body: "我们不评口音轻重，也不承诺母语者身份。我们只标稿子的韵律；口音仍然属于说话的人。",
      },
      {
        n: "08",
        title: "把不确定标出来",
        body: "把握不大的行会有标记，任何一份标注稿都可以“换一种读法”。一种合理的读法，不是唯一的读法。",
      },
    ],
    questionsTitle: "还没答案的问题",
    questions: [
      "把弱读词在视觉上合在一起，真的能让学习者把 /ə/ 读得更轻、功能词读得更快吗？",
      "把语调线画在调核下面，真的比画在行尾更能提高朗读流利度和听者的理解吗？",
      "对 B1–B2 的学习者，提示多细才有帮助，又不会增加负担？",
      "一周后换一篇没标注过的新稿，效果还在吗？",
      "LLM 能不能避免按母语、姓名去套刻板印象？我们该怎么审计？",
    ],
    evalTitle: "我们怎么评估",
    evalBody:
      "这些是我们在说“有效”之前要过的关。前两道成本低，可以经常跑；第三道还没做。当前状态：只在 3 篇稿子上各用 2 个预设标了一遍，检查的是标注稿是否完整、标得是否合理；20–30 篇的专家标注集和听者实验都还没做。",
    evalSteps: [
      "专家标注集：请专家给 20–30 篇稿子标出意群边界、调核、弱读和连读，再测准确率、召回率，并检查原文是否完整还原。",
      "模拟用户：请第一次用的人、手机用户、中文用户、低视力用户和专家分别走完“贴上稿子 → 开始标注 → 排练 → 导出”，记录完成率、耗时、SUS 可用性评分和卡住的地方。",
      "朗读实验：同一批人分别读纯文本、结构加重音、完整语流；让听者评可理解度，同时测朗读流利度、信心和 NASA-TLX 认知负荷。",
    ],
    refsTitle: "参考文献",
    refsIntro:
      "这里只是精选；完整笔记有 176 条以上引用，以及 2023–2026 年的补充审计。DOI 会跳到出版社。",
    notesTitle: "完整笔记",
    notesIntro:
      "工作文档在仓库里公开，包含方法、效应量、互相矛盾的地方，以及我们拿不到全文的论文清单。",
    notes: [
      { label: "01 · 韵律标注与规则", href: "https://github.com/RomainCHEN/spokely/blob/main/research/01-prosody-notation-and-rules.md", note: "ToBI、Wells、Brazil、Gilbert、连读、SPL IR" },
      { label: "02 · 二语教学与视觉韵律", href: "https://github.com/RomainCHEN/spokely/blob/main/research/02-l2-pedagogy-and-visual-prosody.md", note: "CAPT、视觉提示、认知负荷、评估方案" },
      { label: "03 · 社会价值与市场", href: "https://github.com/RomainCHEN/spokely/blob/main/research/03-social-value-and-market.md", note: "口音偏见、定价、竞品、定位" },
      { label: "04 · 2023–2026 时效性审计", href: "https://github.com/RomainCHEN/spokely/blob/main/research/04-recency-audit.md", note: "反证、合读理论、更新后的主张矩阵" },
    ],
    caveat:
      "这些原则来自设计依据，不是效果证明。以后的研究如果推翻其中一条，我们就改；引用都放在这里，方便核对。",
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
