import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { buildEdition, editions } from "../src/edition";
import { output, readJSON } from "../src/files";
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
    assert.equal(s.scenes.length, meta.count);
    assert.equal(s.items.length, meta.characters);
    assert.equal(
      createHash("sha256").update(output(s, "txt")).digest("hex"),
      meta.sha256,
      key,
    );
    assert.ok(s.scenes.every((c) => c.text.trim()));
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
