import rows from "./motifs.json";
import type { Scene, Story } from "./model";
export const packs = [
  "ph",
  "lucide",
  "mdi",
  "fluent-emoji-flat",
  "pixelarticons",
] as const;
export type Pack = (typeof packs)[number];
export const libraries: Record<Pack, [string, string]> = {
  ph: ["Duotone", "Phosphor"],
  lucide: ["Blueprint", "Lucide"],
  mdi: ["Poster", "Material Design Icons"],
  "fluent-emoji-flat": ["Stickers", "Fluent Emoji"],
  pixelarticons: ["Arcade", "Pixelarticons"],
};
export const defaultPack: Pack = "ph";
export const subjects = rows.map((r) => r[0]);
const byWord = new Map<string, string>();
for (const [subject, , , , , , hints] of rows) {
  for (const word of hints.split(" "))
    if (!byWord.has(word)) byWord.set(word, subject);
}
for (const subject of subjects) byWord.set(subject.toLowerCase(), subject);
export function searchSymbols(query: string) {
  const needle = query.trim().toLowerCase();
  return rows
    .filter((row) => (row[0] + " " + row[6]).toLowerCase().includes(needle))
    .map((row) => row[0]);
}
export function suggest(s: Story, c: Scene) {
  const points = new Map<string, number>();
  function add(text: string, weight: number) {
    const hits = new Set<string>();
    for (const word of text.toLowerCase().match(/[a-z]+/g) ?? []) {
      const found = byWord.get(word);
      if (found && found !== "Scene" && !hits.has(word)) {
        points.set(found, (points.get(found) ?? 0) + weight);
        hits.add(word);
      }
    }
  }
  add(c.title, 24);
  if (c.choices?.length)
    points.set("Decision", Math.max(points.get("Decision") || 0, 20));
  add(c.beat, 10);
  add(c.summary.slice(0, 500), 6);
  for (const id of c.refs) {
    const p = s.items.find((p) => p.id === id);
    if (p && p.kind !== "Characters")
      add(
        p.name.replace(/ - (day|morning|night|evening|sunset)$/i, ""),
        p.kind === "Goals" ? 2 : 4,
      );
  }
  add(c.text.slice(0, 650), 1);
  let best = "Scene",
    max = 0;
  for (const [name, score] of points)
    if (score > max) {
      max = score;
      best = name;
    }
  return best;
}
export function symbolFor(s: Story, c: Scene) {
  return c.symbol && subjects.includes(c.symbol) ? c.symbol : suggest(s, c);
}
