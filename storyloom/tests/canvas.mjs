import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(4500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto(process.env.URL || "http://localhost:5184/");
  const click = async (t) => p.getByText(t, { exact: true }).first().click();
  const nodes = p.locator(".flowNode");
  await nodes.first().waitFor();
  await p.getByTitle("Play from this scene").click();
  await click("Mira Chen · Decode the signal");
  assert.equal(await p.locator("dialog h2").last().textContent(), "The Cipher");
  await p.keyboard.press("Escape");
  const move = async (start, end) => {
    await p.mouse.move(start.x, start.y);
    await p.mouse.down();
    await p.mouse.move(end.x, end.y, { steps: 12 });
    await p.mouse.up();
  };
  const first = await nodes.first().boundingBox();
  await move(
    { x: first.x + 34, y: first.y + 50 },
    { x: first.x + 84, y: first.y + 70 },
  );
  await p.waitForTimeout(100);
  assert.ok((await nodes.first().boundingBox()).x > first.x + 40);
  await p.getByTitle("Undo").click();
  await p.getByTitle("Fit flow").click();
  await p.getByTitle("Connect", { exact: true }).click();
  await nodes.first().locator("strong").click();
  await nodes.last().locator("strong").click();
  assert.equal(await p.locator(".flowEdges > g").count(), 10);
  await p.getByTitle("Undo").click();
  const orbit = p.getByTitle("Orbit in 3D", { exact: false });
  await orbit.click();
  assert.equal(await orbit.getAttribute("aria-pressed"), "true");
  const pane = await p.locator(".flowPane").boundingBox();
  const center = { x: pane.x + pane.width / 2, y: pane.y + pane.height / 2 };
  await move(center, { x: center.x + 88, y: center.y - 35 });
  await p.screenshot({ path: "/tmp/orbit.png" });
  await click("Reset 3D view");
  assert.equal(await orbit.getAttribute("aria-pressed"), "false");
  await p.getByTitle("Add unconnected scene").click();
  await p.getByLabel("Scene title").fill("Overtime");
  await click("Save scene");
  await p.getByTitle("Story tools").click();
  assert.equal(await p.locator(".budget.warn").count(), 1);
  await p.getByTitle("Collapse sidebar").click();
  await p.getByTitle("Fit flow").click();
  const jump = p.getByLabel("Jump to scene");
  const overtime = jump.locator("option").filter({ hasText: "Overtime" });
  await jump.selectOption(await overtime.getAttribute("value"));
  await p.getByTitle("Edit scene", { exact: true }).click();
  assert.equal(
    await p.getByLabel("Scene title", { exact: true }).inputValue(),
    "Overtime",
  );
  await p.getByTitle("Delete scene").click();
  await click("Export");
  const downloaded = p.waitForEvent("download");
  await click("Storyloom JSON");
  const f = await downloaded;
  await p.locator("input[type=file]").setInputFiles({
    name: "reloaded.json",
    mimeType: "application/json",
    buffer: await (await import("node:fs/promises")).readFile(await f.path()),
  });
  await p.getByText("Imported reloaded.json", { exact: true }).waitFor();
  assert.equal(await nodes.count(), 7);
  await p.getByTitle("Story tools").click();
  await p.locator("aside").getByText("New story", { exact: true }).click();
  await click("Blank canvas");
  await click("Add scene");
  await click("Cancel");
  assert.equal(await nodes.count(), 0);
  assert.deepEqual(errors, []);
  console.log("Flow board, playback and file round trip passed");
} finally {
  await b.close();
}
