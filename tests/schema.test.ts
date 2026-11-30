import { describe, expect, it } from "vitest";
import { parseRawPlan, PlanParseError } from "@/lib/score/schema";

describe("parseRawPlan", () => {
  it("wraps malformed JSON and schema failures in PlanParseError", () => {
    expect(() => parseRawPlan("not json")).toThrow(PlanParseError);
    expect(() => parseRawPlan('{"groups":[]}')).toThrow(PlanParseError);
    expect(() => parseRawPlan('{"groups":[{"start":0}]}')).toThrow(PlanParseError);
  });

  it("still accepts a valid plan", () => {
    expect(parseRawPlan('{"groups":[{"start":0,"end":0}]}').groups).toHaveLength(1);
  });
});
