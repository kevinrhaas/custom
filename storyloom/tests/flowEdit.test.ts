import test from "node:test";
import assert from "node:assert/strict";
import { blank, example, removeScenes } from "../src/model";
import { assign, connect, insert, branch } from "../src/flowEdit";
import { output, readJSON } from "../src/files";
import { graph } from "../src/flowGraph";
import { localDraft, sceneRequest } from "../src/drafting";
import { sceneTypes } from "../src/sceneTypes";

test("dragging creates a separate thread, never a plot shortcut, and removes only that assignment", () => {
  const s = example(),
    [a, , , b] = s.scenes,
    person = s.items[1].id;
  const original = structuredClone(s.edges);
  const t = { person, from: a.id, to: b.id };
  assign(s, a.id, person, true);
  connect(s, t);
  connect(s, t);
  assert.deepEqual(s.threads, [t]);
  assert.equal(b.refs.filter((id) => id === person).length, 1);
  assert.deepEqual(s.edges, original);
  const copy = readJSON(output(s, "json"));
  assert.deepEqual(copy.threads, [t]);
  removeScenes(copy, new Set([b.id]));
  assert.deepEqual(copy.threads, []);
  assign(s, a.id, person, false);
  assert.deepEqual(s.threads, []);
  assert.ok(b.refs.includes(person));
});
test("inserting a scene on a choice preserves the other arm and the original consequence", () => {
  const s = example(),
    source = s.scenes[0],
    [one, two] = structuredClone(source.choices!);
  const id = insert(s, source.id, two.next, "The detour", true, "Chase");
  const g = graph(s, { [source.id]: id }, true);
  assert.equal(g.route[1].id, id);
  assert.equal(g.route[2].id, two.next);
  assert.deepEqual(source.choices, [one, { ...two, next: id }]);
  assert.equal(g.route[1].sceneType, "Chase");
  assert.ok(g.route[1].refs.length > 0);
  assert.ok(
    g.route[1].refs.every((id) =>
      s.items.some((p) => p.kind === "Characters" && p.id === id),
    ),
  );
  assert.equal(readJSON(output(s, "json")).scenes[1].sceneType, "Chase");
});
test("unlinked old stories retain their reading order when a new fork is added", () => {
  const s = example();
  s.edges = [];
  const end = s.scenes.at(-1)!;
  const [a, b] = branch(
    s,
    end.id,
    ["Stay", "Leave"].map((label) => ({
      label,
      next: "",
      outcome: "Consequence of " + label,
      title: label,
      sceneType: "Decision",
    })),
    false,
  );
  assert.equal(s.edges.length, 8);
  assert.equal(graph(s, {}, true).route.at(-1)?.id, a);
  const alt = graph(s, { [end.id]: b }, true);
  assert.equal(alt.route.length, 8);
  assert.match(
    localDraft(s, alt.route.at(-1)!, "Narrative", ""),
    /Consequence of Leave/,
  );
  const empty = blank();
  insert(empty, "", "", "Opening", false, "Action");
  assert.equal(empty.scenes.length, 1);
});
test("all scene types inform narration, dialogue, outline and optional model requests", () => {
  const s = example(),
    c = s.scenes[0];
  for (const [kind, , action, question] of sceneTypes) {
    c.sceneType = kind;
    assert.ok(localDraft(s, c, "Narrative", "").includes(action));
    assert.ok(localDraft(s, c, "Dialogue", "").includes(question));
    assert.ok(localDraft(s, c, "Outline", "").includes(kind));
    assert.ok(
      sceneRequest(s, c, "Mixed", "").includes('"sceneType":"' + kind + '"'),
    );
  }
});

test("a meeting can split into character choices and only the selected path informs its drafts", () => {
  const s = example(),
    c = s.scenes.at(-1)!;
  c.sceneType = "Meeting";
  const [mira, elias, vera] = s.items;
  const ids = branch(
    s,
    c.id,
    [mira, elias, vera].map((v, i) => ({
      characterId: v.id,
      label: ["Send the message", "Hide the map", "Wait for rescue"][i],
      next: "",
      title: "Option " + i,
      outcome: "Consequence " + i,
      follow: i !== 1,
    })),
    false,
  );
  assert.equal(c.sceneType, "Meeting");
  const copy = readJSON(output(s, "json"));
  const decision = copy.scenes.find((v) => v.id === c.id)!;
  assert.equal(decision.choices?.length, 3);
  const path = graph(copy, { [c.id]: ids[1] }, true).route;
  assert.ok(!path.at(-1)!.refs.includes(elias.id));
  assert.ok(copy.scenes.find((v) => v.id === ids[2])!.refs.includes(vera.id));
  assert.match(
    localDraft(copy, decision, "Dialogue", ""),
    /VERA OKAFOR\nWait for rescue/,
  );
  assert.match(
    localDraft(copy, decision, "Narrative", "", path),
    /Elias Chen made a choice/,
  );
  const prompt = sceneRequest(copy, decision, "Mixed", "", path);
  assert.match(prompt, /"decidedBy":"Elias Chen"/);
  assert.doesNotMatch(prompt, /Wait for rescue/);
  assert.match(
    sceneRequest(copy, path.at(-1)!, "Mixed", "", path),
    /"decidedBy":"Elias Chen"/,
  );
  assign(copy, decision.id, elias.id, false);
  assert.ok(!decision.choices?.[1].characterId);
  assert.equal(decision.choices?.[1].next, ids[1]);
});
