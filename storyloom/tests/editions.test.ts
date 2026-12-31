import { alternatives, scenarioDraft } from "../src/alternatives";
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
  assert.equal(editions.size, 16);
  for (const [key, meta] of editions) {
    assert.ok(
      library.some((seed) => seed.title === key),
      key,
    );
    const data = JSON.parse(
      readFileSync("public/editions/" + meta.slug + ".json", "utf8"),
    );
    const s = readJSON(output(buildEdition(key, data), "json"));
    assert.equal(s.edition, key);
    assert.equal(s.scenes.length, meta.graphSize);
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
    const original = s.scenes.filter((c) => !c.alternative);
    assert.equal(original.length, meta.cards);
    const locations = new Set(
      s.items.filter((p) => p.kind === "Locations").map((p) => p.id),
    );
    assert.ok(locations.size, key);
    for (const c of s.scenes)
      assert.equal(
        c.refs.filter((id) => locations.has(id)).length,
        c.narration ? 0 : 1,
        key + " " + c.title,
      );

    const roster = readFileSync("editions/scenes/" + meta.slug + ".txt", "utf8")
      .trim()
      .split("\n");
    assert.equal(roster.length, original.length);
    const ids = [...people];
    for (const [i, c] of original.entries()) {
      assert.ok(c.title && c.sceneType && c.source?.heading, key);
      const present = c.refs.filter((id) => people.has(id));
      const [, actors, place] = roster[i].split("|");
      assert.equal(
        s.items.find((p) => locations.has(p.id) && c.refs.includes(p.id))
          ?.name ?? "-",
        place,
        key + " · " + c.title,
      );
      const expected =
        actors === "-" ? [] : actors.split(",").map((k) => ids[Number(k)]);
      assert.deepEqual(present, expected, key + " · " + c.title);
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
          !choice.characterId || present.includes(choice.characterId),
          key + " · " + c.title,
        );
      }
    }
    assert.deepEqual(linked, people);
    assert.equal(
      s.scenes.filter((c) => c.source?.kind === "Anecdote").length,
      meta.anecdotes,
    );
    assert.equal(s.scenes.filter((c) => c.choices?.length).length, meta.pivots);
    assert.equal(new Set(original.map((c) => c.source?.unit)).size, meta.count);
    const flow = graph(s, {}, false);
    assert.equal(flow.nodes.length, meta.graphSize);
    for (const p of flow.people)
      assert.equal(
        p.count,
        original.filter((c) => c.refs.includes(p.id)).length,
      );
    const paths = alternatives(s);
    assert.equal(paths.length, meta.decisions, key);
    const added = paths.filter((p) => p.expanded);
    assert.ok(added.length > 0, key);
    for (const p of added) {
      assert.ok(
        p.from.refs.includes(p.actor!.id) || p.from.source?.kind === "Letter",
      );
      assert.ok(original.indexOf(p.target!) > original.indexOf(p.from));
    }
    assert.ok(
      flow.route.every((c) => !c.alternative || c.alternative.step === -1),
    );
    if (key !== "The Intercept")
      assert.deepEqual(
        flow.route.filter((c) => !c.alternative).map((c) => c.id),
        original.map((c) => c.id),
      );
    for (const path of paths) {
      const { from, root, target, actor, beats } = path;
      assert.ok(
        from.source &&
          target?.source &&
          actor &&
          path.original &&
          path.label &&
          path.label !== path.original,
      );
      assert.ok(s.scenes.indexOf(target) >= s.scenes.indexOf(from));
      assert.equal(beats.length, 3);
      assert.equal(
        new Set(beats.map((c) => flow.byId.get(c.id)?.lane)).size,
        1,
      );
      const light = scenarioDraft(s, path, 25);
      assert.equal(light.scenes.length, original.length);
      assert.ok(
        beats.every(
          (v, n) =>
            v.text && v.refs.includes(actor.id) && v.alternative?.step === n,
        ),
      );
      assert.ok(
        from.choices!.some((c) => c.next === root) && from.choices!.length >= 2,
      );
      assert.deepEqual(
        sequence(s, from.id, { [from.id]: root }).map((c) => c.id),
        [from.id, ...beats.map((v) => v.id)],
      );
      const draft = scenarioDraft(s, path);
      const pivot = original.indexOf(from);
      assert.equal(draft.scenes[pivot].id, root);
      assert.equal(draft.scenes.length, original.length);
      assert.ok(draft.scenes[pivot].text.includes(beats[0].text));
      assert.ok(
        draft.scenes.every(
          (c, i) =>
            !c.alternative &&
            c.id !== from.id &&
            (c.ripple
              ? (key === "The Intercept" || i >= pivot) &&
                c.text !== original[i].text
              : c.text === original[i].text),
        ),
      );
      assert.ok(
        draft.scenes.filter((c) => c.ripple).length >=
          light.scenes.filter((c) => c.ripple).length,
      );
      const ids = new Set(draft.scenes.map((c) => c.id));
      assert.ok(draft.edges.every((e) => ids.has(e.from) && ids.has(e.to)));
      if (key !== "The Intercept") {
        assert.equal(draft.edges.length, draft.scenes.length - 1);
        assert.ok(
          draft.scenes[original.indexOf(target)].text.includes(beats[1].text),
        );
        assert.ok(draft.scenes.at(-1)!.text.includes(beats[2].text));
      }
    }
    assert.ok(
      readJSON(output(scenarioDraft(s, paths[0]), "json")).scenes.length >= 3,
    );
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

