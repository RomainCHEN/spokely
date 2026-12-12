import { describe, expect, it } from "vitest";
import { DEFAULT_DEV_SERVER_PORT, devServerPort } from "../playwright-server";

describe("devServerPort", () => {
  it("derives a stable port from the pid when PLAYWRIGHT_PORT is unset", () => {
    expect(devServerPort({}, 1234)).toBe(DEFAULT_DEV_SERVER_PORT + 234);
    expect(devServerPort({}, 42)).toBe(DEFAULT_DEV_SERVER_PORT + 42);
    expect(devServerPort({}, 1234)).toBe(devServerPort({}, 1234));
  });

  it("uses PLAYWRIGHT_PORT when it is set", () => {
    expect(devServerPort({ PLAYWRIGHT_PORT: "5123" }, 1234)).toBe(5123);
  });

  it("gives two different pids different ports", () => {
    expect(devServerPort({}, 1234)).not.toBe(devServerPort({}, 1235));
  });

  it("rejects a PLAYWRIGHT_PORT that is not a valid port", () => {
    expect(() => devServerPort({ PLAYWRIGHT_PORT: "not-a-port" }, 1234)).toThrow(/PLAYWRIGHT_PORT/);
    expect(() => devServerPort({ PLAYWRIGHT_PORT: "70000" }, 1234)).toThrow(/PLAYWRIGHT_PORT/);
  });
});
