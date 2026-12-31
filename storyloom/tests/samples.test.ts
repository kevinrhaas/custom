import { test } from "node:test";
import assert from "node:assert/strict";
import { samples, openSample } from "../src/samples";
import { library } from "../src/library";
import { editions } from "../src/edition";
import { games } from "../src/burnt/catalog";
import { example, settings, generate, type Story } from "../src/model";
import { output, readJSON } from "../src/files";
import { sceneTypes } from "../src/sceneTypes";
import { graph, exchanges } from "../src/flowGraph";

function audit(story: Story) {
  const s = readJSON(output(story, "json"));
  const g = graph(s, {}, false);
  const reached = new Set<string>(),
    endings = new Set<string>();
  function walk(id: string, seen = new Set<string>()): number {
    assert.ok(!seen.has(id), "loop in sample");
    const n = g.byId.get(id)!;
    reached.add(id);
    if (!n.links.length) {
      endings.add(id);
      return 1;
    }
    return n.links.reduce((a, c) => a + walk(c.id, new Set([...seen, id])), 0);
  }
  const routes = walk(s.scenes[0].id);
  assert.equal(reached.size, s.scenes.length);
  assert.ok(g.people.every((v) => v.count > 0));
  for (const n of g.nodes) {
    const c = n.c,
      cast = g.casts.get(c.id)!;
    assert.ok(
      sceneTypes.some(([k]) => c.sceneType === k),
      c.title,
    );
    assert.ok(c.summary.trim() && c.text.trim());
    assert.ok(cast.length >= 2);
    assert.ok(exchanges(c, cast).length >= 1, c.title);
    if (n.links.length > 1) {
      assert.deepEqual(
        new Set(c.choices?.map((v) => v.next)),
        new Set(n.links.map((v) => v.id)),
      );
      for (const d of c.choices!) {
        assert.ok(
          cast.some((p) => p.id === d.characterId),
          c.title,
        );
        assert.ok(d.outcome.trim() && d.label.trim());
      }
    }
  }
  return { routes, endings, g };
}
test("each template belongs to exactly one shelf", () => {
  const titles = [...samples.keys(), ...editions.keys(), ...games.keys()];
  assert.equal(new Set(titles).size, titles.length);
  assert.deepEqual(library.map((v) => v.title).sort(), titles.sort());
  assert.equal(samples.size, 24);
  assert.equal(games.size, 3);
});
for (const [title, source] of samples)
  test(title + " · scenes, cast, dialogue, paths, endings and export", () => {
    const s = openSample(title);
    const { routes, endings, g } = audit(s);
    assert.equal(routes, 4);
    assert.equal(endings.size, title === "Driving Miss Daisy" ? 1 : 2);
    assert.equal(g.people.length, source.cast.length);
    for (const [i, c] of s.scenes.entries()) {
      for (const kind of ["Characters", "Goals", "Objects", "Locations"])
        assert.ok(
          s.items.some((p) => p.kind === kind && c.refs.includes(p.id)),
        );
      assert.match(source.scenes[i].location, /^(INT|EXT)\. .+ - (DAY|NIGHT)$/);
      const parts = c.text.split("\n\n");
      assert.equal(parts.shift(), source.scenes[i].action);
      assert.ok(!/@\d/.test(c.text));
      assert.equal(exchanges(c, g.casts.get(c.id)!).length, parts.length - 1);
      assert.equal(c.refs.length, new Set(c.refs).size);
      for (const line of parts) {
        const [cue, text] = line.split("\n");
        assert.ok(text?.trim());
        assert.ok(g.casts.get(c.id)?.some((v) => v.name.toUpperCase() === cue));
      }
      for (const p of g.people)
        if (c.summary.includes(p.name))
          assert.ok(c.refs.includes(p.id), p.name + " in " + c.title);
    }
    assert.notEqual(s.scenes[0].id, openSample(title).scenes[0].id);
  });
test("welcome and crossover examples have assigned, playable decisions and dialogue", () => {
  audit(example());
  audit(generate({ ...settings, templates: [0, 1], keep: true }));
});
