import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/api.openai|anthropic|api\/write/.test(r.url())) errors.push(r.url());
  });
  p.setDefaultTimeout(4000);
  const button = (name) => p.getByRole("button", { name, exact: true }),
    click = async (name) => button(name).click();
  const card = (t) => p.locator(".flowNode").filter({ hasText: t });
  const thread = (title, name) =>
    card(title).locator(".flowThread").filter({ hasText: name });
  const snap = (name) => p.screenshot({ path: "/tmp/sl-" + name + ".png" });
  await p.goto(process.env.URL || "http://localhost:5184/");
  await p.locator(".flowNode").first().waitFor();
  await p.getByLabel("Flow layout").selectOption("Flow");
  await p
    .locator('.flowRoster button[title="Vera Okafor"]')
    .dragTo(card("First Contact"));
  await thread("First Contact", "Vera Okafor").waitFor();
  await thread("First Contact", "Vera Okafor").dragTo(card("The Monolith"));
  await thread("The Monolith", "Vera Okafor").waitFor();
  await p.locator(".flowBridge").waitFor();
  await snap("bridge");
  await thread("The Monolith", "Vera Okafor").dragTo(p.locator(".flowMini"));
  assert.equal(await thread("The Monolith", "Vera Okafor").count(), 0);
  await p.getByTitle("Undo", { exact: true }).click();
  await p.locator(".flowBridge").waitFor();
  await click("Scenes");
  await snap("types");
  await button("Chase").dragTo(card("The Monolith"));
  await card("The Monolith").getByText("Chase").waitFor();
  await button("Meeting").dragTo(p.locator(".flowPane"), {
    targetPosition: { x: 45, y: 50 },
  });
  await card("Meeting").waitFor();
  await click("Characters");
  await p
    .locator('.flowRoster button[title="Mira Chen"]')
    .dragTo(card("Meeting"));
  await p
    .locator('.flowRoster button[title="Ren Ito"]')
    .dragTo(card("Meeting"));
  await click("Generate");
  await click("Preview 1 scene");
  const preview = await p.locator("dialog textarea").inputValue();
  assert.match(preview, /Mira Chen held out a hand/);
  assert.match(preview, /REN ITO/);
  await click("Fill empty scenes");
  await click("Scene");
  await p.getByLabel("Scene title", { exact: true }).fill("On the run");
  await p.getByLabel("Scene type").selectOption({ label: "Chase" });
  await p.getByLabel("Include this cast").check();
  await click("Add scene");
  await thread("On the run", "Mira Chen").waitFor();
  await click("Branch");
  await p.getByLabel("Choice 2", { exact: true }).fill("Take the tunnel");
  await p.getByLabel("Scene title 2").fill("A narrow escape");
  await p.getByLabel("Consequence 2").fill("The tunnel collapses behind them.");
  await snap("branch");
  await click("Create branch");
  await click("Take the tunnel");
  await p
    .locator(".flowTitle")
    .getByText(/A narrow escape/)
    .waitFor();
  await click("Generate");
  await p.getByLabel("Draft scope").selectOption({ label: "One route" });
  assert.match(await p.locator("dialog").innerText(), /A narrow escape/);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);
  await p.reload();
  await p.getByTitle("My stories").click();
  await p.getByTitle("Open character flow").first().click();
  await p.locator(".flowBridge").waitFor();
  await card("On the run").click();
  await button("Take the tunnel").waitFor();
  await card("Meeting").click();
  assert.match(
    await p.locator(".flowInfo").innerText(),
    /Mira Chen held out a hand/,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Scene cast");
  await snap("cast");
  await p.getByLabel("Find or add character").fill("Kim");
  await click("New");
  await p.getByLabel("Line character").selectOption({ label: "Kim" });
  await p.getByLabel("Connect to scene").selectOption({ index: 1 });
  await click("Save cast");
  await p.locator(".flowChips").getByText("Kim").waitFor();
  await snap("tiny");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Edit flow, drag cast, connect appearances, type scenes, generate, branch, reopen and edit on mobile passed",
  );
} finally {
  await browser.close();
}
