import test from "node:test";
import assert from "node:assert/strict";
import {
  arrange,
  duplicateScene,
  example,
  pathCoordinateLimit,
} from "../src/model";
import { readJSON, output } from "../src/files";
import { insert } from "../src/flowEdit";
import { fork } from "../src/decisions";

test("Paths positions round-trip independently of Freeform and story content", () => {
  const s = example();
  const old = readJSON(output(s, "json"));
  assert.ok(old.scenes.every((c) => !("pathPosition" in c)));
  const before = output(s, "fountain");
  s.scenes[0].pathPosition = { x: -341.5, y: 0 };
  s.scenes[2].pathPosition = { x: 27_200_150, y: -19.25 };
  s.scenes[2].x = 860;
  s.scenes[2].z = 18;
  const restored = readJSON(output(s, "json"));
  assert.deepEqual(restored.scenes, s.scenes);
  assert.deepEqual(restored.edges, s.edges);
  assert.equal(output(restored, "fountain"), before);
  arrange(restored);
  assert.deepEqual(restored.scenes[2].pathPosition, s.scenes[2].pathPosition);
  delete restored.scenes[2].pathPosition;
  const reset = readJSON(output(restored, "json"));
  assert.equal(reset.scenes[2].pathPosition, undefined);
  assert.deepEqual(reset.scenes[0].pathPosition, s.scenes[0].pathPosition);
});

test("Paths import rejects missing, nonnumeric or out-of-range coordinates", () => {
  const s = example();
  for (const pathPosition of [
    { x: 0 },
    { x: "10", y: 0 },
    { x: Number.NaN, y: 0 },
    { x: 0, y: -pathCoordinateLimit - 1 },
    { x: pathCoordinateLimit + 1, y: 0 },
  ]) {
    Object.assign(s.scenes[0], { pathPosition });
    assert.throws(() => readJSON(output(s, "json")), /pathPosition/);
  }
});

test("new scenes start in automatic positions while a branch draft keeps existing ones", () => {
  const s = example();
  const source = s.scenes[0];
  source.pathPosition = { x: 120, y: 410 };
  const choice = source.choices![0];
  const copy = duplicateScene(source);
  assert.notEqual(copy.id, source.id);
  assert.equal(copy.pathPosition, undefined);
  assert.equal(copy.title, source.title + " copy");
  assert.deepEqual(copy.choices, []);
  const draft = fork(s, source.id, choice, 30);
  assert.deepEqual(
    draft.scenes.find((c) => c.id === source.id)?.pathPosition,
    source.pathPosition,
  );
  const id = insert(s, source.id, choice.next, "Departure", true);
  assert.equal(s.scenes.find((c) => c.id === id)!.pathPosition, undefined);
  assert.deepEqual(source.pathPosition, { x: 120, y: 410 });
});
