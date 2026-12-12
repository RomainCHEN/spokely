import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/tts/route";
import { stubMimoFetch } from "./helpers/mimo-fetch";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function ttsRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/tts", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "127.0.0.1" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/tts voice validation", () => {
  it("rejects an unknown voice with 400 and a readable message", async () => {
    const response = await POST(ttsRequest({ text: "Hello there.", voice: "Barry" }));

    expect(response.status).toBe(400);
    const payload = (await response.json()) as { error?: string };
    expect(payload.error).toContain("Unknown voice");
    expect(payload.error).toContain("Mia, Chloe, Milo, Dean");
  });

  it("rejects mimo_default instead of letting the cluster decide", async () => {
    const response = await POST(ttsRequest({ text: "Hello there.", voice: "mimo_default" }));

    expect(response.status).toBe(400);
  });

  it("passes an accepted voice on to MiMo in canonical form", async () => {
    vi.stubEnv("MIMO_API_KEY", "test-key");
    const mimo = stubMimoFetch();

    const response = await POST(ttsRequest({ text: "Voice route probe.", voice: "chloe" }));

    expect(response.status).toBe(200);
    const init = mimo.fetchMock.mock.calls[0]?.[1];
    const body = JSON.parse(typeof init?.body === "string" ? init.body : "{}") as {
      audio?: { voice?: unknown };
    };
    expect(body.audio?.voice).toBe("Chloe");
  });
});
