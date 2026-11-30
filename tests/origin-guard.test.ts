import { describe, expect, it } from "vitest";
import { isCrossSiteBrowserRequest } from "@/lib/origin-guard";

function headers(value?: string): Headers {
  return new Headers(value === undefined ? undefined : { "sec-fetch-site": value });
}

describe("isCrossSiteBrowserRequest", () => {
  it("blocks cross-site browser requests", () => {
    expect(isCrossSiteBrowserRequest(headers("cross-site"))).toBe(true);
    expect(isCrossSiteBrowserRequest(headers("CROSS-SITE"))).toBe(true);
  });

  it("allows same-origin, same-site, and direct navigations", () => {
    expect(isCrossSiteBrowserRequest(headers("same-origin"))).toBe(false);
    expect(isCrossSiteBrowserRequest(headers("same-site"))).toBe(false);
    expect(isCrossSiteBrowserRequest(headers("none"))).toBe(false);
  });

  it("allows non-browser callers that do not send the header", () => {
    expect(isCrossSiteBrowserRequest(headers())).toBe(false);
    expect(isCrossSiteBrowserRequest(headers("   "))).toBe(false);
  });
});
