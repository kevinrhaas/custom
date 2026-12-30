import { test } from "node:test";
import assert from "node:assert/strict";
import {
  example,
  generate,
  settings,
  totals,
  parseCast,
  arrange,
  removeScenes,
} from "../src/model";
import { fork, trace } from "../src/decisions";
import { library, structures } from "../src/library";
import { output, readJSON, importText } from "../src/files";
test("all templates and every structure produce editable JSON with valid links", () => {
  for (const [i] of library.entries())
    for (const structure of Object.keys(
      structures,
    ) as (keyof typeof structures)[]) {
      const s = generate({
        ...settings,
        structure,
        templates: [i],
        keep: true,
      });
      assert.equal(
        readJSON(output(s, "json")).scenes.length,
        structures[structure].length,
      );
      assert.ok(s.items.find((p) => p.name === library[i].roles[0]));
    }
});
test("resolve decisions without mutating original", () => {
  const s = example(),
    first = s.scenes[0],
    c = first.choices![0],
    original = JSON.stringify(s);
  const low = trace(s, first.id, c.next, 5),
    high = trace(s, first.id, c.next, 100);
  assert.ok(high.affected.size > low.affected.size);
  const d = fork(s, first.id, c, 100);
  assert.equal(d.scenes.length, 5);
  assert.ok(d.scenes.some((c) => c.title === "A New Dawn"));
  assert.ok(!d.scenes.some((c) => c.title === "Buried Truth"));
  assert.equal(JSON.stringify(s), original);
  assert.ok(d.id !== s.id);
});
test("large game, cast, organization and deletion", () => {
  const s = generate({
    ...settings,
    chapters: 50,
    extra: 76,
    format: "Game",
    target: 2880,
  });
  assert.equal(s.scenes.length, 400);
  assert.equal(s.items.filter((v) => v.kind === "Characters").length, 80);
  assert.ok(Math.abs(totals(s).plan - 2880) < 0.001);
  arrange(s);
  assert.equal(new Set(s.scenes.map((v) => v.x + "," + v.y)).size, 400);
  removeScenes(s, new Set(s.scenes.slice(50, 100).map((x) => x.id)));
  assert.equal(readJSON(output(s, "json")).scenes.length, 350);
});
test("text and Fountain round trips, invalid data rejected", () => {
  const s = example();
  for (const f of ["txt", "fountain"]) {
    const t = importText(output(s, f), s.title + "." + f);
    assert.deepEqual(
      t.scenes.map((v) => v.text),
      s.scenes.map((v) => v.text),
    );
    assert.deepEqual(
      t.scenes.map((v) => v.title),
      s.scenes.map((v) => v.title),
    );
  }
  s.edges[0].from = "invalid";
  assert.throws(() => readJSON(output(s, "json")));
});
test("prompt parsing and blend", () => {
  assert.deepEqual(parseCast("Mara and Ben must rescue Captain Jack."), [
    "Mara",
    "Ben",
    "Captain Jack",
  ]);
  const s = generate({ ...settings, templates: [0, 1], keep: true });
  assert.equal(s.arcs.length, 2);
  assert.ok(s.scenes.some((c) => c.summary.includes("Daisy")));
});
test("location slugs are preserved in route screenplay exports", () => {
  const s = example();
  const c = s.scenes[0];
  const place = s.items.find(
    (p) => p.kind === "Locations" && c.refs.includes(p.id),
  )!;
  place.name = "EXT. FOOTHILLS - SUNSET";
  assert.match(output(s, "fountain"), /^EXT\. FOOTHILLS - SUNSET$/m);
});
test("word and time counts follow changes to text and format", () => {
  const s = example();
  const c = s.scenes[0];
  s.format = "Novel";
  c.text = "MIRA\nThe last signal.";
  assert.equal(totals(s, [c]).draft, 4);
  s.format = "TV episode";
  assert.equal(totals(s, [c]).draft, 3 / 140);
  c.text = "ELIAS\nI hear it too.";
  assert.equal(totals(s, [c]).draft, 4 / 140);
  assert.equal(totals(s, [c]).count, 5);
  assert.equal(totals(s, [{ ...c, text: "" }]).count, 0);
});
