import { test } from "node:test";
import assert from "node:assert/strict";
import { games } from "../src/burnt/catalog";
import { openGame } from "../src/burnt/open";
import { readJSON, output, importText, heading } from "../src/files";
import { dialogueTurns, graph } from "../src/flowGraph";
import { sceneTypes } from "../src/sceneTypes";
import { symbolFor, subjects } from "../src/motifs";
import { totals } from "../src/model";

const maps = new Set([
  "1812",
  "1835",
  "1871",
  "1893",
  "1893_downtown",
  "1904",
  "1933",
]);

for (const [title, script] of games) {
  test(title + " · every playable route visits all seven maps", (t) => {
    const original = openGame(title);
    const s = readJSON(output(original, "json"));
    assert.equal(s.format, "Game");
    assert.equal(s.structure, "Branching quest");
    assert.equal(s.sample, undefined);
    assert.equal(totals(s).over, false);
    const g = graph(s, {}, false);
    const keys = new Map(script.scenes.map((b, i) => [b.id, s.scenes[i].id]));
    assert.equal(keys.size, script.scenes.length);
    assert.deepEqual(
      s.scenes.map((c) => c.title),
      script.scenes.map((b) => b.title),
    );
    assert.ok(g.people.every((p) => p.count > 0));
    const map = new Map<string, string>();
    for (const [i, c] of s.scenes.entries()) {
      const b = script.scenes[i];
      const refs = s.items.filter((p) => c.refs.includes(p.id));
      const people = g.casts.get(c.id)!;
      assert.deepEqual(
        refs.filter((p) => p.kind === "Locations").map((p) => p.notes),
        ["Chicago 4D map · " + b.year],
      );
      assert.deepEqual(
        refs.filter((p) => p.kind === "Goals").map((p) => p.name),
        [b.goal],
      );
      assert.equal(refs.length, b.cast.length + b.objects.length + 2, c.title);
      assert.ok(c.play > 0 && c.text && c.summary && b.lines.length, c.title);
      assert.ok(
        sceneTypes.some(([kind]) => kind === c.sceneType),
        c.title,
      );
      assert.ok(subjects.includes(b.symbol), c.title);
      assert.equal(symbolFor(s, c), b.symbol);
      const place = refs.find((p) => p.kind === "Locations")!;
      assert.equal(place.gameMap, b.year);
      assert.equal(heading(s, c), place.name.toUpperCase());
      assert.ok(c.journey?.length);
      assert.ok(
        c.journey?.every(
          (j) => people.some((p) => p.id === j.person) && j.goal && j.shift,
        ),
        c.title,
      );
      assert.deepEqual(
        dialogueTurns(c, people).map((turn) => [turn?.p.name, turn?.text]),
        b.lines.map(([who, line]) => [script.cast[who][0], line]),
        c.title,
      );
      map.set(c.id, b.year);
      const dest = g.byId.get(c.id)!.links.map((node) => node.id);
      if (b.choices) {
        assert.ok(b.choices.length >= 2 && b.next === undefined);
        assert.deepEqual(
          dest,
          b.choices.map((choice) => keys.get(choice[3])),
        );
        assert.deepEqual(
          dest,
          c.choices?.map((choice) => choice.next),
        );
        for (const d of c.choices!)
          assert.ok(
            d.outcome && d.label && people.some((p) => p.id === d.characterId),
            c.title,
          );
      } else {
        assert.deepEqual(
          dest,
          b.next === null
            ? []
            : [b.next ? keys.get(b.next) : s.scenes[i + 1]?.id],
          c.title,
        );
      }
    }
    const seen = new Set<string>(),
      endings = new Set<string>(),
      lengths: number[] = [];
    function walk(id: string, route: string[]) {
      assert.ok(!route.includes(id), "cycle at " + g.byId.get(id)!.c.title);
      seen.add(id);
      const path = [...route, id];
      const node = g.byId.get(id)!;
      if (!node.links.length) {
        endings.add(id);
        assert.deepEqual(
          new Set(path.map((key) => map.get(key))),
          maps,
          node.c.title,
        );
        lengths.push(
          totals(
            s,
            path.map((key) => g.byId.get(key)!.c),
          ).plan,
        );
      } else for (const dest of node.links) walk(dest.id, path);
    }
    walk(s.scenes[0].id, []);
    assert.equal(seen.size, s.scenes.length);
    assert.ok(endings.size >= 3);
    assert.ok(s.scenes.filter((c) => c.choices?.length).length >= 5);
    const next = openGame(title);
    assert.notEqual(next.id, original.id);
    assert.ok(next.scenes.every((c) => !seen.has(c.id)));
    const exported = importText(output(s, "fountain"), title);
    assert.deepEqual(
      exported.scenes.map((c) => c.title),
      s.scenes.map((c) => c.title),
    );
    t.diagnostic(
      [
        s.scenes.length + " scenes",
        g.people.length + " characters",
        s.scenes.filter((c) => c.choices?.length).length + " decisions",
        lengths.length + " routes",
        endings.size + " endings",
        Math.round(Math.min(...lengths)) +
          "–" +
          Math.round(Math.max(...lengths)) +
          " min",
      ].join(" · "),
    );
  });
}
