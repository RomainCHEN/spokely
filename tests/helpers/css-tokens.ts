import fs from "node:fs";
import path from "node:path";
import postcss, { type AtRule, type Container, type Rule } from "postcss";
import { parseColor, type Rgb } from "./color";

/**
 * Reads the score's visual tokens straight from `src/app/globals.css`, so the
 * stylesheet stays the single source of truth for the visual-grammar tests.
 *
 * Three scenes exist: the light studio page, the dark rehearsal stage
 * (`.teleprompter`), and print.
 */
export type Theme = "light" | "dark" | "print";

const CSS_PATH = path.resolve(import.meta.dirname, "../../src/app/globals.css");
const ROOT = postcss.parse(fs.readFileSync(CSS_PATH, "utf8"));

type Scene = "screen" | "print";

function sceneOf(node: Container | undefined): Scene | null {
  for (let parent = node; parent && parent.type !== "root"; parent = parent.parent as Container | undefined) {
    if (parent.type === "atrule") {
      const at = parent as AtRule;
      if (at.name === "media") return at.params.trim() === "print" ? "print" : null;
      if (at.name === "layer" || at.name === "theme") continue;
      return null;
    }
  }
  return "screen";
}

interface Decl {
  prop: string;
  value: string;
  important: boolean;
}

/** Declarations of every rule whose selector list contains `selector` exactly. */
function declsFor(selector: string, scene: Scene): Decl[] {
  const out: Decl[] = [];
  ROOT.walkRules((rule: Rule) => {
    if (sceneOf(rule.parent as Container) !== scene) return;
    const selectors = rule.selectors.map((s) => s.replace(/\s+/g, " ").trim());
    if (!selectors.includes(selector)) return;
    rule.walkDecls((decl) => {
      if (decl.parent === rule) out.push({ prop: decl.prop, value: decl.value, important: decl.important === true });
    });
  });
  return out;
}

function themeColors(): Map<string, string> {
  const colors = new Map<string, string>();
  ROOT.walkAtRules("theme", (at) => {
    at.walkDecls((decl) => {
      if (decl.prop.startsWith("--")) colors.set(decl.prop, decl.value);
    });
  });
  return colors;
}

/** Declarations of `selector` that apply in `theme`, later and `!important` winning. */
export function styleOf(selector: string, theme: Theme): Map<string, string> {
  const layers: Decl[] = declsFor(selector, "screen");
  if (theme === "dark") layers.push(...declsFor(`.teleprompter ${selector}`, "screen"));
  if (theme === "print") layers.push(...declsFor(selector, "print"));
  const result = new Map<string, string>();
  const important = new Set<string>();
  for (const decl of layers) {
    if (important.has(decl.prop) && !decl.important) continue;
    result.set(decl.prop, decl.value);
    if (decl.important) important.add(decl.prop);
  }
  return result;
}

function variables(theme: Theme): Map<string, string> {
  const vars = themeColors();
  for (const [prop, value] of styleOf(".score", theme)) {
    if (prop.startsWith("--")) vars.set(prop, value);
  }
  return vars;
}

function resolve(value: string, vars: Map<string, string>): string {
  let current = value.replace(/\s*!important\s*$/, "").trim();
  for (let depth = 0; depth < 8 && current.includes("var("); depth += 1) {
    current = current.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/g, (_all, name: string, fallback?: string) => {
      const found = vars.get(name);
      if (found !== undefined) return found;
      if (fallback !== undefined) return fallback.trim();
      throw new Error(`Unresolved CSS variable ${name} in "${value}"`);
    });
  }
  return current.trim();
}

/** A property of `selector` in `theme`, with every `var()` resolved. */
export function resolved(selector: string, prop: string, theme: Theme): string {
  const value = styleOf(selector, theme).get(prop);
  if (value === undefined) throw new Error(`${selector} sets no ${prop} in ${theme}`);
  return resolve(value, variables(theme));
}

export function variable(name: string, theme: Theme): string {
  const value = variables(theme).get(name);
  if (value === undefined) throw new Error(`${name} is not defined in ${theme}`);
  return resolve(value, variables(theme));
}

/** The surface the score is read on, per scene. */
export function papers(theme: Theme): Record<string, Rgb> {
  if (theme === "light") {
    return {
      "paper-raise": parseColor(variable("--color-paper-raise", theme)),
      paper: parseColor(variable("--color-paper", theme)),
    };
  }
  if (theme === "dark") {
    return { stage: parseColor(resolved(".teleprompter", "background", theme)) };
  }
  return { sheet: parseColor(resolved(".print-sheet", "background", theme)) };
}

/** Color of a tone contour (`data-tone`) in `theme`. */
export function contourColor(tone: string, theme: Theme): Rgb {
  return parseColor(resolved(`.score-contour[data-tone="${tone}"]`, "color", theme));
}

/** Parses a CSS length in em (`0.86em`) or a bare number (font-weight). */
export function emOrNumber(value: string): number {
  const match = /^(-?\d*\.?\d+)(em)?$/.exec(value.trim());
  if (!match) throw new Error(`Not an em or number: "${value}"`);
  return Number(match[1]);
}
