import test from "node:test";
import assert from "node:assert/strict";
import {
  chapters,
  contacts,
  records,
  linkedGame,
  title,
  type Contact,
} from "../src/burnt/link";
import {
  casePath,
  caseState,
  exchanges,
  fairStart,
  nearby,
  remember,
  scenesFor,
  suggestLead,
  type Investigation,
} from "../src/burnt/case";
import { positions, stops } from "../src/burnt/chicago";
import { games } from "../src/burnt/catalog";
import { openGame } from "../src/burnt/open";
import { locals, memories } from "../src/burnt/locals";
import { caption } from "../src/burnt/voice";
import { output, readJSON } from "../src/files";
import { duplicateScene } from "../src/model";
import { subjects } from "../src/motifs";

const fresh = (): Investigation => ({ spot: "print", heard: [], visits: [] });
test("caption cues reproduce every line and each memory has a unique follow-up", () => {
  assert.equal(caption(0, 0), "[Two short rings]");
  assert.equal(records.length, memories.length);
  assert.equal(new Set(memories.map((m) => m.key)).size, records.length);
  records.forEach(([, words], i) => {
    const lines = new Set(
      Array.from({ length: 160 }, (_, k) => caption(i, k / 10)),
    );
    lines.delete("[Two short rings]");
    assert.equal([...lines].join(" "), words);
    assert.ok(locals[memories[i].key]);
  });
});
const visit = (c: Contact, i = 0) => ({
  key: c.id,
  ...(c.branches.length ? { pick: c.branches[i].id } : {}),
});

test("The Fourth Bell has three parallel leads and three distinct contacts on each map", () => {
  const s = linkedGame(),
    index = scenesFor(s);
  assert.equal(s.title, title);
  assert.deepEqual(s.investigation, fresh());
  assert.equal(index.size, s.scenes.length);
  assert.equal(index.size, 50);
  assert.deepEqual(
    new Set(chapters.map((ch) => ch.year)),
    new Set(Object.keys(stops)),
  );
  assert.deepEqual(
    Object.keys(locals).sort(),
    contacts.map((c) => c.id).sort(),
  );
  const identities = new Map<string, string>();
  for (const scene of index.values()) {
    const loc = s.items.find(
      (p) => p.kind === "Locations" && scene.refs.includes(p.id),
    )!;
    assert.ok(
      stops[loc.gameMap as keyof typeof stops][loc.gameAnchor!],
      scene.title,
    );
    assert.ok(subjects.includes(scene.symbol!), scene.title);
  }
  for (const ch of chapters) {
    const start = index.get(ch.intro.id)!;
    const group = contacts.filter((c) => c.year === ch.year);
    assert.equal(new Set(group.map((c) => c.anchor)).size, 3);
    assert.deepEqual(
      s.edges.filter((e) => e.from === start.id).map((e) => e.to),
      group.map((c) => index.get(c.id)!.id),
    );
    for (const c of group) {
      const card = index.get(c.id)!;
      assert.equal(card.arc, s.arcs[c.lane].id);
      const [first] = nearby(c.year, ...positions[c.year][c.anchor]);
      assert.equal(first.distance, 0);
      assert.equal(first.c, c);
      const npc = locals[c.id];
      assert.ok(
        npc.greeting &&
          npc.questions.length === 2 &&
          npc.questions.flat().every(Boolean),
      );
      const person = card.refs[c.cast.indexOf(npc.who)];
      assert.ok(
        s.items.some((p) => p.id === person && p.kind === "Characters"),
        c.id,
      );
      assert.equal(identities.get(npc.who) ?? person, person, c.id);
      identities.set(npc.who, person);
      assert.deepEqual(
        (card.choices ?? []).map((d) => d.next),
        c.branches.map((b) => index.get(b.id)!.id),
      );
    }
  }
  assert.equal(new Set(identities.values()).size, identities.size);
  assert.equal(duplicateScene(index.get("print")!).encounter, undefined);
});

test("free exploration and guided play unlock each lead independently and the joint ending last", () => {
  for (const lane of [0, 1, 2]) {
    const data = {
      ...fresh(),
      visits: contacts
        .filter((c) => c.lane === lane)
        .reverse()
        .map((c) => visit(c)),
    };
    const result = caseState(data);
    assert.deepEqual(
      result.finale,
      [0, 1, 2, 3].map((i) => i === lane),
    );
    assert.equal(result.counts[lane], 7);
  }
  let data = fresh();
  assert.equal(caseState(data).next, fairStart);
  assert.deepEqual(caseState(data).reels, [true, false, false, false, false]);
  for (let i = 0; i < contacts.length; i++) {
    const c = caseState(data).next;
    assert.ok(c);
    data = remember(data, visit(c));
    const suggestion = suggestLead(c, data);
    assert.ok(suggestion.why);
    if (suggestion.cross)
      assert.ok(!caseState(data).visits.has(suggestion.cross.id));
    if (suggestion.same) assert.equal(suggestion.same.lane, c.lane);
  }
  const all = caseState(data);
  assert.equal(all.next, undefined);
  assert.deepEqual(all.finale, [true, true, true, true]);
  assert.deepEqual(all.reels, [true, true, true, true, false]);
  const final = { ...data, ending: "chorus" };
  const s = linkedGame();
  s.investigation = final;
  const saved = readJSON(output(s, "json"));
  assert.deepEqual(saved.investigation, final);
  const path = casePath(saved, saved.investigation!).map((c) => c.encounter);
  assert.equal(new Set(path).size, path.length);
  assert.deepEqual(path.slice(-3), ["reel4", "switch", "chorus"]);
});

