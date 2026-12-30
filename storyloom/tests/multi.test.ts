import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildEdition, editions } from "../src/edition";
import { output, readJSON } from "../src/files";
import { blank, edge, scene, item, totals, modes } from "../src/model";
import { structures } from "../src/library";
import {
  simulate,
  optionsFor,
  combined,
  emptyPlan,
  selectOption,
} from "../src/simulation";
import {
  templateSeed,
  savedSeed,
  mixDefaults,
  mixStories,
  schedule,
} from "../src/mixer";

test("All editions support two independent choices, including reverse selection and export", () => {
  for (const [key, m] of editions) {
    const s = buildEdition(
      key,
      JSON.parse(readFileSync("public/editions/" + m.slug + ".json", "utf8")),
    );
    const opts = optionsFor(s).filter((o) => o.t.root);
    assert.equal(opts.length, m.decisions, key);
    const [one, two] = [opts[0], opts.find((o) => o.number > opts[0].number)!];
    const raw = output(s, "txt");
    const plan = selectOption(selectOption(emptyPlan(), opts, two), opts, one);
    s.simulation = plan;
    const r = simulate(s);
    assert.equal(r.active.length, 2, key);
    const draft = combined(s, r);
    assert.equal(draft.scenes.length, m.cards);
    assert.equal(output(s, "txt"), raw);
    assert.equal(draft.simulation, undefined);
    assert.equal(draft.planSource, s.id);
    for (const o of [one, two]) {
      assert.ok(draft.scenes[o.number - 1].text.includes(o.t.now), key);
      assert.ok(
        draft.scenes
          .find((c) => c.id === o.t.target)!
          .text.includes(o.t.later!),
        key,
      );
      if (key !== "The Intercept")
        assert.ok(draft.scenes.at(-1)!.text.includes(o.t.ending!), key);
    }
    const reversed = simulate(s, opts, {
      picks: [...plan.picks].reverse(),
      edits: [],
    });
    assert.equal(
      output(combined(s, reversed), "txt"),
      output(draft, "txt"),
      key,
    );
    const saved = readJSON(output(s, "json"));
    assert.deepEqual(saved.simulation, plan);
    assert.equal(simulate(saved).active.length, 2);
  }
});

test("Cut paths deactivate earlier selections but retain joins, cycles and independent entries", () => {
  const s = blank();
  const [a, b, c, d, e, f, g] = (s.scenes = Array.from(
    { length: 7 },
    (_, i) => ({ ...scene(s), title: String(i) }),
  ));
  s.edges = [
    [a, b],
    [a, c],
    [b, d],
    [c, d],
    [d, a],
    [e, f],
    [c, f],
    [g, f],
  ].map(([v, w]) => edge(v.id, w.id, v.arc));
  a.choices = [b, c].map((t) => ({
    label: "Follow " + t.title,
    next: t.id,
    outcome: t.title,
  }));
  c.choices = [
    { next: d.id, label: "Close the bridge", outcome: "The river rises." },
  ];
  const opts = optionsFor(s);
  const plan = selectOption(
    selectOption(emptyPlan(), opts, opts[2]),
    opts,
    opts[0],
  );
  const r = simulate(s, opts, plan);
  assert.deepEqual(r.active, [opts[0]]);
  assert.equal(r.impacts.get(c.id)?.status, "Off route");
  assert.ok(r.live.has(f.id) && r.live.has(d.id));
  const draft = combined(s, r);
  assert.equal(draft.scenes.length, 6);
  assert.ok(!draft.edges.some((e) => e.from === c.id || e.to === c.id));
  readJSON(output(draft, "json"));
  const restored = simulate(s, opts, selectOption(plan, opts, opts[1]));
  assert.equal(restored.active.length, 2);
  assert.equal(restored.impacts.get(b.id)?.status, "Off route");
});
test("Changed premises flag later decisions, with explicit keep and rewrite overrides", () => {
  const s = blank(),
    p = item("Characters", "Alice");
  s.items.push(p);
  const [a, b] = (s.scenes = [scene(s), scene(s)]);
  a.refs = b.refs = [p.id];
  s.edges = [edge(a.id, b.id, a.arc)];
  a.choices = [
    { label: "Rescue Alice", outcome: "Alice survives.", next: b.id },
  ];
  b.choices = [
    { label: "Attend the funeral", outcome: "Her brother speaks.", next: "" },
  ];
  b.text = "Alice’s funeral";
  const opts = optionsFor(s);
  const plan = selectOption(emptyPlan(), opts, opts[0], 1);
  assert.equal(simulate(s, opts, plan).impacts.get(b.id)?.status, "Check fit");
  plan.edits = [{ id: b.id }];
  assert.equal(combined(s, simulate(s, opts, plan)).scenes[1].text, b.text);
  plan.edits = [{ id: b.id, text: "She returns home." }];
  assert.equal(
    combined(s, simulate(s, opts, plan)).scenes[1].text,
    "She returns home.",
  );
});
test("Mixer preserves sources, weights, pacing, modes, branch points and ending", () => {
  const stories = [
    templateSeed(0),
    templateSeed(1),
    templateSeed(3),
    templateSeed(5),
  ];
  stories[1].weight = 5;
  assert.ok(schedule(stories, mixDefaults).filter((v) => v === 1).length > 2);
  const snap = JSON.stringify(stories);
  for (const structure of Object.keys(
    structures,
  ) as (keyof typeof structures)[])
    for (const mode of modes) {
      const o = {
        ...mixDefaults,
        structure,
        mode,
        keep: true,
        chapters: 2,
        tone: "Tender" as const,
        ending: "Cliffhanger",
        format: "Game",
        target: 2880,
      };
      const s = readJSON(output(mixStories(stories, o), "json"));
      assert.equal(s.arcs.length, 4);
      assert.ok(s.arcs.every((a) => s.scenes.some((c) => c.arc === a.id)));
      assert.equal(s.scenes.length, structures[structure].length * 2);
      assert.ok(Math.abs(totals(s).plan - o.target) < 0.01);
      assert.match(s.scenes.at(-1)!.summary, /radio/);
      assert.equal(optionsFor(s).length, 8);
      if (mode === "Outline") assert.ok(s.scenes.every((c) => !c.text));
      else
        assert.match(
          s.scenes[0].text,
          mode === "Narrative" ? /hands/ : /afraid/,
        );
      const saved = savedSeed(s);
      assert.ok(saved.roles.length && saved.choice);
    }
  assert.equal(JSON.stringify(stories), snap);
});
