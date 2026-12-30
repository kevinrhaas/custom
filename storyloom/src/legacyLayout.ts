import { arrange, DX, pathCoordinateLimit, type Story } from "./model";

export type FlowArrangement = "auto" | "freeform" | "sections" | "arcs";

// Older files have no "manually positioned" flag. Recognize the coordinates
// assigned by arrange(), openSample() and insert() even after a scene deletion.
// A grid-aligned edit can still be recovered explicitly via Freeform restore.
export function hasLegacyLayout(s: Story) {
  const shifted = new Set<string>();
  for (const { id, x, y } of s.scenes) {
    if (x < 0 || x % DX !== 0) return true;
    if (y % 111 !== 0 && y % 142 !== 0 && y % 270 !== 0) shifted.add(id);
  }
  if (!shifted.size) return false;
  // A new branch moves down 224px at a time until an empty spot is found.
  const byId = new Map(s.scenes.map((c) => [c.id, c]));
  for (const { from, to } of s.edges) {
    if (!shifted.has(to)) continue;
    const a = byId.get(from),
      b = byId.get(to)!;
    if (a && b.x === a.x + DX && b.y >= a.y && (b.y - a.y) % 224 === 0)
      shifted.delete(to);
  }
  return shifted.size > 0;
}

const bound = (n: number) =>
  Math.min(pathCoordinateLimit, Math.max(-pathCoordinateLimit, n));

// For use inside change(). Keep the original XYZ available for repeated
// restores and never reorder the script as a side effect of arranging cards.
export function organizeFlow(s: Story, mode: FlowArrangement) {
  s.flowLayoutReady = true;
  if (mode === "auto") {
    for (const c of s.scenes) delete c.pathPosition;
    return;
  }
  if (mode === "arcs") {
    const lanes = new Map(s.arcs.map((a, i) => [a.id, i]));
    s.scenes.forEach((c, i) => {
      c.pathPosition = {
        x: 42 + i * 272,
        y: 64 + (lanes.get(c.arc) ?? 0) * 328,
      };
    });
    return;
  }
  let positions = s.scenes;
  if (mode === "sections") {
    // arrange sorts as well as positioning each scene. Sort a scratch copy.
    const copy = s.scenes.map((c) => ({ ...c }));
    positions = copy.slice();
    arrange({ ...s, scenes: copy });
  }
  s.scenes.forEach((c, i) => {
    const { x, y } = positions[i];
    // Freeform cards were 174px high. Flow's six cast rows need 274px.
    c.pathPosition = { x: bound(x + 42), y: bound(y * 1.6 + 64) };
  });
}

export function migrateLayout(s: Story): Story {
  if (s.flowLayoutReady) return s;
  const current = { ...s, flowLayoutReady: true };
  if (!s.scenes.some((c) => c.pathPosition) && hasLegacyLayout(s)) {
    current.scenes = s.scenes.map((c) => ({ ...c }));
    organizeFlow(current, "freeform");
  }
  return current;
}
