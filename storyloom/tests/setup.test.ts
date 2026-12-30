import { test } from "node:test";
import assert from "node:assert/strict";
import {
  setupPatch,
  requestSetup,
  labels,
  shown,
  type Key,
} from "../src/setupWriter";
import { settings } from "../src/model";
test("all setup fields use current values and only selected templates", () => {
  const story = { ...settings, title: "The missing key", templates: [0] };
  for (const k of Object.keys(labels) as Key[]) {
    const text = requestSetup(story, k, "Keep it funny");
    assert.ok(
      text.includes(story.title) &&
        text.includes("Star Wars") &&
        text.includes("Keep it funny"),
    );
    assert.ok(shown(story, k) !== undefined);
  }
  assert.deepEqual(setupPatch(story, "templates", "1, 1, 2", false), {
    templates: [0, 1],
  });
  assert.throws(() => setupPatch(story, "templates", "0,255", false));
});
test("suggestions preserve manual names, reject unsupported settings and respect time units", () => {
  const o = { ...settings, format: "Game", cast: "Kit" };
  assert.deepEqual(setupPatch(o, "prompt", "Mara goes north.", true), {
    prompt: "Mara goes north.",
  });
  assert.deepEqual(setupPatch(o, "target", "48", true), { target: 2880 });
  assert.deepEqual(setupPatch(o, "plot", "rich", true), { plot: 2 });
  assert.deepEqual(setupPatch(o, "mode", "dialogue", true), {
    mode: "Dialogue",
  });
  assert.throws(() => setupPatch(o, "chapters", "1.5", true));
  assert.throws(() => setupPatch(o, "structure", "unlisted", false));
  assert.throws(() => setupPatch(o, "target", "-3", true));
});
