import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildEdition, editions } from "../src/edition";
import { graph } from "../src/flowGraph";
import { blank, scene, item, edge } from "../src/model";
import { journey } from "../src/journey";

function story() {
  const s = blank();
  const actor = item("Characters", "Mara Quinn"),
    other = item("Characters", "Kit Quinn"),
    third = item("Characters", "Len Fox"),
    place = item("Locations", "Harbor");
  s.items = [actor, other, third, place];
  s.scenes = [..."abcdefg"].map((id) => ({
    ...scene(s),
    id,
    refs: [place.id],
  }));
  s.scenes[1].refs.push(actor.id, actor.id, other.id, other.id);
  s.scenes[2].refs.push(other.id);
  s.scenes[3].refs.push(actor.id, third.id);
  s.scenes[4].refs.push(actor.id, other.id, third.id);
  s.scenes[6].refs.push(actor.id, other.id);
  s.scenes[6].alternative = {
    from: "b",
    target: "f",
    original: "Go",
    root: "g",
    step: 0,
  };
  s.edges = ["ab", "bc", "bg", "bd", "de", "ce", "ef"].map(([a, b]) =>
    edge(a, b, s.arcs[0].id),
  );
  s.scenes[1].choices = [
    { label: "Go", characterId: actor.id, next: "c", outcome: "" },
    { label: "Wait", characterId: actor.id, next: "g", outcome: "" },
    { label: "Ask", characterId: other.id, next: "d", outcome: "" },
    { label: "Silence", next: "e", outcome: "" },
  ];
  return { s, actor, other, third };
}

test("journey follows source order with actual appearances, direct choices and intervening absences", () => {
  const { s, actor, other, third } = story(),
    original = structuredClone(s);
  const data = journey(s, graph(s, {}, false), actor.id);
  assert.deepEqual(
    data.beats.map((b) => [b.c.id, b.number, b.main]),
    [
      ["b", 2, true],
      ["d", 4, false],
      ["e", 5, true],
    ],
  );
  assert.deepEqual(
    data.absent.map((c) => c.id),
    ["a", "c", "f"],
  );
  assert.deepEqual(
    data.beats.map((b) => b.gap.map((c) => c.id)),
    [[], ["c"], []],
  );
  assert.deepEqual(
    data.beats[0].cast.map((p) => p.id),
    [other.id],
  );
  assert.deepEqual(
    data.beats[0].choices.map((d) => d.label),
    ["Go", "Wait"],
  );
  assert.deepEqual(
    data.partners.map(({ p, count }) => [p.id, count]),
    [
      [other.id, 2],
      [third.id, 2],
    ],
  );
  assert.deepEqual(s, original);
});
test("main route journeys respect alternate paths and source numbers even when the graph is filtered", () => {
  const { s, actor, other } = story();
  const g = graph(s, { b: "d" }, true);
  const route = journey(s, g, actor.id, true);
  assert.deepEqual(
    route.beats.map((b) => b.c.id),
    ["b", "d", "e"],
  );
  assert.deepEqual(
    route.beats.map((b) => b.number),
    [2, 4, 5],
  );
  assert.ok(route.beats.every((b) => b.main && !b.gap.length));
  assert.deepEqual(
    route.absent.map((c) => c.id),
    ["a", "f"],
  );
  assert.deepEqual(
    journey(s, g, other.id, false).beats.map((b) => b.c.id),
    ["b", "c", "e"],
  );
  const alt = journey(s, graph(s, { b: "g" }, true), actor.id, true);
  assert.deepEqual(
    alt.beats.map((b) => b.c.id),
    ["b"],
  );
  assert.deepEqual(
    alt.absent.map((c) => c.id),
    ["a"],
  );
});
test("one person's own lines include solo turns and preserve repetitions without borrowing ambiguous voices", () => {
  const { s, actor, other } = story();
  s.scenes[1].text =
    "MARA (V.O.)\nAgain.\n\nQUINN\nWho?\n\nKIT QUINN\nNow.\n\nMARA\nAgain.\n\nMARA\nJust once more.";
  s.scenes[3].source = {
    unit: 0,
    heading: "",
    kind: "Scene",
    mentions: [other.id],
    attributions: { Mara: actor.id },
  };
  s.scenes[3].text =
    "“Help!” said Mara.\n\n“Nobody knows.”\n\n“Hello,” said Marabelle.";
  s.scenes[4].source = {
    unit: 0,
    heading: "",
    kind: "Scene",
    mentions: [],
    speakers: { Guide: actor.id },
  };
  s.scenes[4].text = "Guide\n\nHold the line.";
  const g = graph(s, {}, false);
  assert.deepEqual(
    journey(s, g, actor.id).beats.map((b) => b.lines),
    [["Again.", "Again.", "Just once more."], ["Help!"], ["Hold the line."]],
  );
  assert.deepEqual(
    journey(s, g, other.id).beats.map((b) => b.lines),
    [["Now."], [], []],
  );
  s.scenes[4].text = "Guide: Stop.\nStranger: Why?";
  assert.deepEqual(journey(s, g, actor.id).beats.at(-1)!.lines, ["Stop."]);
});
test("large edition journeys partition source scenes without counting editorial outlines", () => {
  const title = "The Count of Monte Cristo";
  const meta = editions.get(title)!;
  const s = buildEdition(
    title,
    JSON.parse(readFileSync("public/editions/" + meta.slug + ".json", "utf8")),
  );
  const g = graph(s, {}, false);
  for (const p of g.people) {
    const { beats, absent } = journey(s, g, p.id);
    assert.equal(beats.length, p.count, p.name);
    assert.equal(beats.length + absent.length, meta.cards, p.name);
    assert.ok(
      beats.every((b) => b.c === s.scenes[b.number - 1] && !b.c.alternative),
    );
  }
});
