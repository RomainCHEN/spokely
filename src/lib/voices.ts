/**
 * The stable English voices Spokely offers. MiMo's bare `mimo_default` varies
 * by cluster, so every request names one of these ids instead.
 */
export const TTS_VOICE_IDS = ["Mia", "Chloe", "Milo", "Dean"] as const;

export type TtsVoice = (typeof TTS_VOICE_IDS)[number];

export type TtsVoiceGender = "female" | "male";

export interface TtsVoiceMeta {
  id: TtsVoice;
  gender: TtsVoiceGender;
}

export const TTS_VOICES: readonly TtsVoiceMeta[] = [
  { id: "Mia", gender: "female" },
  { id: "Chloe", gender: "female" },
  { id: "Milo", gender: "male" },
  { id: "Dean", gender: "male" },
];

/** Stable English default; the cluster-dependent `mimo_default` is never sent. */
export const DEFAULT_TTS_VOICE: TtsVoice = "Mia";

/**
 * Returns the canonical provider id for a voice, or null when it is not
 * offered. Matching ignores case and surrounding whitespace, but the provider
 * only receives the exact id above.
 */
export function normalizeTtsVoice(value: unknown): TtsVoice | null {
  if (typeof value !== "string") return null;
  const wanted = value.trim().toLowerCase();
  if (!wanted) return null;
  return TTS_VOICES.find((voice) => voice.id.toLowerCase() === wanted)?.id ?? null;
}
