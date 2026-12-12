/**
 * `@font-face` CSS for the exported score, with the site's fonts inlined as
 * data URLs: Instrument Serif for the title and the italic note, Geist for the
 * words and Geist Mono for the small print. The font data sits in its own
 * modules and is pulled in with dynamic imports, so it is a separate chunk that
 * the studio's first load never downloads; it is fetched only when the user
 * exports.
 *
 * Instrument Serif: Copyright 2022 The Instrument Serif Project Authors.
 * Geist and Geist Mono: Copyright 2024 The Geist Project Authors.
 * All three are licensed under the SIL Open Font License 1.1
 * (https://openfontlicense.org); the notices travel with the font modules.
 */
export async function loadExportFontCss(): Promise<string> {
  const [serif, geist] = await Promise.all([
    import("./font-instrument-serif"),
    import("./font-geist"),
  ]);
  const face = (family: string, style: string, weight: string, base64: string) =>
    `@font-face { font-family: '${family}'; font-style: ${style}; font-weight: ${weight}; font-display: block; src: url(data:font/woff2;base64,${base64}) format('woff2'); }`;
  return [
    face("Instrument Serif", "normal", "400", serif.INSTRUMENT_SERIF_NORMAL_WOFF2_BASE64),
    face("Instrument Serif", "italic", "400", serif.INSTRUMENT_SERIF_ITALIC_WOFF2_BASE64),
    face("Geist", "normal", "100 900", geist.GEIST_WOFF2_BASE64),
    face("Geist Mono", "normal", "100 900", geist.GEIST_MONO_WOFF2_BASE64),
  ].join("\n");
}
