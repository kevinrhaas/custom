import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 940 },
    deviceScaleFactor: 0.78,
    hasTouch: true,
  });
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const shot = async (name) => {
    if (process.env.STUDIO_SHOTS) {
      await p.waitForTimeout(310);
      await p.screenshot({
        path: process.env.STUDIO_SHOTS + "/" + name + ".png",
      });
    }
  };
  await p.goto(process.env.URL || "http://localhost:5184/");
  const pane = p.locator(".flowPane");
  await pane.waitFor();
  await shot("paths");
  assert.equal(await p.locator("header .tabs select").count(), 0);
  assert.deepEqual(await p.locator("header .tabs button").allTextContents(), [
    "Flow",
    "Journey",
    "Outline",
    "Script",
  ]);
  const card = p.locator(".flowNode").first(),
    rect = await card.boundingBox();
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2;
  const scale = async () =>
    Number.parseInt(await p.locator(".flowScale").innerText());
  let before = await scale();
  await p.mouse.move(x, y);
  await p.mouse.wheel(0, -160);
  await p.waitForTimeout(220);
  const after = await card.boundingBox();
  assert.ok((await scale()) > before);
  assert.ok(
    Math.abs(x - after.x - after.width / 2) < 3 &&
      Math.abs(y - after.y - after.height / 2) < 3,
  );
  const bounds = await pane.boundingBox();
  const left = () => pane.evaluate((el) => el.scrollLeft);
  let old = await left();
  await p.mouse.move(bounds.x + bounds.width * 0.7, bounds.y + 5);
  await p.mouse.down({ button: "middle" });
  await p.mouse.move(bounds.x + bounds.width * 0.7 - 115, bounds.y + 5, {
    steps: 6,
  });
  await p.mouse.up({ button: "middle" });
  assert.ok((await left()) > old + 90);
  await p.keyboard.press("f");
  await p.waitForTimeout(100);
  before = await scale();
  await p.keyboard.press("+");
  assert.ok((await scale()) > before);
  const cdp = await p.context().newCDPSession(p);
  const pinch = async (type, d) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: d
        ? [
            { x: 520 - d, y: bounds.y + 145, id: 1 },
            { x: 520 + d, y: bounds.y + 145, id: 2 },
          ]
        : [],
    });
  before = await scale();
  await pinch("touchStart", 65);
  await pinch("touchMove", 105);
  await pinch("touchEnd", 0);
  await p.waitForTimeout(160);
  assert.ok((await scale()) > before);
  await p.getByLabel("Jump to scene").selectOption({ index: 3 });
  await p.getByTitle("Outline", { exact: true }).click();
  await p.locator(".outline").first().waitFor();
  await p.getByTitle("Flow", { exact: true }).click();
  await pane.waitFor();
  assert.equal(
    await p.getByLabel("Jump to scene").evaluate((e) => e.selectedIndex),
    3,
  );
  await p.reload();
  await pane.waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("pathsPhone");
  await p.getByTitle("Story tools").click();
  await p.getByText("Versions", { exact: true }).click();
  await p.keyboard.press("Escape");
  await pane.waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Unified Flow, pointer zoom, pan, keyboard fit, touch pinch, focus and mobile tools passed.",
  );
} finally {
  await b.close();
}
