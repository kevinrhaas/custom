import { stageEdition } from "./places";
import { addAlternatives, type PathSpec } from "./alternatives";
import catalog from "./editions.json";
import {
  act,
  arc,
  arrange,
  blank,
  edge,
  item,
  scene,
  words,
  isBook,
  type Story,
} from "./model";
import { library } from "./library";
export const editions = new Map(Object.entries(catalog));
type Unit = {
  title: string;
  division: string;
  text: string;
  cast: number[];
  next?: number[];
};
export type EditionData = {
  cast: { name: string; role: string; aliases: string[] }[];
  units: Unit[];
  cards: {
    unit: number;
    start: number;
    inline?: number;
    next?: number[];
    title: string;
    kind: string;
    type: string;
    cast: number[];
    mentions: number[];
    attributions?: Record<string, number>;
    speakers?: Record<string, number>;
    paths?: PathSpec[];
    locations?: string[];
    objects?: string[];
  }[];
};
export async function fetchEdition(key: string, signal: AbortSignal) {
  const meta = editions.get(key)!;
  const res = await fetch(
    "./editions/" + meta.slug + ".json?scenes=4&paths=" + meta.graphSize,
    { signal },
  );
  if (!res.ok) throw Error();
  const data: EditionData = await res.json();
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(
      data.units.map((u) => u.text).join(key === "The Intercept" ? "" : "\n\n"),
    ),
  );
  if (
    Array.from(new Uint8Array(hash), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("") !== meta.sha256
  )
    throw Error();
  return buildEdition(key, data);
}
export function buildEdition(key: string, data: EditionData): Story {
  const meta = editions.get(key)!,
    seed = library.find((t) => t.title === key)!;
  const { cast, units, cards } = data;
  if (cards.length !== meta.cards) throw Error("Edition map unavailable");
  if (units.length !== meta.count || cast.length !== meta.characters)
    throw Error();
  const s = blank();
  s.edition = key;
  s.title = meta.title;
  s.theme = seed.goal;
  s.structure = meta.extent;
  s.prompt = [meta.title, meta.author, meta.extent, meta.url].join("\n");
  s.format =
    seed.medium === "Book"
      ? key === "Sherlock Holmes"
        ? "Short story"
        : "Novel"
      : seed.medium === "Game"
        ? "Game"
        : seed.medium === "Play"
          ? "Stage play"
          : seed.medium === "TV"
            ? "TV episode"
            : "Feature film";
  s.mode = isBook(s)
    ? "Narrative"
    : seed.medium === "TV"
      ? "Dialogue"
      : "Mixed";
  s.items = cast.map((p) =>
    item(
      "Characters",
      p.name,
      p.aliases.length > 1
        ? "Also indexed as " + p.aliases.slice(1).join(", ")
        : "",
      p.role,
    ),
  );
  s.acts = [];
  s.arcs = [arc("Original sequence", 0)];
  function group(u: Unit) {
    const [kind, n] = u.division.split("-");
    if (kind === "act") return "Act " + n;
    if (kind === "episode") return "Episode " + n;
    if (["book", "chapter", "scene", "knot", "letter"].includes(kind)) {
      const size =
        kind === "letter"
          ? 4
          : kind === "book"
            ? 6
            : kind === "knot"
              ? 5
              : units.length > 60
                ? 12
                : units.length > 20
                  ? 6
                  : 3;
      const low = Math.floor((+n - 1) / size) * size + 1;
      const max = Math.max(
        ...units
          .filter((v) => v.division.startsWith(kind + "-"))
          .map((v) => +v.division.split("-")[1]),
      );
      const label = kind[0].toUpperCase() + kind.slice(1);
      return low === max
        ? label + " " + low
        : label + "s " + low + "–" + Math.min(low + size - 1, max);
    }
    if (kind === "a") return meta.title;
    return kind === "epilogue" ? "Epilogue" : "Opening";
  }

  const separator = meta.slug === "lets-learn-english" ? "\n" : "\n\n";
  const paragraphs = units.map((u) => u.text.split(separator));
  const people = s.items.map((p) => p.id);
  const entry = (kind: "Locations" | "Objects", name: string) => {
    let p = s.items.find((v) => v.kind === kind && v.name === name);
    if (!p) {
      p = item(kind, name);
      s.items.push(p);
    }
    return p.id;
  };
  const speakerIds = (map: Record<string, number>) =>
    Object.fromEntries(Object.entries(map).map(([cue, n]) => [cue, people[n]]));

  cards.forEach((card, i) => {
    const unit = units[card.unit],
      next = cards[i + 1];

    const name = group(unit);
    if (s.acts.at(-1)?.name !== name) s.acts.push(act(name));
    const strand =
      card.kind === "Anecdote"
        ? "Embedded stories"
        : card.kind === "Letter"
          ? "Letters"
          : card.kind === "Reflection"
            ? "Reflections"
            : "Original sequence";
    let track = s.arcs.find((a) => a.name === strand);
    if (!track) {
      track = arc(strand, s.arcs.length);
      s.arcs.push(track);
    }
    const c = scene(s, s.acts.at(-1)!.id, track.id);
    c.title = card.title;
    c.art = seed.art;
    // The next piece can begin inside this paragraph (e.g. a stage exit
    // mid-speech). Keep the exact original join for plain text export.
    const end = next?.unit === card.unit ? next : undefined;
    const lines = paragraphs[card.unit].slice(
      card.start,
      end && end.start + (end.inline ? 1 : 0),
    );
    if (end?.inline)
      lines[lines.length - 1] = lines.at(-1)!.slice(0, end.inline);
    c.text = lines.join(separator).slice(card.inline ?? 0);
    c.narration = !card.locations?.length;
    c.sceneType = card.type;
    c.source = {
      unit: card.unit,
      heading:
        /^(act|chapter|episode)-/.test(unit.division) &&
        !unit.title.startsWith("Chapter ")
          ? unit.division.charAt(0).toUpperCase() +
            unit.division.slice(1).replace("-", " ") +
            " · " +
            unit.title
          : unit.title,
      kind: card.kind,
      mentions: card.mentions.map((n) => people[n]),
      ...(card.speakers ? { speakers: speakerIds(card.speakers) } : {}),
      ...(card.attributions
        ? { attributions: speakerIds(card.attributions) }
        : {}),
      ...(card.inline
        ? { inline: true }
        : s.edition === "The Intercept" && card.start
          ? { inline: false }
          : {}),
      ...(separator === "\n" && card.start ? { singleBreak: true } : {}),
    };
    const excerpt = (
      c.text
        .split("\n\n")
        .find(
          (t) => t.length > 48 && t !== unit.title && !t.startsWith("==="),
        ) || c.text
    )
      .trim()
      .replace(/\s+/g, " ");
    c.summary =
      excerpt.length > 175
        ? excerpt.slice(0, 175).replace(/\s+\S*$/, "") + "…"
        : excerpt;
    c.beat = unit.division.replaceAll("-", " ") + " · " + card.kind;
    c.refs = [
      ...card.cast.map((n) => people[n]),
      ...(card.locations || []).map((n) => entry("Locations", n)),
      ...(card.objects || []).map((n) => entry("Objects", n)),
    ];
    c.minutes = isBook(s) ? words(c.text) : Math.ceil(words(c.text) / 14) / 10;
    s.scenes.push(c);
  });
  cards.forEach((card, i) => {
    const from = s.scenes[i];
    const exits = card.next ?? (i + 1 < cards.length ? [i + 1] : []);
    for (const j of exits) {
      const to = s.scenes[j];
      s.edges.push(
        edge(
          from.id,
          to.id,
          to.arc,
          exits.length > 1 ? "Possible Ink divert" : "",
        ),
      );
      if (exits.length > 1) {
        const [actor, label] = [0, to.title];
        (from.choices ??= []).push({
          next: to.id,
          label,
          outcome: "Possible Ink divert",
          ...(from.refs.includes(people[actor])
            ? { characterId: people[actor] }
            : {}),
        });
      }
    }
  });
  s.target = Math.ceil(s.scenes.reduce((n, c) => n + c.minutes, 0));
  addAlternatives(s, cards, people);
  if (s.scenes.length !== meta.graphSize)
    throw Error("Incomplete edition paths");
  arrange(s);
  return stageEdition(s, true);
}
