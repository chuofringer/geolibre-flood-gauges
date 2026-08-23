import { describe, it, expect } from "vitest";
import { scopeCss } from "../scripts/scopeCss";

const PREFIX = ".fg-hydrograph";

describe("scopeCss", () => {
  it("prefixes a simple rule", () => {
    expect(scopeCss(".uplot{line-height:1.5}", PREFIX)).toBe(".fg-hydrograph .uplot{line-height:1.5}");
  });

  it("prefixes every selector in a comma-separated group", () => {
    expect(scopeCss(".uplot,.uplot *,.uplot :before{box-sizing:border-box}", PREFIX)).toBe(
      ".fg-hydrograph .uplot,.fg-hydrograph .uplot *,.fg-hydrograph .uplot :before{box-sizing:border-box}",
    );
  });

  it("prefixes descendant and element selectors", () => {
    expect(scopeCss(".uplot canvas{display:block}", PREFIX)).toBe(".fg-hydrograph .uplot canvas{display:block}");
  });

  it("recurses into @media but prefixes only selectors", () => {
    expect(scopeCss("@media (min-width:600px){.u-legend{font-size:14px}}", PREFIX)).toBe(
      "@media (min-width:600px){.fg-hydrograph .u-legend{font-size:14px}}",
    );
  });

  it("leaves @keyframes bodies untouched", () => {
    const css = "@keyframes spin{to{transform:rotate(360deg)}}";
    expect(scopeCss(css, PREFIX)).toBe(css);
  });

  it("handles consecutive rules", () => {
    expect(scopeCss(".u-axis{position:absolute}.u-select{pointer-events:none}", PREFIX)).toBe(
      ".fg-hydrograph .u-axis{position:absolute}.fg-hydrograph .u-select{pointer-events:none}",
    );
  });

  it("scopes the real uPlot stylesheet with no unprefixed selectors left", async () => {
    const { readFile } = await import("node:fs/promises");
    const css = await readFile("node_modules/uplot/dist/uPlot.min.css", "utf8");
    const scoped = scopeCss(css, PREFIX);
    // Every top-level selector mentioning a uPlot class must start with the prefix.
    for (const match of scoped.matchAll(/(?:^|\})([^{}]+)\{/g)) {
      for (const part of match[1].split(",")) {
        const selector = part.trim();
        if (selector.startsWith("@") || !/\.(uplot|u-)/.test(selector)) continue;
        expect(selector.startsWith(PREFIX)).toBe(true);
      }
    }
    // Declarations are untouched: same braces, same declaration content.
    expect(scoped.match(/\{/g)?.length).toBe(css.match(/\{/g)?.length);
  });
});
