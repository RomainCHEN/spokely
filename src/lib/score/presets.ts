import type { Accent } from "./types";

export const PRESET_IDS = ["natural", "clear", "executive", "story"] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export interface PresetRules {
  reduction: "full" | "balanced" | "light";
  linking: "rich" | "moderate" | "sparse";
  groupLength: "short" | "medium" | "long";
  pauseBias: "more" | "standard" | "fewer";
  tone: "lively" | "authoritative" | "warm" | "clear";
  contrast: "high" | "medium" | "low";
}

export interface Preset {
  id: PresetId;
  name: string;
  nameZh: string;
  short: string;
  shortZh: string;
  evidence: "B" | "C" | "D";
  evidenceNote: string;
  evidenceNoteZh: string;
  description: string;
  descriptionZh: string;
  bestFor: string[];
  bestForZh: string[];
  accent: Accent;
  rules: PresetRules;
  /** Injected verbatim into the annotation prompt. */
  prompt: string;
}

export const PRESETS: Record<PresetId, Preset> = {
  natural: {
    id: "natural",
    name: "Natural flow",
    nameZh: "自然语流",
    short: "Sound like speech, not a recital — a style choice, not a clarity requirement.",
    shortZh: "像说话，不像朗诵。只影响风格，不代表更清楚。",
    evidence: "C",
    evidenceNote:
      "Connected-speech style has a strong linguistic basis, but the visual layer improving intelligibility is not yet directly tested.",
    evidenceNoteZh:
      "连读和弱读有扎实的语言学基础，但“视觉层能提升可理解度”还没有被直接检验。",
    description:
      "Full connected speech: weak forms, linking, elision, and a lively tone range. A style preset for vlogs, podcasts, and short-form video — not a clarity requirement.",
    descriptionZh:
      "连读、弱读、省音都用上，语调起伏也更明显。适合 vlog、播客和短视频。它只影响风格，不保证更清楚。",
    bestFor: ["Vlogs", "Podcasts", "Short-form video"],
    bestForZh: ["Vlog", "播客", "短视频"],
    accent: "us",
    rules: {
      reduction: "full",
      linking: "rich",
      groupLength: "medium",
      pauseBias: "standard",
      tone: "lively",
      contrast: "medium",
    },
    prompt:
      "PRESET — NATURAL FLOW. Target General American conversational speech. Reduce function words fully (articles, auxiliaries, prepositions, pronouns, conjunctions). Mark up to two salient links per group, including flapping, coalescence, and elision when they are genuinely natural. Thought groups should feel like spontaneous speech: one breath of 4–12 words, a clause that fits one breath kept whole, with micro pauses at commas and real breaths at clause ends. Use a lively tone range: falls for settled information, rises for continuation and floor-holding, fall–rise for implication. Do not make every group fall.",
  },
  clear: {
    id: "clear",
    name: "Clear & global",
    nameZh: "清晰优先",
    short: "Clearer grouping, explicit focus — for global rooms.",
    shortZh: "意群更清楚，重音更明确，适合国际场合。",
    evidence: "B",
    evidenceNote:
      "Built from the components with the strongest evidence: thought-grouping and nuclear stress. The combined page still needs a listener study.",
    evidenceNoteZh:
      "用的是证据最强的两块：意群切分和调核。整页效果仍需要听者实验验证。",
    description:
      "Intelligibility first: explicit grouping, more breathing room, and crisper stress. For international meetings, academic talks, and global audiences.",
    descriptionZh:
      "先把话说明白：意群更清楚，停顿更多，重音更利落。适合国际会议、学术报告和跨国团队。",
    bestFor: ["International meetings", "Academic talks", "Global teams"],
    bestForZh: ["国际会议", "学术报告", "全球团队"],
    accent: "us",
    rules: {
      reduction: "light",
      linking: "sparse",
      groupLength: "short",
      pauseBias: "more",
      tone: "clear",
      contrast: "medium",
    },
    prompt:
      "PRESET — CLEAR & GLOBAL. Prioritize intelligibility over native-like reduction (Munro & Derwing). Keep function words light but not destroyed; reduce only the safest weak forms (a, an, the, of, to, and, for, can, are). Use at most one link per group, only where it removes a stumble. Keep thought groups to one breath: 4–10 words, with a real breath at every clause boundary and a micro pause at commas. Stress content words firmly and default to the final content word; move the nucleus earlier only for an explicit contrast, givenness, or correction, and mark the contrast. A wh-word takes the nucleus when the rest of its clause repeats given material (after \"Somebody booked the room.\": \"WHO booked it?\"), and a word or final adverbial repeated from the previous sentence is deaccented (after \"The review ends at noon.\": \"send the SUMMARY before noon\"). Use mostly falls and level tones; use a rise only for genuine yes/no questions or explicit continuation, and let a wh-question fall. Slightly slower implied pace.",
  },
  executive: {
    id: "executive",
    name: "Executive presence",
    nameZh: "高管气场",
    short: "Land the point. Hold the room.",
    shortZh: "重音落得准，稳住全场。",
    evidence: "D",
    evidenceNote:
      "Discourse-intonation theory is strong; the claim that a score improves executive presence is a design hypothesis.",
    evidenceNoteZh:
      "语篇语调理论很扎实，但“标注能提升高管气场”仍是设计假设。",
    description:
      "Contrastive stress, authoritative falls, and strategic floor-holding rises. For interviews, pitches, and on-camera introductions.",
    descriptionZh:
      "用对比重音把观点顶出来，用降调收住结论，需要时用升调把话接下去。适合面试、路演和镜头前自我介绍。",
    bestFor: ["Interviews", "Pitches", "Self-introduction"],
    bestForZh: ["面试", "路演", "自我介绍"],
    accent: "us",
    rules: {
      reduction: "balanced",
      linking: "moderate",
      groupLength: "medium",
      pauseBias: "standard",
      tone: "authoritative",
      contrast: "high",
    },
    prompt:
      "PRESET — EXECUTIVE PRESENCE. Annotate for authority and control. Put contrastive stress (level 2) on the word that carries the argument, not mechanically on the last word; when two ideas contrast, stress both. Use authoritative falling tones to close claims, and a deliberate rise or fall–rise only to hold the floor at a transition or to set up a contrast. Reduce function words enough to sound fluent, but keep negations and numbers fully audible. Use a beat pause before the key claim and a breath after it. Avoid a sing-song pattern; vary group length for rhetorical rhythm.",
  },
  story: {
    id: "story",
    name: "Storyteller",
    nameZh: "故事感",
    short: "Make them lean in.",
    shortZh: "让人愿意听下去。",
    evidence: "D",
    evidenceNote:
      "A stylistic hypothesis built on narrative intonation and rhetorical pauses; not yet tested as a visual preset.",
    evidenceNoteZh:
      "这是基于叙事语调和修辞停顿的设计假设，还没有用实验验证过这样的标注是否有效。",
    description:
      "Wider pitch range, dramatic beats, and fall–rise colour. For narrative videos, keynotes, and YouTube essays.",
    descriptionZh:
      "语调幅度更大，停顿更有戏剧性，句尾常用降升调。适合叙事视频、主题演讲和 YouTube 长视频。",
    bestFor: ["Narrative video", "Keynotes", "YouTube essays"],
    bestForZh: ["叙事视频", "主题演讲", "YouTube 长视频"],
    accent: "us",
    rules: {
      reduction: "full",
      linking: "moderate",
      groupLength: "medium",
      pauseBias: "fewer",
      tone: "warm",
      contrast: "high",
    },
    prompt:
      "PRESET — STORYTELLER. Annotate for narrative pull. Use longer thought groups inside a build, then a very short group for the punchline. Place beats before reveals and after emotional turns. Use a wide tone range: fall–rise for implication and suspense, rises for open questions, falls for resolution. Stress sensory and evaluative words; let small function words nearly disappear. Use at most one link per group so the links that remain feel natural rather than mechanical.",
  },
};

export function isPresetId(value: unknown): value is PresetId {
  return typeof value === "string" && (PRESET_IDS as readonly string[]).includes(value);
}

export function getPreset(id: string): Preset {
  return PRESETS[id as PresetId] ?? PRESETS.natural;
}
