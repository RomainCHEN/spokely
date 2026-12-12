/**
 * `@font-face` CSS for the exported score, with Instrument Serif inlined as
 * data URLs. The font data sits in its own module and is pulled in with a
 * dynamic import, so it is a separate chunk that the studio's first load never
 * downloads; it is fetched only when the user exports.
 *
 * Instrument Serif: Copyright 2022 The Instrument Serif Project Authors,
 * SIL Open Font License 1.1 (https://openfontlicense.org).
 */
export async function loadExportFontCss(): Promise<string> {
  const { INSTRUMENT_SERIF_NORMAL_WOFF2_BASE64, INSTRUMENT_SERIF_ITALIC_WOFF2_BASE64 } =
    await import("./font-instrument-serif");
  const face = (style: "normal" | "italic", base64: string) =>
    `@font-face { font-family: 'Instrument Serif'; font-style: ${style}; font-weight: 400; font-display: block; src: url(data:font/woff2;base64,${base64}) format('woff2'); }`;
  return [
    face("normal", INSTRUMENT_SERIF_NORMAL_WOFF2_BASE64),
    face("italic", INSTRUMENT_SERIF_ITALIC_WOFF2_BASE64),
  ].join("\n");
}
