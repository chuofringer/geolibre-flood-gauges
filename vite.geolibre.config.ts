import { defineConfig, type Plugin } from "vite";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { scopeCss } from "./scripts/scopeCss.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));

// The registry injects `style` CSS globally, so the vendored uPlot stylesheet
// must not ship unprefixed generic selectors (.uplot, .u-legend, ...). Every
// element uPlot creates lives inside the div.fg-hydrograph container it is
// constructed with, so a descendant prefix is safe.
const HYDROGRAPH_SCOPE = ".fg-hydrograph";
function scopeUplotCss(): Plugin {
  return {
    name: "scope-uplot-css",
    enforce: "pre",
    transform(code, id) {
      if (!id.replace(/\\/g, "/").includes("/uplot/dist/uPlot.min.css")) return null;
      return { code: scopeCss(code, HYDROGRAPH_SCOPE), map: null };
    },
  };
}

// Adapted from geolibre-plugin-template's vite.geolibre.config.ts: a single
// self-contained ESM bundle, no external deps (uPlot bundles in).
export default defineConfig({
  plugins: [scopeUplotCss()],
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
    },
  },
  build: {
    lib: {
      entry: resolve(__dirname, "src/geolibre.ts"),
      formats: ["es"],
      fileName: () => "index.js",
    },
    outDir: "geolibre-plugin/dist",
    emptyOutDir: true,
    rollupOptions: {
      external: [],
      output: {
        // Keep the bundle a single file: the lazy uPlot import (see
        // src/panel/hydrograph.ts) is inlined but still executes on demand.
        inlineDynamicImports: true,
        assetFileNames: () => "style.css",
      },
    },
    cssCodeSplit: false,
    sourcemap: false,
    minify: true,
  },
});