test("each of the twelve exchanges requires both sides, in either order, and changes on replay", () => {
  assert.equal(exchanges.length, 12);
  // Each full run picks one branch in each of six binary decisions.
  const forks = contacts.filter((c) => c.branches.length);
  assert.equal(forks.length, 6);
  for (let mask = 0; mask < 64; mask++) {
    let bit = 0;
    const visits = contacts.map((c) =>
      visit(c, c.branches.length ? (mask >> bit++) & 1 : 0),
    );
    const state = caseState({ ...fresh(), visits });
    assert.equal(state.links.length, 6);
    assert.equal(state.finale[3], true);
  }
  for (const [source, target, name] of exchanges) {
    const a = contacts.find((c) => c.branches.some((b) => b.id === source))!;
    const b = contacts.find((c) => c.id === target)!;
    const pick = { key: a.id, pick: source };
    const destination = visit(b);
    const evidence = (visits: Investigation["visits"]) =>
      caseState({ ...fresh(), visits }).links.map((v) => v[2]);
    assert.deepEqual(evidence([pick]), []);
    assert.deepEqual(evidence([destination]), []);
    assert.deepEqual(evidence([pick, destination]), [name]);
    assert.deepEqual(evidence([destination, pick]), [name]);
    const replay = remember(
      { ...fresh(), visits: [pick, destination], ending: "chorus" },
      { key: a.id, pick: a.branches.find((q) => q.id !== source)!.id },
    );
    assert.equal(replay.ending, undefined);
    assert.equal(replay.visits.length, 2);
    assert.ok(!evidence(replay.visits).includes(name));
  }
});

test("JSON restores interview order, alternate picks, markers and listening progress", () => {
  const s = linkedGame();
  s.investigation = {
    spot: "urn",
    heard: [0, 1, 3],
    guided: false,
    visits: [
      { key: "urn", question: 1 },
      { key: "barn", pick: "ink", question: 0 },
    ],
  };
  const saved = readJSON(output(s, "json"));
  assert.deepEqual(saved.investigation, s.investigation);
  assert.deepEqual(saved.scenes, s.scenes);
  assert.deepEqual(saved.items, s.items);
  const path = casePath(saved, saved.investigation!).map((c) => c.encounter);
  assert.deepEqual(path, ["reel0", "bell", "urn", "barn", "ink", "reel1"]);
  const stale = caseState({
    ...fresh(),
    visits: [
      { key: "missing" },
      { key: "print" },
      { key: "barn", pick: "proof" },
      { key: "urn", pick: "ink" },
    ],
  });
  assert.equal(stale.visits.size, 0);
});

test("the three standalone campaigns retain their own playable scripts", () => {
  assert.equal(games.size, 3);
  const linked = linkedGame();
  assert.ok(!games.has(linked.title));
  for (const [name, game] of games) {
    const s = openGame(name);
    assert.equal(s.investigation, undefined);
    assert.equal(scenesFor(s).size, 0);
    assert.deepEqual(
      s.scenes.map((c) => c.title),
      game.scenes.map((b) => b.title),
    );
  }
});

test("re-reading an encounter preserves the ending, personal replies and discovery order", () => {
  const s = linkedGame();
  const visits = contacts.map((c) => visit(c));
  s.investigation = {
    ...fresh(),
    visits,
    heard: [0, 1, 2, 3, 4],
    replies: [0, 2, 3],
    ending: "chorus",
  };
  const reread = remember(s.investigation, { ...visits[0], question: 2 });
  s.investigation = reread;
  const roundTrip = readJSON(output(s, "json")).investigation!;
  assert.equal(caseState(roundTrip).ending, "chorus");
  assert.deepEqual(roundTrip.replies, [0, 2, 3]);
  assert.deepEqual(
    roundTrip.visits.map((v) => v.key),
    visits.map((v) => v.key),
  );
  assert.equal(
    caseState({ ...roundTrip, ending: "unknown" }).ending,
    undefined,
  );
  assert.equal(
    caseState({ ...roundTrip, visits: visits.slice(1) }).ending,
    undefined,
  );
});
