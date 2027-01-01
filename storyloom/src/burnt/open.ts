import {
  act,
  arc,
  arrange,
  blank,
  edge,
  item,
  scene,
  totals,
  words,
  type Story,
} from "../model";
import { games } from "./catalog";
import type { Campaign, MapId } from "./types";

const dates: Record<MapId, string> = {
  "1812": "1812",
  "1835": "1835",
  "1871": "1871",
  "1893": "1893 · Fairgrounds",
  "1893_downtown": "1893 · Downtown",
  "1904": "1904",
  "1933": "1933",
};

export function openGame(title: string): Story {
  const game = games.get(title);
  if (!game) throw Error("Unknown game template");
  return buildGame(game);
}

export function buildGame(game: Campaign): Story {
  const s = blank();
  s.title = game.title;
  s.format = "Game";
  s.structure = "Branching quest";
  s.prompt = [
    game.hook,
    "Chicago 4D · Alternate history. The Great Fire destroyed public land records. Private abstracts survived and the 1872 Burnt Records Act helped restore titles. The plot, the cause of the fire, the eugenics conspiracy and the encounters with H. H. Holmes are fictional.",
    "A Jump carries information across time. People and physical evidence stay in their own years.",
  ].join("\n\n");
  s.theme = game.theme;
  s.acts = [...new Set(game.scenes.map((b) => b.chapter))].map(act);
  s.arcs = game.arcs.map((name, i) => arc(name, i));
  const people = new Map(
    Object.entries(game.cast).map(([key, [name, role, notes]]) => [
      key,
      item("Characters", name, notes, role),
    ]),
  );
  const objects = new Map(
    Object.entries(game.objects).map(([key, name]) => [
      key,
      item("Objects", name),
    ]),
  );
  const places = new Map<string, ReturnType<typeof item>>();
  const goals = new Map<string, ReturnType<typeof item>>();
  s.scenes = game.scenes.map((b) => {
    const c = scene(
      s,
      s.acts.find((a) => a.name === b.chapter)!.id,
      s.arcs[b.arc].id,
    );
    c.title = b.title;
    if (b.anchor) c.encounter = b.id;
    c.sceneType = b.type;
    c.symbol = b.symbol;
    c.beat = b.choices ? "Decision" : b.next === null ? "Ending" : b.type;
    const [stage, light] = b.staging.split(" ");
    const location =
      stage + " " + dates[b.year] + " · " + b.location + " - " + light;
    if (!places.has(location))
      places.set(location, {
        ...item("Locations", location, "Chicago 4D map · " + b.year),
        gameMap: b.year,
        ...(b.anchor ? { gameAnchor: b.anchor } : {}),
      });
    if (!goals.has(b.goal)) goals.set(b.goal, item("Goals", b.goal));
    c.refs = [
      ...b.cast.map((key) => people.get(key)!.id),
      places.get(location)!.id,
      goals.get(b.goal)!.id,
      ...b.objects.map((key) => objects.get(key)!.id),
    ];
    c.summary = b.action;
    c.text = [
      b.action,
      ...b.lines.map(
        ([who, line]) => people.get(who)!.name.toUpperCase() + "\n" + line,
      ),
    ].join("\n\n");
    const [actor, shift, value] = b.turn;
    c.journey = [{ person: people.get(actor)!.id, goal: b.goal, shift, value }];
    c.minutes = Math.ceil(words(c.text) / 14) / 10;
    c.play = b.play;
    return c;
  });
  s.items = [
    ...people.values(),
    ...places.values(),
    ...objects.values(),
    ...goals.values(),
  ];
  const byKey = new Map(game.scenes.map((b, i) => [b.id, s.scenes[i]]));
  game.scenes.forEach((b, i) => {
    const c = s.scenes[i];
    if (b.together) {
      for (const key of b.together) {
        const dest = byKey.get(key)!;
        s.edges.push(edge(c.id, dest.id, dest.arc, "Parallel lead"));
      }
    } else if (b.choices) {
      c.choices = b.choices.map(([actor, label, outcome, key]) => {
        const dest = byKey.get(key)!;
        s.edges.push(edge(c.id, dest.id, dest.arc, label));
        return {
          characterId: people.get(actor)!.id,
          label,
          outcome,
          next: dest.id,
        };
      });
    } else if (b.next !== null) {
      const dest = b.next === undefined ? s.scenes[i + 1] : byKey.get(b.next)!;
      s.edges.push(edge(c.id, dest.id, dest.arc));
    }
  });
  arrange(s);
  // The editor budgets the complete script. Play mode times the selected route.
  s.target = Math.ceil(totals(s).plan / 15) * 15;
  return s;
}
