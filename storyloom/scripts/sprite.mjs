import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const subjects = require("../src/motifs.json");
const packs = ["lucide", "ph", "mdi", "fluent-emoji-flat", "pixelarticons"];
// Compile only the curated glyphs. All symbols are local and available before React mounts.
export function sceneSprite() {
  const symbols = [];
  for (const [i, key] of packs.entries()) {
    const set = require("@iconify-json/" + key).icons;
    for (const row of subjects) {
      const name = row[i + 1] + (key === "ph" ? "-duotone" : "");
      const glyph = set.icons[name];
      if (
        !glyph?.body ||
        /(?:href|style=|url\(|id=|on\w+=|script)/i.test(glyph.body) ||
        /<(?!\/?(?:path|rect|ellipse|g|circle)\b)/i.test(glyph.body)
      )
        throw Error("Invalid scene icon " + key + " / " + name);
      symbols.push(
        '<symbol id="motif-' +
          key +
          "-" +
          row[0] +
          '" viewBox="0 0 ' +
          (glyph.width ?? set.width) +
          " " +
          (glyph.height ?? set.height) +
          '">' +
          glyph.body +
          "</symbol>",
      );
    }
  }
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="0" height="0" style="position:absolute;overflow:hidden"><defs>' +
    symbols.join("") +
    "</defs></svg>"
  );
}
