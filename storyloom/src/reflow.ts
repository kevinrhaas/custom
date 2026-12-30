import type { PathPreview } from "./alternatives";
import { type Scene, type Story, uid } from "./model";

export type Edit =
  "keep" | { text?: string; title?: string; outline?: boolean };
export type Edits = Map<string, Edit>;
export interface Turn {
  from: Scene;
  actor?: string;
  cast: string[];
  decision: string;
  now: string;
  later?: string;
  target?: string;
  ending?: string;
  original?: string;
  root?: string;
}
export function turn(path: PathPreview): Turn {
  return {
    from: path.from,
    actor: path.actor?.id,
    cast: path.beats[0].refs,
    decision: path.label,
    original: path.original,
    root: path.root,
    now: path.beats[0].text || path.beats[0].summary,
    later: path.beats[1].text || path.beats[1].summary,
    target: path.target?.id,
    ending: path.beats[2].text || path.beats[2].summary,
  };
}
export interface Review {
  source: Scene;
  number: number;
  reason: string;
  anchor: boolean;
  change: boolean;
  proposal: string;
  title: string;
  score: number;
}
const terms = (str: string) => str.toLowerCase().match(/[\p{L}]{4,}/gu) ?? [];
const vocabulary = new WeakMap<
  Scene,
  { title: string; summary: string; text: string; terms: string[] }
>();
function keywords(c: Scene) {
  const found = vocabulary.get(c);
  if (
    found &&
    found.title === c.title &&
    found.text === c.text &&
    found.summary === c.summary
  )
    return found.terms;
  const list = [...new Set(terms(c.title + " " + c.summary + " " + c.text))];
  vocabulary.set(c, {
    title: c.title,
    text: c.text,
    summary: c.summary,
    terms: list,
  });
  return list;
}
const stop = new Set(
  terms(
    "this that from then them they what have will would with without after only before over about himself herself their into than through there these some those again against under another must make when instead never should could first",
  ),
);

function treatment(
  c: Scene,
  a: string,
  b: string,
  fact: string,
  choice: string,
  prop: string,
  n: number,
) {
  const subject = prop || "the one thing that could prove it";
  const moves: Record<string, string> = {
    "Indoor discussion": b
      ? "asks " + b + " for a promise of silence."
      : "rehearses the story once, then leaves out the most dangerous part.",
    Meeting: b
      ? "waits until everyone else has left to take " + b + " aside."
      : "leaves a place empty at the table for a witness.",
    Action: "abandons the original plan and goes back for " + subject + ".",
    Chase: "lets the quarry go to protect the only witness.",
    Fight: b
      ? "offers " + b + " a truce before either can strike."
      : "lowers the weapon and demands an explanation.",
    Escape: "doubles back to keep the hiding place a secret.",
    Investigation:
      "checks the account against " +
      (prop || "the testimony of a second witness") +
      ".",
    Reveal: b
      ? "lets " + b + " discover the truth in front of witnesses."
      : "decides who will hear the news first.",
    Romance: b
      ? "risks telling " +
        b +
        " the truth before asking for anything in return."
      : "abandons a carefully prepared lie.",
    Negotiation: b
      ? "offers " + b + " protection in exchange for silence."
      : "withdraws the offer and names a new price.",
    Journey: "breaks the journey to get a warning ahead.",
    Suspense: "keeps silent, waiting for someone else to give the secret away.",
    Confrontation: b
      ? "calls on " + b + " to confirm the account in public."
      : "demands that the accusation be made in public.",
    Aftermath: "takes responsibility before the blame can fall elsewhere.",
    Resolution: "finally makes the whole account public.",
  };
  const alternative = choice.charAt(0).toLowerCase() + choice.slice(1);
  const move = choice
    ? [
        "can no longer " + alternative + " in secret.",
        "agrees to " +
          alternative +
          " only if " +
          (b || "a witness") +
          " accepts the risk as well.",
        "abandons the plan to " + alternative + " and looks for another way.",
        "must decide whether to " +
          alternative +
          " before the news travels further.",
        "delays the decision to " +
          alternative +
          ". " +
          (b || "A rival") +
          " acts first.",
      ][n % 5]
    : moves[c.sceneType || ""] ||
      [
        "decides to test the story before committing to a side.",
        "risks a public denial to buy time.",
        "looks for an ally who still has something to lose.",
        "lets a rival act on the old assumption.",
      ][n % 4];
  const action = a + " " + move;
  return [
    fact + " " + action,
    action + " The reason is finally out in the open. " + fact,
    action + " Word reaches " + (b || a) + " too late. " + fact,
    fact + " " + action,
  ][n % 4];
}

