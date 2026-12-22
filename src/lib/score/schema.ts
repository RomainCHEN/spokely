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

// ---------------------------------------------------------------- strict tool output
//
// DeepSeek's strict function calling (beta) accepts a narrower JSON Schema:
// every object lists all of its properties in `required` with
// `additionalProperties: false`, and free-form record keys are not allowed.
// The strict shape therefore spells optional fields as nullable and turns the
// index-keyed records (stress, peaks, say) into arrays of { i, v } pairs.
// `strictToRawPlan` converts it back to the RawPlan the rest of the pipeline
// reads, and RawPlanSchema still validates the result.

export const PLAN_TOOL_NAME = "submit_plan";

const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });
const strictObject = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const indexArray = { type: "array", items: { type: "integer" } };
const pairArray = (value: Record<string, unknown>) => ({
  type: "array",
  items: strictObject({ i: { type: "integer" }, v: value }),
});

export const STRICT_PLAN_PARAMETERS = strictObject({
  groups: {
    type: "array",
    items: strictObject({
      start: { type: "integer" },
      end: { type: "integer" },
      nucleus: { type: "integer" },
      anchor: nullable({ type: "integer" }),
      tone: nullable({ type: "string", enum: [...TONES] }),
      pause: nullable({ type: "string", enum: [...PAUSES] }),
      stress: pairArray({ type: "integer", minimum: 0, maximum: 2 }),
      weak: indexArray,
      peaks: pairArray({ type: "string" }),
      links: {
        type: "array",
        items: strictObject({
          from: { type: "integer" },
          type: nullable({ type: "string", enum: [...LINK_TYPES] }),
          hint: nullable({ type: "string" }),
        }),
      },
      say: pairArray({ type: "string" }),
      join: indexArray,
      confidence: nullable({ type: "number" }),
    }),
  },
});

export const PLAN_TOOL = {
  type: "function",
  function: {
    name: PLAN_TOOL_NAME,
    description: "Submit the prosody plan: a complete, ordered partition of every token index into groups.",
    strict: true,
    parameters: STRICT_PLAN_PARAMETERS,
  },
} as const;

const StrictPairSchema = <T extends z.ZodType>(value: T) => z.array(z.object({ i: z.number(), v: value }));

export const StrictGroupSchema = z.object({
  start: z.number(),
  end: z.number(),
  nucleus: z.number(),
  anchor: z.number().nullable(),
  tone: z.enum(TONES).nullable(),
  pause: z.enum(PAUSES).nullable(),
  stress: StrictPairSchema(z.number()),
  weak: z.array(z.number()),
  peaks: StrictPairSchema(z.string()),
  links: z.array(z.object({ from: z.number(), type: z.enum(LINK_TYPES).nullable(), hint: z.string().nullable() })),
  say: StrictPairSchema(z.string()),
  join: z.array(z.number()),
  confidence: z.number().nullable(),
});

export const StrictPlanSchema = z.object({ groups: z.array(StrictGroupSchema) });
export type StrictGroup = z.infer<typeof StrictGroupSchema>;
export type StrictPlan = z.infer<typeof StrictPlanSchema>;

export function pairsToRecord<V>(pairs: { i: number; v: V }[]): Record<string, V> {
  return Object.fromEntries(pairs.map(({ i, v }) => [String(i), v]));
}

export function recordToPairs<V>(record: Record<string, V> | undefined): { i: number; v: V }[] {
  return Object.entries(record ?? {}).map(([key, v]) => ({ i: Number(key), v }));
}

/** Strict tool arguments → RawPlan: null means the field is absent, pair arrays become records. */
export function strictToRawPlan(plan: StrictPlan): RawPlan {
  return {
    groups: plan.groups.map((group) => {
      const raw: RawGroup = {
        start: group.start,
        end: group.end,
        nucleus: group.nucleus,
        stress: pairsToRecord(group.stress),
        weak: group.weak,
        peaks: pairsToRecord(group.peaks),
        links: group.links.map((link) => ({
          from: link.from,
          ...(link.type === null ? {} : { type: link.type }),
          ...(link.hint === null ? {} : { hint: link.hint }),
        })),
        say: pairsToRecord(group.say),
        join: group.join,
      };
      if (group.anchor !== null) raw.anchor = group.anchor;
      if (group.tone !== null) raw.tone = group.tone;
      if (group.pause !== null) raw.pause = group.pause;
      if (group.confidence !== null) raw.confidence = group.confidence;
      return raw;
    }),
  };
}

/** RawPlan → strict tool arguments, the inverse of `strictToRawPlan`. */
export function rawToStrictPlan(plan: RawPlan): StrictPlan {
  return {
    groups: plan.groups.map((group) => ({
      start: group.start,
      end: group.end,
      nucleus: group.nucleus ?? group.end,
      anchor: group.anchor ?? null,
      tone: group.tone ?? null,
      pause: group.pause ?? null,
      stress: recordToPairs(group.stress),
      weak: group.weak ?? [],
      peaks: recordToPairs(group.peaks),
      links: (group.links ?? []).map((link) => ({
        from: link.from,
        type: link.type && LINK_TYPE_SET.has(link.type) ? (link.type as (typeof LINK_TYPES)[number]) : null,
        hint: link.hint ?? null,
      })),
      say: recordToPairs(group.say),
      join: group.join ?? [],
      confidence: group.confidence ?? null,
    })),
  };
}

/** Parses the arguments of a strict `submit_plan` tool call, then validates it as a RawPlan. */
export function parseStrictPlan(argumentsJson: string): RawPlan {
  try {
    return RawPlanSchema.parse(strictToRawPlan(StrictPlanSchema.parse(JSON.parse(argumentsJson))));
  } catch (error) {
    throw new PlanParseError(error);
  }
}

/**
 * Reads a plan from either response path: the strict tool's arguments when a
 * tool was requested, otherwise the `json_object` content.
 */
export function parsePlanResponse(result: { content: string; toolArguments?: string | null }): RawPlan {
  if (result.toolArguments === undefined) return parseRawPlan(result.content);
  if (result.toolArguments === null) {
    throw new PlanParseError(new Error(`The model did not call ${PLAN_TOOL_NAME}.`));
  }
  return parseStrictPlan(result.toolArguments);
}
