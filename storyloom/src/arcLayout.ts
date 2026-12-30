import type { Story } from "./model";
import type { FlowNode, Graph } from "./flowGraph";

// Filter a freshly constructed graph. Keep node.links and next intact so
// editing an outgoing choice still works even if its target isn't displayed.
function hideArcs(s: Story, g: Graph, hidden: Set<string>) {
  g.nodes = g.nodes.filter(({ c }) => {
    if (!hidden.has(c.arc)) return true;
    if (!c.alternative) for (const p of g.casts.get(c.id) ?? []) p.count--;
    g.casts.delete(c.id);
    g.byId.delete(c.id);
    return false;
  });
  g.route = g.route.filter((c) => g.byId.has(c.id));
  // Edges can have an arc of their own. The graph combines parallel
  // connections, so show the link if any of those connections is visible.
  const targets = new Map<string, Set<string>>();
  for (const e of s.edges) {
    if (hidden.has(e.arc)) continue;
    const to = targets.get(e.from) ?? new Set<string>();
    to.add(e.to);
    targets.set(e.from, to);
  }
  g.links = g.links.filter(
    ({ a, b }) =>
      g.byId.has(a.c.id) &&
      g.byId.has(b.c.id) &&
      (g.outline || targets.get(a.c.id)?.has(b.c.id)),
  );
  g.people.sort((a, b) => b.count - a.count);
  const rank = new Map(g.people.map((p, i) => [p.id, i]));
  for (const cast of g.casts.values())
    cast.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
}

// Each arc owns a contiguous band. The active route gets first pick of
// space, then other scenes, then each speculative branch as a single unit.
function placeBand(nodes: FlowNode[], first: number) {
  let end = first;
  const slots = new Map<number, { taken: Set<number>; free: number }>();
  function reserve(group: FlowNode[]) {
    const columns = group.map(({ col }) => {
      const slot = slots.get(col) ?? { taken: new Set<number>(), free: first };
      slots.set(col, slot);
      return slot;
    });
    let row = first;
    for (const slot of columns) row = Math.max(row, slot.free);
    while (columns.some((slot) => slot.taken.has(row))) row++;
    group.forEach((n, i) => {
      const slot = columns[i];
      n.lane = row;
      while (slot.taken.has(n.lane)) n.lane++;
      slot.taken.add(n.lane);
      while (slot.taken.has(slot.free)) slot.free++;
      end = Math.max(end, n.lane + 1);
    });
  }

  const branches = new Map<string, FlowNode[]>();
  for (const n of nodes) if (n.main) reserve([n]);
  for (const n of nodes) {
    if (n.main) continue;
    const alt = n.c.alternative;
    if (!alt || alt.step < 0) {
      reserve([n]);
      continue;
    }
    const group = branches.get(alt.root) ?? [];
    group.push(n);
    branches.set(alt.root, group);
  }
  for (const group of branches.values()) reserve(group);
  return end;
}

// Only modify the transient result of graph(), never a scene or its saved
// coordinates. pathLayout applies manual positions over these default lanes.
export function arcLayout(s: Story, g: Graph, hidden: string[]): Graph {
  if (hidden.length) hideArcs(s, g, new Set(hidden));
  const bands = new Map<string, FlowNode[]>();
  for (const n of g.nodes) {
    const band = bands.get(n.c.arc) ?? [];
    band.push(n);
    bands.set(n.c.arc, band);
    // A lane per arc is unhelpful on stories with dozens of strands.
    if (bands.size > 6) return g;
  }
  if (bands.size === 1 && !hidden.length) return g;
  let row = 0;
  for (const arc of s.arcs) {
    const band = bands.get(arc.id);
    if (!band) continue;
    row = placeBand(band, row);
    bands.delete(arc.id);
  }
  // Older stories can contain a scene whose arc was removed.
  for (const band of bands.values()) row = placeBand(band, row);
  g.lanes = Math.max(1, row);
  return g;
}

// Treat incoming edges with the old destination color as inherited. Keep
// deliberately different connection colors, notes, choices and script order.
export function assignArc(s: Story, ids: string[], arc: string) {
  if (!s.arcs.some((a) => a.id === arc)) return;
  const selected = new Set(ids),
    old = new Map<string, string>();
  for (const c of s.scenes)
    if (selected.has(c.id) && c.arc !== arc) {
      old.set(c.id, c.arc);
      c.arc = arc;
      delete c.pathPosition;
    }
  for (const e of s.edges) if (old.get(e.to) === e.arc) e.arc = arc;
}
