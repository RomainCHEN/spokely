import { describe, expect, it } from "vitest";
import { DEFAULT_TTS_VOICE, normalizeTtsVoice, TTS_VOICES, TTS_VOICE_IDS } from "@/lib/voices";

describe("TTS voice list", () => {
  it("offers four stable English voices, two female and two male", () => {
    expect(TTS_VOICE_IDS).toEqual(["Mia", "Chloe", "Milo", "Dean"]);
    expect(TTS_VOICES.map((voice) => voice.gender)).toEqual(["female", "female", "male", "male"]);
  });

  it("defaults to Mia, never the cluster-dependent mimo_default", () => {
    expect(DEFAULT_TTS_VOICE).toBe("Mia");
    expect(TTS_VOICE_IDS).toContain(DEFAULT_TTS_VOICE);
  });
});

describe("normalizeTtsVoice", () => {
  it("accepts every offered id", () => {
    for (const id of TTS_VOICE_IDS) expect(normalizeTtsVoice(id)).toBe(id);
  });

  it("canonicalizes case and surrounding whitespace", () => {
    expect(normalizeTtsVoice("mia")).toBe("Mia");
    expect(normalizeTtsVoice("CHLOE")).toBe("Chloe");
    expect(normalizeTtsVoice(" milo ")).toBe("Milo");
    expect(normalizeTtsVoice("Dean")).toBe("Dean");
  });

  it("rejects names outside the list and non-strings", () => {
    expect(normalizeTtsVoice("mimo_default")).toBeNull();
    expect(normalizeTtsVoice("冰糖")).toBeNull();
    expect(normalizeTtsVoice("Barry")).toBeNull();
    expect(normalizeTtsVoice("")).toBeNull();
    expect(normalizeTtsVoice("   ")).toBeNull();
    expect(normalizeTtsVoice(undefined)).toBeNull();
    expect(normalizeTtsVoice(null)).toBeNull();
    expect(normalizeTtsVoice(42)).toBeNull();
  });
});
