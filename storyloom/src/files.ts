import { stageEdition } from "./places";
import { migrateLayout } from "./legacyLayout";
import { cleanFlow } from "./flowEdit";
import { packs, subjects } from "./motifs";
import { z } from "zod";
import {
  blank,
  uid,
  scene,
  act,
  item,
  arrange,
  pathCoordinateLimit,
  edge,
  categories,
  formats,
  modes,
  words,
  type Story,
  type Scene,
} from "./model";
const str = z.string(),
  id = str.min(1),
  num = z.number(),
  coordinate = num.min(-pathCoordinateLimit).max(pathCoordinateLimit),
  pos = num.nonnegative();
const schema = z.object({
  investigation: z
    .object({
      spot: id,
      visits: z.array(
        z.object({
          key: id,
          pick: id.optional(),
          question: num.int().min(0).max(2).optional(),
        }),
      ),
      heard: z.array(num.int().min(0).max(4)),
      replies: z.array(num.int().min(0).max(4)).optional(),
      ending: id.optional(),
      guided: z.boolean().optional(),
    })
    .optional(),
  flowLayoutReady: z.boolean().optional(),
  planSource: id.optional(),
  simulation: z
    .object({
      picks: z.array(z.object({ key: id, strength: num.min(1).max(100) })),
      edits: z.array(
        z.object({
          id,
          text: str.optional(),
          context: str.optional(),
          writer: z.boolean().optional(),
        }),
      ),
    })
    .optional(),
  threads: z.array(z.object({ person: id, from: id, to: id })).optional(),
  iconPack: z.enum(packs).optional(),
  staged: z.boolean().optional(),
  castReviewed: z.boolean().optional(),
  edition: str.optional(),
  sample: z.boolean().optional(),
  parent: str.optional(),
  version: str.optional(),
  id,
  updated: num,
  title: str,
  prompt: str,
  theme: str,
  mode: z.enum(modes),
  format: z.enum(formats),
  target: pos,
  structure: str,
  acts: z.array(z.object({ id, name: str })).min(1),
  arcs: z
    .array(
      z.object({
        id,
        name: str,
        notes: str,
        color: str.regex(/^#[0-9a-f]{6}$/i),
      }),
    )
    .min(1),
  items: z.array(
    z.object({
      id,
      name: str,
      role: str,
      notes: str,
      kind: z.enum(categories),
      pic: num.int().min(-1).max(7),
      gameMap: str.optional(),
      gameAnchor: str.optional(),
    }),
  ),
  scenes: z.array(
    z.object({
      encounter: str.optional(),
      sceneType: str.optional(),
      narration: z.boolean().optional(),
      alternative: z
        .object({
          from: id,
          target: id,
          original: str,
          root: id,
          expanded: z.boolean().optional(),
          step: num.int().min(-1).max(2),
        })
        .optional(),
      source: z
        .object({
          unit: num.int().nonnegative(),
          heading: str,
          kind: str,
          mentions: z.array(id),
          attributions: z.record(str, id).optional(),
          speakers: z.record(str, id).optional(),
          singleBreak: z.boolean().optional(),
          inline: z.boolean().optional(),
        })
        .optional(),
      symbol: str.refine((name) => subjects.includes(name)).optional(),
      showFrame: z.boolean().optional(),
      choices: z
        .array(
          z.object({
            label: str,
            next: str,
            outcome: str,
            characterId: id.optional(),
          }),
        )
        .optional(),
      result: str.optional(),
      ripple: pos.optional(),
      id,
      title: str,
      summary: str,
      beat: str,
      text: str,
      act: id,
      arc: id,
      refs: z.array(id),
      art: num.int().min(-1).max(15),
      x: num,
      y: num,
      z: num,
      pathPosition: z.object({ x: coordinate, y: coordinate }).optional(),
      journey: z
        .array(
          z.object({
            person: id,
            goal: str,
            shift: str,
            value: num.int().min(-2).max(2),
          }),
        )
        .optional(),
      minutes: pos,
      play: pos,
    }),
  ),
  edges: z.array(z.object({ from: id, to: id, arc: id, note: str })),
});
export function readJSON(raw: string): Story {
  const s = schema.parse(JSON.parse(raw));
  const rows = [...s.acts, ...s.arcs, ...s.items, ...s.scenes],
    ids = new Set(rows.map((x) => x.id));
  if (
    ids.size !== rows.length ||
    s.scenes.some(
      (c) =>
        !s.acts.some((a) => a.id === c.act) ||
        !s.arcs.some((a) => a.id === c.arc) ||
        c.refs.some((k) => !s.items.some((i) => i.id === k)),
    ) ||
    s.edges.some(
      (e) =>
        ![e.from, e.to].every((id) => s.scenes.some((c) => c.id === id)) ||
        !s.arcs.some((r) => r.id === e.arc),
    )
  )
    throw Error("Invalid references");
  cleanFlow(s);
  return migrateLayout(stageEdition({ ...s, id: uid(), updated: Date.now() }));
}
function placeHeading(text: string) {
  return /^(INT\.?\/EXT\.|INT\.|EXT\.|I\/E\.|EST\.)\s/i.test(text);
}
export function heading(s: Story, c: Scene) {
  if (/^(INT\.?\/EXT\.|INT\.|EXT\.|I\/E\.|EST\.)/i.test(c.title))
    return c.title.toUpperCase();
  const place = s.items.find(
    (p) => p.kind === "Locations" && c.refs.includes(p.id),
  );
  if (place && placeHeading(place.name)) return place.name.toUpperCase();
  return "INT. " + (place?.name || c.title).toUpperCase() + " - DAY";
}
export function output(s: Story, format: string) {
  if (format === "json") return JSON.stringify(s, null, 2);
  if (s.edition && format === "txt")
    return s.scenes
      .filter((c) => !c.alternative)
      .map(
        (c, i) =>
          (i === 0 || (c.source?.inline ?? s.edition === "The Intercept")
            ? ""
            : c.source?.singleBreak
              ? "\n"
              : "\n\n") + c.text,
      )
      .join("");
  const fountain = format === "fountain";
  return (
    (fountain ? "Title: " : "") +
    s.title +
    "\n\n" +
    s.acts
      .map(
        (a) =>
          (fountain ? "# " : "## ") +
          a.name +
          "\n\n" +
          s.scenes
            .filter((c) => c.act === a.id)
            .map(
              (c) =>
                (fountain
                  ? heading(s, c) + "\n\n= " + c.title
                  : "### " + c.title) +
                "\n\n" +
                (c.text || c.summary),
            )
            .join("\n\n"),
      )
      .join("\n\n")
  );
}
export function importText(raw: string, name: string) {
  const s = blank();
  s.title = name.replace(/\.[^.]+$/, "");
  s.acts = [];
  const lines = raw.replace(/\r/g, "").split("\n"),
    buf: string[] = [];
  let title = "",
    section = "",
    header = "",
    started = false;
  function flush() {
    const text = buf.join("\n").trim();
    buf.length = 0;
    if (!text && !title) return;
    if (!s.acts.length) s.acts.push(act(section || "Opening"));
    const c = scene(s, s.acts.at(-1)!.id);
    c.title = title || "Scene " + (s.scenes.length + 1);
    c.text = text;
    c.summary = text.slice(0, 180);
    c.minutes = Math.max(0.1, Math.round(words(text) / 14) / 10);
    function tag(kind: "Locations" | "Characters", n: string) {
      let p = s.items.find((p) => p.name === n && p.kind === kind);
      if (!p) {
        p = item(kind, n);
        s.items.push(p);
      }
      if (!c.refs.includes(p.id)) c.refs.push(p.id);
    }
    if (header) tag("Locations", header.replace(/^\S+\s+/, "").split(" - ")[0]);
    const ls = text.split("\n");
    ls.forEach((t, i) => {
      if (
        !ls[i - 1]?.trim() &&
        ls[i + 1]?.trim() &&
        /^[A-Z][A-Z .’'-]{1,38}$/.test(t.trim())
      )
        tag("Characters", t.trim());
    });
    if (s.scenes.length) s.edges.push(edge(s.scenes.at(-1)!.id, c.id, c.arc));
    s.scenes.push(c);
    title = "";
    header = "";
  }
  for (const line of lines) {
    if (!started && /^Title:\s*/i.test(line)) {
      s.title = line.replace(/^Title:\s*/i, "");
      continue;
    }
    if (!started && line.trim() === s.title) continue;
    if (/^#{1,2} /.test(line)) {
      flush();
      started = true;
      section = line.replace(/^#+ /, "");
      s.acts.push(act(section));
      continue;
    }
    if (
      /^(INT\.?\/EXT\.|INT\.|EXT\.|I\/E\.|EST\.|\.[A-Z]|### |SCENE \d+|CHAPTER \d+)/i.test(
        line,
      )
    ) {
      flush();
      started = true;
      title = line.replace(/^### |^\./, "");
      if (/^(INT|EXT|I\/E|EST)/i.test(line)) header = title;
      continue;
    }
    if (line.startsWith("= ") && title) {
      title = line.slice(2);
      continue;
    }
    buf.push(line);
  }
  flush();
  if (!s.scenes.length) throw Error("Empty file");
  arrange(s);
  return s;
}
export function download(s: Story, format: string) {
  const url = URL.createObjectURL(
    new Blob([output(s, format)], {
      type: format === "json" ? "application/json" : "text/plain",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = (s.title || "Story") + "." + format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
