import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(4000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  p.on("request", (r) => {
    if (
      r.url().includes("api.openai") ||
      r.url().includes("anthropic") ||
      r.url().includes("/api/write")
    )
      errors.push(r.url());
  });
  await p.goto(process.env.URL || "http://localhost:5184/");
  const el = (s) => p.getByText(s, { exact: true }).first(),
    click = async (t) => el(t).click(),
    snap = async (n) => p.screenshot({ path: "/tmp/" + n + ".png" });
  await p.locator(".flowNode").first().waitFor();
  await p
    .locator(".flowNode")
    .getByText("First Contact", { exact: true })
    .dblclick();
  await snap("edit");
  await p.getByText(/^Decisions/).click();
  await snap("choice");
  await click("Create version");
  await p.waitForTimeout(170);
  assert.equal(await p.locator(".flowNode").count(), 5);
  await p.getByTitle("Story tools").click();
  await click("Versions");
  await p.locator(".entry").filter({ hasText: "Original" }).first().click();
  assert.equal(await p.locator(".flowNode").count(), 7);
  await p.getByTitle("Story tools").click();
  await p.locator("aside").getByText("Templates", { exact: true }).click();
  await snap("templates");
  await click("Star Wars");
  await click("Driving Miss Daisy");
  await click("Blend 2 stories");
  await click("Keep original names");
  await click("Create story");
  await p.waitForTimeout(200);
  await snap("mix");
  await p.getByTitle("Story tools").click();
  await p.locator("aside").getByText("New story", { exact: true }).click();
  await p
    .locator("textarea")
    .first()
    .fill("Mara and Ben must find the last golden key.");
  await p.getByLabel("Chapters / episodes", { exact: true }).fill("50");
  for (let i = 0; i < 6; i++) await click("10 more characters");
  await snap("start");
  await click("Create story");
  await p.waitForTimeout(300);
  await snap("hundreds");
  await p.getByTitle("Fit flow").click();
  await p.waitForTimeout(200);
  assert.equal(await p.locator(".flowNode").count(), 400);
  await snap("fit");
  await p.getByTitle("Story tools").click();
  await p.locator(".nav>button").filter({ hasText: "Characters" }).click();
  await p.getByPlaceholder("Search…").fill("Mara");
  await p.locator(".entry").first().click();
  await p.keyboard.press("Escape");
  await p.reload();
  await p.locator(".flowNode").first().waitFor();
  const jump = p.getByLabel("Jump to scene");
  assert.equal(await jump.locator("option").count(), 400);
  assert.ok((await p.locator(".flowRoster button").count()) >= 60);
  await p.getByTitle("Fit flow").click();
  await jump.selectOption({ index: 399 });
  await p.locator('.flowNode[aria-label^="400 "]').waitFor();
  await click("Outline");
  assert.equal(await p.locator(".outline").count(), 400);
  await p.getByTitle("My stories").click();
  await snap("home");
  await p
    .locator("article")
    .filter({ hasText: "The Last Signal" })
    .last()
    .locator("button")
    .first()
    .click();
  await click("Script");
  await p.locator("textarea").first().fill("This is a test.");
  await p.getByTitle("Flow", { exact: true }).click();
  await p.reload();
  await click("Script");
  assert.equal(
    await p.locator("textarea").first().inputValue(),
    "This is a test.",
  );
  assert.deepEqual(errors, []);
  console.log("Browser flow passed");
} finally {
  await b.close();
}
