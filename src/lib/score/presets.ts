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
    nameZh: "自然流",
    short: "Sound like speech, not a recital — a style choice, not a clarity requirement.",
    shortZh: "像说话一样自然，而不是朗诵——这是风格选择，不是清晰度的必要条件。",
    evidence: "C",
    evidenceNote:
      "Connected-speech style has a strong linguistic basis, but the visual layer improving intelligibility is not yet directly tested.",
    evidenceNoteZh:
      "连读与弱读有扎实的语言学基础，但“视觉层能提升可理解度”尚未被直接检验。",
    description:
      "Full connected speech: weak forms, linking, elision, and a lively tone range. A style preset for vlogs, podcasts, and short-form video — not a clarity requirement.",
    descriptionZh:
      "完整的语流：弱读、连读、省音与更活的语调范围。适用于 vlog、播客与短视频，是风格选择，不是清晰度的必要条件。",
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
      "PRESET — NATURAL FLOW. Target General American conversational speech. Reduce function words fully (articles, auxiliaries, prepositions, pronouns, conjunctions). Mark up to two salient links per group, including flapping, coalescence, and elision when they are genuinely natural. Thought groups should feel like spontaneous speech: 5–10 words, with micro pauses at commas and real breaths at clause ends. Use a lively tone range: falls for settled information, rises for continuation and floor-holding, fall–rise for implication. Do not make every group fall.",
  },
  clear: {
    id: "clear",
    name: "Clear & global",
    nameZh: "清晰全球",
    short: "Clearer grouping, fewer reductions — for global rooms.",
    shortZh: "更清晰的意群、更少的弱读——面向国际场合。",
    evidence: "B",
    evidenceNote:
      "Built from the components with the strongest evidence: thought-grouping and nuclear stress. The combined page still needs a listener study.",
    evidenceNoteZh:
      "建立在证据最强的组件上：意群切分与调核。整体页面仍需要听者实验验证。",
    description:
      "Intelligibility first: fewer reductions, shorter thought groups, more breathing room, and crisper stress. For international meetings, academic talks, and global audiences.",
    descriptionZh:
      "可理解度优先：更少的弱读、更短的意群、更多呼吸空间、更清晰的焦点。适用于国际会议、学术报告与全球听众。",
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
      "PRESET — CLEAR & GLOBAL. Prioritize intelligibility over native-like reduction (Munro & Derwing). Keep function words light but not destroyed; reduce only the safest weak forms (a, an, the, of, to, and, for, can, are). Use at most one link per group, only where it removes a stumble. Keep thought groups short: 3–8 words, with a real breath at every clause boundary and a micro pause at commas. Stress content words firmly and default to the final content word; move the nucleus earlier only for an explicit contrast, givenness, or correction, and mark the contrast. Use mostly falls and level tones; use a rise only for genuine questions or explicit continuation. Slightly slower implied pace.",
  },
  executive: {
    id: "executive",
    name: "Executive presence",
    nameZh: "高管气场",
    short: "Land the point. Hold the room.",
    shortZh: "落点明确，稳住全场。",
    evidence: "D",
    evidenceNote:
      "Discourse-intonation theory is strong; the claim that a score improves executive presence is a design hypothesis.",
    evidenceNoteZh:
      "语篇语调理论很强，但“一份谱面能提升高管气场”仍是设计假设。",
    description:
      "Contrastive stress, authoritative falls, and strategic floor-holding rises. For interviews, pitches, and on-camera introductions.",
    descriptionZh:
      "对比重音、笃定的降调、策略性的保留话轮升调。适用于面试、pitch 与镜头前自我介绍。",
    bestFor: ["Interviews", "Pitches", "Self-introduction"],
    bestForZh: ["面试", "Pitch", "自我介绍"],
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
    shortZh: "让人不自觉靠近。",
    evidence: "D",
    evidenceNote:
      "A stylistic hypothesis built on narrative intonation and rhetorical pauses; not yet tested as a visual preset.",
    evidenceNoteZh:
      "基于叙事语调与修辞停顿的风格假设，尚未作为视觉预设被检验。",
    description:
      "Wider pitch range, dramatic beats, and fall–rise colour. For narrative videos, keynotes, and YouTube essays.",
    descriptionZh:
      "更宽的语调范围、戏剧性的停顿、降升调的余味。适用于叙事视频、主题演讲与 YouTube 长视频。",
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
      "PRESET — STORYTELLER. Annotate for narrative pull. Use longer thought groups inside a build, then a very short group for the punchline. Place beats before reveals and after emotional turns. Use a wide tone range: fall–rise for implication and suspense, rises for open questions, falls for resolution. Stress sensory and evaluative words; let small function words nearly disappear. Use at most one link per group so the links that remain feel musical rather than mechanical.",
  },
};

export function isPresetId(value: unknown): value is PresetId {
  return typeof value === "string" && (PRESET_IDS as readonly string[]).includes(value);
}

export function getPreset(id: string): Preset {
  return PRESETS[id as PresetId] ?? PRESETS.natural;
}
