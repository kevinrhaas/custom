import stories from "./sampleStories.json";
import { act, arc, blank, edge, item, scene, type Story } from "./model";
import { library } from "./library";

// Indexes are local to a single adaptation. Cast order is speaking order;
// additional cast members are present but silent. Omitted next means the
// following scene in reading order, null marks an explicit ending.
interface Sample {
  cast: string[];
  roles: string[];
  theme: string;

  goal: string;
  scenes: {
    title: string;
    type: string;
    location: string;
    cast: number[];
    action: string;
    lines: string[];
    objects: string[];
    next?: number | null;
    choices?: { actor: number; label: string; outcome: string; next: number }[];
  }[];
}
export const samples = new Map<string, Sample>(Object.entries(stories));
export function openSample(title: string): Story {
  const story = samples.get(title)!;
  const seed = library.find((v) => v.title === title)!;
  const s = blank();
  s.sample = true;
  s.title = title + " · Sample";
  s.theme = story.theme;
  s.format =
    seed.medium === "Book"
      ? "Short story"
      : seed.medium === "TV"
        ? "TV episode"
        : seed.medium === "Game"
          ? "Game"
          : "Feature film";
  s.prompt =
    story.goal +
    ". Original short adaptation with alternative paths and newly written dialogue.";
  s.structure = "Three acts";
  s.acts = ["Setup", "Complications", "Outcomes"].map(act);
  s.arcs = [
    arc("Main story", 0, story.goal),
    arc("Alternate path", 1, story.theme),
  ];
  const cast = story.cast.map((name, i) => {
    const parts = story.scenes.filter((v) => v.cast.includes(i));
    const choices = parts.flatMap(
      (c) => c.choices?.filter((d) => d.actor === i).map((d) => d.label) ?? [],
    );
    return item(
      "Characters",
      name,
      [
        story.roles[i],
        "First appearance · " + parts[0].title,
        ...choices.map((v) => "Choice · " + v),
      ].join("\n"),
      story.roles[i],
      i < 8 ? i : -1,
    );
  });
  const goal = item("Goals", story.goal),
    objects = new Map(
      [...new Set(story.scenes.flatMap((v) => v.objects))].map((name) => [
        name,
        item("Objects", name),
      ]),
    );
  const locations = new Map(
    [...new Set(story.scenes.map((v) => v.location))].map((name) => [
      name,
      item("Locations", name),
    ]),
  );
  s.items = [...cast, ...locations.values(), ...objects.values(), goal];
  const forks = story.scenes.flatMap((v, i) => (v.choices ? [i] : []));
  const alternates = new Set(
    story.scenes.flatMap((v) => v.choices?.slice(1).map((d) => d.next) ?? []),
  );
  s.scenes = story.scenes.map((v, i) => {
    const section = i <= forks[0] ? 0 : i <= forks.at(-1)! ? 1 : 2;
    const c = scene(
      s,
      s.acts[section].id,
      s.arcs[alternates.has(i) ? 1 : 0].id,
    );
    c.title = v.title;
    c.sceneType = v.type;
    c.beat = v.choices
      ? "Choice"
      : i === 0
        ? "Opening"
        : section === 2
          ? "Ending"
          : v.type;
    c.summary = v.action;
    c.refs = [
      ...v.cast.map((k) => cast[k]),
      locations.get(v.location)!,
      goal,
      ...v.objects.map((name) => objects.get(name)!),
    ].map((p) => p.id);
    c.text = [
      v.action,
      ...v.lines.map(
        (line, j) => cast[v.cast[j]].name.toUpperCase() + "\n" + line,
      ),
    ].join("\n\n");
    c.minutes = s.format === "Short story" ? c.text.split(/\s+/).length : 0.5;
    c.play = s.format === "Game" ? 1 : 0;
    return c;
  });
  const columns = s.scenes.map(() => 0);
  const lanes = new Map<number, number>();
  story.scenes.forEach((v, i) => {
    const c = s.scenes[i];
    if (v.choices)
      c.choices = v.choices.map((d) => ({
        label: d.label,
        characterId: cast[d.actor].id,
        outcome: d.outcome,
        next: s.scenes[d.next].id,
      }));
    const next = v.next === undefined ? i + 1 : v.next;
    const targets =
      v.choices?.map((d) => d.next) ??
      (next !== null && next < s.scenes.length ? [next] : []);
    for (const j of targets) {
      const target = s.scenes[j];
      s.edges.push(edge(c.id, target.id, target.arc));
      columns[j] = Math.max(columns[j], columns[i] + 1);
    }
    const lane = lanes.get(columns[i]) ?? 0;
    c.x = columns[i] * 325;
    c.y = lane * 270;
    lanes.set(columns[i], lane + 1);
  });
  s.target = Math.ceil(
    s.scenes.reduce((sum, c) => sum + c.minutes + c.play, 0),
  );
  return s;
}
