import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { editions, buildEdition } from "../src/edition";
import {
  combined,
  simulate,
  emptyPlan,
  selectOption,
  optionsFor,
} from "../src/simulation";
import {
  repairPlan,
  applyRepairs,
  estimateRequest,
  parseRevision,
  type Revision,
} from "../src/repair";
import { readJSON, output } from "../src/files";
import { mixStories, mixDefaults, templateSeed } from "../src/mixer";

function edition(key: string) {
  const m = editions.get(key)!;
  const s = buildEdition(
    key,
    JSON.parse(readFileSync("public/editions/" + m.slug + ".json", "utf8")),
  );
  const choices = optionsFor(s).filter((o) => o.t.root);
  const first = choices[0],
    next = choices.find((v) => v.number > first.number)!;
  s.simulation = selectOption(
    selectOption(emptyPlan(), choices, next),
    choices,
    first,
  );
  return s;
}

test("All 16 editions include the whole active plan and only approved text reaches reviewed drafts", () => {
  for (const [key] of editions) {
    const s = edition(key),
      r = simulate(s),
      plan = repairPlan(s, r);
    const first = plan.targets[0];
    const q = plan.request(first, new Map(), "Keep the banter.");
    const data = JSON.parse(q.split("\n").at(-1)!);
    assert.deepEqual(
      data.decisions.map((d: { chosen: string }) => d.chosen),
      r.active.map((o) => o.t.decision),
      key,
    );
    assert.equal(data.target.scene, first.number);
    assert.equal(data.instructions, "Keep the banter.");
    const v: Revision = {
      scene: first.number,
      action: "rewrite",
      reason: "Redirect the witness.",
      text: "MARIA\nBring the witness.",
    };
    const edits = applyRepairs(
      s.simulation!,
      r,
      new Map([[first.source.id, v]]),
    );
    assert.equal(s.simulation!.edits.length, 0);
    const next = readJSON(output({ ...s, simulation: edits }, "json"));
    assert.equal(next.simulation?.edits[0].writer, true);
    const updated = simulate(next);
    const d = combined(next, updated, true);
    assert.ok(
      !repairPlan(next, updated).targets.some(
        (i) => i.source.id === first.source.id,
      ),
    );
    assert.equal(d.scenes.length, mustCount(key));
    d.scenes.forEach((c, i) =>
      assert.equal(
        c.text,
        i === first.number - 1 ? v.text : s.scenes[i].text,
        key + " " + i,
      ),
    );
  }
  function mustCount(key: string) {
    return editions.get(key)!.cards;
  }
});

test("Off-route choices, earlier manual resolutions and unrelated scenes are excluded", () => {
  const s = mixStories([templateSeed(0), templateSeed(1)], {
    ...mixDefaults,
    structure: "Branching quest",
  });
  const [a, b, c, d, e, , g] = s.scenes;
  a.text = "Unrelated prelude";
  e.text = "Unreachable target";
  e.choices = [
    {
      label: "Forbidden route",
      next: s.scenes[5].id,
      outcome: "Do not leak this event.",
    },
  ];
  const opts = optionsFor(s);
  s.simulation = opts
    .filter(
      (o) =>
        o.t.from === e ||
        (o.t.from === c && o.next === d.id) ||
        (o.t.from === g && o === opts.at(-1)),
    )
    .reduce((p, o) => selectOption(p, opts, o), emptyPlan());
  s.simulation.edits = [{ id: d.id, text: "Protected manual edit." }];
  const r = simulate(s),
    p = repairPlan(s, r);
  assert.equal(r.active.length, 2);
  assert.equal(r.impacts.get(e.id)?.status, "Off route");
  assert.ok(p.targets.every((i) => ![a, b, d, e].includes(i.source)));
  const calls = p.targets.map((i) => p.request(i, new Map(), ""));
  assert.ok(
    calls.every(
      (q) =>
        !q.includes("Forbidden route") &&
        !q.includes("Unreachable target") &&
        !q.includes("Unrelated prelude"),
    ),
  );
  assert.ok(calls.some((q) => q.includes("Protected manual edit.")));
});

test("Responses cannot select a different scene or overwrite an unresolved conflict", () => {
  const s = edition("Macbeth"),
    r = simulate(s),
    p = repairPlan(s, r);
  const i = p.targets[0];
  const reply = {
    scene: i.number,
    action: "rewrite",
    text: "DUNCAN\nNo.",
    reason: "He refuses.",
  };
  const parse = (o: object) =>
    parseRevision(JSON.stringify({ ...reply, ...o }), i, true);
  assert.deepEqual(parse({}), reply);
  assert.throws(() => parse({ scene: i.number + 1 }));
  assert.throws(() => parse({ action: "keep" }));
  assert.throws(() => parse({ text: " " }));
  assert.throws(() => parse({ action: "delete" }));
  const conflict = parse({ action: "conflict" });
  assert.deepEqual(
    applyRepairs(s.simulation!, r, new Map([[i.source.id, conflict]])),
    s.simulation,
  );
  const v = parseRevision(
    JSON.stringify({ ...reply, action: "keep" }),
    i,
    false,
  );
  assert.equal(v.text, undefined);
  const params = estimateRequest(p.request(i, new Map(), ""), i.source.text);
  assert.ok(
    params.input > 0 &&
      params.output <= 4096 &&
      params.total === params.input + params.output,
  );
  assert.ok(
    estimateRequest("Longer request".repeat(2000), "").input >
      estimateRequest("Short", "").input,
  );
});
