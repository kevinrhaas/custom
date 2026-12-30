import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1360, height: 940 } });
const errors = [],
  requests = [];
const url = process.env.URL || "http://localhost:5184/";
const click = (t) => p.getByText(t, { exact: true }).first().click();
const label = (t) => p.getByLabel(t, { exact: true });
const button = (name) => p.getByRole("button", { name });
const shot = (v) => p.screenshot({ path: "/tmp/repair-" + v + ".png" });
let mode = "write";
p.on("pageerror", (e) => {
  console.error(e);
  errors.push(e.message);
});
p.setDefaultTimeout(7500);
try {
  await p.route("**/*", async (route) => {
    const req = route.request();
    if (!/api.openai|api.anthropic|\/api\/write|run.app\/write/.test(req.url()))
      return route.continue();
    const body = req.postDataJSON();
    requests.push(body);
    const data = JSON.parse(body.prompt.split("\n").at(-1));
    const scene = data.target.scene;
    if (mode === "stop")
      await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fulfill({
      json: {
        text: JSON.stringify({
          scene: mode === "bad" ? -2 : scene,
          action: "rewrite",
          reason: "The bargain prevents the ambush.",
          text:
            "MACBETH\nA seat on the council for your silence. " +
            scene +
            "\n\nBANQUO\nBring the treaty.",
        }),
        usage: { input: 400, output: 50 },
      },
    });
  });
  await p.goto(url);
  await click("Templates");
  await click("Full texts · 16");
  await p.locator(".library").getByText("Macbeth", { exact: true }).click();
  await click("Open in Flow");
  await click("Multi-reflow");
  await label("Find alternate decisions").fill("Buy Banquo");
  await click("Add choice");
  await label("Alternate to add").selectOption({ index: 1 });
  await click("Add choice");
  await click("Resolve continuity");
  const count = () => p.locator(".repairList input:checked").count();
  assert.ok((await count()) > 0);
  await label("Continuity writer").selectOption("Anthropic");
  await shot("estimate");
  const total = async () =>
    +(await p.locator(".repairEstimate b").first().innerText()).replace(
      /\D/g,
      "",
    );
  assert.ok((await total()) > 0);
  await label("Review scope").selectOption("Affected scenes");
  assert.equal(await count(), 10);
  const full = await total();
  await click("Clear");
  const scenes = p.locator(".repairList input");
  await scenes.nth(0).check();
  await scenes.nth(1).check();
  assert.ok((await total()) < full);
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1360, height: 940 });
  assert.equal(requests.length, 0);
  if (!url.includes("localhost")) {
    assert.ok(await button(/Run Anthropic/).isDisabled());
    console.log("Hosted preflight passed without a model call");
  } else {
    await button(/Run Anthropic/).click();
    await button(/Apply to plan · 2/).waitFor();
    assert.equal(requests.length, 2);
    for (const body of requests) {
      assert.equal(body.provider, "Anthropic");
      const data = JSON.parse(body.prompt.split("\n").at(-1));
      assert.equal(data.decisions.length, 2);
      assert.match(body.prompt, /Buy Banquo/);
      assert.match(body.prompt, /Leave the title vacant/);
    }
    assert.match(requests[1].prompt, /Bring the treaty/);
    await p.locator(".repairReview summary").first().click();
    await p
      .locator(".repairReview textarea")
      .first()
      .fill("DUNCAN\nThe title shall remain vacant.");
    await shot("review");
    await button(/Apply to plan · 2/).click();
    await label("Resolved scenes").waitFor();
    await p
      .locator(".impactDetail")
      .getByText(/title shall remain vacant/)
      .first()
      .waitFor();
    await click("Resolve continuity");
    await label("Continuity writer").selectOption("OpenAI");
    await label("Review scope").selectOption("Affected scenes");
    await click("Clear");
    await scenes.first().check();
    mode = "bad";
    await button(/Run OpenAI/).click();
    await p
      .getByRole("alert")
      .filter({ hasText: /mismatched/ })
      .waitFor();
    assert.equal(requests.length, 3);
    assert.equal(requests.at(-1).provider, "OpenAI");
    assert.ok(
      !requests
        .slice(0, 2)
        .some(
          (b) =>
            JSON.parse(b.prompt.split("\n").at(-1)).target.scene ===
            JSON.parse(requests[2].prompt.split("\n").at(-1)).target.scene,
        ),
    );
    mode = "stop";
    await button(/Run OpenAI/).click();
    await click("Stop writing");
    await button(/Run OpenAI/).waitFor();
    assert.equal(await p.locator(".repairReview").count(), 0);
    mode = "write";
    await button(/Run OpenAI/).click();
    await button(/Apply to plan · 1/).click();
    await p.reload();
    await p.getByTitle("Character flow").click();
    await label("Resolved scenes").waitFor();
    assert.equal(await label("Resolved scenes").locator("option").count(), 4);
    assert.ok(await p.getByLabel(/Save only reviewed/).isChecked());
    await click("Save combined draft");
    await p.getByText(/Version saved · .*2 choices/).waitFor();
    await p.getByLabel("Jump to scene").selectOption({ index: 3 });
    await p
      .locator(".flowInfo")
      .getByText(/title shall remain vacant/)
      .first()
      .waitFor();
    console.log(
      "Anthropic & OpenAI mocked rewrites, estimates, validation, cancellation, approval and persistence passed",
    );
  }
  assert.deepEqual(errors, []);
} catch (e) {
  await shot("error");
  throw e;
} finally {
  await browser.close();
}
