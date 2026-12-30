import type { Graph, FlowNode } from "./flowGraph";
import { pathCoordinateLimit, type Scene } from "./model";

export type Point = NonNullable<Scene["pathPosition"]>;
export type PathMove = Point & {
  id: string;
  group?: ReadonlyMap<string, Point>;
};
export type PathOrbit = Point & { yaw: number; pitch: number };

// Commit a whole gesture in one history entry. Never store projected
// coordinates, and never change plot order or the character assignments.
export function applyPathMove(scenes: Scene[], layout: Layout, move: PathMove) {
  for (const scene of scenes) {
    const point = move.id === scene.id ? move : move.group?.get(scene.id);
    if (point) scene.pathPosition = layout.saved(point);
  }
}

// Saved coordinates are measured at the usual card size. Zoom, negative
// coordinates and Compact are display transforms, never edits to the story.
export function pathLayout(
  g: Graph,
  compact: boolean,
  slots: number,
  move?: PathMove,
  orbit?: PathOrbit,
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
  const moving = (v: FlowNode) =>
    move?.id === v.c.id ? move : move?.group?.get(v.c.id);
  const manual = (v: FlowNode) => !!moving(v) || !!v.c.pathPosition;
  const px = (v: FlowNode) =>
    moving(v)?.x ??
    (v.c.pathPosition
      ? pad + (v.c.pathPosition.x - pad) * sx
      : pad + v.col * step);
  const py = (v: FlowNode) =>
    moving(v)?.y ??
    (v.c.pathPosition
      ? top + (v.c.pathPosition.y - top) * sy
      : top + v.lane * row);
  function saved(point: Point) {
    const bound = (n: number) =>
      Math.max(-pathCoordinateLimit, Math.min(pathCoordinateLimit, n));
    return {
      x: bound(pad + (point.x - pad) / sx),
      y: bound(top + (point.y - top) / sy),
    };
  }
  // Rotate scene centres in 3D, keeping the cards parallel to the screen
  // so text and character ports stay the same size and remain connected.
  const cy = Math.cos(orbit?.yaw ?? 0),
    syaw = Math.sin(orbit?.yaw ?? 0),
    cp = Math.cos(orbit?.pitch ?? 0),
    sp = Math.sin(orbit?.pitch ?? 0);
  const projected = new Map<FlowNode, Point & { depth: number }>();
  let minX = pad,
    minY = top,
    maxX = pad,
    maxY = top;
  for (const v of g.nodes) {
    const a = px(v),
      b = py(v);
    let tx = a,
      ty = b;
    if (orbit && (orbit.yaw || orbit.pitch)) {
      const u = a + width / 2 - orbit.x,
        w = b + row / 2 - orbit.y;
      const depth = v.c.z * cy - u * syaw;
      tx = a + u * (cy - 1) + v.c.z * syaw;
      ty = b + w * (cp - 1) - depth * sp;
      projected.set(v, { x: tx, y: ty, depth: depth * cp + w * sp });
    }
    // Keep the unrotated extent, even when the rotated view contracts.
    // Extra space goes to the left/top only for negative coordinates.
    minX = Math.min(minX, a, tx);
    minY = Math.min(minY, b, ty);
    maxX = Math.max(maxX, a, tx);
    maxY = Math.max(maxY, b, ty);
  }
  const originX = minX - pad,
    originY = minY - top;
  const x = (v: FlowNode) => (projected.get(v)?.x ?? px(v)) - originX;
  const y = (v: FlowNode) => (projected.get(v)?.y ?? py(v)) - originY;
  const depth = (v: FlowNode) => projected.get(v)?.depth ?? 0;
  const worldW = maxX - originX + width + pad,
    worldH = maxY - originY + row - 8;
  // Snapshot the selected positions once at pointer-down. Each frame uses
  // the total pointer displacement, never a delta from the last preview.
  function drag(node: FlowNode, selected: string[] = []) {
    const id = node.c.id;
    const group = new Map<string, Point>();
    group.set(id, { x: px(node), y: py(node) });
    if (selected.includes(id))
      for (const key of selected) {
        const v = g.byId.get(key);
        if (v) group.set(key, { x: px(v), y: py(v) });
      }
    // Clamp the entire selection together at the JSON coordinate limits.
    let left = -Infinity,
      right = Infinity,
      up = -Infinity,
      down = Infinity;
    for (const pt of group.values()) {
      const start = saved(pt);
      left = Math.max(left, (-pathCoordinateLimit - start.x) * sx);
      right = Math.min(right, (pathCoordinateLimit - start.x) * sx);
      up = Math.max(up, (-pathCoordinateLimit - start.y) * sy);
      down = Math.min(down, (pathCoordinateLimit - start.y) * sy);
    }
    return (dx: number, dy: number): PathMove => {
      // Invert the two rotations in the plane at constant scene depth.
      // Orbit controls limit each angle to less than a quarter turn.
      const a = Math.max(left, Math.min(right, dx / cy));
      const b = Math.max(up, Math.min(down, (dy - a * syaw * sp) / cp));
      const point = (p: Point) => ({ x: p.x + a, y: p.y + b });
      const move: PathMove = { id, ...point(group.get(id)!) };
      if (group.size > 1) {
        const positions = new Map<string, Point>();
        for (const [key, pt] of group) positions.set(key, point(pt));
        move.group = positions;
      }
      return move;
    };
  }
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
    drag,
    depth,
    orbitOffsetX: -originX,
    orbitOffsetY: -originY,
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
