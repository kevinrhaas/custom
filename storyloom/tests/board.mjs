import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1536, height: 1120 },
  });
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.URL || "http://localhost:5184/");
  const exact = { exact: true };
  const tool = (title) => page.getByTitle(title, exact);
  const action = (name) => page.getByRole("button", { name, exact: true });
  const cards = page.locator(".flowNode");
  const card = (name) => cards.filter({ has: page.getByText(name, exact) });
  const first = card("First Contact"),
    second = card("The Cipher");
  const monolith = card("The Monolith"),
    across = card("Across Time");
  const selected = page.locator(".flowNode.grouped strong");
  const links = page.locator(".flowEdges .edgeHit");
  const pane = page.locator(".flowPane");
  const undo = () => tool("Undo").click();
  const fit = () => tool("Fit flow").click();
  const escape = () => page.keyboard.press("Escape");
  const center = async (locator) => {
    const r = await locator.boundingBox();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  };
  const drag = async (a, b, preview) => {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    if (preview) await preview();
    await page.mouse.up();
  };
  // Read the cards' positions in the canvas itself, independent of pan and zoom.
  const pos = (node) => node.evaluate((el) => [el.offsetLeft, el.offsetTop]);
  const positions = () => Promise.all([first, second, monolith].map(pos));
  const pair = ["First Contact", "The Cipher"];
  const assertPair = async () => {
    await action("2 selected · Edit group").waitFor();
    assert.deepEqual(await selected.allTextContents(), pair);
  };
  const expectAttached = async () => {
    const attached = await links.evaluateAll((paths) => {
      const ports = [...document.querySelectorAll(".flowNode .linkPort")].map(
        (port) => port.getBoundingClientRect(),
      );
      return paths.every((path) =>
        [0, path.getTotalLength()].every((length) => {
          const pt = path
            .getPointAtLength(length)
            .matrixTransform(path.getScreenCTM());
          return ports.some(
            (r) =>
              Math.hypot(r.x + r.width / 2 - pt.x, r.y + r.height / 2 - pt.y) <
              3,
          );
        }),
      );
    });
    assert.ok(attached, "Every connector must terminate on a scene port");
  };

  await first.waitFor();
  await fit();
  assert.equal(await cards.count(), 7);
  assert.equal(await links.count(), 9);
  const original = await positions();

  // An entire Shift selection must move in a single undo step.
  for (const node of [first, second])
    await node.locator("strong").click({ modifiers: ["Shift"] });
  await assertPair();
  const start = await center(second.locator("strong"));
  await drag(start, { x: start.x + 34, y: start.y + 55 });
  await assertPair();
  const moved = await positions();
  const delta = (i) => moved[i].map((n, axis) => n - original[i][axis]);
  assert.ok(delta(0)[0] > 20 && delta(0)[1] > 40);
  assert.deepEqual(delta(1), delta(0));
  assert.deepEqual(delta(2), [0, 0]);
  await expectAttached();
  await first.press("Alt+ArrowDown");
  assert.deepEqual(
    await positions(),
    moved.map(([x, y], i) => [x, y + (i < 2 ? 8 : 0)]),
  );
  await escape();
  assert.equal(await selected.count(), 0);
  await undo();
  assert.deepEqual(await positions(), moved);
  await undo();
  assert.deepEqual(await positions(), original);
  await fit();

  // Select the same pair geometrically, edit as a group and dismiss it.
  await tool("Box select").click();
  const a = await first.boundingBox(),
    b = await second.boundingBox();
  await drag(
    { x: a.x - 6, y: a.y - 6 },
    { x: b.x + b.width + 6, y: b.y + b.height + 6 },
    () => page.locator(".boardBox").waitFor(),
  );
  await assertPair();
  await action("2 selected · Edit group").click();
  await page.locator("dialog h2").getByText("Edit selection", exact).waitFor();
  await escape();
  await page.locator("dialog").waitFor({ state: "hidden" });

  // Use the real SVG hit target between the two cards. A path's bounding
  // box may be zero pixels high or contain mostly empty space.
  const clickEdge = async () => {
    const pt = await links.first().evaluate((path) => {
      const mid = path
        .getPointAtLength(path.getTotalLength() / 2)
        .matrixTransform(path.getScreenCTM());
      return { x: mid.x, y: mid.y };
    });
    await page.mouse.click(pt.x, pt.y);
    await page.locator("dialog h2").getByText("Connection", exact).waitFor();
  };
  await clickEdge();
  const note = page.getByLabel("Cause or consequence", exact);
  const message = "A fourth note unlocks the cipher.";
  await note.fill(message);
  await action("Save changes").click();
  await clickEdge();
  assert.equal(await note.inputValue(), message);
  await escape();

  await first.hover();
  await drag(
    await center(first.locator(".linkPort.right")),
    await center(across.locator("strong")),
    () => page.locator(".boardWire").waitFor(),
  );
  assert.equal(await links.count(), 10);
  // Choosing the same endpoints again should edit the new connection.
  await tool("Connect").click();
  await first.locator("strong").click();
  await across.locator("strong").click();
  await page
    .locator("dialog")
    .getByText("First Contact → Across Time", exact)
    .waitFor();
  assert.equal(await links.count(), 10);
  await escape();
  await undo();
  assert.equal(await links.count(), 9);

  const arcs = page.locator(".flowArcs");
  const highlight = arcs
    .getByTitle("Highlight arc", exact)
    .filter({ hasText: "The Conspiracy" });
  const strokes = await page
    .locator(".flowEdges > g > path[stroke]:not(.flowLink):not(.edgeHit)")
    .evaluateAll((paths) => paths.map((path) => getComputedStyle(path).stroke));
  const colors = await arcs
    .locator("b")
    .evaluateAll((badges) =>
      badges.map((badge) => getComputedStyle(badge).color),
    );
  assert.equal(new Set(colors).size, 3);
  assert.deepEqual(new Set(strokes), new Set(colors));
  await highlight.click();
  assert.deepEqual(
    await page.locator(".flowNode:not(.muted) strong").allTextContents(),
    ["Buried Truth", "Escape Velocity"],
  );
  await highlight.click();
  assert.equal(await page.locator(".flowNode.muted").count(), 0);
  await arcs
    .locator("div")
    .filter({ hasText: "The Conspiracy" })
    .getByTitle("Hide arc", exact)
    .click();
  assert.equal(await cards.count(), 5);
  assert.equal(await card("Buried Truth").count(), 0);
  assert.equal(await card("Escape Velocity").count(), 0);
  assert.equal(await links.count(), 5);
  await expectAttached();
  await arcs.getByTitle("Show arc", exact).click();
  await fit();
  assert.equal(await cards.count(), 7);
  assert.equal(await links.count(), 9);

  // A rotation changes relative positions, then Reset restores them without
  // saving a different scene layout.
  const orbit = tool("Orbit in 3D · drag to rotate");
  await orbit.click();
  await page.locator(".flowPane.Orbit").waitFor();
  assert.equal(await orbit.getAttribute("aria-pressed"), "true");
  const tilted = await positions();
  assert.notDeepEqual(tilted, original);
  const origin = await center(pane);
  await drag(origin, { x: origin.x - 75, y: origin.y - 42 });
  assert.notDeepEqual(await positions(), tilted);
  assert.equal(await links.count(), 9);
  await expectAttached();
  await action("Reset 3D view").click();
  assert.equal(await orbit.getAttribute("aria-pressed"), "false");
  assert.deepEqual(await positions(), original);

  await tool("Auto layout").click();
  await action("Group by story arc").click();
  const arranged = await positions();
  assert.notDeepEqual(arranged, original);
  assert.equal(new Set(arranged.map(([, y]) => y)).size, 1);
  assert.equal(
    (await pos(card("Buried Truth")))[1],
    (await pos(card("Escape Velocity")))[1],
  );
  assert.notEqual((await pos(across))[1], arranged[0][1]);
  await tool("Auto layout").click();
  await action("Auto layout & fit").click();
  assert.deepEqual(await positions(), original);
  await undo();
  assert.deepEqual(await positions(), arranged);
  await fit();
  await highlight.dragTo(second);
  assert.equal(await second.locator(".arcBadge").textContent(), "C");
  assert.ok((await pos(second))[1] > (await pos(first))[1]);
  await undo();
  await fit();
  for (const node of [first, second])
    await node.locator("strong").click({ modifiers: ["Shift"] });
  await action("2 selected · Edit group").click();
  await page
    .getByLabel("Story arc for this group")
    .selectOption({ label: "Mira & Elias" });
  await action("Assign to arc").click();
  for (const node of [first, second])
    assert.equal(await node.locator(".arcBadge").textContent(), "B");
  await expectAttached();
  await undo();
  await tool("My stories").click();
  await page.getByText("Try the Journey sample", { exact: false }).click();
  await page.locator(".journeyPlot").waitFor();
  assert.equal(await page.locator(".journeyPlot .rated").count(), 5);
  await tool("Flow").click();
  await fit();
  assert.equal(await cards.count(), 7);
  assert.deepEqual(errors, []);
  console.log(
    "Flow group movement, box selection, connectors, arc controls, orbit and organization passed",
  );
} finally {
  await browser.close();
}
