import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1420, height: 940 } });
const errors = [];
p.on("pageerror", (e) => {
  console.error(e);
  errors.push(e.message);
});
p.on("request", (r) => {
  if (/api.openai|api.anthropic|api\/write/.test(r.url())) errors.push(r.url());
});
p.setDefaultTimeout(5500);
const click = (t) => p.getByText(t, { exact: true }).first().click();
const label = (t) => p.getByLabel(t, { exact: true });
const screenshot = (name) =>
  p.screenshot({ path: "/tmp/multi-" + name + ".png" });
try {
  await p.goto(process.env.URL || "http://localhost:5184/");
  await p.getByTitle("Story tools").click();
  await p.locator("aside").getByText("Templates", { exact: true }).click();
  await click("Full texts · 16");
  await p.locator(".library").getByText("Macbeth", { exact: true }).click();
  await click("Open in Flow");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.locator(".flowGuide .whatIf").click();
  await label("Search decisions").fill("Buy Banquo");
  await click("Add choice to multi-reflow");
  const chips = p.locator(".planChips>div");
  await chips.first().waitFor();
  const first = await chips.first().innerText();
  assert.match(first, /Buy Banquo/);
  await label("Alternate to add").selectOption({ index: 1 });
  await click("Add choice");
  assert.equal(await chips.count(), 2);
  await screenshot("plan");
  await label("Check fit scenes").selectOption({ index: 1 });
  await click("Edit revision");
  await label("Combined scene text").fill(
    "The crown is hidden under the stairs.",
  );
  await click("Use revision");
  await label("Resolved scenes").waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await screenshot("phone");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1420, height: 940 });
  await p.reload();
  await label("Resolved scenes").waitFor();
  assert.equal(await chips.count(), 2);
  await click("Save combined draft");
  await p.getByText(/Version saved · .*2 choices/).waitFor();
  await click("Resume plan");
  assert.equal(await chips.count(), 2);
  await p.getByTitle("My stories").click();
  await click("Combine stories");
  await p
    .locator(".mixList button")
    .filter({ hasText: "Macbeth" })
    .first()
    .click();
  await p.locator("dialog").getByText("Templates", { exact: true }).click();
  await p
    .locator(".mixList button")
    .filter({ hasText: "Pride and Prejudice" })
    .first()
    .click();
  await click("Keep original names");
  await p.getByLabel("Title", { exact: true }).fill("The Scottish Estate");
  await p.getByLabel("Tone").selectOption("Noir");
  await p.getByLabel("Writing style").selectOption("Dialogue");
  await p.getByLabel("Structure").selectOption("Branching quest");
  await click("Preview mix");
  await p
    .locator(".mixPreview")
    .getByText(/Who paid you/)
    .first()
    .waitFor();
  await screenshot("mix");
  await click("Create combined story");
  await p.locator(".flowGuide").waitFor();
  assert.equal(await label("Jump to scene").locator("option").count(), 8);
  await click("Multi-reflow");
  await click("Add choice");
  await label("Off route scenes").waitFor();
  await label("Alternate to add").selectOption({ index: 3 });
  await click("Add choice");
  await screenshot("mixed");
  await click("Save combined draft");
  await p.getByText(/Version saved · .*2 choices/).waitFor();
  assert.equal(await label("Jump to scene").locator("option").count(), 7);
  assert.deepEqual(errors, []);
  console.log(
    "Multi-choice preview, review, reload, combined drafts, saved + template mixer and branching passed",
  );
} catch (e) {
  await screenshot("error");
  throw e;
} finally {
  await b.close();
}
