import { edge, scene, type Scene, type Story } from "./model";
import type { Decision } from "./decisions";

export type Thread = { person: string; from: string; to: string };
export function cleanFlow(s: Story) {
  const people = new Set(
    s.items.filter((i) => i.kind === "Characters").map((p) => p.id),
  );
  for (const c of s.scenes) {
    if (c.journey) {
      const cast = new Set(c.refs.filter((id) => people.has(id)));
      // Only one beat per cast member in this scene.
      c.journey = c.journey.filter(({ person }) => cast.delete(person));
      if (!c.journey.length) delete c.journey;
    }
    for (const choice of c.choices ?? []) {
      if (
        choice.characterId &&
        (!people.has(choice.characterId) ||
          !c.refs.includes(choice.characterId))
      )
        delete choice.characterId;
    }
  }
  if (!s.threads?.length) return;
  const scenes = new Map(s.scenes.map((c) => [c.id, c]));
  s.threads = s.threads.filter(
    (t) =>
      t.from !== t.to &&
      people.has(t.person) &&
      scenes.get(t.from)?.refs.includes(t.person) &&
      scenes.get(t.to)?.refs.includes(t.person),
  );
}
export function assign(s: Story, id: string, person: string, on: boolean) {
  const c = s.scenes.find((c) => c.id === id);
  if (!c || !s.items.some((i) => i.id === person && i.kind === "Characters"))
    return;
  if (on) {
    if (!c.refs.includes(person)) c.refs.push(person);
  } else {
    c.refs = c.refs.filter((k) => k !== person);
    cleanFlow(s);
  }
}
export function connect(s: Story, t: Thread) {
  const { person, from, to } = t;
  if (
    from === to ||
    !s.scenes.some((c) => c.id === from && c.refs.includes(person)) ||
    !s.scenes.some((c) => c.id === to)
  )
    return;
  assign(s, to, person, true);
  const matches = (e: { from: string; to: string }) =>
    (e.from === from && e.to === to) || (e.from === to && e.to === from);
  // Neighboring scenes already show a continuous line for each shared character.
  if (
    s.edges.some(matches) ||
    (!s.edges.length &&
      Math.abs(
        s.scenes.findIndex((c) => c.id === from) -
          s.scenes.findIndex((c) => c.id === to),
      ) === 1)
  )
    return;
  if (!s.threads?.some((e) => e.person === person && matches(e)))
    (s.threads ??= []).push(t);
}
function keepOutline(s: Story) {
  if (!s.edges.length)
    s.edges = s.scenes
      .slice(1)
      .map((c, i) => edge(s.scenes[i].id, c.id, c.arc));
}
function place(
  s: Story,
  source: Scene | undefined,
  title: string,
  keepCast: boolean,
) {
  const c = scene(s, source?.act, source?.arc);
  c.title = title.trim() || "New scene";
  if (source) {
    c.x = source.x + 325;
    c.y = source.y;
    if (keepCast)
      c.refs = source.refs.filter((id) =>
        s.items.some((p) => p.kind === "Characters" && p.id === id),
      );
  }
  while (
    s.scenes.some((v) => Math.abs(c.x - v.x) < 250 && Math.abs(c.y - v.y) < 205)
  )
    c.y += 224;
  return c;
}
// Split just the selected outgoing edge. Preserve the choice and its consequence.
export function insert(
  s: Story,
  from: string,
  next: string,
  title: string,
  keepCast: boolean,
  sceneType = "",
) {
  keepOutline(s);
  const source = s.scenes.find((c) => c.id === from);
  const c = place(s, source, title, keepCast);
  if (sceneType) c.sceneType = sceneType;
  s.scenes.splice(
    source ? s.scenes.indexOf(source) + 1 : s.scenes.length,
    0,
    c,
  );
  if (source) {
    const links = s.edges.filter((e) => e.from === from && e.to === next);
    if (links.length) {
      for (const link of links) link.to = c.id;
      source.choices?.forEach((d) => {
        if (d.next === next) d.next = c.id;
      });
      s.edges.push(edge(c.id, next, c.arc));
    } else s.edges.push(edge(from, c.id, c.arc));
  }
  return c.id;
}
export type RouteInput = Decision & {
  title: string;
  sceneType?: string;
  follow?: boolean;
};
export function branch(
  s: Story,
  from: string,
  routes: RouteInput[],
  keepCast: boolean,
) {
  keepOutline(s);
  const source = s.scenes.find((c) => c.id === from)!;
  for (const r of routes)
    if (r.characterId) assign(s, from, r.characterId, true);
  let position = s.scenes.indexOf(source) + 1;
  const targets: string[] = [];
  for (const r of routes) {
    let next = r.next;
    if (!next) {
      const c = place(s, source, r.title, keepCast);
      if (r.sceneType) c.sceneType = r.sceneType;
      if (
        r.characterId &&
        r.follow !== false &&
        source.refs.includes(r.characterId) &&
        !c.refs.includes(r.characterId)
      )
        c.refs.push(r.characterId);
      s.scenes.splice(position++, 0, c);
      next = c.id;
    }
    if (!s.edges.some((e) => e.from === from && e.to === next))
      s.edges.push(edge(from, next, source.arc));
    const choice: Decision = {
      next,
      label: r.label.trim(),
      outcome: r.outcome.trim(),
    };
    if (r.characterId) choice.characterId = r.characterId;
    const prev = source.choices?.find((d) => d.next === next);
    if (prev) {
      delete prev.characterId;
      Object.assign(prev, choice);
    } else (source.choices ??= []).push(choice);
    targets.push(next);
  }
  return targets;
}

// Removing a path detaches its link only. Scenes can be shared by other paths.
export function saveBranches(
  s: Story,
  from: string,
  routes: RouteInput[],
  keepCast: boolean,
  removed: string[],
) {
  const source = s.scenes.find((c) => c.id === from)!;
  branch(s, from, routes, keepCast);
  if (!removed.length) return;
  s.edges = s.edges.filter((e) => e.from !== from || !removed.includes(e.to));
  source.choices = source.choices?.filter(
    (d) =>
      !removed.includes(d.next) &&
      !(routes.length === 1 && d.next === routes[0].next),
  );
}
