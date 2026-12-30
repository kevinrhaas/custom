import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { arcLayout, assignArc } from "../src/arcLayout";
import { buildEdition, editions } from "../src/edition";
import { graph, interactionPairs, type Graph } from "../src/flowGraph";
import { arc, blank, edge, item, scene } from "../src/model";
import { pathLayout } from "../src/pathLayout";

function branches() {
  const s = blank();
  const a = s.arcs[0].id,
    b = arc("B", 1);
  s.arcs.push(b, arc("Empty", 2));
  s.items = [item("Characters", "Ava"), item("Characters", "Bo")];
  s.scenes = [..."abcde"].map((id) => ({
    ...scene(s),
    id,
    arc: id === "c" || id === "d" ? b.id : a,
    refs:
      id === "a" ? s.items.map((p) => p.id) : [s.items[id === "b" ? 1 : 0].id],
  }));
  s.edges = ["ab", "ac", "ad", "be", "ce", "de"].map(([u, v]) =>
    edge(u, v, s.scenes.find((c) => c.id === v)!.arc),
  );
  return s;
}

function noCollisions(g: Graph) {
  assert.equal(
    new Set(g.nodes.map((n) => [n.col, n.lane].join())).size,
    g.nodes.length,
  );
  assert.equal(Math.max(...g.nodes.map((n) => n.lane)) + 1, g.lanes);
}

test("parallel stories get separate rows, with extra space for simultaneous forks and saved card positions", () => {
  const s = branches();
  s.scenes[2].pathPosition = { x: -21, y: 345 };
  const before = structuredClone(s);
  const g = arcLayout(s, graph(s, {}, false), []);
  noCollisions(g);
  assert.equal(g.lanes, 3);
  assert.deepEqual(
    g.nodes.filter((n) => n.main).map((n) => n.lane),
    [0, 0, 0],
  );
  const c = g.byId.get("c")!;
  assert.equal(c.col, g.byId.get("d")!.col);
  assert.notEqual(c.lane, g.byId.get("d")!.lane);
  const layout = pathLayout(g, false, 2);
  assert.deepEqual(
    { x: layout.px(c), y: layout.py(c) },
    s.scenes[2].pathPosition,
  );
  assert.deepEqual(s, before);
  const main = arcLayout(s, graph(s, {}, true), []);
  assert.equal(main.lanes, 1);
  assert.equal(main.nodes[0].links.length, 3);
  assert.deepEqual(
    arcLayout(s, graph(s, { a: "d" }, true), []).nodes.map((n) => n.lane),
    [0, 1, 0],
  );
});

test("hiding an arc trims visible links and cast counts without renumbering scenes or losing choice targets", () => {
  const s = branches(),
    hidden = s.arcs[1].id;
  s.edges.find((e) => e.to === "b")!.arc = hidden;
  const partial = arcLayout(s, graph(s, {}, false), [hidden]);
  assert.deepEqual(
    partial.nodes.map((n) => n.number),
    [1, 2, 5],
  );
  assert.deepEqual(
    partial.links.map(({ a, b }) => a.c.id + b.c.id),
    ["be"],
  );
  assert.deepEqual(
    partial.nodes[0].links.map((c) => c.id),
    ["b", "c", "d"],
  );
  assert.equal(partial.byId.has("d"), false);
  assert.equal(partial.casts.has("c"), false);
  assert.equal(partial.person.get(s.items[0].id)?.count, 2);
  const side = arcLayout(s, graph(s, {}, false), [s.arcs[0].id]);
  noCollisions(side);
  assert.equal(side.lanes, 2);
  assert.equal(side.person.get(s.items[1].id)?.count, 0);
  assert.equal(interactionPairs(side).length, 0);
  assert.equal(side.route.length, 0);
  s.edges = [];
  const outline = arcLayout(s, graph(s, {}, false), [hidden]);
  assert.deepEqual(
    outline.links.map(({ a, b }) => a.c.id + b.c.id),
    ["ab"],
  );
  const empty = arcLayout(
    s,
    graph(s, {}, false),
    s.arcs.map((a) => a.id),
  );
  assert.equal(empty.nodes.length, 0);
  assert.equal(empty.lanes, 1);
});

test("more than six occupied arcs retain the compact branch layout", () => {
  const s = blank();
  for (let i = 1; i < 7; i++) s.arcs.push(arc("Arc " + i, i));
  s.scenes = s.arcs.map((a) => scene(s, undefined, a.id));
  const g = arcLayout(s, graph(s, {}, false), []);
  assert.equal(g.lanes, 1);
  assert.equal(arcLayout(s, graph(s, {}, false), [s.arcs[6].id]).lanes, 6);
});

test("all full editions keep each arc separate, branches together and appearance counts stable", () => {
  assert.equal(editions.size, 16);
  for (const [title, meta] of editions) {
    const s = buildEdition(
      title,
      JSON.parse(
        readFileSync("public/editions/" + meta.slug + ".json", "utf8"),
      ),
    );
    const g = arcLayout(s, graph(s, {}, false), []);
    noCollisions(g);
    const byLane = new Map<number, string>();
    for (const n of g.nodes) {
      assert.equal(byLane.get(n.lane) ?? n.c.arc, n.c.arc, title);
      byLane.set(n.lane, n.c.arc);
      const alt = n.c.alternative;
      if (alt && alt.step >= 0)
        assert.equal(g.byId.get(alt.root)?.lane, n.lane, title);
    }
    const published = arcLayout(
      s,
      graph(s, {}, false),
      s.arcs.filter((a) => a.name === "What if").map((a) => a.id),
    );
    assert.ok(
      published.nodes.every(
        ({ c }) => !c.alternative || c.alternative.step < 0,
      ),
      title,
    );
    assert.deepEqual(g.people, published.people, title);
  }
});

test("arc assignment reflows selected scenes, preserves overrides and does not reorder the script", () => {
  const s = branches(),
    target = s.arcs[1].id;
  for (const c of s.scenes) c.pathPosition = { x: 3, y: 5 };
  s.edges[3].arc = s.arcs[2].id;
  const order = s.scenes.map((c) => c.id);
  assignArc(s, ["b", "e"], target);
  assert.deepEqual(
    s.scenes.map((c) => c.id),
    order,
  );
  assert.equal(s.scenes[1].pathPosition, undefined);
  assert.equal(s.scenes[4].arc, target);
  assert.equal(s.edges[0].arc, target);
  assert.equal(s.edges[3].arc, s.arcs[2].id);
  assert.deepEqual(s.scenes[0].pathPosition, { x: 3, y: 5 });
});
