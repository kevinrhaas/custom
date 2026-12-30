import { checks, parseCheck } from "../src/continuityCheck";
import { revisedTitle, timeEvidence } from "../src/timing";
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

test("The date, speaker and full dialogue survive beyond the previous excerpt", () => {
  const s = edition("Macbeth"),
    r = simulate(s),
    p = repairPlan(s, r);
  const first = p.targets[0],
    last = p.targets.at(-1)!;
  const text =
    '"You go. I stay." The 5th of August.\n\n' + "Watch. ".repeat(100);
  const v = parseRevision(
    JSON.stringify({
      action: "rewrite",
      scene: first.number,
      reason: "A shorter extension.",
    }) +
      "\n" +
      text,
    first,
    true,
  );
  assert.equal(v.text, text.trim());
  const revisions = new Map([[first.source.id, v]]);
  assert.match(p.request(last, revisions, ""), /5th of August/);
  assert.match(timeEvidence(text), /5th of August/);
  const selected = checks(p, revisions, "", false);
  assert.equal(selected.length, 1);
  assert.deepEqual(selected[0].scenes, [first.number]);
  assert.match(selected[0].prompt, /You go. I stay./);
  const all = checks(p, revisions, "", true);
  assert.deepEqual(
    all.flatMap((c) => c.scenes),
    p.affected.map((i) => i.number),
  );
  assert.ok(all.every((c) => c.prompt.length <= 80000));
  assert.throws(() => parseCheck('{"checks":[]}', selected[0]));
  const n = first.number;
  assert.throws(() =>
    parseCheck(
      JSON.stringify({
        checks: [
          [n, ""],
          [n, ""],
        ],
      }),
      selected[0],
    ),
  );
  assert.throws(() => parseCheck('{"checks":[[-100,""]]}', selected[0]));
  assert.deepEqual(
    parseCheck(
      "Review\n" +
        JSON.stringify({
          checks: [[n, "The speaker leaves instead of staying."]],
        }) +
        "\n" +
        String.fromCharCode(96).repeat(3),
      selected[0],
    ),
    [{ scene: n, issue: "The speaker leaves instead of staying." }],
  );
});

test("An obsolete deadline cannot be cleared by a model keep verdict, including in later recollections", () => {
  const s = edition("The Count of Monte Cristo");
  const choices = optionsFor(s).filter(
    (o) =>
      [215, 246, 254].includes(o.number) &&
      /refuge|two months|Send Emmanuel/.test(o.t.decision),
  );
  assert.equal(choices.length, 3);
  s.simulation = choices.reduce(
    (a, c, k) => selectOption(a, choices, c, [40, 45, 60][k]),
    emptyPlan(),
  );
  const r = simulate(s),
    p = repairPlan(s, r);
  const pivot = s.scenes[245];
  const v: Revision = {
    scene: 246,
    action: "rewrite",
    reason: "Two months",
    text: pivot.text.replaceAll("September", "August"),
  };
  const proposed = new Map([[pivot.id, v]]);
  const parts = checks(p, proposed, "", true);
  const flagged = parts.flatMap((c) =>
    parseCheck(JSON.stringify({ checks: c.scenes.map((n) => [n, ""]) }), c),
  );
  for (const n of [247, 250, 254, 384, 481])
    assert.ok(
      flagged.some((f) => f.scene === n),
      "missed #" + n,
    );
  assert.ok(!flagged.some((f) => f.scene === 965));
  assert.equal(
    revisedTitle(
      "The Fifth of September",
      "The Fifth of September",
      "The Fifth of August",
    ),
    "The Fifth of August",
  );
  assert.equal(
    revisedTitle(
      "September",
      "5th of September",
      "September 5, a month after August 5",
    ),
    "September",
  );
});
test("Focused review preserves every verdict and full key scenes in Monte Cristo", () => {
  const s = edition("The Count of Monte Cristo");
  const choices = optionsFor(s).filter(
    (o) =>
      [215, 246, 254].includes(o.number) &&
      /refuge|two months|Send Emmanuel/.test(o.t.decision),
  );
  s.simulation = choices.reduce(
    (a, c, k) => selectOption(a, choices, c, [40, 45, 60][k]),
    emptyPlan(),
  );
  const p = repairPlan(s, simulate(s));
  const reduced = checks(p, new Map(), "", true, true);
  const whole = checks(p, new Map(), "", true);
  const sum = (a: typeof reduced) =>
    a.reduce((n, v) => n + v.input + v.output, 0);
  assert.ok(sum(reduced) < sum(whole) * 0.5);
  assert.deepEqual(
    reduced.flatMap((c) => c.scenes),
    whole.flatMap((c) => c.scenes),
  );
  assert.equal(reduced.flatMap((c) => c.scenes).length, 389);
  for (const n of [
    215, 246, 247, 248, 250, 252, 254, 255, 256, 257, 258, 259, 384, 481, 884,
    965,
  ]) {
    const part = reduced.find((c) => c.scenes.includes(n))!;
    assert.ok(
      part.prompt.includes(JSON.stringify(s.scenes[n - 1].text)),
      String(n),
    );
  }
});
