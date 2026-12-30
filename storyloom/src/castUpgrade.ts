import snapshot from "./castUpgrade.json";
import type { Scene, Story } from "./model";

// Frozen delta for copies made before the passage-by-passage review.
// Indices refer to the edition roster, never to a user's item order.
type Change = [
  index: number,
  signature: number,
  before: number[],
  after: number[],
  mentions: number[],
  cues?: Record<string, number>,
];

function signature(c: Scene) {
  let code = 0;
  for (const char of c.title + "\n" + c.text)
    code = (Math.imul(code, 31) + char.codePointAt(0)!) >>> 0;
  return code;
}

export function upgradeCast(s: Story, cards: Scene[], slug: string) {
  const { names, rows } = snapshot[slug as keyof typeof snapshot];
  const people = s.items.filter((p) => p.kind === "Characters");
  const byName = new Map(people.map((p) => [p.name, p.id]));
  for (const p of people)
    if (byName.get(p.name) !== p.id) byName.delete(p.name);
  const ids = names.map((n) => byName.get(n));
  const characters = new Map(people.map((p) => [p.id, p.name]));
  const protectedIds = new Set(s.threads?.flatMap((t) => [t.from, t.to]));
  const scenes = new Map(s.scenes.map((c) => [c.id, c]));
  for (const [i, hash, before, after, mentions, cues] of rows as Change[]) {
    // The opening two Longbourn rosters predate automatic settings.
    if (slug === "pride-and-prejudice" && i < 2 && s.staged) continue;
    const c = cards[i];
    if (!c?.source || protectedIds.has(c.id) || signature(c) !== hash) continue;
    if ([...before, ...after, ...mentions].some((k) => !ids[k])) continue;
    const assigned = c.refs.filter((id) => characters.has(id));
    if (
      assigned.length !== before.length ||
      !before.every((k) => assigned.includes(ids[k]!))
    )
      continue;
    const on = after.map((k) => ids[k]!);
    // A custom decision creator is an explicit cast edit.
    if (
      c.choices?.some(
        (d) =>
          d.characterId &&
          !on.includes(d.characterId) &&
          !/^(What if|Original) · /.test(d.label) &&
          d.outcome !== "Possible Ink divert",
      )
    )
      continue;
    c.refs = [...on, ...c.refs.filter((id) => !characters.has(id))];
    c.source.mentions = mentions.map((k) => ids[k]!);
    if (cues) {
      const key = c.source.speakers ? "speakers" : "attributions";
      if (!Object.keys(cues).length) delete c.source[key];
      else
        c.source[key] = Object.fromEntries(
          Object.entries(cues).map(([name, k]) => [name, ids[k]!]),
        );
    }
    for (const d of c.choices ?? []) {
      const branch = scenes.get(d.next);
      if (branch?.alternative?.step === 0) {
        const actor = branch.refs[0];
        const name = characters.get(actor);
        const plain = "What if · " + branch.title;
        const named = "What if · " + name + " · " + branch.title;
        if (
          name &&
          d.characterId === actor &&
          !on.includes(actor) &&
          d.label === plain
        ) {
          d.label = named;
        } else if (
          name &&
          on.includes(actor) &&
          !d.characterId &&
          d.label === named
        ) {
          d.label = plain;
          d.characterId = actor;
        }
      }
      if (d.characterId && !on.includes(d.characterId)) delete d.characterId;
    }
  }
}
