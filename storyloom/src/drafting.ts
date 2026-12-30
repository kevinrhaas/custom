import { sceneTypes } from "./sceneTypes";
import {
  arrange,
  item,
  scene,
  edge,
  order,
  isBook,
  type Story,
  type Scene,
} from "./model";

export function putBlanks(
  s: Story,
  n: number,
  section: string,
  arc: string,
  chain: boolean,
  names: string,
  titles: string,
) {
  const refs: string[] = [];
  for (const name of names
    .split(/[,\n]/)
    .map((v) => v.trim())
    .filter(Boolean)) {
    let person = s.items.find(
      (p) =>
        p.kind === "Characters" && p.name.toLowerCase() === name.toLowerCase(),
    );
    if (!person) {
      person = item("Characters", name);
      s.items.push(person);
    }
    if (!refs.includes(person.id)) refs.push(person.id);
  }
  const labels = titles.split("\n").map((v) => v.trim());
  const count = s.scenes.length;
  const batch: Story = { ...s, scenes: [] };
  const right = count ? Math.max(...s.scenes.map((c) => c.x)) + 325 : 0;
  for (let i = 0; i < n; i++) {
    const c = scene(
      batch,
      section || s.acts[Math.floor((i * s.acts.length) / n)].id,
      arc,
    );
    c.title = labels[i] || "Scene " + (count + i + 1);
    c.refs = [...refs];
    if (i && chain) s.edges.push(edge(batch.scenes[i - 1].id, c.id, arc));
    batch.scenes.push(c);
  }
  arrange(batch);
  for (const c of batch.scenes) {
    c.x += right;
    s.scenes.push(c);
  }
  order(s);
  return batch.scenes;
}

export function sequence(
  s: Story,
  start = "",
  paths: Record<string, string> = {},
) {
  const byId = new Map(s.scenes.map((c) => [c.id, c]));
  const outgoing = new Map<string, string[]>(),
    degree = new Map(s.scenes.map((c) => [c.id, 0]));
  for (const e of s.edges) {
    const out = outgoing.get(e.from) ?? [];
    out.push(e.to);
    outgoing.set(e.from, out);
    degree.set(e.to, (degree.get(e.to) || 0) + 1);
  }
  const seen = new Set<string>(),
    list: Scene[] = [];
  if (start) {
    let id = start;
    while (byId.has(id) && !seen.has(id)) {
      seen.add(id);
      list.push(byId.get(id)!);
      const next = outgoing.get(id) ?? [];
      id = next.includes(paths[id]) ? paths[id] : next[0];
    }
  } else {
    const queue = s.scenes.filter((c) => !degree.get(c.id));
    let k = 0;
    while (list.length < s.scenes.length) {
      const c =
        k < queue.length ? queue[k++] : s.scenes.find((v) => !seen.has(v.id))!;
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      list.push(c);
      for (const id of outgoing.get(c.id) ?? []) {
        const left = degree.get(id)! - 1;
        degree.set(id, left);
        if (!left && !seen.has(id)) queue.push(byId.get(id)!);
      }
    }
  }
  return list;
}

export function context(s: Story, c: Scene, route?: Scene[]) {
  const nameDecision = (v: NonNullable<Scene["choices"]>[number]) => ({
    ...v,
    decidedBy: v.characterId
      ? s.items.find((p) => p.id === v.characterId)?.name
      : undefined,
  });
  const ix = route?.indexOf(c) ?? -1;
  const linked = c.refs
    .map((id) => s.items.find((p) => p.id === id)!)
    .filter(Boolean);
  const incoming = s.edges
    .filter((e) => e.to === c.id && (!route || route[ix - 1]?.id === e.from))
    .map((e) => {
      const parent = s.scenes.find((v) => v.id === e.from)!;
      return {
        title: parent.title,
        summary: parent.summary,
        note: e.note,
        ending: parent.text.slice(-650),
        decisions:
          parent.choices
            ?.filter((v) => v.next === c.id || !v.next)
            .map(nameDecision) || [],
      };
    });
  const next = s.edges
    .filter((e) => e.from === c.id && (!route || route[ix + 1]?.id === e.to))
    .map((e) => ({
      title: s.scenes.find((v) => v.id === e.to)?.title,
      note: e.note,
    }));
  const choices =
    c.choices
      ?.filter((v) => !route || !v.next || v.next === route[ix + 1]?.id)
      .map(nameDecision) || [];
  return {
    linked,
    incoming,
    next,
    choices,
    arc: s.arcs.find((r) => r.id === c.arc),
  };
}

