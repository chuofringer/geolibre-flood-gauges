#!/usr/bin/env node
// Stage a release into a local checkout of the marketplace repo
// (opengeos/geolibre-plugins or a fork of it):
//
//   npm run build:geolibre
//   node scripts/sync-marketplace.mjs ../geolibre-plugins
//
// Copies the built bundle into plugins/geolibre-flood-gauges/, rewrites the
// manifest to the marketplace's flat layout (entry "index.js" next to
// plugin.json, not "dist/index.js"), and updates our plugin-registry.json
// entry in place — registry-only fields (author, homepage, categories,
// minGeoLibreVersion) are preserved from the existing entry.
//
// After this, run the marketplace repo's own `npm run minify` there (its CI
// requires whitespace-minified bundles and cannot push to forks), commit, and
// open the PR against opengeos/geolibre-plugins.
import { copyFile, mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const bundleDir = join(rootDir, "geolibre-plugin");

const marketplaceDir = process.argv[2];
if (!marketplaceDir) {
  console.error("usage: node scripts/sync-marketplace.mjs <path-to-geolibre-plugins-checkout>");
  process.exit(1);
}

const registryPath = join(marketplaceDir, "plugin-registry.json");
try {
  await stat(registryPath);
} catch {
  console.error(`sync-marketplace: ${registryPath} not found — is "${marketplaceDir}" a geolibre-plugins checkout?`);
  process.exit(1);
}

const manifest = JSON.parse(await readFile(join(bundleDir, "plugin.json"), "utf8"));
const entrySrc = join(bundleDir, manifest.entry);
const styleSrc = join(bundleDir, manifest.style);
try {
  await stat(entrySrc);
} catch {
  console.error('sync-marketplace: bundle missing — run "npm run build:geolibre" first');
  process.exit(1);
}

const pluginDir = join(marketplaceDir, "plugins", manifest.id);
await mkdir(pluginDir, { recursive: true });
await copyFile(entrySrc, join(pluginDir, "index.js"));
await copyFile(styleSrc, join(pluginDir, "style.css"));
const flatManifest = { ...manifest, entry: "index.js", style: "style.css" };
await writeFile(join(pluginDir, "plugin.json"), JSON.stringify(flatManifest, null, 2) + "\n");

const registry = JSON.parse(await readFile(registryPath, "utf8"));
const existing = registry.plugins.find((p) => p.id === manifest.id);
const entry = {
  // Registry-only fields survive from the published entry; ours win for the
  // fields the manifest owns.
  ...(existing ?? {
    author: "chuofringer (flood.live)",
    homepage: "https://github.com/chuofringer/geolibre-flood-gauges",
    categories: ["Hydrology", "Data"],
    minGeoLibreVersion: "2.0.0",
  }),
  id: manifest.id,
  name: manifest.name,
  version: manifest.version,
  description: manifest.description,
  manifestUrl: `plugins/${manifest.id}/plugin.json`,
};
if (existing) {
  registry.plugins[registry.plugins.indexOf(existing)] = entry;
} else {
  registry.plugins.push(entry);
}
await writeFile(registryPath, JSON.stringify(registry, null, 2) + "\n");

console.log(
  `sync-marketplace: staged ${manifest.id}@${manifest.version} into ${pluginDir} and updated plugin-registry.json` +
    ` (was ${existing ? existing.version : "absent"})`,
);
console.log("next: run `npm run minify` in the marketplace checkout, commit, and open the PR upstream.");
