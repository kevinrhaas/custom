import { crossing } from "./crossing";
import { library, structures } from "./library";
export const colors = [
  "#a280ff",
  "#36d6cc",
  "#ffa760",
  "#ff769b",
  "#60aaff",
  "#abde68",
  "#f4cf52",
];
export const uid = () => crypto.randomUUID();
export const formats = [
  "Feature film",
  "TV episode",
  "Novel",
  "Short story",
  "Game",
  "Stage play",
  "Audio drama",
];
export const modes = ["Mixed", "Narrative", "Dialogue", "Outline"];
export const categories = [
  "Characters",
  "Locations",
  "Objects",
  "Goals",
] as const;
export type Kind = (typeof categories)[number];
export interface Item {
  gameMap?: string;
  gameAnchor?: string;
  id: string;
  kind: Kind;
  name: string;
  role: string;
  notes: string;
  pic: number;
}
export interface Arc {
  id: string;
  name: string;
  color: string;
  notes: string;
}
export interface Act {
  id: string;
  name: string;
}
export interface Edge {
  from: string;
  to: string;
  arc: string;
  note: string;
}
export interface Scene {
  encounter?: string;
  // Optional Paths coordinates. Freeform keeps its own x, y and z.
  pathPosition?: { x: number; y: number };
  journey?: { person: string; goal: string; shift: string; value: number }[];
  narration?: boolean;
  alternative?: import("./alternatives").Alternative;
  source?: {
    unit: number;
    heading: string;
    kind: string;
    mentions: string[];
    attributions?: Record<string, string>;
    speakers?: Record<string, string>;
    singleBreak?: boolean;
    inline?: boolean;
  };
  sceneType?: string;
  symbol?: string;
  showFrame?: boolean;
  choices?: import("./decisions").Decision[];
  result?: string;
  ripple?: number;
  id: string;
  title: string;
  act: string;
  arc: string;
  refs: string[];
  art: number;
  summary: string;
  text: string;
  beat: string;
  minutes: number;
  play: number;
  x: number;
  y: number;
  z: number;
}
export interface Story {
  investigation?: import("./burnt/case").Investigation;
  flowLayoutReady?: boolean;
  planSource?: string;
  simulation?: import("./simulation").Simulation;
  threads?: import("./flowEdit").Thread[];
  iconPack?: import("./motifs").Pack;
  staged?: boolean;
  castReviewed?: boolean;
  edition?: string;
  sample?: boolean;
  parent?: string;
  version?: string;
  id: string;
  updated: number;
  title: string;
  prompt: string;
  theme: string;
  format: string;
  target: number;
  mode: string;
  structure: string;
  acts: Act[];
  arcs: Arc[];
  items: Item[];
  scenes: Scene[];
  edges: Edge[];
}
export const item = (
  kind: Kind,
  name: string,
  notes = "",
  role = "",
  pic = -1,
): Item => ({ kind, id: uid(), name, notes, role, pic });
export const act = (name: string) => ({ id: uid(), name });
export const arc = (name: string, i: number, notes = "") => ({
  id: uid(),
  name,
  color: colors[i % colors.length],
  notes,
});
export const edge = (from: string, to: string, arc: string, note = "") => ({
  from,
  to,
  arc,
  note,
});
export const isBook = (s: Pick<Story, "format">) =>
  ["Novel", "Short story"].includes(s.format);
export const words = (t: string) => t.trim().match(/\S+/g)?.length || 0;
export function duration(n: number, book = false) {
  if (book) return Math.round(n).toLocaleString() + " words";
  if (n < 60) return Math.round(n * 10) / 10 + " min";
  const m = Math.round(n),
    h = Math.floor(m / 60);
  return (
    [
      h >= 24 ? Math.floor(h / 24) + "d" : "",
      h % 24 ? (h % 24) + "h" : "",
      m % 60 ? (m % 60) + "m" : "",
    ]
      .filter(Boolean)
      .join(" ") || "0 min"
  );
}
// Retain counts only while a scene is in use. Import and generation also
// mutate scene text in place, so check text even when the object is unchanged.
type Counts = { text: string; count: number; spoken?: number };
const counts = new WeakMap<Scene, Counts>();
function sceneCounts(c: Scene, timed: boolean) {
  let metrics = counts.get(c);
  if (!metrics || metrics.text !== c.text) {
    metrics = { text: c.text, count: words(c.text) };
    counts.set(c, metrics);
  }
  if (timed && metrics.spoken === undefined)
    metrics.spoken = words(
      c.text
        .split("\n")
        .filter((t) => !(t === t.toUpperCase() && t.length < 55))
        .join(" "),
    );
  return metrics;
}
export function totals(
  s: Story,
  scenes = s.edition ? s.scenes.filter((c) => !c.alternative) : s.scenes,
) {
  let count = 0,
    plan = 0,
    play = 0,
    spoken = 0;
  for (const c of scenes) {
    plan += c.minutes;
    play += s.format === "Game" ? c.play : 0;
    const metrics = sceneCounts(c, !isBook(s));
    count += metrics.count;
    spoken += metrics.spoken ?? 0;
  }
  const draft = isBook(s) ? count : spoken / 140 + play;
  return {
    count,
    plan: plan + play,
    draft,
    play,
    over: Math.max(draft, plan + play) > s.target + 0.00001,
  };
}
export const defaultTarget = (format: string) =>
  [110, 30, 80000, 3500, 2880, 90, 45][formats.indexOf(format)] || 90;
