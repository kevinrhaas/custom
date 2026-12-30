import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, scene, example } from "../src/model";
import { readJSON, output } from "../src/files";
import { packs, subjects, symbolFor, searchSymbols } from "../src/motifs";
test("Scene symbols work on old, blank and customized stories", () => {
  const s = blank(),
    c = scene(s);
  s.scenes.push(c);
  assert.equal(symbolFor(s, c), "Scene");
  c.title = "The gate";
  assert.equal(symbolFor(s, c), "Gate");
  assert.ok(searchSymbols("checkpoint").includes("Gate"));
  c.symbol = "Journey";
  assert.equal(new Set(subjects).size, 83);
  for (const pack of packs) {
    s.iconPack = pack;
    const copy = readJSON(output(s, "json"));
    assert.equal(copy.iconPack, pack);
    assert.equal(symbolFor(copy, copy.scenes[0]), "Journey");
  }
  const previous = readJSON(output(example(), "json"));
  assert.equal(symbolFor(previous, previous.scenes[0]), "Signal");
  assert.throws(() => readJSON(JSON.stringify({ ...s, iconPack: "unknown" })));
});
