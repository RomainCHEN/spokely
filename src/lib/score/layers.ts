export interface ScoreLayers {
  focus: boolean;
  weak: boolean;
  chunks: boolean;
  links: boolean;
  tones: boolean;
  pauses: boolean;
}

/** Structure + focus + linking + tones + pauses: the default reading view. */
export const DEFAULT_LAYERS: ScoreLayers = {
  focus: true,
  weak: false,
  chunks: false,
  links: true,
  tones: true,
  pauses: true,
};

/** The full "flow" layer: style cues that make a page look native-like. */
export const FLOW_LAYERS: ScoreLayers = {
  focus: true,
  weak: true,
  chunks: true,
  links: true,
  tones: true,
  pauses: true,
};

export function layersForPreset(preset: string): ScoreLayers {
  if (preset === "natural" || preset === "story") return { ...FLOW_LAYERS };
  return { ...DEFAULT_LAYERS };
}
