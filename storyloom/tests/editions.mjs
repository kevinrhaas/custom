import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const macbeth = JSON.parse(readFileSync("src/editions.json", "utf8")).Macbeth;
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(8500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (r.url().endsWith("/write")) errors.push("unexpected external writing");
  });
  const click = async (t) => p.getByText(t, { exact: true }).first().click();
  await p.goto(process.env.URL || "http://localhost:5184/");
  await p.getByLabel("Flow layout").selectOption("Canvas");
  await click("Templates");
  await click("Samples · 24");
  assert.equal(await p.locator(".library button").count(), 24);
  await click("Full texts · 16");
  assert.equal(await p.locator(".library button").count(), 16);
  await click("Macbeth");
  await click("Open full text");
  await p.locator(".reader").waitFor();
  assert.equal(
    await p.getByLabel("Go to passage").locator("option").count(),
    macbeth.cards,
  );
  await click("Next →");
  assert.match(
    await p.locator(".reader section").innerText(),
    /When shall we three meet again/i,
  );
  await p.screenshot({ path: "/tmp/sl-reader.png" });
  await click("Show in Freeform");
  await p.getByTitle("Fit all scenes (F)").click();
  await p
    .locator(".node")
    .nth(macbeth.graphSize - 1)
    .waitFor();
  assert.equal(await p.locator(".node").count(), macbeth.graphSize);
  await p.getByLabel("Flow layout").selectOption("Flow");
  assert.equal(
    await p.getByLabel("Jump to scene").locator("option").count(),
    macbeth.graphSize,
  );
  await p.getByTitle("Flow", { exact: true }).click();
  await p.getByLabel("Flow layout").selectOption("Canvas");
  await click("New story");
  await click("Blank canvas");
  await click("Plan blank scenes");
  await p.getByLabel("Number of scenes").fill("4");
  await p.getByLabel("Cast in these scenes").fill("Mara, Finn");
  await p
    .getByLabel("Optional scene titles")
    .fill("Midnight\nDoor opens\nTest\nReturn");
  await click("Add 4 blank scenes");
  assert.equal(await p.locator(".node").count(), 4);
  await click("Midnight");
  await p
    .getByText(/^Decisions/)
    .first()
    .click();
  await p.getByLabel("Immediate consequence").fill("The bell rings.");
  await click("Save choices");
  await p.getByTitle("Close", { exact: true }).click();
  await click("Script");
  await p.locator("textarea").last().fill("Keep this.");
  await p.getByTitle("Flow", { exact: true }).click();
  await p.getByLabel("Flow layout").selectOption("Canvas");
  await p.getByTitle("Generate from canvas").click();
  await p.getByLabel("Draft scope").selectOption("One route");
  await p.getByLabel("Writing style").selectOption("Dialogue");
  await click("Preview 3 scenes");
  await p.getByLabel("Preview scene").selectOption("1");
  assert.match(
    await p.getByLabel("Edit preview").inputValue(),
    /The bell rings/,
  );
  await p.screenshot({ path: "/tmp/sl-preview.png" });
  await click("Save as new version");
  await click("Script");
  assert.match(await p.locator("textarea").first().inputValue(), /MARA/);
  assert.equal(await p.locator("textarea").last().inputValue(), "Keep this.");
  await click("Versions");
  await p.locator(".entry").filter({ hasText: "Original" }).first().click();
  await click("Script");
  assert.equal(await p.locator("textarea").first().inputValue(), "");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByTitle("Flow", { exact: true }).click();
  await p.getByLabel("Flow layout").selectOption("Canvas");
  await p.screenshot({ path: "/tmp/sl-mobile.png" });
  await p.getByTitle("Add blank scenes").click();
  await p.keyboard.press("Escape");
  await p.getByTitle("Generate from canvas").click();
  await p.keyboard.press("Escape");
  assert.deepEqual(errors, []);
  console.log(
    "Full text reader, blank board, decisions, protected drafts, versions and mobile passed",
  );
} finally {
  await b.close();
}
