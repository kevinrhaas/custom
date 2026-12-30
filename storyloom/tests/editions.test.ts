import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { buildEdition, editions } from "../src/edition";
import { output, readJSON } from "../src/files";
import { graph, exchanges } from "../src/flowGraph";
import { library } from "../src/library";
import { blank, edge } from "../src/model";
import { putBlanks, sequence, localDraft, sceneRequest } from "../src/drafting";

test("Full editions survive loading, export and reopening", () => {
  assert.equal(library.length, 40);
  assert.equal(editions.size, 16);
  for (const [key, meta] of editions) {
    const data = JSON.parse(
      readFileSync("public/editions/" + meta.slug + ".json", "utf8"),
    );
    const s = readJSON(output(buildEdition(key, data), "json"));
    assert.equal(s.edition, key);
    assert.equal(s.scenes.length, meta.cards);
    assert.equal(
      s.items.filter((p) => p.kind === "Characters").length,
      meta.characters,
    );
    assert.equal(
      createHash("sha256").update(output(s, "txt")).digest("hex"),
      meta.sha256,
      key,
    );
    assert.ok(s.scenes.every((c) => c.text.trim()));
    const people = new Set(
      s.items.filter((p) => p.kind === "Characters").map((p) => p.id),
    );
    const linked = new Set<string>();
    for (const c of s.scenes) {
      assert.ok(c.title && c.sceneType && c.source?.heading, key);
      const present = c.refs.filter((id) => people.has(id));
      if (!["Front matter", "Insert"].includes(c.source.kind))
        assert.ok(present.length, key + " · " + c.title);
      if (c.source.kind === "Insert") assert.ok(c.refs.length);
      for (const id of c.source.mentions) {
        assert.ok(people.has(id) && !present.includes(id));
        linked.add(id);
      }
      present.forEach((id) => linked.add(id));
      for (const id of [
        ...Object.values(c.source.speakers || {}),
        ...Object.values(c.source.attributions || {}),
      ])
        assert.ok(present.includes(id));
      for (const choice of c.choices || []) {
        assert.ok(s.edges.some((e) => e.from === c.id && e.to === choice.next));
        assert.ok(
          choice.characterId && present.includes(choice.characterId),
          key + " · " + c.title,
        );
      }
    }
    assert.deepEqual(linked, people);
    assert.equal(
      s.scenes.filter((c) => c.source?.kind === "Anecdote").length,
      meta.anecdotes,
    );
    assert.equal(
      s.scenes.filter((c) => c.choices?.length).length,
      meta.decisions,
    );
    assert.equal(new Set(s.scenes.map((c) => c.source?.unit)).size, meta.count);
    const flow = graph(s, {}, false);
    assert.equal(flow.nodes.length, meta.cards);
    if (
      key === "Macbeth" ||
      key === "Let’s Learn English" ||
      key === "Alice in Wonderland"
    ) {
      const exchangesFound = s.scenes.flatMap((c) =>
        exchanges(c, flow.casts.get(c.id)!),
      );
      assert.ok(exchangesFound.length > 0, key);
      if (key === "Macbeth")
        assert.equal(exchangesFound[0].turn.p.name, "First Witch");
    }
    if (key === "The Wizard of Oz") {
      const audiences = s.scenes.filter(
        (c) =>
          c.title.includes("faces the Head") ||
          c.title.startsWith("The Scarecrow and the Lady") ||
          c.title.includes("and the Beast") ||
          c.title.includes("and the Ball of Fire"),
      );
      assert.equal(audiences.length, 4);
      for (const c of audiences) assert.equal(flow.casts.get(c.id)?.length, 2);
    }
    if (key === "The Intercept") assert.ok(s.edges.length > 30);
    else assert.equal(s.edges.length, s.scenes.length - 1);
  }
});
test("Blank boards honor choices, connections, diverging paths, joins, and cycles", () => {
  const s = blank();
  const [a, b, c, d] = putBlanks(
    s,
    4,
    "",
    s.arcs[0].id,
    false,
    "Kit, Jane, Kit",
    "Gate\nForest\nStation\nEnd",
  );
  assert.equal(s.items.length, 2);
  for (const [p, q] of [
    [a, b],
    [a, c],
    [c, d],
    [b, d],
    [d, a],
  ])
    s.edges.push(edge(p.id, q.id, a.arc));
  a.choices = [
    { label: "Hide", outcome: "The map burns.", next: b.id },
    { label: "Run", outcome: "The train stops.", next: c.id },
  ];
  const route = sequence(s, a.id, { [a.id]: c.id });
  assert.deepEqual(route, [a, c, d]);
  assert.deepEqual(sequence(s), [a, b, c, d]);
  const opener = localDraft(s, a, "Dialogue", "", route);
  assert.match(opener, /KIT/);
  assert.match(opener, /JANE/);
  assert.match(opener, /Run/);
  assert.doesNotMatch(opener, /Hide/);
  assert.match(localDraft(s, c, "Narrative", "", route), /train stops/);
  assert.doesNotMatch(sceneRequest(s, c, "Mixed", "", route), /map burns/);
  assert.doesNotMatch(localDraft(s, d, "Mixed", ""), /map burns|train stops/);
  assert.ok(s.scenes.every((c) => c.text === ""));
});
test("500 blanks can be connected without changing previous placements", () => {
  const s = blank();
  const first = putBlanks(s, 2, "", s.arcs[0].id, true, "", "");
  const old = structuredClone(first);
  putBlanks(s, 500, "", s.arcs[0].id, true, "", "");
  assert.deepEqual(first, old);
  assert.equal(sequence(s).length, 502);
  assert.equal(readJSON(output(s, "json")).edges.length, 500);
});
