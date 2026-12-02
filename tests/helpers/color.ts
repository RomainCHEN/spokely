/** Color math for the visual-grammar checks. No file access, so e2e can import it too. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Parses `#rgb`, `#rrggbb`, `white`, `black`, and the `rgb()`/`rgba()` strings a browser reports. */
export function parseColor(value: string): Rgb {
  const text = value.trim().toLowerCase();
  if (text === "white") return { r: 255, g: 255, b: 255 };
  if (text === "black") return { r: 0, g: 0, b: 0 };
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text);
  if (hex) {
    const digits = hex[1].length === 3 ? hex[1].split("").map((c) => c + c).join("") : hex[1];
    return {
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
    };
  }
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(text);
  if (rgb) return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]) };
  throw new Error(`Unsupported color "${value}"`);
}

function channel(value: number): number {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(color: Rgb): number {
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

/** WCAG 2.x contrast ratio. */
export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** `fg` at opacity `alpha` composited over `bg`. */
export function over(fg: Rgb, bg: Rgb, alpha: number): Rgb {
  const mixed = (f: number, b: number) => Math.round(f * alpha + b * (1 - alpha));
  return { r: mixed(fg.r, bg.r), g: mixed(fg.g, bg.g), b: mixed(fg.b, bg.b) };
}

/** Gray level (0 to 255) a greyscale printer would use. */
export function grey(color: Rgb): number {
  return 0.299 * color.r + 0.587 * color.g + 0.114 * color.b;
}
