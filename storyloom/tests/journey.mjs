import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 940 },
    hasTouch: true,
  });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/api.openai|api.anthropic|api\/write/.test(r.url()))
      errors.push(r.url());
  });

  const exact = { exact: true };
  const button = (name) => p.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const tool = (name) => p.getByTitle(name, exact).click();
  const chart = p.getByRole("slider", { name: "Jump along character journey" });
  const scene = (title) => p.locator(".journeyStop").filter({ hasText: title });
  const stops = () => p.locator(".journeyStop strong").allTextContents();
  const current = async (name) => {
    assert.equal(await p.locator(".journeyBeat h2").textContent(), name);
    assert.equal(
      await p.locator(".journeyStop[aria-current=true] strong").textContent(),
      name,
    );
    assert.ok((await chart.getAttribute("aria-valuetext")).includes(name));
  };
  const goal = p.getByLabel("What does Mira Chen want?");
  const shift = p.getByLabel("What changes?");
  const shared = p.getByLabel("Shared scenes with");
  const mira = [
    "First Contact",
    "The Cipher",
    "The Monolith",
    "Across Time",
    "A New Dawn",
  ];
  const main = mira.filter((s) => s !== "Across Time");
  const alternate = mira.filter((s) => s !== "The Monolith");

  await p.goto(process.env.URL || "http://localhost:5184/");
  await p.locator(".flowRoster").getByTitle("Mira Chen", exact).click();
  await p.locator(".flowGuide").getByText("Journey", exact).click();
  await chart.waitFor();
  assert.deepEqual(await stops(), mira);
  await current("First Contact");
  assert.match(
    await p.locator(".journeyTop p").innerText(),
    /5 scenes · 2 decision scenes · 5 attributed lines/,
  );
  assert.deepEqual(
    await p.locator(".journeyBeat blockquote").allTextContents(),
    ["I do it so you’ll correct me."],
  );
  assert.equal(await p.locator(".journeyChoice").count(), 1);
  assert.match(
    await p.locator(".journeyChoice").innerText(),
    /Decode the signal/,
  );

  // Notes and fortunes belong to a single character at a single appearance.
  await goal.fill("Find Elias");
  await shift.fill("She recognizes his voice");
  await click("High point");
  const heightOnChart = () =>
    chart.locator(".current.rated").evaluate(async (dot) => {
      await Promise.all(dot.getAnimations().map((a) => a.finished));
      return dot.offsetTop;
    });
  const high = await heightOnChart();
  await tool("Follow Ren Ito from here");
  await current("First Contact");
  assert.equal(
    await shift.inputValue(),
    "The time stamp rules out a recording.",
  );
  assert.match(
    await p.locator(".journeyChoice").innerText(),
    /Search the wreck/,
  );
  assert.deepEqual(
    await p.locator(".journeyBeat blockquote").allTextContents(),
    ["That signal is dated tomorrow."],
  );
  await click("Lowest point");
  const low = await heightOnChart();
  assert.ok(low > high);
  await tool("Follow Mira Chen from here");
  assert.equal(await goal.inputValue(), "Find Elias");
  assert.equal(await button("High point").getAttribute("aria-pressed"), "true");
  await chart.press("ArrowRight");
  await current("The Cipher");
  assert.equal(await goal.inputValue(), "Plot a course to Elias.");
  await chart.press("End");
  await current("A New Dawn");
  await chart.press("Home");
  await current("First Contact");
  await chart.click();
  await current("The Monolith");
  await tool("Next appearance");
  await current("Across Time");
  await tool("Previous appearance");
  await current("The Monolith");
  await shared.selectOption({ label: "Elias Chen · 3 shared" });
  assert.deepEqual(await stops(), [
    "First Contact",
    "Across Time",
    "A New Dawn",
  ]);
  await shared.selectOption({ index: 0 });

  // Journey and Flow share the route map in both directions.
  await click("Follow route");
  assert.deepEqual(await stops(), main);
  await scene("The Cipher").click();
  await p
    .locator(".journeyChoice")
    .filter({ hasText: "Follow the second signal" })
    .click();
  assert.deepEqual(await stops(), alternate);
  await tool("Next appearance");
  await current("Across Time");
  await tool("Show in Flow");
  await p.locator(".flowNode.chosen").getByText("Across Time", exact).waitFor();
  await click("Main route");
  const jump = p.getByLabel("Jump to scene");
  assert.equal(await jump.locator("option").count(), 4);
  assert.match(await jump.locator("option").nth(2).innerText(), /Across Time/);
  await click("Reset route");
  await click("All branches");
  await jump.selectOption({ index: 0 });
  await click("Ren Ito Search the wreck");
  await tool("Journey");
  await click("Follow route");
  assert.deepEqual(await stops(), [
    "First Contact",
    "Across Time",
    "A New Dawn",
  ]);
  await click("Reset route");
  assert.deepEqual(await stops(), main);
  await click("All scenes");

  // Fill a gap, remove the appearance with confirmation, then restore it.
  await p.locator(".journeyGap").first().click();
  await p
    .locator(".journeyPicker")
    .getByText(/Buried Truth/)
    .click();
  await current("Buried Truth");
  await shift.fill("Sees her name on the manifest");
  await click("Remove from scene");
  await click("Remove appearance");
  assert.deepEqual(await stops(), mira);
  await tool("Undo");
  await scene("Buried Truth").click();
  assert.equal(await shift.inputValue(), "Sees her name on the manifest");
  await click("Add to scene");
  await p.getByLabel("Find scene").fill("Helix");
  await p
    .locator(".journeyPicker")
    .getByText(/Escape Velocity/)
    .click();
  await current("Escape Velocity");
  assert.equal(await button("Add to scene").isDisabled(), true);
  await scene("A New Dawn").click();
  await click("New scene");
  await p.getByLabel("Scene title", exact).fill("The reply");
  await click("Add scene");
  await current("The reply");
  await tool("Show in Flow");
  await p
    .locator(".flowNode.chosen .flowThread")
    .getByText("Mira Chen", exact)
    .waitFor();
  await p
    .locator('.project span[title="Saved locally"]')
    .waitFor({ state: "attached" });
  await p.reload();
  await tool("Journey");
  await p.getByLabel("Find a character").fill("mira");
  await p
    .locator(".journeyRoster button")
    .filter({ hasText: "Mira Chen" })
    .click();
  assert.equal((await stops()).length, 8);
  await current("First Contact");
  assert.equal(await goal.inputValue(), "Find Elias");
  assert.equal(await shift.inputValue(), "She recognizes his voice");
  assert.equal(await button("High point").getAttribute("aria-pressed"), "true");
  await scene("Buried Truth").click();
  assert.equal(await shift.inputValue(), "Sees her name on the manifest");

  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByLabel("Follow character").selectOption({ label: "Ren Ito" });
  await current("First Contact");
  assert.equal(
    await button("Lowest point").getAttribute("aria-pressed"),
    "true",
  );
  await scene("The Cipher").tap();
  await current("The Cipher");
  await button("Gain").tap();
  assert.equal(await button("Gain").getAttribute("aria-pressed"), "true");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await tool("Show in Flow");
  await p.locator(".flowNode.chosen").getByText("The Cipher", exact).waitFor();

  await p.setViewportSize({ width: 1440, height: 940 });
  await tool("Story tools");
  await p.locator("aside").getByText("Templates", exact).click();
  await p.getByText("Full texts · 16", exact).click();
  await p.locator(".library").getByText("Pride and Prejudice", exact).click();
  await p.getByText("Open in Flow", exact).click();
  await p.locator("dialog").waitFor({ state: "hidden" });
  await jump.waitFor();
  await tool("Journey");
  // Long journeys omit mentions and what-if outlines. Check both ends and
  // page boundaries using the edition itself as the source of appearances.
  const edition = JSON.parse(
    readFileSync(
      new URL("../public/editions/pride-and-prejudice.json", import.meta.url),
      "utf8",
    ),
  );
  const lizzy = edition.cast.findIndex((c) => c.name === "Elizabeth Bennet");
  const appearances = edition.cards.filter((c) => c.cast.includes(lizzy));
  await p
    .locator(".journeyRoster button")
    .filter({ hasText: "Elizabeth Bennet" })
    .click();
  assert.equal(
    Number(await chart.getAttribute("aria-valuemax")),
    appearances.length,
  );
  await current(appearances[0].title);
  const limit = (await stops()).length;
  assert.ok(limit < appearances.length);
  await click("More scenes");
  await current(appearances[limit].title);
  await click("Earlier scenes");
  await current(appearances[limit - 1].title);
  await chart.press("End");
  await current(appearances.at(-1).title);
  await tool("Show in Flow");
  assert.equal(
    await jump.evaluate((el) => el.selectedIndex),
    edition.cards.indexOf(appearances.at(-1)),
  );

  await tool("Story tools");
  await p.locator("aside").getByText("New story", exact).click();
  await p.getByText("Blank canvas", exact).click();
  await tool("Journey");
  await click("New character");
  await p.getByLabel("Characters · Name").fill("Jules");
  await click("Save changes");
  await p.getByText("Give Jules a first appearance").waitFor();
  await click("New scene");
  await p.getByLabel("Scene title", exact).fill("Meet Jules");
  await click("Add scene");
  await current("Meet Jules");
  assert.equal(await chart.getAttribute("aria-valuemax"), "1");
  await chart.click();
  await current("Meet Jules");
  await tool("Edit character");
  assert.equal(await p.getByLabel("Characters · Name").inputValue(), "Jules");
  await p.locator("dialog").getByText("Character journey", exact).click();
  await current("Meet Jules");
  assert.deepEqual(errors, []);
  console.log(
    "Character journey, dialogue, notes, fortunes, relationships, routes, cast edits, persistence and mobile passed.",
  );
} finally {
  await browser.close();
}