export function changeFormat(s: Story, format: string) {
  const book = isBook({ format });
  if (isBook(s) !== book)
    for (const c of s.scenes)
      c.minutes = Math.round(c.minutes * (book ? 140 : 1 / 140) * 10) / 10;
  s.format = format;
  s.target = defaultTarget(format);
}
export function blank(): Story {
  return {
    flowLayoutReady: true,
    id: uid(),
    updated: Date.now(),
    title: "Untitled story",
    prompt: "",
    theme: "",
    format: formats[0],
    target: 110,
    mode: modes[0],
    structure: "Three acts",
    acts: ["Setup", "Confrontation", "Resolution"].map(act),
    arcs: [arc("Main plot", 0)],
    items: [],
    scenes: [],
    edges: [],
  };
}
export function scene(s: Story, a = s.acts[0].id, r = s.arcs[0].id): Scene {
  const last = s.scenes.filter((c) => c.act === a).at(-1);
  return {
    id: uid(),
    title: "New scene",
    act: a,
    arc: r,
    refs: [],
    art: -1,
    summary: "",
    text: "",
    beat: "",
    minutes: isBook(s) ? 500 : 3,
    play: 0,
    x: last ? last.x + 310 : 0,
    y: last?.y || 0,
    z: 0,
  };
}
export function duplicateScene(source: Scene): Scene {
  const copy = structuredClone(source);
  copy.id = uid();
  copy.title += " copy";
  copy.x += 40;
  copy.y += 205;
  copy.choices = [];
  // Let Paths place the new card automatically, clear of its original.
  delete copy.encounter;
  delete copy.pathPosition;
  return copy;
}
export function removeScenes(s: Story, ids: Set<string>) {
  s.scenes = s.scenes.filter((c) => !ids.has(c.id));
  if (s.threads)
    s.threads = s.threads.filter((t) => !ids.has(t.from) && !ids.has(t.to));
  for (const c of s.scenes)
    if (c.choices) c.choices = c.choices.filter((v) => !ids.has(v.next));
  s.edges = s.edges.filter((e) => !ids.has(e.from) && !ids.has(e.to));
}
export function order(s: Story) {
  const rank = new Map(s.acts.map((a, i) => [a.id, i]));
  s.scenes.sort((a, b) => rank.get(a.act)! - rank.get(b.act)!);
}
export const W = 224,
  H = 174,
  DX = 325;
