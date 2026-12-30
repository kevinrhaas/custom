import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(5000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(process.env.URL || "http://localhost:5184/");
  await p.locator(".flowNode").first().waitFor();
  const scenes = p.getByLabel("Jump to scene").locator("option");
  assert.equal(await scenes.count(), 7);
  assert.ok((await p.locator(".flowLink").count()) > 0);
  await click("Ren Ito Search the wreck");
  await click("Main route");
  assert.equal(await scenes.count(), 4);
  assert.match(await scenes.nth(1).textContent(), /Buried Truth/);
  await click("Reset route");
  assert.match(await scenes.nth(1).textContent(), /The Cipher/);
  await click("All branches");
  await p.locator(".flowNode").filter({ hasText: "Buried Truth" }).click();
  await click("Follow this branch");
  await click("Main route");
  assert.match(await scenes.nth(1).textContent(), /Buried Truth/);
  await click("All branches");
  await click("Pairs");
  await p.locator(".flowRoster button").first().click();
  assert.match(await p.locator(".flowGuide").textContent(), /3 shared scenes/);
  const jump = p.getByLabel("Jump to scene");
  const id = await jump.inputValue();
  await p.getByTitle("Next matching scene").click();
  assert.notEqual(await jump.inputValue(), id);
  await click("Clear");
  await click("Compact");
  await p.getByTitle("Fit flow").click();
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Cast");
  await click("Characters");
  await p
    .locator(".flowRoster")
    .getByTitle("Mira Chen", { exact: true })
    .click();
  assert.match(await p.locator(".flowGuide").textContent(), /5 scenes/);
  assert.ok(await p.locator(".flowLink[stroke-dasharray]").count());
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  const selected = await jump.inputValue();
  await p.getByTitle("Focus on scene").click();
  await p.locator(".flowNode.chosen").waitFor();
  assert.equal(await jump.inputValue(), selected);
  assert.deepEqual(errors, []);
  console.log("Character flow passed");
} finally {
  await browser.close();
}
