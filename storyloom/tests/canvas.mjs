import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(4500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto(process.env.URL || "http://localhost:5184/");
  await p.getByLabel("Flow layout").selectOption("Canvas");
  const click = async (t) => p.getByText(t, { exact: true }).first().click();
  const nodes = p.locator(".node");
  await nodes.first().waitFor();
  await click("Play");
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
  await p.getByTitle("Connect", { exact: true }).click();
  await nodes.first().click();
  await nodes.last().click();
  assert.equal(await p.locator(".connection").count(), 10);
  await p.getByTitle("Undo").click();
  await p.getByTitle("Orbit in 3D", { exact: false }).click();
  await p.waitForTimeout(90);
  await p.screenshot({ path: "/tmp/orbit.png" });
  await click("Reset 3D view");
  await p.getByTitle("Select", { exact: true }).click();
  await click("Add scene");
  await p.getByLabel("Scene title").fill("Overtime");
  await click("Save scene");
  assert.equal(await p.locator(".budget.warn").count(), 1);
  await p.getByTitle("Fit all scenes (F)").click();
  await click("Overtime");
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
  await p.waitForTimeout(300);
  assert.equal(await nodes.count(), 7);
  await click("New story");
  await click("Blank canvas");
  await click("Add scene");
  await click("Cancel");
  assert.equal(await nodes.count(), 0);
  assert.deepEqual(errors, []);
  console.log("Canvas, playback and file flow passed");
} finally {
  await b.close();
}
