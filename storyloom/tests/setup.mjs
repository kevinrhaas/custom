import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const url = process.env.URL || "http://localhost:5184/";
  const p = await b.newPage({
    viewport: { width: 1360, height: 1050 },
    deviceScaleFactor: 0.8,
  });
  p.setDefaultTimeout(6500);
  let answer = "",
    calls = [],
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (n) => p.getByText(n, { exact: true }).first().click();
  const field = (n) => p.getByLabel(n, { exact: true });
  const suggest = (k) => p.locator('[data-suggest="' + k + '"]').click();
  const shot = async (n) => {
    if (process.env.STUDIO_SHOTS) {
      await p.waitForTimeout(250);
      await p.screenshot({ path: process.env.STUDIO_SHOTS + "/" + n + ".png" });
    }
  };
  await p.route("**/*", async (route) => {
    if (
      !/api\.openai|api\.anthropic|\/api\/write|run.app\/write/.test(
        route.request().url(),
      )
    )
      return route.continue();
    calls.push(route.request().postDataJSON());
    await route.fulfill({
      json: { text: answer, usage: { input: 150, output: 45 } },
    });
  });
  await p.goto(url);
  await p.getByTitle("Story tools").click();
  await p.locator("aside").getByText("New story", { exact: true }).click();
  await field("Title").fill("The Vanishing Compass");
  await shot("setup");
  await suggest("prompt");
  await field("Setup writer").selectOption("Anthropic");
  assert.equal(calls.length, 0);
  if (!/localhost|127\.0\.0\.1/.test(url)) {
    await p.getByText(/Sign in with the owner/).waitFor();
    await p.keyboard.press("Escape");
    assert.equal(await field("Title").inputValue(), "The Vanishing Compass");
    assert.equal(calls.length, 0);
    console.log("Guest setup preflight passed");
  } else {
    const generate = async (t) => {
      answer = t;
      await click("Generate suggestion");
      await p.getByText(/Used 195 tokens/).waitFor();
    };
    await generate(
      "Mara and Kit must reach the stranded ship before the tide turns.",
    );
    assert.equal(calls[0].provider, "Anthropic");
    assert.match(calls[0].prompt, /The Vanishing Compass/);
    await shot("idea");
    const input = p.locator(".coachResult textarea");
    await input.fill("");
    await input.fill("Mara and Kit must find a lost sister.");
    await click("Use suggestion");
    assert.equal(
      await p.getByRole("textbox", { name: "What happens?" }).inputValue(),
      "Mara and Kit must find a lost sister.",
    );
    await p.getByLabel(/Characters found/).fill("Mara, Kit, Len");
    await suggest("theme");
    await field("Setup writer").selectOption("OpenAI");
    await generate("What would you give up to belong?");
    assert.equal(calls[1].provider, "OpenAI");
    assert.match(calls[1].prompt, /lost sister/);
    assert.match(calls[1].prompt, /Mara, Kit, Len/);
    await click("Use suggestion");
    await suggest("prompt");
    await generate("A different premise");
    await click("Discard");
    assert.match(
      await p.getByRole("textbox", { name: "What happens?" }).inputValue(),
      /lost sister/,
    );
    await suggest("chapters");
    await generate("100000");
    assert.equal(await p.getByText("Use suggestion").isDisabled(), true);
    await p.keyboard.press("Escape");
    for (let [k, v] of [
      ["format", "Novel"],
      ["target", "80,000"],
      ["depth", "Rich"],
      ["templates", "1,2"],
      ["keep", "Reimagine cast"],
    ]) {
      await suggest(k);
      await generate(v);
      await click("Use suggestion");
    }
    assert.equal(await field("Target words").inputValue(), "80000");
    assert.equal(
      await p.getByLabel(/Characters found/).inputValue(),
      "Mara, Kit, Len",
    );
    await p.setViewportSize({ width: 360, height: 780 });
    await shot("phoneSetup");
    await suggest("goal");
    await generate("Save Len.");
    await shot("phoneIdea");
    assert.ok(
      await p
        .locator("dialog")
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    );
    await click("Use suggestion");
    await click("Create story");
    await p.locator("dialog").waitFor({ state: "hidden" });
    assert.equal(calls.length, 10);
    console.log(
      "Setup passed for both simulated providers, context, edits, discard, invalid values, templates, length and creation.",
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
