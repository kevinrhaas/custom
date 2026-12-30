import { test } from "node:test";
import assert from "node:assert/strict";
import { example, pathCoordinateLimit } from "../src/model";
import { graph } from "../src/flowGraph";
import { connection, pathLayout, applyPathMove } from "../src/pathLayout";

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

const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 0.00001, `${a} ≠ ${b}`);

test("selected scenes move together and preserve plot and cast at either card size", () => {
  for (const compact of [false, true]) {
    const s = example(),
      g = graph(s, {}, false);
    const [a, b, c] = g.nodes;
    b.c.pathPosition = { x: -111, y: -82 };
    const original = structuredClone(s);
    const base = pathLayout(g, compact, 4);
    const drag = base.drag(a, [a.c.id, b.c.id, "missing", a.c.id]);
    const first = drag(15, 20),
      last = drag(100, 60);
    assert.equal(first.group?.size, 2);
    close(first.group!.get(b.c.id)!.x, base.px(b) + 15);
    const preview = pathLayout(g, compact, 4, last);
    assert.deepEqual(s, original);
    for (const moved of [a, b]) {
      close(preview.px(moved) - base.px(moved), 100);
      close(preview.py(moved) - base.py(moved), 60);
    }
    assert.equal(preview.px(c), base.px(c));
    assert.equal(preview.py(c), base.py(c));
    const single = base.drag(c, [a.c.id, b.c.id])(8, 0);
    assert.equal(single.group, undefined);
    applyPathMove(s.scenes, base, last);
    const committed = pathLayout(g, compact, 4);
    for (const node of g.nodes) {
      close(committed.x(node), preview.x(node));
      close(committed.y(node), preview.y(node));
    }
    for (const node of [a, b]) assert.ok(node.c.pathPosition);
    delete a.c.pathPosition;
    b.c.pathPosition = { x: -111, y: -82 };
    assert.deepEqual(s, original);
  }
});

test("selection nudges stop as a unit at the saved coordinate limit", () => {
  const s = example(),
    g = graph(s, {}, false),
    [a, b] = g.nodes;
  b.c.pathPosition = {
    x: pathCoordinateLimit - 3,
    y: -pathCoordinateLimit + 2,
  };
  const layout = pathLayout(g, false, 1);
  const start = { x: layout.px(a), y: layout.py(a) };
  const nudge = layout.drag(a, [a.c.id, b.c.id])(40, -40);
  applyPathMove(s.scenes, layout, nudge);
  assert.deepEqual(a.c.pathPosition, { x: start.x + 3, y: start.y - 2 });
  assert.deepEqual(b.c.pathPosition, {
    x: pathCoordinateLimit,
    y: -pathCoordinateLimit,
  });
});

test("orbit projects depth around a fixed pivot with attached decision and character ports", () => {
  const s = example(),
    g = graph(s, {}, false),
    { a, b } = g.links[0];
  a.c.z = 0;
  b.c.z = 140;
  const original = structuredClone(s);
  const base = pathLayout(g, false, 3);
  const orbit = {
    yaw: 0.45,
    pitch: -0.35,
    x: base.x(a) + base.width / 2,
    y: base.y(a) + base.row / 2,
  };
  const layout = pathLayout(g, false, 3, undefined, orbit);
  close(layout.x(a) - layout.orbitOffsetX, base.x(a));
  close(layout.y(a) - layout.orbitOffsetY, base.y(a));
  const projectedX =
    base.x(a) +
    (base.x(b) - base.x(a)) * Math.cos(orbit.yaw) +
    b.c.z * Math.sin(orbit.yaw);
  close(layout.x(b) - layout.orbitOffsetX, projectedX);
  const line = connection(layout, a, b);
  for (const port of [18, layout.first + layout.slot]) {
    const d = line.path(port, port);
    assert.ok(
      d.startsWith(
        "M" + (layout.x(a) + layout.width) + "," + (layout.y(a) + port) + " ",
      ),
    );
    assert.ok(d.endsWith(" " + layout.x(b) + "," + (layout.y(b) + port)));
  }
  for (const v of g.nodes) {
    assert.ok(layout.x(v) >= 0 && layout.x(v) + layout.width <= layout.worldW);
    assert.ok(layout.y(v) >= 0 && layout.y(v) + layout.first <= layout.worldH);
    assert.ok(Number.isFinite(layout.depth(v)));
  }
  assert.ok(layout.worldW >= base.worldW && layout.worldH >= base.worldH);
  assert.deepEqual(s, original);
});

test("dragging orbiting scenes tracks the pointer even across the world origin", () => {
  const s = example(),
    g = graph(s, {}, false),
    [a, b, c] = g.nodes;
  const orbit = { yaw: -1.12, pitch: 0.92, x: 480, y: 220 };
  const layout = pathLayout(g, true, 2, undefined, orbit);
  const move = layout.drag(a, [a.c.id, b.c.id])(-310, -298);
  const preview = pathLayout(g, true, 2, move, orbit);
  for (const v of [a, b, c]) {
    close(
      preview.x(v) + preview.originX - layout.x(v) - layout.originX,
      v === c ? 0 : -310,
    );
    close(
      preview.y(v) + preview.originY - layout.y(v) - layout.originY,
      v === c ? 0 : -298,
    );
  }
  applyPathMove(s.scenes, layout, move);
  const edited = pathLayout(g, true, 2, undefined, orbit);
  for (const v of [a, b, c]) {
    close(preview.x(v), edited.x(v));
    close(preview.y(v), edited.y(v));
  }
});