// Follow only real story links. The short editorial lanes supply constraints,
// never extra scenes. A visited set bounds loops and protects independent arcs.
export function review(
  s: Story,
  t: Turn,
  strength: number,
  edits: Edits = new Map(),
): Review[] {
  const source = s.scenes.filter((c) => !c.alternative);
  const byId = new Map(source.map((c) => [c.id, c]));
  const out = new Map<string, string[]>();
  function link(from: string, to: string) {
    if (!byId.has(from) || !byId.has(to)) return;
    const row = out.get(from) ?? [];
    row.push(to);
    out.set(from, row);
  }
  for (const e of s.edges) link(e.from, e.to);
  if (!s.edges.length)
    source.slice(1).forEach((c, i) => link(source[i].id, c.id));
  // A loop can lead back to an earlier point on the way to the decision.
  // Do not rewrite its setup, even if the loop later revisits it.
  const parents = new Map<string, string>([[source[0].id, ""]]);
  for (const id of parents.keys()) {
    if (id === t.from.id) break;
    for (const dest of out.get(id) ?? [])
      if (!parents.has(dest)) parents.set(dest, id);
  }
  const prefix = new Set<string>();
  for (let prior = parents.get(t.from.id); prior; prior = parents.get(prior))
    prefix.add(prior);
  const depths = new Map([[t.from.id, 0]]);
  for (const [id, d] of depths)
    for (const next of out.get(id) ?? [])
      if (!prefix.has(next) && !depths.has(next)) depths.set(next, d + 1);
  const items = new Map(s.items.map((i) => [i.id, i]));
  const name = (id?: string) => items.get(id ?? "")?.name || "";
  const isActor = (id: string) => items.get(id)?.kind === "Characters";
  const cast = new Set(t.cast.filter(isActor));
  if (t.actor) cast.add(t.actor);
  const props = new Set(
    t.from.refs.filter((id) =>
      ["Objects", "Goals"].includes(items.get(id)?.kind || ""),
    ),
  );
  const common = new Map<string, number>();
  for (const c of source)
    for (const id of c.refs) common.set(id, 1 + (common.get(id) || 0));
  const ignore = new Set([
    ...stop,
    ...s.items.filter((i) => isActor(i.id)).flatMap((i) => terms(i.name)),
  ]);
  const keys = new Set(
    terms([t.original, t.decision, t.now, t.later, t.ending].join(" ")).filter(
      (w) => !ignore.has(w),
    ),
  );
  const decisions = new Map<string, { label: string; actor: string }[]>();
  const echoes = new Map<string, string[]>();
  for (const c of s.scenes) {
    const a = c.alternative;
    if (a?.step === 0) {
      const options = decisions.get(a.from) ?? [];
      options.push({ label: a.original, actor: c.refs[0] });
      decisions.set(a.from, options);
      const list = echoes.get(a.from) ?? [];
      list.push(a.target);
      echoes.set(a.from, list);
    }
  }
  const carried = new Map<string, number>();
  const byThread = new Map<string, string[]>();
  for (const th of s.threads || []) {
    const list = byThread.get(th.from) ?? [];
    if (cast.has(th.person)) list.push(th.to);
    byThread.set(th.from, list);
  }
  const impacts = new Map<string, { reason: string; score: number }>();
  const threshold = 90 - strength * 0.55;
  const target = t.target && depths.has(t.target) ? t.target : t.from.id;
  // Score evidence, not simply distance. A key object or an explicit
  // consequence can return many chapters after the actors parted.
  for (const [id, depth] of depths) {
    const c = byId.get(id)!;
    const people = c.refs.filter((k) => cast.has(k));
    const mention = c.source?.mentions.filter((k) => cast.has(k)) || [];
    const prop = c.refs.find((k) => props.has(k));
    const rare = people.find(
      (k) => (common.get(k) || 0) / source.length < 0.42,
    );
    const matches = new Set(keywords(c).filter((w) => keys.has(w)));
    const linked = carried.get(id);
    const evidence: [number, string][] = [
      [0, "No direct dependency found"],
      [depth === 1 ? 45 : 0, "Follows the choice"],
      [
        people.length > 1 ? 72 : rare ? 51 : people.length ? 20 : 0,
        people.map(name).join(" and ") + " on stage",
      ],
      [mention.length ? 21 : 0, "Mentions " + mention.map(name).join(", ")],
      [
        prop ? ((common.get(prop) || 0) / source.length > 0.65 ? 16 : 83) : 0,
        "Shared stake · " + name(prop),
      ],
      [
        matches.size ? Math.min(76, 22 * matches.size) : 0,
        "Shared detail · " + [...matches].slice(0, 3).join(", "),
      ],
      [linked ?? 0, "Linked consequence"],
    ];
    evidence.sort((a, b) => b[0] - a[0]);
    const score = Math.min(
      99,
      Math.round(
        evidence[0][0] +
          evidence[1][0] * 0.55 +
          (depth <= 3 && (people.length || mention.length) ? 16 : 0) +
          (people.length && decisions.has(id) ? 12 : 0),
      ),
    );
    impacts.set(id, {
      reason:
        evidence
          .filter((v) => v[0] > 0)
          .slice(0, 2)
          .map((v) => v[1])
          .join(" · ") || "No direct dependency found",
      score,
    });
    if (
      id === t.from.id ||
      ((id === target || score >= threshold || edits.has(id)) &&
        edits.get(id) !== "keep")
    ) {
      for (const dest of byThread.get(id) ?? []) carried.set(dest, 90);
      for (const dest of echoes.get(id) ?? [])
        if (id !== t.from.id)
          carried.set(
            dest,
            Math.max(carried.get(dest) ?? 0, Math.round(score * 0.74)),
          );
    }
  }
  // Carry the later premise only along routes that actually pass its target.
  const after = new Set([target]);
  for (const id of after)
    for (const next of out.get(id) ?? []) if (depths.has(next)) after.add(next);
  const actor = name(t.actor);
  return source.map((c, i) => {
    const pivot = c.id === t.from.id,
      hit = impacts.get(c.id);
    const middle = t.later && c.id === target;
    const end = t.ending && after.has(c.id) && !out.get(c.id)?.length;
    const anchor = !!(pivot || middle || end);
    const edit = edits.get(c.id);
    const change =
      pivot ||
      !!(hit && edit !== "keep" && (anchor || edit || hit.score >= threshold));
    const points = [
      pivot && "Decision",
      middle && "Later consequence",
      end && "Alternate ending",
    ].filter(Boolean);
    const reason = points.join(" · ") || hit?.reason || "Outside this route";
    const row = {
      source: c,
      number: i + 1,
      reason,
      anchor,
      change,
      score: anchor ? 100 : (hit?.score ?? 0),
    };
    if (!change) return { ...row, proposal: c.text, title: c.title };
    const castHere = c.refs.filter(isActor);
    // A later scene can have several decisions. Prefer an affected participant
    // and avoid staging a reported decision as an appearance.
    const options = decisions
      .get(c.id)
      ?.filter((d) => castHere.includes(d.actor));
    const decision =
      options?.find((d) => d.actor === t.actor) ??
      options?.find((d) => cast.has(d.actor)) ??
      options?.[0];
    const lead =
      decision?.actor || castHere.find((k) => cast.has(k)) || castHere[0];
    const second = castHere.find((k) => k !== lead);
    const fact =
      after.has(c.id) && t.later && edits.get(target) !== "keep"
        ? t.later
        : t.now;
    const consequence = [
      pivot &&
        (t.root ? [actor, t.decision].filter(Boolean).join(" · ") : c.text),
      pivot && t.now,
      middle && t.later,
      end && t.ending,
    ]
      .filter(Boolean)
      .join("\n\n");
    const proposal =
      edit && edit !== "keep" && edit.text !== undefined
        ? edit.text
        : consequence ||
          treatment(
            c,
            name(lead) || actor || "A witness",
            name(second),
            fact,
            decision?.label || "",
            name(c.refs.find((k) => props.has(k))),
            i,
          );
    const title =
      edit && edit !== "keep" && edit.title
        ? edit.title
        : pivot && t.root
          ? t.decision
          : t.root
            ? (end
                ? t.ending
                : middle
                  ? t.later
                  : edit && edit !== "keep" && edit.text !== undefined
                    ? c.title
                    : proposal
                        .replace(fact, "")
                        .trim()
                        .split(/[.?!] /)[0]
              )
                ?.replace(/[.]*$/, "")
                .slice(0, 88) || c.title
            : c.title;
    return { ...row, proposal, title };
  });
}

