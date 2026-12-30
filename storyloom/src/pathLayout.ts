import type { Graph, FlowNode } from "./flowGraph";
import { pathCoordinateLimit, type Scene } from "./model";

export type Point = NonNullable<Scene["pathPosition"]>;
export type PathMove = Point & { id: string };

// Saved coordinates are measured at the usual card size. Zoom, negative
// coordinates and Compact are display transforms, never edits to the story.
export function pathLayout(
  g: Graph,
  compact: boolean,
  slots: number,
  move?: PathMove,
) {
  const width = compact ? 146 : 194;
  const step = compact ? 204 : 272;
  const first = compact ? 99 : 142;
  const slot = compact ? 9 : 21;
  const row = first + slot * slots + (compact ? 55 : 60);
  const top = g.links.some((e) => e.back) ? 64 : 29;
  const pad = 42;
  const sx = step / 272,
    sy = row / (202 + 21 * slots);
  const manual = (v: FlowNode) => v.c.id === move?.id || !!v.c.pathPosition;
  const px = (v: FlowNode) =>
    move?.id === v.c.id
      ? move.x
      : v.c.pathPosition
        ? pad + (v.c.pathPosition.x - pad) * sx
        : pad + v.col * step;
  const py = (v: FlowNode) =>
    move?.id === v.c.id
      ? move.y
      : v.c.pathPosition
        ? top + (v.c.pathPosition.y - top) * sy
        : top + v.lane * row;
  function saved(point: Point) {
    const bound = (n: number) =>
      Math.max(-pathCoordinateLimit, Math.min(pathCoordinateLimit, n));
    return {
      x: bound(pad + (point.x - pad) / sx),
      y: bound(top + (point.y - top) / sy),
    };
  }
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const v of g.nodes) {
    const a = px(v),
      b = py(v);
    minX = Math.min(minX, a);
    maxX = Math.max(maxX, a);
    minY = Math.min(minY, b);
    maxY = Math.max(maxY, b);
  }
  if (!g.nodes.length) {
    minX = maxX = pad;
    minY = maxY = top;
  }
  const originX = Math.min(0, minX - pad),
    originY = Math.min(0, minY - top);
  const x = (v: FlowNode) => px(v) - originX;
  const y = (v: FlowNode) => py(v) - originY;
  const worldW = Math.max(maxX, pad) - originX + width + pad,
    worldH = Math.max(maxY, top) - originY + row - 8;
  // When a card is pulled past another column, carry the whole bundle
  // through a clear horizontal lane instead of hiding it behind the text.
  function detour(start: number, end: number, ay: number, by: number) {
    if (Math.abs(end - start) < width) return;
    const left = Math.min(start, end),
      right = Math.max(start, end);
    const obstacles = g.nodes.filter(
      (v) => x(v) > left && x(v) + width < right,
    );
    if (!obstacles.length) return;
    const bottoms = obstacles.map((v) => y(v) + row - 27);
    const tops = obstacles.map((v) => y(v) - 26);
    const lo = Math.min(ay, by),
      hi = Math.max(ay, by) + row - 48;
    if (!tops.some((t, i) => t <= hi && bottoms[i] >= lo)) return;
    const near = (ay + by + row - 48) / 2;
    let above = near,
      below = near;
    // Scan each interval once in each direction, skipping overlapping rows.
    const sorted = tops.sort((a, b) => a - b);
    for (const t of sorted)
      if (below > t && below < t + row - 1) below = t + row - 1;
    for (let i = sorted.length - 1; i >= 0; i--) {
      const t = sorted[i];
      if (above > t && above < t + row - 1) above = t;
    }
    return near - above < below - near ? above : below;
  }
  function nearest(x0: number, y0: number) {
    let best = Infinity,
      found: FlowNode | undefined;
    for (const v of g.nodes) {
      const dx = x(v) + width / 2 - x0,
        dy = y(v) + 56 - y0;
      const d = dx * dx + dy * dy;
      if (d < best) {
        best = d;
        found = v;
      }
    }
    return found;
  }
  return {
    width,
    first,
    slot,
    row,
    x,
    y,
    px,
    py,
    saved,
    worldW,
    worldH,
    originX,
    originY,
    manual,
    nearest,
    detour,
  };
}

export type Layout = ReturnType<typeof pathLayout>;

// The order in the script is independent of visual direction. Reverse the
// ports if the destination lies to the left. For stacked cards use a common
// side so lines can still reach the character labels without crossing a card.
export function connection(
  l: Layout,
  a: FlowNode,
  b: FlowNode,
  bridge = false,
) {
  const { x, y, width, row } = l;
  const ax = x(a),
    bx = x(b),
    ay = y(a),
    by = y(b);
  const fixed = !l.manual(a) && !l.manual(b);
  const loop = a === b || (fixed && !bridge && b.col <= a.col);
  const reverse = !loop && bx < ax;
  const stacked = !loop && Math.abs(bx - ax) < width + 8;
  const start = ax + (reverse && !stacked ? 0 : width);
  const end = bx + (reverse || stacked ? width : 0);
  const sign = reverse ? -1 : 1;
  const lane =
    fixed || loop || stacked ? undefined : l.detour(start, end, ay, by);
  const arrow = `M${end + (reverse || stacked ? 8 : -8)} ${by + 13} L${end} ${by + 18} L${end + (reverse || stacked ? 8 : -8)} ${by + 23}Z`;
  function path(p: number, q: number, strand = 0) {
    const sy = ay + p,
      ty = by + q;
    if (loop) {
      const via = a === b ? ay - 21 + strand / 2 : 16 + strand;
      return `M${start},${sy} q20,0 20,-16 V${via} H${end - 20} V${ty - 16} q0,16 20,16`;
    }
    if (stacked) {
      const turn = Math.max(start, end) + 32 + strand;
      return `M${start},${sy} C${turn},${sy} ${turn},${ty} ${end},${ty}`;
    }
    const gap = Math.abs(end - start);
    if (
      lane !== undefined ||
      (fixed && (bridge || b.col - a.col > 1) && gap >= 100)
    ) {
      const via = (lane ?? ay + row - 25) + strand;
      const dx =
        sign * Math.min(gap / 2, lane !== undefined ? 26 : bridge ? 42 : 72);
      return `M${start},${sy} C${start + dx * 0.6},${sy} ${start + dx * 0.25},${via} ${start + dx},${via} H${end - dx} C${end - dx * 0.25},${via} ${end - dx * 0.6},${ty} ${end},${ty}`;
    }
    const bend = sign * gap * 0.54;
    return `M${start},${sy} C${start + bend},${sy} ${end - bend},${ty} ${end},${ty}`;
  }
  return { path, arrow };
}
