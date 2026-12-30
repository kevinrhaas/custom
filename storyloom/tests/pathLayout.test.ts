import { test } from "node:test";
import assert from "node:assert/strict";
import { example } from "../src/model";
import { graph } from "../src/flowGraph";
import { connection, pathLayout } from "../src/pathLayout";

test("drag preview and Compact use the same story coordinates as a saved move", () => {
  const s = example(),
    g = graph(s, {}, false),
    node = g.nodes[1];
  const point = { id: node.c.id, x: -100, y: -85 };
  const initial = pathLayout(g, false, 3);
  const preview = pathLayout(g, false, 3, point);
  assert.equal(
    preview.nearest(preview.x(node) + 97, preview.y(node) + 56),
    node,
  );
  assert.ok(preview.worldW > initial.worldW && preview.worldH > initial.worldH);
  assert.equal(node.c.pathPosition, undefined);
  node.c.pathPosition = preview.saved(point);
  for (const compact of [true, false]) {
    const view = pathLayout(g, compact, 3);
    const pos = view.saved({ x: view.px(node), y: view.py(node) });
    assert.ok(
      Math.abs(pos.x - point.x) < 0.001 && Math.abs(pos.y - point.y) < 0.001,
    );
    for (const v of g.nodes) {
      assert.ok(view.x(v) >= 0 && view.x(v) + view.width <= view.worldW);
      assert.ok(view.y(v) >= 0 && view.y(v) + view.first <= view.worldH);
    }
  }
});
test("moving a destination past another card routes the cast and decision together", () => {
  const s = example(),
    g = graph(s, {}, false),
    { a, b } = g.links[0];
  const view = pathLayout(g, false, 3, { id: b.c.id, x: 1400, y: 29 });
  const { path } = connection(view, a, b);
  assert.match(path(18, 18), / H/);
  assert.match(path(view.first, view.first, 4), / H/);
  assert.equal(g.next.get(a.c.id), s.scenes[1].id);
  assert.equal(view.nearest(view.x(b) + 80, view.y(b) + 52)?.c.id, b.c.id);
});
test("backward, stacked, and offscreen path links preserve both endpoint heights", () => {
  const s = example(),
    g = graph(s, {}, false),
    { a, b } = g.links[0];
  for (const x of [-1000, 42, 540]) {
    const view = pathLayout(g, false, 3, { id: b.c.id, x, y: 444 });
    const line = connection(view, a, b);
    const start = view.x(a) + (x < 0 ? 0 : view.width);
    const end = view.x(b) + (x <= 42 ? view.width : 0);
    for (const p of [18, view.first, view.first + view.slot]) {
      const d = line.path(p, p);
      assert.ok(d.startsWith("M" + start + "," + (view.y(a) + p) + " "));
      assert.ok(d.endsWith(" " + end + "," + (view.y(b) + p)));
    }
  }
});
