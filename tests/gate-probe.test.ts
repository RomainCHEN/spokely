import { expect, test } from "vitest";

// Throwaway probe for the Vercel deploy gate. This test is meant to fail and
// only exists on the probe branch; it must never reach the feature branch.
test("deploy gate probe fails on purpose", () => {
  expect(1).toBe(2);
});
