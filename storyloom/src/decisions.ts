import { alternatives } from "./alternatives";
import { turn, materialize, review, type Turn } from "./reflow";
import { type Story, removeScenes } from "./model";
export interface Decision {
  characterId?: string;
  label: string;
  next: string;
  outcome: string;
}
export function choiceLabel(s: Story, d: Decision) {
  const person =
    d.characterId &&
    s.items.find((p) => p.id === d.characterId && p.kind === "Characters");
  return person ? person.name + " · " + d.label : d.label;
}
export function trace(s: Story, from: string, next: string, strength: number) {
  const links = new Map<string, string[]>();
  for (const e of s.edges) {
    if (!links.has(e.from)) links.set(e.from, []);
    links.get(e.from)!.push(e.to);
  }
  const walk = (first: string[]) => {
    const depth = new Map<string, number>(),
      queue = first.map((id) => ({ id, n: 1 }));
    for (let i = 0; i < queue.length; i++) {
      const { id, n } = queue[i];
      if (id === from || depth.has(id)) continue;
      depth.set(id, n);
      for (const child of links.get(id) || [])
        queue.push({ id: child, n: n + 1 });
    }
    return depth;
  };
  const depth = walk(next ? [next] : links.get(from) || []);
  const other = walk(links.get(from) || []);
  const off = new Set([...other.keys()].filter((id) => !depth.has(id)));
  // Preserve scenes also reachable from independent roots.
  for (const e of s.edges)
    if (off.has(e.to) && !other.has(e.from) && e.from !== from) {
      for (const id of walk([e.to]).keys()) off.delete(id);
    }
  const range = Math.max(
    1,
    Math.ceil((Math.max(1, ...depth.values()) * strength) / 100),
  );
  return {
    affected: new Map([...depth].filter(([, n]) => n <= range)),
    off,
    range,
  };
}
export function prepare(
  s: Story,
  from: string,
  choice: Decision,
): { base: Story; decision: Turn; omitted: number } {
  const path = alternatives(s).find(
    (p) => p.from.id === from && p.root === choice.next,
  );
  if (path) {
    const t = turn(path);
    const original = path.from.choices?.find((v) => v.next === choice.next);
    if (
      choice.label !== original?.label ||
      !choice.label.startsWith("What if · ")
    )
      t.decision = choice.label;
    if (choice.characterId) t.actor = choice.characterId;
    t.now = choice.outcome;
    return { base: s, decision: t, omitted: 0 };
  }
  const base = structuredClone(s);
  const c = base.scenes.find((c) => c.id === from)!;
  if (c.alternative) for (const scene of base.scenes) delete scene.alternative;
  const { off } = trace(base, from, choice.next, 100);
  if (choice.next) {
    base.edges = base.edges.filter(
      (e) => e.from !== from || e.to === choice.next,
    );
    delete c.choices;
  }
  const omitted = base.scenes.filter(
    (c) => off.has(c.id) && !c.alternative,
  ).length;
  removeScenes(base, off);
  const cast = choice.characterId ? [choice.characterId] : c.refs;
  return {
    base,
    decision: {
      from: c,
      cast,
      actor: choice.characterId,
      decision: choice.label,
      now: choice.outcome,
    },
    omitted,
  };
}

export function fork(
  s: Story,
  from: string,
  choice: Decision,
  strength: number,
) {
  const { base, decision } = prepare(s, from, choice);
  return materialize(base, decision, review(base, decision, strength));
}
