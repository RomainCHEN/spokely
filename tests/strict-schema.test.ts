import { describe, expect, it } from "vitest";
import {
  pairsToRecord,
  parsePlanResponse,
  parseStrictPlan,
  PLAN_TOOL,
  PlanParseError,
  rawToStrictPlan,
  recordToPairs,
  STRICT_PLAN_PARAMETERS,
  strictToRawPlan,
  type RawPlan,
} from "@/lib/score/schema";
import { PAUSES, TONES } from "@/lib/score/types";

type JsonSchema = Record<string, unknown>;

/** Every object schema in the tree. */
function objectSchemas(schema: unknown, out: JsonSchema[] = []): JsonSchema[] {
  if (Array.isArray(schema)) {
    for (const item of schema) objectSchemas(item, out);
  } else if (schema && typeof schema === "object") {
    const node = schema as JsonSchema;
    if (node.type === "object") out.push(node);
    for (const value of Object.values(node)) objectSchemas(value, out);
  }
  return out;
}

function keysDeep(schema: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(schema)) for (const item of schema) keysDeep(item, out);
  else if (schema && typeof schema === "object") {
    for (const [key, value] of Object.entries(schema)) {
      out.add(key);
      keysDeep(value, out);
    }
  }
  return out;
}

const RAW: RawPlan = {
  groups: [
    {
      start: 0,
      end: 4,
      nucleus: 3,
      anchor: 1,
      tone: "fall",
      pause: "micro",
      stress: { "0": 1, "1": 0, "3": 2 },
      weak: [1],
      peaks: { "3": "na" },
      links: [{ from: 2, type: "liaison", hint: "nay-miz" }, { from: 3 }],
      say: {},
      join: [1],
      confidence: 0.82,
    },
    { start: 5, end: 7, nucleus: 7, stress: {}, weak: [], peaks: {}, links: [], say: {}, join: [] },
  ],
};

describe("strict plan schema", () => {
  it("lists every property as required and forbids extra properties on every object", () => {
    const objects = objectSchemas(STRICT_PLAN_PARAMETERS);
    expect(objects.length).toBeGreaterThanOrEqual(5);
    for (const node of objects) {
      expect(node.additionalProperties).toBe(false);
      expect([...(node.required as string[])].sort()).toEqual(Object.keys(node.properties as object).sort());
    }
  });

  it("uses no keyword that strict mode rejects", () => {
    const keys = keysDeep(STRICT_PLAN_PARAMETERS);
    for (const banned of ["minItems", "maxItems", "minLength", "maxLength", "patternProperties"]) {
      expect(keys.has(banned)).toBe(false);
    }
  });

  it("takes tone and pause values from types.ts", () => {
    const group = (STRICT_PLAN_PARAMETERS.properties.groups as { items: { properties: Record<string, { anyOf: JsonSchema[] }> } })
      .items.properties;
    expect(group.tone.anyOf[0].enum).toEqual([...TONES]);
    expect(group.pause.anyOf[0].enum).toEqual([...PAUSES]);
  });

  it("is declared as a strict function", () => {
    expect(PLAN_TOOL.function.strict).toBe(true);
    expect(PLAN_TOOL.function.name).toBe("submit_plan");
  });
});

describe("record ↔ pair array conversion", () => {
  it("round-trips index-keyed records", () => {
    const record = { "3": 2, "0": 0 };
    expect(recordToPairs(record)).toEqual([
      { i: 0, v: 0 },
      { i: 3, v: 2 },
    ]);
    expect(pairsToRecord(recordToPairs(record))).toEqual(record);
    expect(recordToPairs(undefined)).toEqual([]);
    expect(pairsToRecord([])).toEqual({});
  });

  it("turns null into an absent field and back", () => {
    const strict = rawToStrictPlan(RAW);
    expect(strict.groups[1]).toMatchObject({ anchor: null, tone: null, pause: null, confidence: null });
    expect(strict.groups[0].links[1]).toEqual({ from: 3, type: null, hint: null });
    const back = strictToRawPlan(strict);
    expect(back).toEqual(RAW);
    expect("anchor" in back.groups[1]).toBe(false);
    expect("type" in back.groups[0].links![1]).toBe(false);
  });
});

describe("parseStrictPlan", () => {
  it("parses strict tool arguments into a RawPlan", () => {
    expect(parseStrictPlan(JSON.stringify(rawToStrictPlan(RAW)))).toEqual(RAW);
  });

  it("still validates: bad JSON, a missing field, an empty partition", () => {
    expect(() => parseStrictPlan("{")).toThrow(PlanParseError);
    const strict = rawToStrictPlan(RAW);
    const { nucleus: _drop, ...missing } = strict.groups[0];
    expect(() => parseStrictPlan(JSON.stringify({ groups: [missing] }))).toThrow(PlanParseError);
    expect(() => parseStrictPlan(JSON.stringify({ groups: [] }))).toThrow(PlanParseError);
    expect(() =>
      parseStrictPlan(JSON.stringify({ groups: [{ ...strict.groups[0], tone: "up" }] })),
    ).toThrow(PlanParseError);
  });
});

describe("parsePlanResponse", () => {
  it("reads json_object content when no tool was used", () => {
    expect(parsePlanResponse({ content: JSON.stringify(RAW) })).toEqual(RAW);
  });

  it("reads tool arguments when a tool was used, and fails when the model skipped the call", () => {
    expect(parsePlanResponse({ content: "", toolArguments: JSON.stringify(rawToStrictPlan(RAW)) })).toEqual(RAW);
    expect(() => parsePlanResponse({ content: JSON.stringify(RAW), toolArguments: null })).toThrow(PlanParseError);
  });
});
