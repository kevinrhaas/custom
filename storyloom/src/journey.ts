import type { Scene, Story } from "./model";
import type { Decision } from "./decisions";
import { dialogueTurns, type Graph, type Person } from "./flowGraph";

export type JourneyBeat = {
  c: Scene;
  number: number;
  main: boolean;
  gap: Scene[];
  cast: Person[];
  choices: Decision[];
  lines: string[];
};

export type Journey = {
  beats: JourneyBeat[];
  partners: { p: Person; count: number }[];
  absent: Scene[];
};

// Use source order for the full story, or follow the active branch through
// merges. Neither card positions nor mentions establish an appearance.
export function journey(
  s: Story,
  g: Graph,
  person: string,
  routeOnly = false,
): Journey {
  const beats: JourneyBeat[] = [];
  const absent: Scene[] = [];
  const counts = new Map<Person, number>();
  const route = new Set(g.route.map((c) => c.id));
  const numbers = new Map(s.scenes.map((c, i) => [c.id, i + 1]));
  let gap: Scene[] = [];
  for (const c of routeOnly ? g.route : s.scenes) {
    // What-if outlines list affected people, not actual appearances.
    // The choices on their originating scenes remain visible.
    if (c.alternative) continue;
    if (!c.refs.includes(person)) {
      absent.push(c);
      if (beats.length) gap.push(c);
      continue;
    }
    // Paths can be filtered to one route even when the writer asks for
    // a journey across the entire manuscript.
    const present =
      g.casts.get(c.id) ??
      [...new Set(c.refs)].flatMap((id) => {
        const p = g.person.get(id);
        return p ? [p] : [];
      });
    const cast = present.filter((p) => p.id !== person);
    for (const p of cast) counts.set(p, (counts.get(p) ?? 0) + 1);
    const lines: string[] = [];
    for (const turn of dialogueTurns(c, present)) {
      if (turn?.p.id !== person) continue;
      const text = turn.text.trim();
      if (text) lines.push(text);
    }
    beats.push({
      c,
      number: numbers.get(c.id) ?? g.byId.get(c.id)!.number,
      main: route.has(c.id),
      gap,
      cast,
      choices: c.choices?.filter((d) => d.characterId === person) ?? [],
      lines,
    });
    gap = [];
  }
  const partners = [...counts]
    .map(([p, count]) => ({ p, count }))
    .sort((a, b) => b.count - a.count);
  return { beats, partners, absent };
}
