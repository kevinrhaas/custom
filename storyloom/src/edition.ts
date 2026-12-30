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
};
export async function fetchEdition(key: string, signal: AbortSignal) {
  const meta = editions.get(key)!;
  const res = await fetch("./editions/" + meta.slug + ".json", { signal });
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
  const { cast, units } = data;
  if (units.length !== meta.count || cast.length !== meta.characters)
    throw Error();
  const s = blank();
  s.edition = key;
  s.title = meta.title;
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
  for (const unit of units) {
    const name = group(unit);
    if (s.acts.at(-1)?.name !== name) s.acts.push(act(name));
    const c = scene(s, s.acts.at(-1)!.id);
    c.title = unit.title;
    c.art = seed.art;
    c.text = unit.text;
    c.summary =
      c.text.trim().slice(0, 175).replace(/\s+/g, " ") +
      (c.text.length > 175 ? "…" : "");
    c.beat = unit.division.replaceAll("-", " ");
    c.refs = unit.cast.map((n) => s.items[n].id);
    c.minutes = isBook(s) ? words(c.text) : Math.ceil(words(c.text) / 14) / 10;
    s.scenes.push(c);
  }
  units.forEach((u, i) => {
    for (const j of u.next ?? (i + 1 < units.length ? [i + 1] : [])) {
      s.edges.push(
        edge(
          s.scenes[i].id,
          s.scenes[j].id,
          s.arcs[0].id,
          u.next ? "Possible Ink divert" : "",
        ),
      );
    }
  });
  s.target = Math.ceil(s.scenes.reduce((n, c) => n + c.minutes, 0));
  arrange(s);
  return s;
}
