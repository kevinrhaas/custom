import test from "node:test";
import assert from "node:assert/strict";
import { duplicateScene, example } from "../src/model";
import { assign, cleanFlow } from "../src/flowEdit";
import { readJSON, output } from "../src/files";

test("journey notes round-trip and stay attached to the right scene and character", () => {
  const s = example();
  const origin = s.scenes[0],
    [a, b] = s.items;
  assign(s, origin.id, b.id, true);
  origin.journey = [
    { person: a.id, goal: "Get help", shift: "Recognizes a voice", value: -2 },
    { person: b.id, goal: "Find the crew", shift: "A door opens", value: 2 },
  ];
  const copy = readJSON(output(s, "json"));
  assert.deepEqual(copy.scenes[0].journey, origin.journey);
  const duplicate = duplicateScene(origin);
  duplicate.journey![0].goal = "Changed";
  assert.equal(origin.journey[0].goal, "Get help");
  assign(copy, origin.id, b.id, false);
  assert.deepEqual(copy.scenes[0].journey, [origin.journey[0]]);
  copy.items = copy.items.filter((p) => p.id !== a.id);
  cleanFlow(copy);
  assert.equal(copy.scenes[0].journey, undefined);
});

test("journey storage removes non-cast beats, ignores duplicate entries, and rejects invalid scores", () => {
  const s = example();
  const c = s.scenes[0];
  const beat = { person: s.items[0].id, goal: "", shift: "", value: 0 };
  c.journey = [
    beat,
    { ...beat, value: 1 },
    { ...beat, person: "unknown" },
    { ...beat, person: s.items.find((p) => p.kind === "Locations")!.id },
  ];
  assert.deepEqual(readJSON(output(s, "json")).scenes[0].journey, [beat]);
  for (const value of [-3, -0.5, 3]) {
    c.journey = [{ ...beat, value }];
    assert.throws(() => readJSON(output(s, "json")), /journey/);
  }
});
