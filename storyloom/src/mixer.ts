import {
  addCast,
  arc,
  arrange,
  edge,
  generate,
  item,
  settings,
  type Story,
  type Options,
} from "./model";
import { library, structures } from "./library";
export interface Ingredient {
  id: string;
  title: string;
  roles: string[];
  goal: string;
  prop: string;
  place: string;
  twist: string;
  choice: string;
  art: number;
  weight: number;
}
export const templateSeed = (n: number): Ingredient => ({
  ...library[n],
  id: "template-" + n,
  weight: 1,
});
const phrase = (v: string) => v.trim().replace(/[.!?]+$/, "");
const lower = (v: string) => v.charAt(0).toLowerCase() + v.slice(1);
export function savedSeed(s: Story): Ingredient {
  const scenes = s.scenes.filter(
    (c) => !c.alternative && c.source?.kind !== "Front matter",
  );
  const names = (kind: string) => s.items.filter((i) => i.kind === kind);
  const freq = new Map<string, number>();
  for (const c of scenes)
    for (const k of c.refs) freq.set(k, (freq.get(k) ?? 0) + 1);
  const ranked = (kind: string) =>
    names(kind).sort((a, b) => (freq.get(b.id) ?? 0) - (freq.get(a.id) ?? 0));
  const lead = ranked("Characters")
    .slice(0, 3)
    .map((p) => p.name);
  const seed = library.find(
    (v) =>
      v.title === s.edition ||
      s.title === v.title ||
      s.title.startsWith(v.title + " · "),
  );
  const mid =
    scenes.find((c) => c.result) ||
    scenes.find((c) => c.sceneType === "Reveal") ||
    scenes[Math.floor(scenes.length / 2)];
  const decision = scenes
    .flatMap((c) => c.choices ?? [])
    .find(
      (v) =>
        v.label &&
        !v.label.startsWith("Original") &&
        !v.label.startsWith("Follow the published"),
    );
  const cue = mid?.summary || mid?.text || mid?.title || s.theme || s.prompt;
  const action = mid?.result?.split(" · ").at(-1);
  const objective = [
    s.prompt,
    s.theme,
    ...scenes.slice(0, 3).map((c) => c.summary || c.text),
  ]
    .join(" ")
    .match(
      /\b(?:must|needs to|wants to|has to|tries to) ([^.!?\n]{3,100})/i,
    )?.[1];
  return {
    id: s.id,
    title: s.title,
    roles: lead,
    weight: 1,
    art: scenes[0]?.art ?? 0,
    goal: lower(
      phrase(
        ranked("Goals")[0]?.name ||
          seed?.goal ||
          objective ||
          (lead[0]
            ? "keep " + lead[0] + " out of danger"
            : "bring the missing witness home"),
      ),
    ),
    place: ranked("Locations")[0]?.name || seed?.place || "the last refuge",
    prop: ranked("Objects")[0]?.name || seed?.prop || "a sealed message",
    twist: phrase(
      action
        ? "someone has already agreed to " + lower(action)
        : seed?.twist ||
            cue?.split(/[.!?\n]/)[0]?.slice(0, 140) ||
            "the rescue was a trap",
    ),
    choice: lower(
      phrase(
        action ||
          decision?.label.replace(/^What if · /, "") ||
          seed?.choice ||
          "risk everything for a second chance",
      ),
    ),
  };
}
export const tones = {
  Suspenseful: [
    "Someone has scratched a countdown into the door.",
    "How long before they know?",
    "They already do.",
  ],
  Wry: [
    "An impeccably dressed official offers them a receipt for the damage.",
    "Is this the part we rehearsed?",
    "We rehearsed the apology.",
  ],
  Tender: [
    "For a moment they hold on to each other’s hands.",
    "Are you afraid?",
    "Only of going home alone.",
  ],
  Noir: [
    "Rain runs down the glass like ink on a bad cheque.",
    "Who paid you to find me?",
    "The same person who paid me to forget.",
  ],
  Epic: [
    "A bell sounds across the valley and a thousand voices answer.",
    "Will they remember our names?",
    "Give them a reason to.",
  ],
};
export const endings = [
  "Reconciliation",
  "Bittersweet",
  "Last twist",
  "Cliffhanger",
];
export const patterns = ["Interwoven", "Parallel lives", "Collision"];
export const mixDefaults = {
  ...settings,
  mode: "Mixed",
  tone: "Suspenseful" as keyof typeof tones,
  ending: endings[0],
  pattern: patterns[0],
};
export type MixOptions = Options &
  Pick<typeof mixDefaults, "tone" | "ending" | "pattern">;

