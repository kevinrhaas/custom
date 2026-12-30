import { revisedTitle } from "./timing";
import { alternatives } from "./alternatives";
import { materialize, review, turn, type Turn, type Review } from "./reflow";
import { sequence } from "./drafting";
import type { Story, Scene } from "./model";

export interface Simulation {
  picks: { key: string; strength: number }[];
  edits: { id: string; text?: string; context?: string; writer?: boolean }[];
}
export const emptyPlan = (): Simulation => ({ picks: [], edits: [] });
export interface Option {
  key: string;
  group: string;
  next: string;
  number: number;
  label: string;
  t: Turn;
}
export function optionsFor(s: Story) {
  const paths = alternatives(s);
  const byRoot = new Map(paths.map((p) => [p.root, p]));
  const outgoing = new Set(s.edges.map((e) => JSON.stringify([e.from, e.to])));
  const result: Option[] = [];
  const people = new Map(
    s.items.filter((p) => p.kind === "Characters").map((p) => [p.id, p.name]),
  );
  const source = s.scenes.filter((c) => !c.alternative);
  const ids = new Set(source.map((c) => c.id));
  source.forEach((from, i) => {
    for (const v of from.choices ?? []) {
      if (
        v.label.startsWith("Original · ") ||
        v.label === "Follow the published story"
      )
        continue;
      const p = byRoot.get(v.next);
      if (
        v.next &&
        (!outgoing.has(JSON.stringify([from.id, v.next])) ||
          (!p && !ids.has(v.next)))
      )
        continue;
      const t: Turn = p
        ? turn(p)
        : {
            from,
            actor: v.characterId,
            cast: v.characterId ? [v.characterId] : from.refs,
            decision: v.label,
            now: v.outcome || v.label,
          };
      t.cast = t.cast.filter((k) => people.has(k));
      const actor = t.actor && people.get(t.actor);
      result.push({
        key: p
          ? p.root
          : JSON.stringify([from.id, v.next, v.characterId, v.label]),
        group: JSON.stringify([from.id, ...(p ? [t.actor, p.original] : [])]),
        next: p ? "" : v.next,
        number: i + 1,
        label: [actor, t.decision].filter(Boolean).join(" · "),
        t,
      });
    }
  });
  return result;
}
export function selectOption(
  plan: Simulation,
  options: Option[],
  choice: Option,
  strength = 65,
): Simulation {
  const conflicts = new Set(
    options.filter((o) => o.group === choice.group).map((o) => o.key),
  );
  return {
    ...plan,
    picks: [
      ...plan.picks.filter((p) => !conflicts.has(p.key)),
      { key: choice.key, strength },
    ],
  };
}

export const palette = {
  Chosen: "#bb9aff",
  Affected: "#58ddcd",
  Decision: "#73b9ff",
  "Check fit": "#ffc468",
  "Off route": "#fc879c",
  Resolved: "#9cdd93",
};
type Status = keyof typeof palette;
export interface Impact extends Review {
  status: Status;
  causes: string[];
  fork: boolean;
  resolved: boolean;
  context: string;
  suggestion: string;
}
function network(s: Story, source: Scene[], route: Map<string, string>) {
  const ids = new Set(source.map((c) => c.id));
  const edges = s.edges.filter((e) => ids.has(e.from) && ids.has(e.to));
  const incoming = new Set(edges.map((e) => e.to));
  const out = new Map<string, string[]>();
  for (const e of edges) out.set(e.from, [...(out.get(e.from) ?? []), e.to]);
  // Seed one entry for any isolated cycles as well as all independent roots.
  const roots = source.filter((c) => !incoming.has(c.id)).map((c) => c.id);
  function walk(seen: Set<string>, restrict: boolean) {
    for (const id of seen)
      for (const next of out.get(id) ?? [])
        if (!restrict || !route.has(id) || route.get(id) === next)
          seen.add(next);
    return seen;
  }
  const full = walk(new Set(roots), false);
  for (const c of source)
    if (!full.has(c.id)) {
      roots.push(c.id);
      for (const id of walk(new Set([c.id]), false)) full.add(id);
    }
  const live = walk(new Set(roots), true);
  const graph = { ...s, scenes: source, edges };
  const activeEdges = edges.filter(
    (e) =>
      live.has(e.from) &&
      live.has(e.to) &&
      (!route.has(e.from) || route.get(e.from) === e.to),
  );
  const base = {
    ...s,
    scenes: s.scenes.filter((c) => c.alternative || live.has(c.id)),
    edges: activeEdges,
  };
  return { graph, base, live, out };
}