test("References in songs, letters, guest lists and reported speech stay offstage", () => {
  for (const [slug, number, expected, offstage] of [
    [
      "alices-adventures-in-wonderland",
      41,
      ["Alice", "Gryphon", "Mock Turtle"],
      ["Snail", "Whiting"],
    ],
    ["frankenstein", 5, ["Robert Walton"], ["Margaret Saville"]],
    [
      "pride-and-prejudice",
      1,
      ["Mr. Bennet", "Mrs. Bennet"],
      ["Charles Bingley", "Mrs. Long"],
    ],
    [
      "pride-and-prejudice",
      100,
      ["Elizabeth Bennet"],
      ["Fitzwilliam Darcy", "George Wickham"],
    ],
    [
      "the-count-of-monte-cristo",
      97,
      ["Edmond Dantès", "Abbé Faria"],
      ["Baron Danglars", "Fernand Mondego"],
    ],
    ["the-great-gatsby", 29, [], ["Beluga", "Clarence Endive"]],
    ["moby-dick", 30, ["Ishmael", "Queequeg", "Father Mapple"], ["Jonah"]],
  ] as const) {
    const data = JSON.parse(
      readFileSync("public/editions/" + slug + ".json", "utf8"),
    );
    const rows = readFileSync("editions/scenes/" + slug + ".txt", "utf8").split(
      "\n",
    );
    const card = data.cards[rows.findIndex((r) => r.startsWith(number + ":"))];
    const name = (k: number) => data.cast[k].name;
    assert.deepEqual(card.cast.map(name), expected);
    for (const ref of offstage)
      assert.ok(card.mentions.map(name).includes(ref), ref);
  }
});

test("Old editions upgrade once without overriding a writer’s edits or manual connections", () => {
  const data = JSON.parse(
    readFileSync("public/editions/the-count-of-monte-cristo.json", "utf8"),
  );
  const s = buildEdition("The Count of Monte Cristo", data);
  // Reconstruct the pre-split layout for the migration test.
  const rows = readFileSync(
    "editions/scenes/the-count-of-monte-cristo.txt",
    "utf8",
  )
    .trim()
    .split("\n");
  s.scenes = s.scenes.filter(
    (v, i) => !v.alternative && rows[i].split("|")[0].includes(":"),
  );
  // Simulate a linear draft without the later editorial alternate paths.
  for (const c of s.scenes) delete c.choices;
  s.edges = s.scenes.slice(1).map((v, i) => edge(s.scenes[i].id, v.id, v.arc));
  const c = s.scenes[96];
  const [edmond, , , danglars, , , faria] = s.items;
  // The old name-frequency index included Danglars and Leclère.
  c.refs = [
    ...[0, 3, 47].map((k) => s.items[k].id),
    ...c.refs.filter(
      (id) => !s.items.some((p) => p.kind === "Characters" && p.id === id),
    ),
  ];
  delete s.castReviewed;
  const reopen = () => readJSON(output(s, "json")).scenes[96];
  const corrected = reopen();
  assert.ok(corrected.refs.includes(faria.id));
  assert.ok(corrected.source?.mentions.includes(danglars.id));
  assert.equal(corrected.refs.includes(danglars.id), false);
  c.text += " My rewrite.";
  assert.deepEqual(reopen().refs, c.refs);
  c.text = corrected.text;
  s.threads = [{ person: edmond.id, from: s.scenes[93].id, to: c.id }];
  assert.deepEqual(reopen().refs, c.refs);
  delete s.threads;
  c.refs.push(s.items[9].id);
  assert.deepEqual(reopen().refs, c.refs);
});

