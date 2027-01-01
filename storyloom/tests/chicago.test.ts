import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { blank, item, scene, type Story } from "../src/model";
import {
  cityRoutes,
  positions,
  stops,
  trekURL,
  walkURL,
} from "../src/burnt/chicago";

function visit(s: Story, gameMap: string, gameAnchor?: string) {
  const place = { ...item("Locations", "Chicago"), gameMap, gameAnchor };
  const goal = item("Goals", "Listen for the bell.");
  s.items.push(place, goal);
  const c = scene(s);
  c.refs = [goal.id, place.id];
  c.title = "The signal";
  c.summary = "The bell sounds twice.";
  s.scenes.push(c);
  return c;
}

test("Chicago routes preserve play order across interleaved maps and repeat visits", () => {
  const s = blank();
  s.arcs[0].name = "The witnesses";
  const fair = visit(s, "1893", "grand_basin_west_bank");
  const city = visit(s, "1893_downtown", "central_station_approach");
  const fire = visit(s, "1871", "fire_court_house");
  visit(s, "1835", "newberry_dole_wharf");
  const before = structuredClone(s);
  const out = cityRoutes(s, [city, fire, fair, fire]);
  assert.deepEqual(
    out.map(({ route }) => route.year),
    ["1893_downtown", "1871", "1893"],
  );
  const { route, filename } = out[1];
  assert.ok(filename.endsWith(".json"));
  assert.equal(route.format, "4d-chicago-route");
  assert.equal(route.version, 1);
  assert.equal(route.jaunt, null);
  assert.deepEqual(
    route.stops,
    [2, 4].map((i) => ({
      kind: "spot",
      id: "fire_court_house",
      note: i + " · The witnesses · The signal · The bell sounds twice.",
      question: "Listen for the bell.",
    })),
  );
  assert.deepEqual(s, before);
});

test("long routes split at Chicago’s import limits and leave Unicode intact", () => {
  const s = blank();
  s.title = "Été / 夜 " + "🌊".repeat(110);
  const c = visit(s, "1812", "first_fort_wharf");
  c.summary = "⛵".repeat(300);
  s.items[1].name = "🛶".repeat(400);
  const files = cityRoutes(s, Array(41).fill(c));
  assert.deepEqual(
    files.map((f) => f.route.stops.length),
    [20, 20, 1],
  );
  assert.equal(new Set(files.map((f) => f.filename)).size, 3);
  assert.equal(new Set(files.map((f) => f.route.title)).size, 3);
  for (const { filename, route } of files) {
    assert.match(filename, /^[a-z0-9_-]+\.json$/);
    assert.ok([...route.title].length <= 80);
    assert.ok(JSON.stringify(route).length <= 65536);
    assert.ok(!JSON.stringify(route).includes("\\ud"));
    for (const step of route.stops) {
      assert.equal([...step.question].length, 280);
      assert.equal([...step.note].length, 280);
    }
  }
});

test("unmapped, malformed and wrong-map destinations never become route stops", () => {
  const s = blank();
  visit(s, "1871");
  visit(s, "1904", "fire_court_house");
  visit(s, "1871", "constructor");
  visit(s, "__proto__", "__proto__");
  assert.deepEqual(cityRoutes(s, s.scenes), []);
  assert.equal(
    walkURL("1893_downtown", "central_station_approach"),
    "https://chicago.polecat.live/4d/walk/?year=1893_downtown&anchor=central_station_approach",
  );
  assert.equal(
    walkURL("1871", "fire_court_house&debug=1"),
    "https://chicago.polecat.live/4d/walk/?year=1871",
  );
});

test("linking the current map sends only public spot IDs and ordinal numbers", () => {
  const s = blank();
  s.title = "Unpublished name";
  const a = visit(s, "1871", "fire_court_house");
  const b = visit(s, "1893_downtown", "central_station_approach");
  const c = visit(s, "1871", "fire_sherman_house");
  const link = new URL(trekURL(s, [a, b, c])!);
  assert.equal(link.searchParams.get("year"), "1871");
  assert.deepEqual([...link.searchParams.keys()], ["year", "route"]);
  const packed = link.searchParams.get("route")!;
  assert.match(packed, /^[a-zA-Z0-9_-]+$/);
  assert.deepEqual(JSON.parse(Buffer.from(packed, "base64url").toString()), {
    v: 1,
    y: "1871",
    t: "Burnt Records",
    s: [
      ["v", "fire_court_house", "1"],
      ["v", "fire_sherman_house", "2"],
    ],
  });
  assert.equal(trekURL(s, []), null);
  assert.equal(trekURL(s, [a, visit(s, "1871", "__proto__")]), null);
  assert.ok(trekURL(s, Array(20).fill(a)));
  assert.equal(trekURL(s, Array(21).fill(a)), null);
});

test("named map positions use local east and north meters, including negative northings", () => {
  assert.deepEqual(positions["1871"].fire_court_house, [580, -408]);
  assert.deepEqual(positions["1835"].newberry_dole_wharf, [204.5, 9.8]);
  for (const [year, anchors] of Object.entries(positions)) {
    assert.deepEqual(
      Object.keys(anchors),
      Object.keys(stops[year as keyof typeof stops]),
    );
    for (const point of Object.values(anchors))
      assert.ok(point.length === 2 && point.every(Number.isFinite));
  }
});

// Set CHICAGO4D_ROOT to a local checkout's chicago/4d directory to verify the
// portable files with the actual walking app, without a network or account.
const root = process.env.CHICAGO4D_ROOT;
if (root)
  test("Chicago 4D accepts every exported viewpoint in all seven maps", async () => {
    const load = (file: string) =>
      import(pathToFileURL(resolve(root, "renderers/web/js", file)).href);
    const {
      readRouteFile,
      routeCatalog,
      routeSession,
      parseRouteLink,
      routeLink,
    } = await load("teacher-route.js");
    assert.equal(Object.keys(stops).length, 7);
    for (const [year, spots] of Object.entries(stops)) {
      const scene = JSON.parse(
        readFileSync(resolve(root, "data/scenes", year + ".json"), "utf8"),
      );
      const targets = scene.anchors.map(
        (a: {
          id: string;
          short?: string;
          label: string;
          local_e: number;
          local_n: number;
        }) => {
          assert.deepEqual(positions[year as keyof typeof positions][a.id], [
            a.local_e,
            a.local_n,
          ]);
          return { kind: "anchor", id: a.id, label: a.short || a.label };
        },
      );
      const catalog = routeCatalog({ year, targets });
      const s = blank();
      for (const [id, label] of Object.entries(spots)) {
        assert.equal(catalog.get("spot", id)?.label, label, year + " " + id);
        visit(s, year, id);
      }
      const files = cityRoutes(s, s.scenes);
      assert.equal(files.flatMap((f) => f.route.stops).length, s.scenes.length);
      for (const [i, file] of files.entries()) {
        const url = trekURL(s, s.scenes.slice(i * 20, i * 20 + 20))!;
        const link = parseRouteLink(new URL(url).search);
        assert.equal(
          url,
          routeLink(link.route, "https://chicago.polecat.live/4d/walk/"),
        );
        const linked = routeSession(link, { year, catalog });
        assert.equal(linked.session.skipped, 0);
        assert.equal(linked.session.stops.length, file.route.stops.length);
        const route = readRouteFile(JSON.stringify(file.route));
        assert.ok(route, file.filename);
        const { session } = routeSession({ route }, { year, catalog });
        assert.equal(session.state, "ready");
        assert.equal(session.skipped, 0);
      }
    }
  });
