import {
  act,
  arc,
  arrange,
  edge,
  isBook,
  scene,
  words,
  type Scene,
  type Story,
  uid,
} from "./model";

export type PathSpec = {
  cast: number[];
  original: string;
  alternate: string;
  target: number;
  beats: [string, string, string];
};
export type Alternative = {
  from: string;
  target: string;
  original: string;
  root: string;
  step: number;
};
export const phases = [
  "Immediate effect",
  "Later consequence",
  "Alternate ending",
];

// Append an independent lane per hypothesis. Published edges are inserted first
// so following the default route never selects an editorial continuation.
export function addAlternatives(
  s: Story,
  cards: { paths?: PathSpec[] }[],
  people: string[],
) {
  const strand = arc(
    "What if",
    s.arcs.length,
    "Speculative branches. The published text stays in its original order.",
  );
  const section = act("Alternate paths");
  s.arcs.push(strand);
  s.acts.push(section);
  cards.forEach(({ paths }, index) => {
    if (!paths?.length) return;
    const from = s.scenes[index];
    const published = s.edges.filter((e) => e.from === from.id);
    if (!published.length) {
      // A terminal passage must offer an explicit stop before its alternatives.
      const end = scene(s, section.id, s.arcs[0].id);
      end.title = "Published ending";
      end.beat = "End of source";
      end.sceneType = "Resolution";
      end.summary = end.text = "The published story ends here.";
      end.minutes = 0;
      end.art = from.art;
      end.alternative = {
        from: from.id,
        root: end.id,
        target: from.id,
        original: "",
        step: -1,
      };
      s.scenes.push(end);
      const e = edge(from.id, end.id, end.arc);
      s.edges.push(e);
      published.push(e);
    }
    if (!from.choices?.length) {
      const one = paths.length === 1;
      const actor = people[paths[0].cast[0]];
      from.choices = [
        {
          next: published[0].to,
          label: one
            ? "Original · " + paths[0].original
            : "Follow the published story",
          outcome: paths.map((p) => p.original).join(" · "),
          ...(one && from.refs.includes(actor) ? { characterId: actor } : {}),
        },
      ];
    }
    for (const p of paths) {
      const refs = p.cast.map((n) => people[n]);
      let previous = from,
        root = "";
      p.beats.forEach((text, step) => {
        const node = scene(s, section.id, strand.id);
        if (!step) root = node.id;
        node.alternative = {
          from: from.id,
          target: s.scenes[p.target].id,
          original: p.original,
          root,
          step,
        };
        node.title = step ? text.replace(/[.]$/, "") : p.alternate;
        node.art = from.art;
        node.sceneType = ["Decision", "Aftermath", "Resolution"][step];
        node.beat = phases[step];
        node.summary = node.text = text;
        node.refs = [...refs];
        node.minutes = isBook(s)
          ? words(text)
          : Math.ceil(words(text) / 14) / 10;
        s.scenes.push(node);
        s.edges.push(edge(previous.id, node.id, strand.id, phases[step]));
        previous = node;
      });
      // A reported decision need not imply physical presence in the passage.
      const actor = refs[0],
        onstage = from.refs.includes(actor);
      from.choices.push({
        label:
          "What if · " +
          (onstage ? "" : s.items[p.cast[0]].name + " · ") +
          p.alternate,
        next: root,
        outcome: p.beats[0],
        ...(onstage ? { characterId: actor } : {}),
      });
    }
  });
}

export function alternatives(s: Story) {
  const byId = new Map(s.scenes.map((c) => [c.id, c]));
  const groups = new Map<string, Scene[]>();
  for (const c of s.scenes) {
    if (!c.alternative || c.alternative.step < 0) continue;
    const list = groups.get(c.alternative.root) || [];
    list[c.alternative.step] = c;
    groups.set(c.alternative.root, list);
  }
  const links = new Set(s.edges.map((e) => e.from + " " + e.to));
  return [...groups].flatMap(([root, beats]) => {
    const a = beats[0]?.alternative,
      from = a && byId.get(a.from);
    if (
      !a ||
      !from ||
      !beats[1] ||
      !beats[2] ||
      !links.has(from.id + " " + root) ||
      !links.has(root + " " + beats[1].id) ||
      !links.has(beats[1].id + " " + beats[2].id)
    )
      return [];
    const choice = from.choices?.find((d) => d.next === root);
    const actor = s.items.find(
      (p) => p.id === (choice?.characterId ?? beats[0].refs[0]),
    );
    return [
      {
        root,
        from,
        actor,
        beats,
        original: a.original,
        target: byId.get(a.target),
        label: beats[0].title,
      },
    ];
  });
}
export type PathPreview = ReturnType<typeof alternatives>[number];

// Keep the lead-in to the pivot. A whole source scene can already describe
// the decision and its consequences, so replace it with the new premise.
export function scenarioDraft(s: Story, path: PathPreview, strength = 100) {
  const parents = new Map<string, string>();
  const queue = [s.scenes[0].id];
  parents.set(queue[0], "");
  const links = new Map<string, string[]>();
  for (const e of s.edges) {
    const list = links.get(e.from) || [];
    list.push(e.to);
    links.set(e.from, list);
  }
  for (let k = 0; k < queue.length && !parents.has(path.from.id); k++) {
    for (const child of links.get(queue[k]) || [])
      if (!parents.has(child)) {
        parents.set(child, queue[k]);
        queue.push(child);
      }
  }
  const byId = new Map(s.scenes.map((c) => [c.id, c]));
  const prefix: Scene[] = [];
  for (let id = parents.get(path.from.id); id; id = parents.get(id))
    prefix.push(byId.get(id)!);
  const scenes = structuredClone([
    ...prefix.reverse(),
    ...path.beats.slice(0, Math.max(1, Math.ceil((3 * strength) / 100))),
  ]);
  for (const c of scenes) {
    delete c.choices;
    delete c.alternative;
  }
  const first = scenes[prefix.length];
  first.text =
    (path.actor?.name || "Decision") + " · " + path.label + "\n\n" + first.text;
  if (isBook(s)) first.minutes = words(first.text);
  const draft: Story = {
    ...s,
    id: uid(),
    updated: Date.now(),
    title: s.title + " · " + path.label,
    scenes,
    threads: [],
    edges: scenes.slice(1).map((c, i) => edge(scenes[i].id, c.id, c.arc)),
    acts: s.acts
      .filter((a) => scenes.some((c) => c.act === a.id))
      .map((a) => ({ ...a })),
    arcs: s.arcs
      .filter((a) => scenes.some((c) => c.arc === a.id))
      .map((a) => ({ ...a })),
    items: structuredClone(s.items),
    prompt:
      s.prompt +
      "\nAlternate outline from " +
      path.from.title +
      " · " +
      path.label,
  };
  delete draft.edition;
  arrange(draft);
  return draft;
}