export function materialize(s: Story, t: Turn, rows: Review[]) {
  const ids = new Set(rows.map((r) => r.source.id));
  const map = (id: string) => (id === t.from.id && t.root ? t.root : id);
  const d = structuredClone({
    ...s,
    scenes: rows.map((r) => r.source),
    edges: s.edges.filter((e) => ids.has(e.from) && ids.has(e.to)),
    threads: s.threads?.filter((e) => ids.has(e.from) && ids.has(e.to)) || [],
  });
  d.id = uid();
  d.updated = Date.now();
  d.title += " · " + t.decision;
  d.prompt +=
    "\nAlternate draft from " +
    t.from.title +
    " · " +
    t.decision +
    "\n" +
    t.now;
  delete d.edition;
  delete d.simulation;
  for (const e of [...d.edges, ...d.threads]) {
    e.from = map(e.from);
    e.to = map(e.to);
  }
  d.scenes.forEach((c, i) => {
    const r = rows[i];
    if (c.choices) {
      c.choices = c.choices.filter(
        (v) =>
          (!v.next || ids.has(v.next)) &&
          !v.label.startsWith("Original · ") &&
          v.label !== "Follow the published story",
      );
      for (const v of c.choices) v.next = map(v.next);
      if (!c.choices.length) delete c.choices;
    }
    if (!r.change) return;
    if (c.id === t.from.id) {
      c.result = t.decision;
      c.id = map(c.id);
      c.refs = [
        ...new Set([
          ...c.refs,
          ...t.cast.filter((id) =>
            s.items.some((p) => p.id === id && p.kind === "Characters"),
          ),
        ]),
      ];
    }
    delete c.source;
    c.ripple = Math.max(1, r.score);
    c.title = r.title;
    c.text = r.proposal;
    c.summary = r.proposal.trim().replace(/\s+/g, " ").slice(0, 220);
  });
  const acts = new Set(d.scenes.map((c) => c.act)),
    arcs = new Set([...d.scenes, ...d.edges].map((c) => c.arc));
  d.acts = d.acts.filter((a) => acts.has(a.id));
  d.arcs = d.arcs.filter((a) => arcs.has(a.id));
  return d;
}
