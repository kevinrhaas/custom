import { sequence } from "./drafting";
import { edge, type Story, type Scene, type Item } from "./model";

const palette = [
  "#52e2d2",
  "#ffb25c",
  "#ad91ff",
  "#62b6ff",
  "#ff81b4",
  "#aade72",
  "#ff8074",
  "#e5ce68",
  "#93a7ff",
  "#d590ef",
  "#6ce8a4",
  "#f69662",
];
export const threadColor = (i: number) =>
  palette[i] ?? `hsl(${Math.round(i * 137.508) % 360} 74% 72%)`;
export interface Person extends Item {
  color: string;
  count: number;
}
export type RouteMap = Record<string, string>;
export function graph(s: Story, choices: RouteMap, mainOnly: boolean) {
  const outline = s.scenes.length > 1 && !s.edges.length;
  const edges = outline
    ? s.scenes.slice(1).map((c, i) => edge(s.scenes[i].id, c.id, c.arc))
    : s.edges;
  const book = { ...s, edges };
  const order = new Map(s.scenes.map((c, i) => [c.id, i + 1]));
  const route = s.scenes.length ? sequence(book, s.scenes[0].id, choices) : [];
  const next = new Map(route.slice(1).map((v, i) => [route[i].id, v.id]));
  const main = new Set(route.map((c) => c.id));
  const all = mainOnly ? route : sequence(book);
  const index = new Map(all.map((c, i) => [c.id, i]));
  const outgoing = new Map<string, Scene[]>();
  const byId = new Map(s.scenes.map((c) => [c.id, c]));
  for (const e of edges) {
    const dest = byId.get(e.to);
    const targets = outgoing.get(e.from) ?? [];
    if (dest && !targets.includes(dest)) targets.push(dest);
    outgoing.set(e.from, targets);
  }
  const cols = new Map<string, number>();
  let offset = 0;
  const nodes = all.map((c) => {
    // Topological depth aligns alternatives and keeps the merge after both paths.
    const links = outgoing.get(c.id) || [];
    const isOrphan = !cols.has(c.id) && !links.length;
    const col = cols.get(c.id) ?? (isOrphan ? offset : 0);
    offset = Math.max(offset, col + 1);
    for (const v of links)
      if (
        (!mainOnly || next.get(c.id) === v.id) &&
        (index.get(v.id) ?? -1) > index.get(c.id)!
      )
        cols.set(v.id, Math.max(cols.get(v.id) || 0, col + 1));
    return {
      c,
      col,
      lane: 0,
      main: main.has(c.id),
      number: order.get(c.id)!,
      links,
    };
  });
  const nodeById = new Map(nodes.map((n) => [n.c.id, n]));
  const links = nodes.flatMap((a) =>
    a.links.flatMap((c) => {
      const b = nodeById.get(c.id);
      const primary = next.get(a.c.id) === c.id;
      if (!b || (mainOnly && !primary)) return [];
      return [
        {
          a,
          b,
          primary,
          back: b.col <= a.col,
          label: a.c.choices?.find((d) => d.next === c.id)?.label || "",
        },
      ];
    }),
  );
  const occupied = new Map<number, Set<number>>(),
    inherited = new Map<string, number>();
  let lanes = 1;
  // Reserve one row across all three effects before placing the next fork.
  // Otherwise an unrelated fork can slip between the middle and final beats.
  const branches = new Map<string, typeof nodes>();
  for (const n of nodes) {
    if (!n.main && n.c.alternative && n.c.alternative.step >= 0) {
      const key = n.c.alternative.root;
      const group = branches.get(key) ?? [];
      group.push(n);
      branches.set(key, group);
      continue;
    }
    const taken = occupied.get(n.col) ?? new Set<number>();
    if (!n.main) {
      const preferred = inherited.get(n.c.id) ?? 1;
      n.lane = taken.has(preferred) ? 1 : preferred;
      while (taken.has(n.lane)) n.lane++;
    }
    taken.add(n.lane);
    occupied.set(n.col, taken);
    lanes = Math.max(lanes, n.lane + 1);
    for (const v of n.links)
      if (n.lane && !inherited.has(v.id)) inherited.set(v.id, n.lane);
  }
  for (const group of branches.values()) {
    let row = 1;
    while (group.some((n) => occupied.get(n.col)?.has(row))) row++;
    for (const n of group) {
      const taken = occupied.get(n.col) ?? new Set<number>();
      n.lane = row;
      while (taken.has(n.lane)) n.lane++;
      taken.add(n.lane);
      occupied.set(n.col, taken);
      lanes = Math.max(lanes, n.lane + 1);
    }
  }
  const people = s.items
    .filter((p) => p.kind === "Characters")
    .map((p, i): Person => ({ ...p, color: threadColor(i), count: 0 }));
  const person = new Map(people.map((p) => [p.id, p]));
  const casts = new Map(
    nodes.map(({ c }) => {
      const list = [...new Set(c.refs)].flatMap((id) => {
        const p = person.get(id);
        if (!p) return [];
        // What-if beats list affected roles, not published appearances.
        if (!c.alternative) p.count++;
        return [p];
      });
      return [c.id, list];
    }),
  );
  people.sort((a, b) => b.count - a.count);
  const rank = new Map(people.map((p, i) => [p.id, i]));
  for (const cast of casts.values())
    cast.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  return {
    nodes,
    byId: nodeById,
    links,
    people,
    casts,
    person,
    lanes,
    columns: offset,
    route,
    next,
    outline,
  };
}
export type Graph = ReturnType<typeof graph>;
export type FlowNode = Graph["nodes"][number];
export function interactionPairs(g: Graph) {
  const pairs = new Map<Person, Map<Person, number>>();
  for (const [id, cast] of g.casts) {
    if (g.byId.get(id)?.c.alternative) continue;
    for (let i = 0; i < cast.length - 1; i++) {
      const map = pairs.get(cast[i]) ?? new Map<Person, number>();
      for (let j = i + 1; j < cast.length; j++)
        map.set(cast[j], (map.get(cast[j]) ?? 0) + 1);
      pairs.set(cast[i], map);
    }
  }
  return [...pairs]
    .flatMap(([a, others]) =>
      [...others].map(([b, count]) => ({ a, b, count })),
    )
    .sort((a, b) => b.count - a.count);
}

