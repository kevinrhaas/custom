import { alternatives, scenarioDraft } from "./alternatives";
import { uid, arrange, type Story, removeScenes } from "./model";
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
export function fork(
  s: Story,
  from: string,
  choice: Decision,
  strength: number,
) {
  const path = alternatives(s).find(
    (p) => p.from.id === from && p.root === choice.next,
  );
  if (path) {
    const draft = scenarioDraft(s, path, strength);
    const first = draft.scenes.find((c) => c.id === path.root)!;
    first.result = choiceLabel(s, choice);
    first.summary = choice.outcome;
    first.text = first.result + "\n\n" + choice.outcome;
    return draft;
  }
  const d = structuredClone(s),
    c = d.scenes.find((c) => c.id === from)!;
  const { affected, off, range } = trace(s, from, choice.next, strength);
  d.id = uid();
  d.title += " · " + choice.label;
  d.updated = Date.now();
  c.result = choiceLabel(s, choice);
  c.summary += "\nDecision — " + c.result + ". " + choice.outcome;
  if (c.text) c.text += "\n\n" + choice.outcome;
  if (choice.next)
    d.edges = d.edges.filter((e) => e.from !== from || e.to === choice.next);
  removeScenes(d, off);
  for (const sc of d.scenes) {
    const n = affected.get(sc.id);
    if (!n) continue;
    const person =
      d.items.find((i) => i.kind === "Characters" && sc.refs.includes(i.id))
        ?.name || "The group";
    const goal = d.items.find(
      (i) => i.kind === "Goals" && sc.refs.includes(i.id),
    )?.name;
    const context =
      n === 1
        ? choice.outcome
        : n === range
          ? "The price of “" + choice.label + "” comes due."
          : "The consequences of “" + choice.label + "” spread.";
    const action =
      n === 1
        ? person + " changes course" + (goal ? " to " + goal : "") + "."
        : n === range
          ? person + " must live with the result."
          : person +
            " risks losing " +
            (goal ? "the chance to " + goal : "an ally") +
            ".";
    sc.summary = context + " " + action + "\n" + sc.summary;
    const effect = ((strength / 100) * (range - n + 1)) / range;
    if (sc.text && effect >= 0.25)
      sc.text = context + " " + action + "\n\n" + sc.text;
    sc.ripple = Math.round(effect * 100);
  }
  arrange(d);
  return d;
}
