import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { blank, example } from "../src/model";
import {
  hasLegacyLayout,
  migrateLayout,
  organizeFlow,
} from "../src/legacyLayout";
import { output, readJSON } from "../src/files";
import { openSample, samples } from "../src/samples";
import { buildEdition, editions } from "../src/edition";
import { putBlanks } from "../src/drafting";
import { insert } from "../src/flowEdit";

test("old default layouts, including editions and samples, keep automatic Paths", () => {
  const unmarked = (s: ReturnType<typeof blank>) => {
    assert.equal(s.flowLayoutReady, true);
    delete s.flowLayoutReady;
    assert.equal(hasLegacyLayout(s), false, s.title);
    const current = migrateLayout(s);
    assert.equal(current.flowLayoutReady, true, s.title);
    assert.ok(
      current.scenes.every((c) => !c.pathPosition),
      s.title,
    );
  };
  unmarked(example());
  for (const title of samples.keys()) unmarked(openSample(title));
  for (const [title, meta] of editions) {
    const data = JSON.parse(
      readFileSync("public/editions/" + meta.slug + ".json", "utf8"),
    );
    unmarked(buildEdition(title, data));
  }
  const s = blank();
  putBlanks(s, 14, "", s.arcs[0].id, true, "Mara", "");
  insert(s, s.scenes[0].id, s.scenes[1].id, "Interlude", true);
  unmarked(s);
});

test("one-time migration restores manual spacing and leaves the legacy XYZ intact", () => {
  const old = example();
  delete old.flowLayoutReady;
  old.scenes[1].x = -16.75;
  old.scenes[1].y = 333;
  old.scenes[1].z = 75;
  const original = structuredClone(old);
  assert.equal(hasLegacyLayout(old), true);
  const current = migrateLayout(old);
  assert.deepEqual(old, original);
  assert.equal(migrateLayout(current), current);
  assert.deepEqual(readJSON(output(old, "json")).scenes, current.scenes);
  const restored = current.scenes.map(({ pathPosition }) => pathPosition);
  assert.ok(restored.every(Boolean));
  assert.equal(
    restored[1]!.x - restored[0]!.x,
    old.scenes[1].x - old.scenes[0].x,
  );
  assert.deepEqual(
    current.scenes.map(({ pathPosition: _, ...c }) => c),
    original.scenes,
  );
  organizeFlow(current, "auto");
  const saved = readJSON(output(current, "json"));
  assert.ok(saved.scenes.every((c) => !c.pathPosition));
  organizeFlow(saved, "freeform");
  assert.deepEqual(
    saved.scenes.map((c) => c.pathPosition),
    restored,
  );
});

test("existing Paths placements win until explicit restore and organization preserves the script", () => {
  const old = example();
  delete old.flowLayoutReady;
  old.scenes[0].x = -400;
  old.scenes[1].pathPosition = { x: 777, y: 100 };
  old.scenes.reverse();
  const current = readJSON(output(old, "json"));
  assert.deepEqual(current.scenes, old.scenes);
  const pins = () => current.scenes.map((c) => c.pathPosition!);
  organizeFlow(current, "freeform");
  const legacy = pins();
  assert.ok(legacy.at(-1)!.x < 0);
  organizeFlow(current, "sections");
  assert.notDeepEqual(pins(), legacy);
  const columns = current.acts.map((a) =>
    current.scenes.filter((c) => c.act === a.id).map((c) => c.pathPosition!.x),
  );
  for (let i = 1; i < columns.length; i++)
    assert.ok(Math.max(...columns[i - 1]) < Math.min(...columns[i]));
  organizeFlow(current, "arcs");
  for (const a of current.arcs)
    assert.equal(
      new Set(
        current.scenes
          .filter((c) => c.arc === a.id)
          .map((c) => c.pathPosition!.y),
      ).size,
      1,
    );
  assert.equal(new Set(pins().map((p) => p.y)).size, current.arcs.length);
  organizeFlow(current, "freeform");
  assert.deepEqual(pins(), legacy);
  organizeFlow(current, "auto");
  const original = structuredClone(old.scenes);
  for (const c of original) delete c.pathPosition;
  assert.deepEqual(current.scenes, original);
  assert.deepEqual(current.edges, old.edges);
});