// Give every input a scene, then assign remaining beats by the largest
// shortfall against each source's requested share.
export function schedule(inputs: Ingredient[], o: MixOptions) {
  const n = structures[o.structure].length * o.chapters;
  const total = inputs.reduce((a, b) => a + b.weight, 0);
  const counts = inputs.map(() => 1);
  const indices = inputs.map((_, i) => i);
  for (let j = inputs.length; j < n; j++) {
    const debt = inputs.map((v, i) => ((j + 1) * v.weight) / total - counts[i]);
    const winner = debt.indexOf(Math.max(...debt));
    indices.push(winner);
    counts[winner]++;
  }
  if (o.pattern === "Parallel lives") indices.sort((a, b) => a - b);
  if (o.pattern === "Collision")
    indices.splice(
      0,
      Math.ceil(n / 2),
      ...indices.slice(0, Math.ceil(n / 2)).sort((a, b) => b - a),
    );
  return indices;
}
export function mixStories(inputs: Ingredient[], o: MixOptions) {
  if (inputs.length < 2 || inputs.length > 4)
    throw Error("Select two to four stories");
  inputs = inputs.map((v) => ({
    ...v,
    roles: v.roles.map((n) => n.trim()).filter(Boolean),
  }));
  const s = generate({ ...o, templates: [], extra: 0 });
  const seats = schedule(inputs, o);
  const title = inputs.map((v) => v.title).join(" × ");
  s.title = o.title.trim() || title;
  s.items = [];
  s.arcs = [];
  s.threads = [];
  const people = [...new Set(inputs.flatMap((v) => v.roles).filter(Boolean))];
  addCast(
    s,
    Math.max(people.length, inputs.length * 3),
    o.keep ? people : [],
    o.depth,
  );
  const cast = s.items.slice();
  const shared = item(
    "Goals",
    phrase(o.goal) || "get everyone home before the border closes",
  );
  const hub = item("Locations", o.place.trim() || inputs[0].place);
  const key = item("Objects", o.prop.trim() || inputs[0].prop);
  s.items.push(shared, hub, key);
  const threads = inputs.map((v, i) => {
    const a = arc(v.title, i, [v.goal, v.twist, v.choice].join(" · "));
    s.arcs.push(a);
    const goal = item("Goals", phrase(v.goal)),
      prop = i === 0 && !o.prop ? key : item("Objects", v.prop),
      place = i === 0 && !o.place ? hub : item("Locations", v.place);
    s.items.push(
      goal,
      ...(prop === key ? [] : [prop]),
      ...(place === hub ? [] : [place]),
    );
    const group = o.keep
      ? v.roles
          .map((name) => cast.find((p) => p.name === name))
          .filter((p) => !!p)
      : [];
    return {
      a,
      goal,
      place,
      prop,
      v,
      group: group.length ? group : cast.slice(i * 3, i * 3 + 3),
    };
  });
  const names = threads.map((t) => t.group[0].name);
  s.prompt = [
    o.prompt,
    o.tone + " · " + o.pattern + " · " + o.ending,
    title,
    "Shared goal — " + shared.name,
    ...threads.map(
      (t, i) => names[i] + " wants to " + t.goal.name + ". " + t.v.twist + ".",
    ),
  ]
    .filter(Boolean)
    .join("\n");
  const beats = structures[o.structure];
  const n = seats.length;
  const seen = new Set<number>();
  const castNames = [...new Set(names)];
  const ending = [
    "They agree to " +
      shared.name +
      ". Each signs the other’s name as witness.",
    "They manage to " +
      shared.name +
      ", but " +
      names[0] +
      " must stay behind. Nobody says goodbye.",
    "Inside the last envelope they find a second set of orders, signed by " +
      names.at(-1) +
      " before any of them met.",
    "Just as they prepare to " +
      shared.name +
      ", a voice on the radio reads back their private agreement, word for word.",
  ][endings.indexOf(o.ending)];
  const [atmosphere, question, reply] = tones[o.tone];
  for (const [i, c] of s.scenes.entries()) {
    const h = seats[i],
      t = threads[h],
      other =
        threads[
          seats[i + 1] !== undefined && seats[i + 1] !== h
            ? seats[i + 1]
            : (h + 1) % threads.length
        ];
    const j = i % beats.length,
      k = Math.round((j * 7) / (beats.length - 1)),
      chapter = Math.floor(i / beats.length);
    const finale = i === n - 1,
      meeting =
        finale ||
        i >=
          n *
            (o.pattern === "Parallel lives"
              ? 0.7
              : o.pattern === "Collision"
                ? 0.5
                : 0);
    const a = t.group[0],
      b =
        (meeting ? other.group : t.group.slice(1)).find((v) => v.id !== a.id) ??
        cast.find((v) => v.id !== a.id)!;
    const site = meeting && (k >= 5 || finale) ? hub : t.place;
    const first = !seen.has(h);
    seen.add(h);
    const intro = first ? a.name + " needs to " + t.goal.name + ". " : "";
    const connection =
      first && meeting && !finale
        ? " " +
          b.name +
          " can help, but needs " +
          t.prop.name +
          " to " +
          other.goal.name +
          "."
        : "";
    const complication =
      o.plot >= 2 && k === 3
        ? " " + b.name + " admits that " + phrase(other.v.twist) + "."
        : "";
    const aim = meeting ? other.goal.name : shared.name;
    const price = o.plot
      ? phrase(t.v.twist)
      : "the two promises cannot both be kept";
    const clue = chapter
      ? [
          "a missing passenger",
          "a counterfeit signature",
          "an intercepted call",
          "a failed exchange",
        ][chapter % 4]
      : t.prop.name;
    const actions = [
      a.name +
        " finds " +
        clue +
        " at " +
        site.name +
        ". " +
        b.name +
        " recognizes the mark on it.",
      b.name +
        " offers a route through " +
        site.name +
        " in exchange for " +
        t.prop.name +
        ".",
      a.name +
        " slips past the guards with " +
        clue +
        ". " +
        b.name +
        " has one chance to cover the escape.",
      b.name +
        " blocks the exit. To " +
        aim +
        ", they need " +
        t.prop.name +
        " intact.",
      a.name +
        " finally sees the cost of the deal. " +
        price.charAt(0).toUpperCase() +
        price.slice(1) +
        ".",
      b.name +
        " puts " +
        key.name +
        " on the table. Whoever takes it must " +
        t.v.choice +
        ".",
      a.name +
        " has to " +
        t.v.choice +
        " or forfeit the chance to " +
        shared.name +
        ".",
      b.name +
        " follows the trail back to " +
        hub.name +
        ". A second crossing will cost twice as much.",
    ];
    const dialogue = [
      ["Where did you get this?", "I was hoping you could tell me."],
      ["I need to " + t.goal.name + ".", "Then give me " + t.prop.name + "."],
      [
        "Keep moving. I can hold them here.",
        "And leave you with all the credit?",
      ],
      ["You said you wanted to " + aim + ".", "I never said what I would pay."],
      ["You knew.", "I knew this much. " + price + "."],
      ["Take it.", "Only if you come with me."],
      ["You want me to " + t.v.choice + "?", "I want us both to live with it."],
      ["Same time tomorrow?", "They know the route. We start again."],
    ];
    const endingLines = [
      ["Sign here. Beside my name.", "This time we go together."],
      ["There’s still a seat.", "Save it for someone who can come back."],
      ["Look at the signature.", "I wrote it before I knew you."],
      ["Who else heard us?", "Turn the radio off. Now."],
    ];
    const [line, response] = finale
      ? endingLines[endings.indexOf(o.ending)]
      : j === beats.length - 2
        ? [
            "If I " + t.v.choice + ", what happens to you?",
            "I lose my chance to " + aim + ".",
          ]
        : dialogue[k];
    const twist =
      o.plot >= 3 && k === 5
        ? " A duplicate arrives bearing " + a.name + "’s signature."
        : "";
    const event = finale
      ? new Intl.ListFormat("en").format(castNames) +
        (castNames.length === 1 ? " arrives at " : " meet at ") +
        site.name +
        ". " +
        ending
      : j === beats.length - 2
        ? a.name +
          " must decide whether to " +
          t.v.choice +
          " or help " +
          b.name +
          " " +
          aim +
          "."
        : actions[k];

    const setup =
      i === 0
        ? [o.prompt.trim(), "Their common aim is to " + shared.name + "."]
            .filter(Boolean)
            .join(" ") + " "
        : "";
    c.title =
      (o.chapters > 1 ? "Ch. " + (chapter + 1) + " · " : "") +
      beats[j] +
      " · " +
      a.name;
    c.arc = t.a.id;
    c.art = t.v.art;
    c.sceneType = finale
      ? "Resolution"
      : j === beats.length - 2
        ? "Decision"
        : c.sceneType;
    c.summary = setup + intro + event + connection + complication + twist;
    const prose = c.summary + (!i ? " " + atmosphere : "");
    const dialogueText = [
      a.name.toUpperCase() +
        "\n" +
        (first && k !== 1 ? "I have to " + t.goal.name + ". " : "") +
        line,
      b.name.toUpperCase() +
        "\n" +
        response +
        (complication
          ? " You should know that " + phrase(other.v.twist) + "."
          : ""),
      ...(i === 0
        ? [
            a.name.toUpperCase() + "\n" + question,
            b.name.toUpperCase() + "\n" + reply,
          ]
        : []),
    ].join("\n\n");
    c.text =
      o.mode === "Outline"
        ? ""
        : o.mode === "Dialogue"
          ? dialogueText
          : o.mode === "Narrative"
            ? prose
            : prose + "\n\n" + dialogueText;
    c.refs = [
      ...new Set([
        a.id,
        b.id,
        site.id,
        t.prop.id,
        t.goal.id,
        shared.id,
        ...(meeting ? [other.goal.id] : []),
        ...(k >= 5 ? [key.id] : []),
        ...(finale ? threads.map((v) => v.group[0].id) : []),
      ]),
    ];
    delete c.choices;
    if (!finale && (j === 2 || j === beats.length - 2)) {
      const fork = o.structure === "Branching quest" && j === 2;
      const next = s.scenes[i + 1].id;
      const stakes = meeting ? other : t;
      c.choices =
        j === beats.length - 2
          ? [
              {
                label: t.v.choice.charAt(0).toUpperCase() + t.v.choice.slice(1),
                characterId: a.id,
                next,
                outcome:
                  a.name +
                  " agrees to " +
                  t.v.choice +
                  ". " +
                  b.name +
                  " must surrender " +
                  key.name +
                  " before they can " +
                  shared.name +
                  ".",
              },
              {
                label: "Back " + b.name + "’s plan to " + aim,
                characterId: a.id,
                next,
                outcome:
                  b.name +
                  " gets a chance to " +
                  aim +
                  ". " +
                  a.name +
                  " has to abandon the plan to " +
                  t.goal.name +
                  ".",
              },
            ]
          : [
              {
                label: "Trust " + b.name + " with " + t.prop.name,
                characterId: a.id,
                next,
                outcome:
                  b.name +
                  " takes custody of " +
                  t.prop.name +
                  " and promises to " +
                  aim +
                  ".",
              },
              {
                label: "Keep " + t.prop.name + " and go alone",
                characterId: a.id,
                next: fork ? s.scenes[i + 2].id : next,
                outcome:
                  a.name +
                  " keeps " +
                  t.prop.name +
                  ". " +
                  b.name +
                  " warns the guards at " +
                  stakes.place.name +
                  ".",
              },
            ];
    }
  }
  if (o.structure !== "Branching quest")
    s.edges = s.scenes
      .slice(1)
      .map((v, i) => edge(s.scenes[i].id, v.id, v.arc));
  else
    for (const e of s.edges) e.arc = s.scenes.find((c) => c.id === e.to)!.arc;
  arrange(s);
  return s;
}
