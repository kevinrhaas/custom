import { test } from "node:test";
import assert from "node:assert/strict";
import { acceptContinuity, continuityRequest } from "../src/continuity";
import { example, edge } from "../src/model";
import { ledger, record, budget, clearUsage } from "../src/usage";
import { review, materialize, type Edits, type Edit } from "../src/reflow";
import { describe, setting, stageEdition } from "../src/places";
import { readFileSync } from "node:fs";
import { buildEdition } from "../src/edition";
import { alternatives } from "../src/alternatives";
import { turn } from "../src/reflow";
import { readJSON, output } from "../src/files";

test("distant stakes cross quiet scenes, respect overrides and survive a round trip", () => {
  const s = example();
  const [before, pivot, quiet, echo, side] = s.scenes;
  s.edges = [
    edge(before.id, pivot.id, pivot.arc),
    edge(pivot.id, quiet.id, quiet.arc),
    edge(quiet.id, echo.id, echo.arc),
    edge(echo.id, before.id, before.arc),
  ];
  for (const c of s.scenes) delete c.choices;
  const prop = s.items.find((p) => p.kind === "Objects")!.id;
  pivot.refs = [prop];
  quiet.refs = [];
  quiet.text = "Rain falls.";
  quiet.summary = "";
  echo.refs = [prop];
  side.refs = [prop];
  const t = {
    from: pivot,
    cast: [],
    decision: "Hide it",
    now: "No recording survives.",
  };
  const rows = review(s, t, 65);
  assert.deepEqual(
    rows.map((r) => r.change),
    [false, true, false, true, false, false, false],
  );
  const overrides: Edits = new Map<string, Edit>([
    [echo.id, "keep"],
    [quiet.id, { text: "Someone listens in the rain." }],
  ]);
  const edited = review(s, t, 65, overrides);
  const d = readJSON(output(materialize(s, t, edited), "json"));
  assert.equal(d.scenes[2].text, "Someone listens in the rain.");
  assert.equal(d.scenes[3].text, echo.text);
  assert.equal(quiet.text, "Rain falls.");
  assert.equal(setting(s, quiet), "Narration");
  assert.equal(describe(quiet), "Rain falls.");
});
test("continuity review cannot rewrite locked scenes or reach outside its group", () => {
  const s = buildEdition(
    "Macbeth",
    JSON.parse(readFileSync("public/editions/macbeth.json", "utf8")),
  );
  const t = turn(
    alternatives(s).find((p) => p.label.startsWith("Buy Banquo"))!,
  );
  const rows = review(s, t, 65);
  const pivot = rows.findIndex((r) => r.source.id === t.from.id);
  const group = rows.slice(pivot, pivot + 4),
    edits: Edits = new Map([[group[1].source.id, { text: "Guard this." }]]);
  const request = continuityRequest(s, t, rows, group, edits, 65);
  assert.match(request, /Guard this/);
  assert.throws(() =>
    acceptContinuity('[[3,"Forbidden","New"]]', group, edits),
  );
  const result = acceptContinuity(
    JSON.stringify(
      group.map((r) => [r.number, "Keep the peace", "Fleance waits."]),
    ),
    group,
    edits,
  );
  assert.ok(group.some((r) => r.anchor));
  assert.equal(
    result.size,
    group.filter((r) => !r.anchor || edits.has(r.source.id)).length,
  );
  assert.equal(result.get(group[1].source.id), edits.get(group[1].source.id));
  assert.equal(review(s, t, 65, result)[pivot + 2].proposal, "Fleance waits.");
});
test("setting upgrades preserve manual settings and text", () => {
  const s = buildEdition(
    "Pride and Prejudice",
    JSON.parse(
      readFileSync("public/editions/pride-and-prejudice.json", "utf8"),
    ),
  );
  const c = s.scenes[0];
  assert.equal(setting(s, c), "Longbourn");
  const text = c.text;
  delete s.staged;
  const p = s.items.find((p) => p.name === "Longbourn")!;
  p.name = "Our house";
  p.notes = "Edited";
  stageEdition(s);
  assert.equal(setting(s, c), "Our house");
  assert.equal(c.text, text);
});
test("token budgets track actual responses separately and never reset a provider window", () => {
  const id = "test",
    window = { kind: "tokens", limit: 5000, remaining: 2500 };
  budget(id, 400);
  record(id, { usage: { input: 100, output: 20 } }, true);
  record(id, { usage: { input: 25, output: 17 } }, false);
  record(id, { windows: [window] }, false);
  const u = ledger(id);
  assert.equal(u.budget - u.input - u.output, 238);
  assert.equal(ledger("other").input, 0);
  clearUsage(id);
  assert.deepEqual(ledger(id).windows, [window]);
  assert.equal(ledger(id).input, 0);
  assert.equal(ledger(id).budget, 400);
});
