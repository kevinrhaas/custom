import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.URL || "http://localhost:5184/");
  const pane = page.locator(".flowPane");
  const card = page.locator(".flowNode").filter({ hasText: "The Cipher" });
  const title = card.locator("strong");
  const exact = { exact: true };
  const saved = page.locator('.project span[title="Saved locally"]');

  // Normalize against an adjacent card, so zoom and viewport recentering
  // don't count as moving the scene.
  const position = () =>
    card.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const first = [...document.querySelectorAll(".flowNode strong")]
        .find((node) => node.textContent === "First Contact")
        .closest(".flowNode")
        .getBoundingClientRect();
      const scale = rect.width / el.offsetWidth;
      return [
        Math.round((rect.x - first.x) / scale),
        Math.round((rect.y - first.y) / scale),
      ];
    });

  // Verify that the SVG actually follows the card. A line count by itself
  // misses connections left dangling at the old location.
  const connections = () =>
    card.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const rows = [...el.querySelectorAll(".flowThread")].map((node) => {
        const b = node.getBoundingClientRect();
        return b.y + b.height / 2;
      });
      const attached = { incoming: 0, outgoing: 0, cast: 0 };
      for (const path of document.querySelectorAll(".flowEdges path[stroke]")) {
        for (const start of [true, false]) {
          const pt = path
            .getPointAtLength(start ? 0 : path.getTotalLength())
            .matrixTransform(path.getScreenCTM());
          if (
            Math.min(Math.abs(pt.x - rect.right), Math.abs(pt.x - rect.left)) >
              3 ||
            pt.y < rect.top ||
            pt.y > rect.bottom
          )
            continue;
          if (path.classList.contains("flowLink")) {
            if (rows.some((y) => Math.abs(pt.y - y) < 3)) attached.cast++;
          } else attached[start ? "outgoing" : "incoming"]++;
        }
      }
      return attached;
    });
  const drag = async (dx, dy, duringDrag) => {
    const rect = await title.boundingBox();
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    if (duringDrag) await duringDrag();
    await page.mouse.up();
  };

  await title.click();
  await page
    .locator(".flowTitle")
    .getByText(/The Cipher/)
    .waitFor();
  const original = await position();
  const wires = await connections();
  assert.equal(wires.incoming, 1);
  assert.equal(wires.outgoing, 2);
  assert.ok(wires.cast > 0);

  await drag(35, 45, async () => {
    assert.notDeepEqual(await position(), original);
    assert.deepEqual(await connections(), wires);
    await page.keyboard.press("Escape");
  });
  assert.deepEqual(await position(), original);
  await drag(35, 45);
  const moved = await position();
  assert.ok(
    moved[0] - original[0] > 20 && moved[1] - original[1] > 30,
    "drag should reposition this scene",
  );
  assert.deepEqual(await connections(), wires);
  assert.equal(await card.locator(".flowFork").innerText(), "2");
  await page.getByTitle("Undo", exact).click();
  assert.deepEqual(await position(), original);
  await page.getByTitle("Redo", exact).click();
  assert.deepEqual(await position(), moved);
  await saved.waitFor({ state: "attached" });
  await page.reload();
  await title.waitFor();
  assert.deepEqual(await position(), moved);
  assert.deepEqual(await connections(), wires);

  await title.click();
  // Panning across a title should move the viewport alone.
  const left = () => pane.evaluate((el) => el.scrollLeft);
  const before = await left();
  await page.keyboard.down("Space");
  await drag(-70, 0);
  await page.keyboard.up("Space");
  assert.ok((await left()) - before > 50);
  assert.deepEqual(await position(), moved);

  await title.click();
  await card.press("Alt+ArrowDown");
  assert.ok((await position())[1] > moved[1]);
  assert.deepEqual(await connections(), wires);
  await page.getByTitle("Undo", exact).click();
  assert.deepEqual(await position(), moved);
  // Stack this card under its predecessor. Its incoming lines should
  // reroute to the right-hand side while keeping the same cast.
  const first = await page
    .locator(".flowNode")
    .filter({ hasText: "First Contact" })
    .boundingBox();
  const current = await card.boundingBox();
  await drag(first.x - current.x, first.y + first.height + 18 - current.y);
  assert.ok(Math.abs((await position())[0]) < 5);
  assert.deepEqual(await connections(), wires);
  await page.getByTitle("Undo", exact).click();
  assert.deepEqual(await position(), moved);
  await page.getByTitle("Reset position", exact).click();
  assert.deepEqual(await position(), original);
  assert.deepEqual(await connections(), wires);
  await page.locator(".flowTitle").getByTitle("Scene icons", exact).click();
  await page.locator(".styleShelf").getByText("Blueprint").click();
  await page.getByText("Apply to story", exact).click();
  await card.locator('[data-library="lucide"] .sceneGlyph use').waitFor();
  const icon = await card
    .locator(".sceneGlyph use")
    .evaluate((el) => el.getBBox().width);
  assert.ok(icon > 0);
  await title.dblclick();
  await page.getByLabel("Scene title", exact).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Follow the second signal/ }).click();
  await page
    .locator(".flowTitle")
    .getByText(/Across Time/)
    .waitFor();
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  mobile.on("pageerror", (e) => errors.push(e.message));
  mobile.setDefaultTimeout(6000);
  await mobile.goto(process.env.URL || "http://localhost:5184/");
  const mobileCard = mobile.locator('.flowNode[aria-label^="01 "]');
  await mobileCard.waitFor();
  const cdp = await mobile.context().newCDPSession(mobile);
  const touch = (type, touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const bounds = await mobileCard.locator(".pathArt").boundingBox();
  const finger = { x: bounds.x + 10, y: bounds.y + 10, id: 1 };
  await touch("touchStart", [finger]);
  for (let i = 1; i <= 5; i++) {
    await touch("touchMove", [
      { ...finger, x: finger.x - 6 * i, y: finger.y - 4 * i },
    ]);
  }
  await touch("touchEnd", []);
  await mobile.getByTitle("Reset position", exact).waitFor();
  const shifted = await mobileCard.locator(".pathArt").boundingBox();
  assert.ok(
    Math.abs(bounds.x - shifted.x - 30) < 3 &&
      Math.abs(bounds.y - shifted.y - 20) < 3,
  );
  // The first finger can land on an icon while beginning a pinch.
  const pos = () => mobileCard.evaluate((el) => [el.style.left, el.style.top]);
  const start = await pos();
  const zoom = () => mobile.locator(".flowScale").innerText();
  const beforePinch = await zoom();
  await touch("touchStart", [finger, { ...finger, x: finger.x + 60, id: 2 }]);
  await touch("touchMove", [finger, { ...finger, x: finger.x + 110, id: 2 }]);
  await touch("touchEnd", []);
  assert.notEqual(await zoom(), beforePinch);
  assert.deepEqual(await pos(), start);
  await mobile.getByTitle("Reset position", exact).click();
  assert.equal(await mobile.locator(".flowNode.placed").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Paths title drag, character and branch endpoints, history, reload, pan, keyboard, icons and choice navigation passed.",
  );
} finally {
  await browser.close();
}