export const pathCoordinateLimit = 100_000_000;
export function arrange(s: Story) {
  order(s);
  let col = 0;
  for (const a of s.acts) {
    const list = s.scenes.filter((c) => c.act === a.id);
    const height =
      list.length === 2 && s.arcs.length > 1
        ? 2
        : list.length <= 2
          ? 1
          : list.length <= 6
            ? Math.ceil(list.length / 2)
            : Math.max(3, Math.ceil(Math.sqrt(s.scenes.length / 2)));
    list.forEach((c, i) => {
      const split = list.length === 5,
        x = split ? Number(i > 1) : Math.floor(i / height),
        rows = split ? (x ? 3 : 2) : Math.min(height, list.length - x * height);
      c.x = (col + x) * DX;
      c.y =
        ((split ? i - x * 2 : i % height) - (rows - 1) / 2) *
        (rows === 2 ? 284 : 222);
      c.z = (s.arcs.findIndex((r) => r.id === c.arc) % 4) * 60;
    });
    col += Math.max(1, Math.ceil(list.length / height));
  }
}
export function example() {
  const s = blank();
  s.title = "The Last Signal";
  s.format = "TV episode";
  s.target = 30;
  s.theme = "What do we owe the people we have lost?";
  s.prompt =
    "A radio astronomer receives a distress call in the voice of her brother, twelve years after his ship disappeared. The signal is dated tomorrow.";
  s.arcs = [
    arc(
      "The Signal",
      0,
      "Track the source of a transmission sent through time.",
    ),
    arc("Mira & Elias", 1, "A sister learns to let her brother go."),
    arc(
      "The Conspiracy",
      2,
      "The true purpose of the rescue mission comes to light.",
    ),
  ];
  const people = [
    [
      "Mira Chen",
      "Protagonist",
      "An astronomer who can hear patterns in noise. She mistakes guilt for loyalty.",
    ],
    [
      "Elias Chen",
      "Brother",
      "A pilot lost in a survey accident. He wants his sister to stop looking.",
    ],
    [
      "Vera Okafor",
      "Commander",
      "She buried the first warning to protect the evacuation.",
    ],
    [
      "Ren Ito",
      "Engineer",
      "He wants to build a bridge across time, even at the cost of his own future.",
    ],
    [
      "Dr. Vale",
      "Antagonist",
      "An archivist who would trade a living city for its perfect memory.",
    ],
  ];
  s.items = people.map(([n, r, d], i) => item("Characters", n, d, r, i));
  for (const [i, loc] of [
    "Hale Observatory",
    "Relay Station",
    "Kestrel Wreck",
    "The Monolith",
    "Orbital Bridge",
    "The Helix",
    "Eden Shore",
  ].entries())
    s.items.push(
      item(
        "Locations",
        loc,
        [
          "A mountain station in its last night of service.",
          "A chamber filled with borrowed voices.",
          "Half buried beneath the twin suns.",
          "A doorway outside time.",
          "Where the last ships gather.",
          "A narrow corridor through the debris.",
          "The first habitable world beyond the rift.",
        ][i],
      ),
    );
  for (const [n, d] of [
    ["Black box", "The last eight minutes of the Kestrel."],
    ["Phase key", "Opens the gate exactly once."],
    ["Signal recorder", "Carries a message from tomorrow."],
  ])
    s.items.push(item("Objects", n, d));
  for (const name of ["Find Elias", "Save the fleet", "Expose the cover-up"])
    s.items.push(item("Goals", name));
  const rows: [
    string,
    number,
    number,
    number,
    number[],
    number,
    string,
    string,
    string,
  ][] = [
    [
      "First Contact",
      0,
      0,
      0,
      [0, 3, 1, 14, 15],
      3,
      "Inciting incident",
      "Mira catches a distress call in her brother’s voice. The time stamp reads tomorrow.",
      "The dish shudders to a stop. A whistle rises through the static. Three notes. Mira whistles a fourth.\n\nELIAS\nYou still get that last note wrong.\n\nMIRA\nI do it so you’ll correct me.\n\nREN\nThat signal is dated tomorrow.",
    ],
    [
      "The Cipher",
      1,
      0,
      1,
      [0, 3, 14, 15],
      4,
      "Breakthrough",
      "The pauses in the recording trace a path to an uncharted moon. Ren finds a second message folded into the first.",
      "Ren turns the volume all the way down. The silence draws a map.\n\nREN\nHe sent us the spaces between the words.\n\nMIRA\nThere are two sets of coordinates. Which one is home?",
    ],
    [
      "Buried Truth",
      1,
      2,
      2,
      [2, 4, 12, 17],
      4,
      "Complication",
      "Vera recovers the black box. Vale orders her to destroy it before Mira sees the manifest.",
      "Vera wipes a thumb across the names. Hers is the last.\n\nVERA\nWe never left the ground.\n\nDR. VALE\nThen make sure the box never tells them why.",
    ],
    [
      "The Monolith",
      1,
      0,
      3,
      [0, 3, 13, 15],
      5,
      "Midpoint",
      "A stone gate projects the last day of every ship it has swallowed. Mira can bring back just one.",
      "A shadow climbs the face of the stone against the setting sun. Mira steps into it. A thousand engines start.\n\nMIRA\nI can hear every ship we lost.\n\nREN\nWhich one can hear us?",
    ],
    [
      "Across Time",
      1,
      1,
      4,
      [0, 1, 14, 15],
      4,
      "Reversal",
      "Elias appears on the bridge, still twenty-three. He reveals that his rescue would erase the evacuation.",
      "MIRA\nYou haven’t aged.\n\nELIAS\nYou have. I was hoping you would.",
    ],
    [
      "Escape Velocity",
      1,
      2,
      6,
      [2, 3, 4, 12, 16, 17],
      6,
      "Climax",
      "Vera broadcasts the manifest and turns her ship across Vale’s path. Ren uses the opening to lead the fleet through.",
      "A hundred cabin lights blink on in answer. Vera cuts her engines.\n\nVERA\nNow, Ren. While they can see us.\n\nREN\nThe last transport has cleared the gate.",
    ],
    [
      "A New Dawn",
      2,
      0,
      7,
      [0, 1, 13, 16],
      4,
      "Resolution",
      "Mira spends the key on the fleet. On the far shore, she records four notes for the next person listening.",
      "Mira sets the receiver in the sand and walks toward the water. Behind her, a fourth note rings out, perfectly in tune.\n\nELIAS\nYou changed the ending.\n\nMIRA\nI thought we both deserved one.",
    ],
  ];
  s.scenes = rows.map(
    ([title, a, r, art, refs, minutes, beat, summary, text], i) => ({
      ...scene(s, s.acts[a].id, s.arcs[r].id),
      title,
      sceneType: [
        "Reveal",
        "Investigation",
        "Confrontation",
        "Decision",
        "Reveal",
        "Escape",
        "Resolution",
      ][i],
      art,
      refs: [...refs, 5 + i].map((n) => s.items[n].id),
      minutes,
      beat,
      summary,
      text,
    }),
  );
  s.edges = [
    [0, 1, 0],
    [0, 2, 2],
    [1, 3, 0],
    [1, 4, 1],
    [2, 4, 1],
    [2, 5, 2],
    [3, 6, 0],
    [4, 6, 1],
    [5, 6, 2],
  ].map(([a, b, r]) => edge(s.scenes[a].id, s.scenes[b].id, s.arcs[r].id));
  s.scenes[0].choices = [
    {
      label: "Decode the signal",
      characterId: s.items[0].id,
      next: s.scenes[1].id,
      outcome: "Mira broadcasts the coordinates before Vera can intervene.",
    },
    {
      label: "Search the wreck",
      characterId: s.items[3].id,
      next: s.scenes[2].id,
      outcome:
        "Vera gets to the black box first. The transmission goes unanswered.",
    },
  ];
  s.scenes[1].choices = [
    {
      label: "Open the gate",
      characterId: s.items[3].id,
      next: s.scenes[3].id,
      outcome: "The fleet gets one chance to cross.",
    },
    {
      label: "Follow the second signal",
      characterId: s.items[0].id,
      next: s.scenes[4].id,
      outcome: "The gate connects two different years.",
    },
  ];
  s.scenes[2].choices = [
    {
      label: "Send the manifest to Mira",
      characterId: s.items[2].id,
      next: s.scenes[4].id,
      outcome: "The evacuation becomes part of the rescue.",
    },
    {
      label: "Seize the transmitter",
      characterId: s.items[4].id,
      next: s.scenes[5].id,
      outcome: "The commander must broadcast from her own ship.",
    },
  ];
  // Authored beats for the opening sample. Other stories start unrated.
  const beats: [number, number, number, string, string][] = [
    [
      0,
      0,
      1,
      "Make Elias answer the whistle.",
      "For the first time in twelve years, he answers.",
    ],
    [
      0,
      1,
      0,
      "Get Mira to recognize his voice.",
      "She still knows their four notes.",
    ],
    [
      0,
      3,
      -1,
      "Find out when the call was sent.",
      "The time stamp rules out a recording.",
    ],
    [
      1,
      0,
      2,
      "Plot a course to Elias.",
      "The silence gives her two destinations.",
    ],
    [
      1,
      3,
      1,
      "Separate the two transmissions.",
      "He finds a map in the pauses.",
    ],
    [
      2,
      2,
      -2,
      "Salvage the flight record before Vale does.",
      "Her own name is on the manifest.",
    ],
    [
      2,
      4,
      1,
      "Make Vera destroy the evidence.",
      "He knows what she stands to lose.",
    ],
    [
      3,
      0,
      -1,
      "Bring her brother through the gate.",
      "She can hear a thousand other ships.",
    ],
    [3, 3, 0, "Find a way to reach every ship.", "The gate only works once."],
    [4, 0, -2, "Take Elias home.", "Saving him would erase the evacuation."],
    [
      4,
      1,
      1,
      "Show Mira what her rescue would cost.",
      "He finally sees his sister grown up.",
    ],
    [
      5,
      2,
      2,
      "Get the manifest out to the fleet.",
      "She risks her ship to give Ren an opening.",
    ],
    [
      5,
      3,
      2,
      "Guide the last transport through.",
      "The fleet clears the gate.",
    ],
    [5, 4, -2, "Stop the broadcast.", "The whole fleet sees the manifest."],
    [
      6,
      0,
      1,
      "Get the fleet to safety.",
      "She lets Elias go and leaves a song behind.",
    ],
    [
      6,
      1,
      2,
      "Hear Mira finish their tune.",
      "She gives them both a different ending.",
    ],
  ];
  for (const [i, p, value, goal, shift] of beats)
    (s.scenes[i].journey ??= []).push({
      person: s.items[p].id,
      value,
      goal,
      shift,
    });
  arrange(s);
  return s;
}
const names =
  "Ada Vale|Jonas Reed|Imani Bell|Kai Lin|Otis Gray|Zara Sol|Saffron Wells|Leon North|Ines Moon|Rafi Vega|Eli Park|Ruth Ash|Niko Fox|Tess Ward|Bo Silva|Luz Day|Petra York|Axel Snow|Mina Cruz|Jules River|Jade Blake|Isla Voss|Nell Swift|Theo Knox|Uma Stone|Gus Ryan|Ari Shah|Cass Lake|Rosa Finch|Lee West|Kit Dawn|Alma Ray".split(
    "|",
  );
