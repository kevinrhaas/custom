import assert from "node:assert/strict";
import test from "node:test";
import { blank, scene, edge, item, example } from "../src/model";
import {
  graph,
  interactionPairs,
  continuity,
  viaScene,
  exchanges,
} from "../src/flowGraph";

function fork() {
  const s = blank();
  s.items = [
    item("Characters", "Mai Lee"),
    item("Characters", "Sam Lee"),
    item("Locations", "Hill"),
  ];
  const [mai, sam, hill] = s.items;
  s.scenes = [..."abcdef"].map((id) => ({
    ...scene(s),
    id,
    refs: ["a", "d"].includes(id)
      ? [mai.id, sam.id, hill.id, mai.id]
      : [sam.id],
  }));
  s.edges = ["ab", "ac", "bd", "cf", "fd", "ae"].map(([a, b]) =>
    edge(a, b, s.arcs[0].id),
  );
  return { s, mai, sam };
}

test("main route and nested forks align before a merge, without changing the canvas", () => {
  const { s, mai } = fork(),
    original = structuredClone(s);
  const g = graph(s, {}, false);
  assert.deepEqual(
    g.route.map((c) => c.id),
    ["a", "b", "d"],
  );
  assert.equal(g.byId.get("d")!.col, 3);
  assert.equal(new Set(g.nodes.map((n) => [n.col, n.lane].join())).size, 6);
  assert.ok(g.nodes.filter((n) => n.main).every((n) => n.lane === 0));
  const alt = graph(s, viaScene(g, "f")!, true);
  assert.deepEqual(
    alt.nodes.map((n) => n.c.id),
    ["a", "c", "f", "d"],
  );
  assert.equal(alt.person.get(mai.id)!.color, g.person.get(mai.id)!.color);
  assert.equal(alt.lanes, 1);
  assert.deepEqual(s, original);
});
test("offstage connections only bridge actual appearances, and counts use distinct people", () => {
  const { s, mai } = fork();
  const g = graph(s, {}, false);
  assert.deepEqual([...continuity(g, mai.id)].sort(), [
    "a",
    "b",
    "c",
    "d",
    "f",
  ]);
  assert.equal(g.person.get(mai.id)!.count, 2);
  assert.deepEqual(
    interactionPairs(g).map((p) => p.count),
    [2],
  );
  assert.equal(interactionPairs(graph(s, { a: "e" }, true))[0].count, 1);
});
test("ambiguous speakers and unassigned voices do not create exchanges", () => {
  const { s } = fork();
  const cast = graph(s, {}, false).casts.get("a")!;
  const c = s.scenes[0];
  c.text =
    "MAI (V.O.)\nWait.\n\nSAM LEE\nWhy?\n\nLEE\nHey!\n\nMAI\nGo.\n\nSTRANGER\nWho?\n\nSAM\nRun.";
  assert.deepEqual(
    exchanges(c, cast).map((e) => [e.turn.text, e.reply.text]),
    [["Wait.", "Why?"]],
  );
});
test("an unlinked outline stays in order and cycles stop at the first repeated scene", () => {
  const { s } = fork();
  s.edges = [];
  const outline = graph(s, {}, false);
  assert.ok(outline.outline);
  assert.equal(outline.links.length, 5);
  assert.equal(s.edges.length, 0);
  s.edges = [edge("a", "b", ""), edge("b", "a", "")];
  const cyclic = graph(s, {}, false);
  assert.equal(cyclic.route.length, 2);
  assert.equal(cyclic.links.filter((l) => l.back).length, 1);
  assert.equal(viaScene(cyclic, "d"), undefined);
  assert.equal(graph(blank(), {}, false).nodes.length, 0);
});
test("default example keeps the same names on both sides of the split", () => {
  const g = graph(example(), {}, false);
  assert.equal(g.nodes.length, 7);
  assert.equal(g.lanes, 3);
  assert.equal(g.route.length, 4);
  assert.equal(interactionPairs(g)[0].count, 3);
});
