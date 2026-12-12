import { describe, expect, it } from "vitest";
import { DEMO_SCORE } from "@/lib/demo";
import { escapeXml, renderScoreSvg, type ScoreSvgClip } from "@/lib/export/score-svg";
import { FLOW_LAYERS } from "@/lib/score/layers";
import type { Score } from "@/lib/score/types";

const GENERATED = "2026-12-12 09:30";

const CLIP: ScoreSvgClip = {
  dataUrl: "data:audio/wav;base64,UklGRiQAAABXQVZF",
  seconds: 2.4,
  lineIds: ["0-0"],
  gapMs: 650,
};

function demo(): Score {
  return JSON.parse(JSON.stringify(DEMO_SCORE)) as Score;
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

describe("escapeXml", () => {
  it("escapes every XML metacharacter and drops control bytes", () => {
    expect(escapeXml(`A&B <C> "D" 'E'`)).toBe(
      "A&amp;B &lt;C&gt; &quot;D&quot; &apos;E&apos;",
    );
    expect(escapeXml("a\u0000b\u0007c")).toBe("abc");
  });
});

describe("renderScoreSvg", () => {
  it("renders a complete static score with escaped metadata and body text", () => {
    const score = demo();
    score.paragraphs[0].groups[0].tokens[0].text = `Hi,& <script>"Maya"</script> 'x'`;
    const svg = renderScoreSvg(score, {
      title: `Maya & "Sam" <talk>`,
      voice: `Mia & "Chloe"`,
      generatedAt: GENERATED,
      layers: FLOW_LAYERS,
    });

    expect(svg.startsWith(`<?xml version="1.0" encoding="UTF-8"?>\n<svg`)).toBe(true);
    expect(svg).toContain(`viewBox="0 0 820`);
    expect(svg).toContain(`fill="#f4ede0"`);
    expect(svg).toContain("font-family=\"Georgia,");
    expect(svg).toContain("<title id=\"spokely-title\">Maya &amp; &quot;Sam&quot; &lt;talk&gt;</title>");
    expect(svg).toContain("Mia &amp; &quot;Chloe&quot;");
    expect(svg).toContain(GENERATED);
    expect(svg).toContain("Hi,&amp; &lt;script&gt;&quot;Maya&quot;&lt;/script&gt; &apos;x&apos;");
    expect(svg).not.toContain("<script>alert");
    expect(svg).not.toContain(`<script type="application/json"`);

    const lines = DEMO_SCORE.paragraphs.flatMap((paragraph) => paragraph.groups).length;
    expect(count(svg, "data-line-id=")).toBe(lines);
    expect(svg).toContain(`id="line-0-0"`);
    expect(svg).toContain(`data-pause="breath"`);
  });

  it("draws the visual grammar: contours, anchors, weak forms, peaks, links, joins and the uncertain mark", () => {
    const score = demo();
    score.paragraphs[1].groups[1].confidence = 0.42;
    score.paragraphs[0].groups[0].tokens[1].link = "elision";
    const svg = renderScoreSvg(score, {
      generatedAt: GENERATED,
      layers: FLOW_LAYERS,
    });

    expect(svg).toContain(`class="contour" data-tone="fall-rise"`);
    expect(svg).toContain(`class="contour" data-tone="fall"`);
    expect(svg).toContain(`class="anchor"`);
    expect(svg).toContain(`class="peak"`);
    expect(svg).toContain(`class="link" data-kind="liaison"`);
    expect(svg).toContain(`stroke-dasharray="2.5 2.2"`);
    expect(svg).toContain(`class="join"`);
    expect(svg).toContain(`fill="#5e5446"`);
    expect(svg).toContain(`font-size="18.06"`);
    expect(svg).toContain(`>?</text>`);
  });

  it("omits the player and scripts when no audio is embedded", () => {
    const svg = renderScoreSvg(demo(), { generatedAt: GENERATED });
    expect(svg).not.toContain(`<script`);
    expect(svg).not.toContain(`spokely-play`);
    expect(svg).not.toContain(`data-audio-ready`);
    expect(svg).toContain(`role="img"`);
    expect(svg).toContain("Static score without audio.");
  });

  it("embeds clips as data URLs with their duration, line ids and pause", () => {
    const svg = renderScoreSvg(demo(), {
      generatedAt: GENERATED,
      voice: "Mia",
      audio: {
        clips: [
          CLIP,
          {
            dataUrl: "data:audio/mpeg;base64,SUQz",
            seconds: 4.2,
            lineIds: ["1-0", "1-1"],
            gapMs: 0,
          },
        ],
      },
    });

    expect(svg).toContain(`role="group"`);
    expect(svg).toContain(`data-audio-ready="false"`);
    expect(svg).toContain(`id="spokely-play"`);
    expect(svg).toContain(`aria-label="PLAY REFERENCE"`);
    expect(svg).toContain(`<script type="application/json" id="spokely-audio-data"><![CDATA[`);
    expect(svg).toContain(`<script><![CDATA[`);
    expect(svg).toContain("prefers-reduced-motion");
    expect(svg).toContain(`"gapMs":650`);
    expect(svg).toContain(`"gapMs":0`);
    expect(svg).toContain(`"lines":[`);
    expect(svg).toContain(`"id":"1-0","weight"`);
    expect(svg).toContain(`"seconds":2.4`);
    expect(svg).toContain(`PLAY REFERENCE`);
    expect(svg).toContain(`PAUSE`);
    expect(svg).toContain(`RESUME`);
  });

  it("marks lines whose reference audio was withheld and excludes them from playback", () => {
    const svg = renderScoreSvg(demo(), {
      generatedAt: GENERATED,
      audio: {
        clips: [CLIP],
        unavailableLineIds: ["0-1"],
      },
    });

    expect(svg).toContain(`>!</text>`);
    expect(svg).toContain("Reference audio could not be verified for 1 line.");
    const payload = svg.slice(svg.indexOf("spokely-audio-data"));
    expect(payload).not.toContain(`"id":"0-1"`);
  });

  it("never points at an external resource", () => {
    const svg = renderScoreSvg(demo(), {
      generatedAt: GENERATED,
      audio: { clips: [CLIP] },
    });
    expect(svg).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
    expect(svg).not.toContain("xlink:href");
    expect(svg).not.toContain("@import");
    expect(svg).not.toMatch(/url\(\s*['"]?https?:/);
  });

  it("rejects audio that is not a data URL or has no duration", () => {
    expect(() =>
      renderScoreSvg(demo(), {
        audio: { clips: [{ ...CLIP, dataUrl: "https://example.com/a.mp3" }] },
      }),
    ).toThrow(/data URLs/);
    expect(() =>
      renderScoreSvg(demo(), {
        audio: { clips: [{ ...CLIP, seconds: 0 }] },
      }),
    ).toThrow(/positive duration/);
    expect(() =>
      renderScoreSvg(demo(), {
        audio: { clips: [{ ...CLIP, gapMs: -1 }] },
      }),
    ).toThrow(/non-negative pause/);
  });

  it("renders Chinese labels when asked", () => {
    const svg = renderScoreSvg(demo(), {
      generatedAt: GENERATED,
      lang: "zh",
      audio: { clips: [CLIP] },
    });
    expect(svg).toContain("韵律谱");
    expect(svg).toContain("播放示范");
    expect(svg).toContain("示范音色");
    expect(svg).toContain(`data-lang="zh"`);
  });
});
