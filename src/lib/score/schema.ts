import { z } from "zod";
import { LINK_TYPES, PAUSES, TONES } from "./types";

export const RawLinkSchema = z.object({
  from: z.number(),
  type: z.string().optional(),
  hint: z.string().optional(),
});

export const RawGroupSchema = z.object({
  start: z.number(),
  end: z.number(),
  nucleus: z.number().optional(),
  anchor: z.number().optional(),
  tone: z.enum(TONES).optional(),
  pause: z.enum(PAUSES).optional(),
  stress: z.record(z.string(), z.number()).optional(),
  weak: z.array(z.number()).optional(),
  peaks: z.record(z.string(), z.string()).optional(),
  links: z.array(RawLinkSchema).optional(),
  say: z.record(z.string(), z.string()).optional(),
  join: z.array(z.number()).optional(),
  confidence: z.number().optional(),
});

export const RawPlanSchema = z.object({
  groups: z.array(RawGroupSchema).min(1),
});

export type RawGroup = z.infer<typeof RawGroupSchema>;
export type RawPlan = z.infer<typeof RawPlanSchema>;

export const LINK_TYPE_SET = new Set<string>(LINK_TYPES);

/** Best-effort JSON extraction from an LLM response. */
export function extractJson(content: string): unknown {
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first === -1 || last <= first) throw new Error("No JSON object found");
    return JSON.parse(cleaned.slice(first, last + 1));
  }
}

export class PlanParseError extends Error {
  readonly originalError: unknown;

  constructor(originalError: unknown) {
    super("The model response could not be parsed as a prosody plan.");
    this.name = "PlanParseError";
    this.originalError = originalError;
  }
}

export function parseRawPlan(content: string): RawPlan {
  try {
    return RawPlanSchema.parse(extractJson(content));
  } catch (error) {
    if (error instanceof PlanParseError) throw error;
    throw new PlanParseError(error);
  }
}