// Unknown voices separate conversations. Keep individual turns so a
// monologue also appears in the speaker’s journey.
export function dialogueTurns(c: Scene, cast: Person[]) {
  const cues = new Map<string, Person | null>();
  for (const p of cast) {
    const name = p.name.trim().toUpperCase();
    for (const token of new Set([name, ...name.split(/\s+/)])) {
      if (token) cues.set(token, cues.has(token) ? null : p);
    }
  }
  const turns: ({ p: Person; text: string } | null)[] = [];
  if (c.source?.attributions) {
    // Match the text again after edits. An unattributed quote breaks the exchange.
    const names = Object.entries(c.source.attributions).sort(
      (a, b) => b[0].length - a[0].length,
    );
    for (const paragraph of c.text.split(/\n\n/)) {
      if (!paragraph.includes("“")) continue;
      const match =
        /^“([^”]+)”\s*(?:said|cried|asked|exclaimed|answered|laughed|replied|continued|remarked|added|returned|shouted|whispered|muttered|spake)\s+(?:the )?(.+)$/is.exec(
          paragraph,
        );
      const id =
        match &&
        names.find(
          ([name]) =>
            match[2].startsWith(name) &&
            !/^\p{L}/u.test(match[2].slice(name.length)),
        )?.[1];
      const p = cast.find((v) => v.id === id);
      turns.push(p && match ? { p, text: match[1] } : null);
    }
  } else if (c.source?.speakers) {
    const speaker = (cue: string) =>
      cast.find((p) => p.id === c.source!.speakers?.[cue]);
    const parts = c.text.split(/\n\n/);
    if (parts.length === 1) {
      for (const line of c.text.split("\n")) {
        const match = /^([^:]+):\s*(.*)/.exec(line);
        const last = turns.at(-1);
        if (!match) {
          if (last && !line.startsWith("(")) last.text += " " + line;
          continue;
        }
        const p = speaker(match[1]);
        turns.push(p ? { p, text: match[2] } : null);
      }
    } else {
      parts.forEach((cue, i) => {
        if (!Object.hasOwn(c.source!.speakers!, cue.trim())) return;
        const p = speaker(cue.trim()),
          text = parts[i + 1]?.trim();
        turns.push(p && text ? { p, text } : null);
      });
    }
  } else
    for (const part of c.text.split(/\r?\n\s*\r?\n/)) {
      const [cue, ...lines] = part.trim().split(/\r?\n/);
      const p = cues.get(cue.replace(/\s*\([^)]*\)\s*$/, "").trim());
      if (p && lines.length) turns.push({ p, text: lines.join(" ") });
      else if (cue === cue.toUpperCase() && lines.length) turns.push(null);
    }
  return turns;
}

export function exchanges(c: Scene, cast: Person[]) {
  const turns = dialogueTurns(c, cast);
  return turns.flatMap((turn, i) => {
    const reply = turns[i + 1];
    return turn && reply && turn.p !== reply.p ? [{ turn, reply }] : [];
  });
}

// Between appearances, keep only the sections of a branch that actually reach
// another appearance. A sibling branch cannot inherit an unrelated character.
export function continuity(g: Graph, id: string) {
  const incoming = new Set<string>(),
    outgoing = new Set<string>();
  const present = (n: FlowNode) => n.c.refs.includes(id);
  // Forward links are ordered by their source's topological position.
  for (const { a, b, back } of g.links)
    if (!back && (present(a) || incoming.has(a.c.id))) incoming.add(b.c.id);
  for (const { a, b, back } of [...g.links].reverse())
    if (!back && (present(b) || outgoing.has(b.c.id))) outgoing.add(a.c.id);
  return new Set(
    g.nodes
      .filter(
        (v) => present(v) || (incoming.has(v.c.id) && outgoing.has(v.c.id)),
      )
      .map((v) => v.c.id),
  );
}

// Reconstruct a connected path from the start to a chosen side branch.
// Prefer keeping the longest prefix of the route already being previewed.
export function viaScene(g: Graph, id: string): RouteMap | undefined {
  const queue = [id],
    toward = new Map<string, string>();
  const parents = new Map<string, string[]>();
  for (const { a, b } of g.links) {
    const incoming = parents.get(b.c.id) ?? [];
    incoming.push(a.c.id);
    parents.set(b.c.id, incoming);
  }
  for (let i = 0; i < queue.length; i++) {
    const dest = queue[i];
    for (const from of parents.get(dest) ?? []) {
      if (from === id || toward.has(from) || g.byId.get(dest)?.main) continue;
      toward.set(from, dest);
      queue.push(from);
    }
  }
  let start = [...g.route]
    .reverse()
    .find((c) => toward.has(c.id) || c.id === id)?.id;
  if (!start) return;
  const path: RouteMap = {};
  while (toward.has(start)) {
    path[start] = toward.get(start)!;
    start = path[start];
  }
  return path;
}