const traits = [
  [
    "Lead",
    "wants to prove a promise can be kept",
    "asks questions to avoid answering them",
  ],
  ["Ally", "needs to be seen as an equal", "never uses a name twice"],
  ["Rival", "wants the truth buried", "has kept every letter"],
  ["Mentor", "needs a successor", "hides fear behind precise instructions"],
  ["Witness", "wants immunity", "remembers sounds better than faces"],
  ["Outsider", "wants a seat at the table", "speaks only in private"],
  ["Guardian", "will protect a sibling at any cost", "owes the enemy a favor"],
  ["Trickster", "wants one clean escape", "tells the truth as a joke"],
  [
    "Confidant",
    "wants a second chance",
    "can spot every lie except a loved one’s",
  ],
  [
    "Skeptic",
    "needs proof before risking everything",
    "once ignored a warning",
  ],
];
export function addCast(
  s: Story,
  count: number,
  custom: string[] = [],
  depth = 2,
) {
  const existing = new Set(
    s.items
      .filter((i) => i.kind === "Characters")
      .map((i) => i.name.toLowerCase()),
  );
  let next = 0;
  for (let j = 0; j < count; j++) {
    let name = custom[j]?.trim() || "";
    if (name && existing.has(name.toLowerCase())) continue;
    while (!name || existing.has(name.toLowerCase())) {
      name =
        names[next % names.length] +
        (next >= names.length
          ? " " + (Math.floor(next / names.length) + 1)
          : "");
      next++;
    }
    const k = existing.size,
      [role, desire, secret] = traits[k % traits.length],
      other = s.items.filter((i) => i.kind === "Characters")[Math.floor(k / 2)];
    const note =
      depth === 0
        ? ""
        : name +
          " " +
          desire +
          "." +
          (depth >= 2 ? " In private, " + name + " " + secret + "." : "") +
          (depth >= 3 && other
            ? " A debt to " + other.name + " puts that desire at risk."
            : "");
    s.items.push(item("Characters", name, note, role, k < 8 ? k : -1));
    existing.add(name.toLowerCase());
  }
}
export function parseCast(p: string) {
  const skip =
    /^(The|A|An|When|While|After|Before|Story|Write|Once|In|On|At|My|His|Her|It|She|He|They|Two|One|Three|This|But|Then|There|With|Our|And|Characters|Cast|Title|As|I|Set|Create|Make|Add|About|From|TV|New York|Chicago|London|Paris)$/i;
  return [
    ...new Set(
      [...p.matchAll(/\b(?:[A-Z][\p{L}'’-]+)(?: [A-Z][\p{L}'’-]+)?/gu)]
        .map((m) =>
          m[0]
            .split(" ")
            .filter((n) => !skip.test(n))
            .join(" "),
        )
        .filter((n) => n && !skip.test(n)),
    ),
  ];
}
export const settings = {
  title: "",
  prompt: "",
  theme: "",
  place: "",
  prop: "",
  goal: "",
  cast: "",
  extra: 0,
  depth: 2,
  plot: 2,
  format: "Feature film",
  target: 110,
  mode: "Mixed",
  structure: "Three acts" as keyof typeof structures,
  templates: [] as number[],
  keep: false,
  chapters: 1,
};
export type Options = typeof settings;
const intents = [
  [
    "The request",
    "asks for help",
    "Who else knows about this?",
    "Only the person who sent it.",
  ],
  ["The bargain", "makes an offer", "Name your price.", "Take me with you."],
  [
    "No way back",
    "cuts off the way home",
    "We can still turn back.",
    "Look behind you.",
  ],
  [
    "A test of faith",
    "demands proof",
    "You said you had evidence.",
    "I said I knew where to find it.",
  ],
  [
    "The other side",
    "lets the silence linger",
    "How long have you known?",
    "Since before we met.",
  ],
  [
    "A broken pact",
    "walks away from the deal",
    "That wasn’t the agreement.",
    "Neither was leaving me behind.",
  ],
  [
    "The last chance",
    "puts everything on the line",
    "What if I’m wrong?",
    "Then we find out together.",
  ],
  [
    "What remains",
    "returns to the beginning",
    "Did it matter?",
    "You came back.",
  ],
];
export function generate(o: Options): Story {
  const s = blank(),
    seeds = o.templates.map((i) => library[i]),
    beats = structures[o.structure];
  if (seeds.length) s.sample = true;
  s.format = o.format;
  s.mode = o.mode;
  s.target = o.target;
  s.theme = o.theme;
  s.structure = o.structure;
  s.prompt = o.prompt || seeds.map((v) => v.title).join(" × ");
  s.title =
    o.title.trim() ||
    seeds.map((v) => v.title).join(" × ") ||
    o.prompt.split(/\s+/).slice(0, 5).join(" ") ||
    s.title;
  const parsed = o.cast
    .split(/[,;\n]/)
    .map((v) => v.trim())
    .filter(Boolean);
  const custom = [
    ...new Set([...parsed, ...(o.keep ? seeds.flatMap((v) => v.roles) : [])]),
  ];
  addCast(
    s,
    Math.max(custom.length, seeds.length * 3, 2 + o.depth) + o.extra,
    custom,
    o.depth,
  );
  const people = s.items.slice();
  const fallback = {
    title: "",
    roles: [] as string[],
    goal:
      o.goal ||
      o.theme ||
      o.prompt.match(
        /\b(?:must|tries to|wants to|needs to|has to) ([^.!?]+)/i,
      )?.[1] ||
      "bring the truth to light",
    place:
      o.place ||
      o.prompt.match(/\b(?:in|at) ([^,.!?]+)/i)?.[1]?.slice(0, 48) ||
      "the old station",
    prop: o.prop || "a sealed letter",
    twist: "the evidence implicates the only trusted witness",
    choice: "go public and lose the protection of a friend",
    art: 13,
  };
  const sources = seeds.length ? seeds : [fallback];
  const threads = sources.map((v, i) => {
    const place = item("Locations", (!i && o.place) || v.place),
      prop = item("Objects", (!i && o.prop) || v.prop),
      goal = item("Goals", (!i && o.goal) || v.goal);
    s.items.push(place, prop, goal);
    const cast =
      o.keep && v.roles.length
        ? v.roles.map((n) => people.find((p) => p.name === n)!)
        : people.slice(i * 3, i * 3 + 3);
    const r = arc(
      v.title || "Main plot",
      i,
      goal.name + ". The turn — " + v.twist + ".",
    );
    return { v, place, prop, goal, cast, r };
  });
  s.arcs = threads.map((t) => t.r);
  if (!seeds.length && o.plot >= 2) s.arcs.push(arc("Trust & betrayal", 1));
  const n = o.chapters * beats.length,
    unit = o.target / n;
  s.acts =
    o.chapters > 1
      ? Array.from({ length: o.chapters }, (_, i) => act("Chapter " + (i + 1)))
      : o.structure === "Five acts"
        ? [
            "Setup",
            "Rising action",
            "Climax",
            "Falling action",
            "Resolution",
          ].map(act)
        : s.acts;
  const last = new Map<string, string>();
  for (let i = 0; i < n; i++) {
    const j = i % beats.length,
      k = Math.round((7 * j) / (beats.length - 1)),
      t = threads[i % threads.length],
      other = threads[(i + 1) % threads.length],
      mix = threads.length > 1;
    const chapter = Math.floor(i / beats.length);
    const [name, move, line, reply] = intents[k],
      who = t.cast[0];
    const guest = people[(i + chapter + 1) % people.length];
    const ally = mix ? other.cast[0] : guest.id !== who.id ? guest : people[1];
    const support = t.cast[(chapter + j) % t.cast.length];

    const a = who.name,
      b = ally.name,
      goal = t.goal.name,
      prop = t.prop.name;
    const arcId =
      !seeds.length && o.plot >= 2 && [2, 5].includes(k)
        ? s.arcs[1].id
        : t.r.id;
    const section =
      o.chapters > 1
        ? Math.floor(i / beats.length)
        : s.acts.length === 3
          ? i < n * 0.25
            ? 0
            : i < n * 0.75
              ? 1
              : 2
          : Math.min(
              s.acts.length - 1,
              Math.floor(((i + 0.5) * s.acts.length) / n),
            );
    const c = scene(s, s.acts[section].id, arcId);
    c.title =
      (o.chapters > 1 ? "Ch. " + (section + 1) + " · " : "") +
      (mix ? name + " · " + a.split(" ")[0] : name);
    if (o.structure !== "Three acts")
      c.title =
        (o.chapters > 1 ? "Ch. " + (section + 1) + " · " : "") + beats[j];
    c.beat = beats[j];
    c.sceneType = [
      "Meeting",
      "Negotiation",
      "Chase",
      "Confrontation",
      "Reveal",
      "Suspense",
      "Decision",
      "Resolution",
    ][k];
    c.art = [t.v.art, 10, 15, other.v.art, 13, 8, 5, t.v.art][k];
    const precision = isBook(s) ? 1 : 10;
    c.minutes =
      (Math.round((i + 1) * unit * precision) -
        Math.round(i * unit * precision)) /
      precision;
    if (s.format === "Game") {
      c.play = Math.floor(c.minutes * 0.9);
      c.minutes -= c.play;
    }
    const bridge = mix
      ? " To " + other.goal.name + ", " + b + " needs " + prop + "."
      : "";
    const summary = [
      a + " must " + goal + ". " + b + " arrives with " + prop + ".",
      b + " offers a way to " + goal + ", but insists on choosing the route.",
      a + " takes " + prop + " without permission. The pursuit begins.",
      "Cornered at " +
        t.place.name +
        ", " +
        a +
        " asks " +
        b +
        " to take the blame.",
      o.plot
        ? a + " learns that " + t.v.twist + "."
        : a + " and " + b + " agree on the price of success.",
      b +
        " disappears with " +
        prop +
        ". " +
        a +
        " has until dawn to decide whom to trust.",
      a +
        " must " +
        t.v.choice +
        (mix ? " or destroy the chance to " + other.goal.name : "") +
        ".",
      b +
        " returns to " +
        t.place.name +
        ". " +
        a +
        " leaves " +
        prop +
        " behind for the next traveler.",
    ][k];
    c.summary =
      (!i && o.prompt ? o.prompt + "\n" : "") +
      summary +
      (o.plot >= 1 && [0, 3, 5].includes(k) ? bridge : "") +
      (o.plot >= 3 && k === 5
        ? " A second message arrives in " + a + "’s own handwriting."
        : "");
    if (mix && j === beats.length - 1)
      c.summary +=
        " Together, " +
        threads.map((x) => x.cast[0].name).join(" and ") +
        " agree to " +
        threads.map((x) => x.v.choice).join(", then ") +
        ".";
    if (o.chapters > 1) {
      const obstacle = [
        "a warrant for their arrest",
        "a bridge washed out overnight",
        "a shipment with a false bottom",
        "an ultimatum from an old ally",
        "a map with an entire district missing",
        "an imposter using a stolen name",
        "a strike that brings the city to a halt",
        "a sudden power cut",
        "a message sent ten years too late",
        "a public accusation",
        "a hand-drawn escape plan",
        "the return of a presumed victim",
      ][chapter % 12];
      const partner = people[1 + (chapter % (people.length - 1))];
      if (!j)
        c.summary =
          partner.name + " brings news of " + obstacle + ". " + c.summary;
      if (k === 3)
        c.summary =
          partner.name +
          " traces the origin of " +
          prop +
          " to " +
          t.place.name +
          ". " +
          c.summary;
      if (k === 7 && chapter < o.chapters - 1)
        c.summary =
          partner.name +
          " agrees to hide " +
          prop +
          " until morning. By midnight, someone has already asked for it by name.";
    }
    if (o.structure === "Mystery" && j === 2)
      c.summary =
        b +
        " identifies " +
        prop +
        " as the murder weapon. The timing makes that impossible.";
    if (o.structure === "Heist" && j === 2)
      c.summary =
        "On the third rehearsal, " +
        a +
        " reaches " +
        prop +
        " with eleven seconds to spare. " +
        b +
        " secretly resets the timer.";
    if (o.structure === "Hero’s journey" && j === 2)
      c.summary =
        a +
        " refuses to leave " +
        t.place.name +
        ", convinced that " +
        b +
        " can handle the danger alone.";
    const dialogue =
      a.toUpperCase() + "\n" + line + "\n\n" + b.toUpperCase() + "\n" + reply;
    const prose =
      c.summary +
      " " +
      a +
      " " +
      move +
      "." +
      (o.plot >= 2
        ? [
            " A lock turns on the other side of the door.",
            " Outside, a car idles with the lights off.",
            " The first shot breaks a window.",
            " A second set of footsteps stops just outside.",
            " In the silence that follows, a phone rings.",
            " The last train pulls away.",
            " Nobody moves until the lights come back on.",
            " By morning the place is empty.",
          ][k]
        : "");
    c.text =
      o.mode === "Outline"
        ? ""
        : o.mode === "Narrative"
          ? prose
          : o.mode === "Dialogue"
            ? dialogue
            : prose + "\n\n" + dialogue;
    c.refs = [
      ...new Set([
        who.id,
        ally.id,
        support.id,
        ...people.filter((p) => c.summary.includes(p.name)).map((p) => p.id),
        t.place.id,
        t.prop.id,
        t.goal.id,
        ...(mix ? [other.goal.id] : []),
      ]),
    ];
    const prev = last.get(c.arc);
    if (prev) s.edges.push(edge(prev, c.id, c.arc));
    if (
      i &&
      s.scenes[i - 1].id !== prev &&
      (mix || !prev || k === 6 || o.structure !== "Branching quest")
    )
      s.edges.push(edge(s.scenes[i - 1].id, c.id, c.arc, mix ? prop : ""));
    last.set(c.arc, c.id);
    s.scenes.push(c);
  }
  if (o.structure === "Branching quest") {
    s.edges = [];
    for (let i = 0; i < n; i += 8) {
      const nodes = s.scenes.slice(i, i + 8);
      for (const [a, b] of [
        [0, 1],
        [1, 2],
        [2, 3],
        [2, 4],
        [3, 5],
        [4, 5],
        [5, 6],
        [6, 7],
      ])
        s.edges.push(edge(nodes[a].id, nodes[b].id, nodes[b].arc));
      if (i) s.edges.push(edge(s.scenes[i - 1].id, nodes[0].id, nodes[0].arc));
      nodes[2].choices = [
        {
          label: "Recruit an ally",
          characterId: nodes[2].refs[0],
          next: nodes[3].id,
          outcome: "A former enemy joins the party.",
        },
        {
          label: "Fight alone",
          characterId: nodes[2].refs[1],
          next: nodes[4].id,
          outcome: "The team must win without reinforcements.",
        },
      ];
    }
  }
  if (
    n === 8 &&
    o.structure === "Three acts" &&
    seeds.length === 2 &&
    o.templates.includes(0) &&
    o.templates.includes(1) &&
    !o.prompt &&
    !o.goal &&
    !o.place &&
    !o.prop &&
    !o.cast &&
    o.plot === 2
  ) {
    crossing(
      s,
      threads[o.templates.indexOf(0)].cast,
      threads[o.templates.indexOf(1)].cast,
    );
    if (o.templates[0] === 1) {
      for (const c of s.scenes)
        c.arc = s.arcs[1 - s.arcs.findIndex((a) => a.id === c.arc)].id;
      for (const e of s.edges) e.arc = s.scenes.find((c) => c.id === e.to)!.arc;
    }
  }
  if (seeds.length) {
    const byId = new Map(s.scenes.map((c) => [c.id, c]));
    const outgoing = new Map<string, Set<string>>();
    for (const e of s.edges) {
      const targets = outgoing.get(e.from) ?? new Set<string>();
      targets.add(e.to);
      outgoing.set(e.from, targets);
    }
    for (const c of s.scenes) {
      const fork = outgoing.get(c.id);
      if (!fork || fork.size < 2 || c.choices?.length) continue;
      const cast = people.filter((p) => c.refs.includes(p.id));
      c.choices = [...fork].map((next, i) => ({
        next,
        label: byId.get(next)!.title,
        outcome: byId.get(next)!.summary,
        characterId: cast[i % cast.length]?.id,
      }));
    }
  }
  arrange(s);
  return s;
}