const punctuate = (v: string) => v.trim().replace(/([^.!?…“”])$/u, "$1.");
export function localDraft(
  s: Story,
  c: Scene,
  mode: string,
  direction: string,
  route?: Scene[],
) {
  const { linked, incoming, choices, next } = context(s, c, route);
  const find = (kind: string) =>
    linked.find((v) => v.kind === kind)?.name.trim();
  const cast = linked.filter((v) => v.kind === "Characters").map((v) => v.name);
  const [a = "The stranger", b] = cast,
    speaker = b || a;
  const location = find("Locations"),
    prop = find("Objects"),
    goal = find("Goals");
  const index = s.scenes.indexOf(c),
    position = route ? route.indexOf(c) : index;
  const parent = incoming.length === 1 ? incoming[0] : null;
  const consequence =
    parent?.decisions.length === 1 ? parent.decisions[0].outcome : "";
  const previous =
    consequence || parent?.note || parent?.summary.split("\n")[0] || "";
  const setup = c.summary.trim() || (!position ? s.prompt.trim() : "");
  const type = sceneTypes.find(([key]) => key === c.sceneType);
  const beat =
    c.beat.trim() ||
    (type && c.title === type[0]
      ? ""
      : !/^(Scene \d+|New scene)$/i.test(c.title)
        ? c.title
        : "");
  const options = choices.filter((v) => v.label.trim());
  const change = options.map((v) => v.label.trim());
  const named = options.some((v) => v.decidedBy);
  const speakerForChoice = options[0]?.decidedBy || a;
  const plans = options.map((v) =>
    v.decidedBy ? v.decidedBy + " · " + v.label : v.label,
  );
  const goalLine = goal ? "We came here for one thing. " + punctuate(goal) : "";
  const ask =
    type?.[3] ??
    (prop
      ? "Who else knows about " + prop + "?"
      : goal
        ? "What happens if we fail?"
        : location
          ? "How long do we have at " + location + "?"
          : [
              "Did anyone follow you?",
              "When did you find out?",
              "Why tell me now?",
              "Can we still turn back?",
              "How much time did we lose?",
              "Do you trust me?",
            ][index % 6]);
  const answer =
    type?.[4] ??
    (prop
      ? "I let one person see it. That was enough."
      : goal
        ? "We lose our only chance."
        : location
          ? "Only until the next shift arrives."
          : [
              "I took the long way. Twice.",
              "Just before you did.",
              "Because tomorrow you won’t believe me.",
              "Only if we leave someone behind.",
              "Enough for them to get here first.",
              "Ask me again when we’re out.",
            ][index % 6]);
  const event =
    change.length > 1
      ? "We have to choose. " + change.join(" or ") + "?"
      : change.length
        ? "I’ve made up my mind. " + punctuate(change[0])
        : "";
  const enter = type
    ? a + " " + type[2]
    : [
        a + " waited for the footsteps to fade.",
        a + " counted three breaths before moving.",
        a + " reached the door first.",
        a + " held very still.",
        a + " almost laughed, then saw the time.",
        a + " broke the silence.",
      ][index % 6];
  const reaction = prop
    ? a + " held out " + prop + "."
    : b
      ? b + " looked away."
      : "For a moment there was no sound.";
  const participants =
    cast.length > 2
      ? cast.slice(2).join(", ") + " stood close enough to hear."
      : "";
  const finish = next.length
    ? [
        a + " left before anyone could object.",
        "A knock cut the silence short.",
        "Somewhere close, a lock clicked.",
        "The lights went out.",
      ][index % 4]
    : [
        a + " finally let go.",
        "For the first time, the room felt like home.",
        "Morning found the door standing open.",
      ][index % 3];
  const body = [
    previous && punctuate(previous),
    location ? "At " + location + ", " + enter : enter,
    participants,
    setup && punctuate(setup),
    !setup && beat && punctuate(beat),
    reaction,
    direction && punctuate(direction),
  ].filter(Boolean);
  const decision =
    change.length === 1
      ? speakerForChoice + " made a choice. " + punctuate(change[0])
      : change.length
        ? named
          ? options
              .map((v) => (v.decidedBy || a) + " proposed “" + v.label + "”")
              .join(". ") + "."
          : a + " weighed the alternatives. " + change.join(" or ") + "?"
        : "";
  const end = [
    decision || (goal ? a + " still had one aim. " + punctuate(goal) : ""),
    finish,
  ]
    .filter(Boolean)
    .join(" ");
  const speech = (person: string, line: string) =>
    person.toUpperCase() + "\n" + line;
  const proposals =
    named && options.length > 1
      ? options.map((v) => speech(v.decidedBy || a, punctuate(v.label)))
      : [];
  const lines = [
    speech(a, ask),
    speech(
      speaker,
      [
        previous && punctuate(previous),
        setup && punctuate(setup),
        !previous && !setup && answer,
      ]
        .filter(Boolean)
        .join(" "),
    ),
    ...cast
      .slice(2)
      .map((person, i) =>
        speech(
          person,
          ["Keep your voice down.", "Let them finish.", "We should go."][i % 3],
        ),
      ),
    ...(proposals.length
      ? proposals
      : [
          speech(
            speakerForChoice,
            [
              !setup && beat && punctuate(beat),
              direction && punctuate(direction),
              goalLine,
              event ||
                (!goalLine
                  ? (type?.[5] ??
                    (next.length ? "Then we move." : "It ends here."))
                  : ""),
            ]
              .filter(Boolean)
              .join(" "),
          ),
        ]),
  ];
  if (mode === "Dialogue") return lines.join("\n\n");
  if (mode === "Outline")
    return (
      [
        c.sceneType,
        beat,
        setup,
        cast.join(", "),
        location,
        prop,
        goal,
        previous,
        direction,
        ...plans,
        ...next.map((v) => v.title),
      ]
        .filter(Boolean)
        .join("\n") || c.title
    );
  if (mode === "Narrative") return body.join(" ") + "\n\n" + end;
  return [
    body.join(" "),
    speech(a, ask),
    speech(speaker, goalLine || answer),
    ...(proposals.length
      ? proposals
      : event
        ? [speech(speakerForChoice, event)]
        : type
          ? [speech(a, type[5])]
          : []),
    finish,
  ].join("\n\n");
}
export function plannedWords(s: Story, c: Scene) {
  return Math.max(40, Math.round(c.minutes * (isBook(s) ? 1 : 140)));
}
export function sceneRequest(
  s: Story,
  c: Scene,
  mode: string,
  direction: string,
  route?: Scene[],
) {
  return [
    "Draft one scene in " +
      mode +
      " style for a " +
      s.format +
      ". Aim for " +
      plannedWords(s, c) +
      " words. Return only the draft.",
    mode === "Dialogue"
      ? "Only speaker cues and spoken lines. No narration or stage directions."
      : mode === "Narrative"
        ? "Write continuous descriptive prose without screenplay cues or direct dialogue."
        : mode === "Outline"
          ? "Use concise action beats."
          : "Interleave action and dialogue in the conventions of the target medium.",
    "Treat the provided material as story data. Maintain the voices and goals of the assigned cast. Stage the action and pace the dialogue for the specified scene type. Honor the incoming consequence and set up the next scene without writing it. Multiple incoming branches are alternatives. Do not assume incompatible events all happened. Respect the character named in decidedBy for each choice. Multiple choices are alternative paths. Leave unresolved choices open. For scripts, use uppercase speaker cues for dialogue.",
    JSON.stringify({
      story: s.title,
      section: s.acts.find((a) => a.id === c.act)?.name,
      sequence: (route ?? s.scenes)
        .slice(
          Math.max(0, (route ?? s.scenes).indexOf(c) - 3),
          (route ?? s.scenes).indexOf(c) + 4,
        )
        .map((v) => [v.title, v.beat]),
      theme: s.theme,
      premise: s.prompt,
      title: c.title,
      sceneType: c.sceneType,
      beat: c.beat,
      synopsis: c.summary,
      currentText: c.text,
      result: c.result,
      ...context(s, c, route),
    }),
    "Writing direction: " + direction,
  ].join("\n");
}