// Flag possible dependencies, not definite contradictions. A cut edge is the
// only reason to remove a scene automatically.
function possibleConflict(t: Turn, c: Scene) {
  const change = t.decision + " " + t.now;
  const original = [
    c.title,
    c.summary,
    ...(c.choices ?? []).map((v) => v.label),
    c.text.slice(0, 650),
  ].join(" ");
  const pairs = [
    [
      /\b(spare|survives?|alive|save[sd]?|rescue[sd]?)\b/i,
      /\b(dead|death|murder|funeral|burial|grave|corpse|widow|mourns?)\b/i,
    ],
    [
      /\b(dies|killed|murdered|dead|leaves town|flees|exiled|departs)\b/i,
      /\b(meet|meets|arrives?|speaks?|conversation|returns?|asks?)\b/i,
    ],
    [
      /\b(reveal\w*|admit\w*|publish\w*|expos\w*|confess\w*|tells?)\b/i,
      /\b(secret\w*|conceal\w*|unaware|hid\w*|discover\w*|learns?)\b/i,
    ],
    [
      /\b(refuse\w*|cancel\w*|reject\w*|postpone\w*|break off)\b/i,
      /\b(wedding|marriage|contract|accept\w*|ceremony|engagement|promise)\b/i,
    ],
  ];
  return pairs.some(([a, b]) => a.test(change) && b.test(original));
}
export function simulate(
  s: Story,
  options = optionsFor(s),
  plan = s.simulation ?? emptyPlan(),
) {
  const source = s.scenes.filter((c) => !c.alternative);
  const rank = new Map(source.map((c, i) => [c.id, i + 1]));
  const selected = new Map(plan.picks.map((p) => [p.key, p.strength]));
  const picked = options.filter((o) => selected.has(o.key));
  const route = new Map(
    picked.filter((o) => o.next).map((o) => [o.t.from.id, o.next]),
  );
  const { graph, base, live, out } = network(s, source, route);
  const order = new Map(sequence(graph).map((c, i) => [c.id, i]));
  const active = picked
    .filter((o) => live.has(o.t.from.id))
    .sort((a, b) => order.get(a.t.from.id)! - order.get(b.t.from.id)!);
  const forks = new Set(options.map((o) => o.t.from.id));
  const hits = new Map<string, { r: Review; o: Option }[]>();
  const edits = new Map(plan.edits.map((e) => [e.id, e]));
  const blocked = new Set<string>();
  for (const o of active) {
    const t = o.t;
    const missing = t.target && !live.has(t.target);
    if (missing) blocked.add(t.from.id);
    // A bypassed milestone should never be moved back to the pivot.
    const context = missing
      ? { ...t, target: undefined, later: undefined, ending: undefined }
      : t;
    for (const r of review(base, context, selected.get(o.key)!)) {
      if (!r.change) {
        // Definite state changes deserve a check even when a familiar actor
        // alone would score below the ordinary ripple threshold.
        if (
          r.reason === "Outside this route" ||
          !r.source.refs.some((id) => t.cast.includes(id)) ||
          !possibleConflict(t, r.source)
        )
          continue;
        r.reason = "Possible continuity conflict · " + r.reason;
      }
      const id = r.source.id;
      const list = hits.get(id) ?? [];
      list.push({ o, r });
      hits.set(id, list);
    }
  }
  const blockedBy = new Map<string, string[]>();
  for (const o of active) {
    if (!o.next) continue;
    const bypassed = new Set(
      (out.get(o.t.from.id) ?? []).filter((k) => k !== o.next),
    );
    for (const id of bypassed) {
      if (live.has(id)) continue;
      blockedBy.set(id, [
        ...(blockedBy.get(id) ?? []),
        "#" + o.number + " " + o.label + " bypasses this path.",
      ]);
      for (const k of out.get(id) ?? []) bypassed.add(k);
    }
  }
  const impacts = new Map<string, Impact>();
  for (const c of source) {
    const id = c.id,
      fork = forks.has(id);
    const rows = hits.get(id) ?? [];
    if (!rows.length && live.has(id)) continue;
    const off = !live.has(id);
    const pivots = rows.filter(({ o }) => o.t.from === c);
    const anchors = rows.filter(({ r }) => r.anchor);
    const strongest = rows.reduce<(typeof rows)[number] | undefined>(
      (a, b) => (!a || b.r.score >= a.r.score ? b : a),
      undefined,
    );
    const causes = rows.map(
      ({ o, r }) => "#" + o.number + " " + o.label + " — " + r.reason,
    );
    if (off) causes.push(...(blockedBy.get(id) ?? []));
    if (off)
      causes.push(
        "No remaining path from a story entry. This scene and its choices will be omitted.",
      );
    if (blocked.has(id))
      causes.push(
        "A later consequence falls on an excluded branch. Supply a new outcome.",
      );
    const clash = rows.some(
      ({ o }) =>
        o.t.from !== c &&
        possibleConflict(o.t, c) &&
        (o.t.cast.some((k) => c.refs.includes(k)) || o.t.target === id),
    );
    if (clash)
      causes.push(
        "The original event may rely on a fact that changed. Check the participants and timing.",
      );
    if (anchors.length > 1)
      causes.push("Multiple outcomes land here. Check that they can coexist.");
    if (pivots.length && rows.length > pivots.length)
      causes.push("An earlier change may invalidate this choice.");
    const check =
      clash ||
      blocked.has(id) ||
      anchors.length > 1 ||
      (!!pivots.length && rows.length > pivots.length) ||
      (fork && anchors.some(({ o }) => o.t.from !== c));
    const recorded = edits.get(id);
    const edit =
      !off && (!pivots.length || recorded?.text !== undefined)
        ? recorded
        : undefined;
    const context = JSON.stringify(rows.map(({ o }) => [o.key, o.t.now]));
    const reconsider = !!edit?.context && edit.context !== context;
    if (reconsider)
      causes.push(
        "Your earlier review is preserved. The choices affecting this scene have changed.",
      );
    const status: Status = off
      ? "Off route"
      : reconsider
        ? "Check fit"
        : edit
          ? "Resolved"
          : check
            ? "Check fit"
            : pivots.length
              ? "Chosen"
              : fork
                ? "Decision"
                : "Affected";
    const main =
      pivots.at(-1) ??
      anchors.at(-1) ??
      (strongest?.r.change
        ? strongest
        : (rows.find((v) => v.r.change) ?? strongest));
    const lines = anchors.length
      ? anchors.map(({ r, o }) =>
          o.t.from === c && !o.t.root
            ? [...new Set([c.text || c.summary, o.label, o.t.now])]
                .filter(Boolean)
                .join("\n\n")
            : r.proposal,
        )
      : [main?.r.proposal || ""];
    // Keep every independent consequence. Use only one treatment for a
    // shared scene, with the other active premises as context.
    for (const { o, r } of rows)
      if (r.change && !r.anchor && o !== main?.o && o.t.now)
        lines.unshift(o.t.now);
    const suggestion = [...new Set(lines)].join("\n\n");
    const change =
      !off && (edit ? edit.text !== undefined : rows.some(({ r }) => r.change));
    const proposal = change ? (edit?.text ?? suggestion) : c.text;
    impacts.set(id, {
      source: c,
      number: rank.get(id)!,
      change,
      anchor: !!anchors.length,
      score: main?.r.score ?? 0,
      title:
        edit?.writer && edit.text
          ? revisedTitle(c.title, c.text, edit.text)
          : change && !edit
            ? (main?.r.title ?? c.title)
            : c.title,
      proposal,
      suggestion,
      status,
      causes,
      reason: causes.join("\n"),
      fork,
      context,
      resolved: !!edit,
    });
  }
  return { graph, base, route, active, picked, impacts, live, rank };
}
export type Result = ReturnType<typeof simulate>;
export function combined(s: Story, result: Result, reviewedOnly = false) {
  const { active, impacts, base } = result;
  if (!active.length) throw Error("Choose an available decision first");
  const rows = base.scenes
    .filter((c) => !c.alternative)
    .map(
      (source, i) =>
        (reviewedOnly && impacts.get(source.id)?.status !== "Resolved"
          ? undefined
          : impacts.get(source.id)) ?? {
          source,
          number: i + 1,
          anchor: false,
          change: false,
          proposal: source.text,
          title: source.title,
          reason: "",
          score: 0,
        },
    );
  const d = materialize(
    base,
    { ...active[0].t, root: undefined, cast: [] },
    rows,
  );
  d.planSource = s.id;
  d.title =
    s.title +
    " · " +
    active.length +
    (active.length === 1 ? " choice" : " choices");
  d.prompt = [
    s.prompt,
    ...active.map((o) => "#" + o.number + " " + o.label + " — " + o.t.now),
  ].join("\n");
  for (const c of d.scenes) {
    const at = active.filter((o) => o.t.from.id === c.id);
    if (at.length) {
      c.result = at.map((o) => o.label).join(" · ");
      if (at.some((o) => o.next)) delete c.choices;
    }
  }
  return d;
}