test("A visit, an invitation and an assembly have distinct rooms and participants", () => {
  const data = JSON.parse(
    readFileSync("public/editions/pride-and-prejudice.json", "utf8"),
  );
  const s = buildEdition("Pride and Prejudice", data);
  const i = s.scenes.findIndex((v) => v.title === "Bingley returns the call");
  assert.ok(i > 0);
  const [call, invitation, ball] = s.scenes.slice(i, i + 3);
  const refs = (c: typeof call, kind: string) =>
    s.items
      .filter((p) => p.kind === kind && c.refs.includes(p.id))
      .map((p) => p.name);
  assert.deepEqual(refs(call, "Characters"), ["Charles Bingley", "Mr. Bennet"]);
  assert.deepEqual(refs(call, "Locations"), ["Longbourn · library"]);
  assert.deepEqual(refs(invitation, "Locations"), ["Longbourn"]);
  assert.deepEqual(refs(ball, "Locations"), ["Meryton assembly rooms"]);
  assert.equal(ball.source?.inline, true);
  assert.match(
    invitation.text + ball.text,
    /when the party entered the assembly room/,
  );
  assert.ok(!refs(call, "Characters").includes("Fitzwilliam Darcy"));
  assert.ok(refs(ball, "Characters").includes("Fitzwilliam Darcy"));
});

test("Ink choices inside a room skip mutually exclusive events and reconnect", () => {
  const { cards } = JSON.parse(
    readFileSync("public/editions/the-intercept.json", "utf8"),
  );
  const ix = (name: string) =>
    cards.findIndex((c: { title: string }) => c.title === name);
  const window = ix("Manning tests the window"),
    guard = ix("A guard looks in"),
    officers = ix("The officers return"),
    tools = ix("Searching for a tool");
  assert.ok([window, guard, officers, tools].every((i) => i >= 0));
  assert.ok(
    cards[window].next.includes(guard) && cards[window].next.includes(tools),
  );
  assert.deepEqual(cards[guard].next, [officers]);
  assert.ok(!cards[officers].next.includes(tools));
  assert.ok(cards[tools].next.includes(ix("Smash the glass")));
});

test("Split scenes keep independent decisions and affected scenes", () => {
  const load = (slug: string) =>
    JSON.parse(readFileSync("public/editions/" + slug + ".json", "utf8"));
  const count = load("the-count-of-monte-cristo");
  const julie = count.cards[253].paths[0];
  assert.equal(count.cast[julie.cast[0]].name, "Julie Morrel");
  assert.match(julie.alternate, /Send Emmanuel/);
  assert.equal(julie.target, 258);
  const play = load("romeo-and-juliet");
  assert.deepEqual(
    play.cards[70].paths.map(
      (p: { cast: number[] }) => play.cast[p.cast[0]].name,
    ),
    ["Paris", "Balthasar"],
  );
  const ink = load("the-intercept");
  assert.equal(ink.cards[21].paths[0].target, 23);
  assert.equal(ink.cards[22].paths[0].target, ink.cards[23].next[0]);
  assert.equal(ink.cards[21].unit, ink.cards[23].unit);
});
