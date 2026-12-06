/**
 * The dark theme's contrast (2026-12-06, s5-ui-dark-theme). Reads the colour
 * tokens straight from globals.css, so changing one that drops below WCAG AA
 * fails here rather than in a screenshot nobody measures.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "globals.css"), "utf8");

/** The value of a token in the main @theme block (the app's own values). */
function token(name: string, source = css.slice(css.indexOf("@theme"), css.indexOf("@utility"))): string {
  const match = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(source);
  if (!match) throw new Error(`No --color-${name} in globals.css`);
  return match[1];
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("dark theme tokens", () => {
  const backgrounds = ["paper", "surface"];

  it.each(["ink", "ink-2", "signal", "seat", "danger-text"])("%s text is AA (4.5:1) on paper and surface", (fg) => {
    for (const bg of backgrounds) {
      expect(contrast(token(fg), token(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("control borders are 3:1 on paper and surface", () => {
    for (const bg of backgrounds) {
      expect(contrast(token("field"), token(bg)), `field on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("text on a brand fill is AA, at rest and on hover", () => {
    expect(contrast(token("on-brand"), token("brand"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("on-brand"), token("brand-hover"))).toBeGreaterThanOrEqual(4.5);
  });

  it("is actually dark, so light text is not drawn on a light page", () => {
    expect(luminance(token("paper"))).toBeLessThan(0.05);
    expect(luminance(token("surface"))).toBeLessThan(0.05);
  });

  it("puts light values back for the map popup inside Google's white InfoWindow", () => {
    const light = css.slice(css.indexOf("@utility theme-light"));
    for (const fg of ["ink", "ink-2", "signal", "danger-text"]) {
      expect(contrast(token(fg, light), "#ffffff"), `${fg} in .theme-light`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
