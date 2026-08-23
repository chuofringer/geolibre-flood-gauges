// Scope a vendor stylesheet under a prefix selector so its generic class
// names can't collide with the host app or another plugin (the registry
// injects `style` CSS globally — see opengeos/geolibre-plugins docs/develop.md).
// Upstream applied exactly this transform to our 0.4.1 bundle in review
// (geolibre-plugins commit e3d61f2); this keeps our builds from regressing it.
//
// Deliberately minimal: handles flat rule sets plus recursion into
// conditional group at-rules (@media/@supports/@layer). @keyframes and other
// at-rule bodies pass through untouched. It does not parse strings or
// comments containing braces — fine for the minified uPlot stylesheet this
// is applied to; revisit before pointing it at arbitrary CSS.
export function scopeCss(css: string, prefix: string): string {
  let out = "";
  let i = 0;
  while (i < css.length) {
    const brace = css.indexOf("{", i);
    if (brace === -1) {
      out += css.slice(i);
      break;
    }
    const selector = css.slice(i, brace);
    const end = findMatchingBrace(css, brace);
    const body = css.slice(brace + 1, end);
    const trimmed = selector.trim();
    if (trimmed.startsWith("@")) {
      out +=
        /^@(media|supports|layer)\b/.test(trimmed)
          ? `${selector}{${scopeCss(body, prefix)}}`
          : `${selector}{${body}}`;
    } else {
      const scoped = selector
        .split(",")
        .map((s) => `${prefix} ${s.trim()}`)
        .join(",");
      out += `${scoped}{${body}}`;
    }
    i = end + 1;
  }
  return out;
}

function findMatchingBrace(css: string, openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}" && --depth === 0) return i;
  }
  return css.length;
}
