import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { tsImport } from "tsx/esm/api";

const { games } = await tsImport("../src/burnt/catalog.ts", import.meta.url);
const campaigns = [...games.values()];
const shelfURL = new URL(
  "#burnt-records",
  process.env.URL || "http://localhost:5184/",
);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 930 },
    hasTouch: true,
  });
  p.setDefaultTimeout(8000);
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
  const dialog = p.locator("dialog");
  const play = p.locator('dialog[data-panel="play"]');
  const shelf = p.locator(".gameShelf");
  const library = p.locator(".library");
  const titles = library.locator("button");
  const card = (title) => library.getByText(title, exact);
  const jump = p.getByLabel("Jump to scene");
  const saved = p.locator('.project span[title="Saved locally"]');
  const showShelf = async () => {
    await p.goto(shelfURL.href);
    await shelf.waitFor();
    assert.equal(new URL(p.url()).hash, "");
    assert.deepEqual(await library.locator("b").allTextContents(), [
      ...games.keys(),
    ]);
  };

  // A public shelf opens without spawning a new campaign or requiring sign-in.
  await showShelf();
  assert.equal(await library.locator(".gameCover > svg").count(), games.size);
  assert.equal(
    await library.getByText("Playable story", exact).count(),
    games.size,
  );
  const search = p.getByLabel("Search templates");
  await search.fill("no such character");
  await p.locator(".noTemplates").waitFor();
  await click("Clear filters");
  assert.equal(await titles.count(), games.size);
  await search.fill(Object.values(campaigns[0].cast)[0][0]);
  await card(campaigns[0].title).waitFor();
  await search.clear();
  await click("Samples · 24");
  assert.equal(await titles.count(), 24);
  await click("Full texts · 16");
  assert.equal(await titles.count(), 16);
  await click("All · 43");
  await p.getByLabel("Template format").selectOption("Game");
  assert.equal(await titles.count(), games.size + 1);
  await card("The Intercept").click();
  await button("Open full text").waitFor();
  assert.equal(await button("Play now").count(), 0);
  await card("The Intercept").click();
  await click("Chicago 4D · 3");

  // Trace an actual script through Play, including a different choice after
  // going back. Compare the download against only the scenes we visited.
  async function run(game) {
    const { scenes } = game;
    const heading = play.locator("h2").last();
    const links = play.locator("button.entry");
    const route = [];
    let index = 0;
    let lastFork;
    await play.waitFor();
    while (true) {
      const beat = scenes[index];
      assert.equal(await heading.innerText(), beat.title);
      const date =
        beat.year === "1893_downtown"
          ? "1893 City"
          : beat.year === "1893"
            ? "1893 Fair"
            : beat.year;
      assert.equal(
        await play
          .locator('.eraTrack [aria-current="step"]')
          .getAttribute("aria-label"),
        date + " · Current scene",
      );
      await play.locator(".playGoals").getByText(beat.goal, exact).waitFor();
      assert.equal(await play.locator(".spoken").count(), beat.lines.length);
      route.push(beat.title);
      assert.ok(
        route.length <= scenes.length,
        "route should reach a conclusion",
      );
      if (beat.choices?.length) {
        assert.equal(await links.count(), beat.choices.length);
        if (!lastFork) {
          await links.first().click();
          assert.equal(
            await play.locator("em").innerText(),
            beat.choices[0][2],
          );
          await click("Back");
          assert.equal(await heading.innerText(), beat.title);
        }
        const n = lastFork ? 0 : 1;
        const [, label, result, key] = beat.choices[n];
        const choice = links.nth(n);
        assert.ok((await choice.innerText()).includes(label));
        await choice.click();
        assert.equal(await play.locator("em").innerText(), result);
        index = scenes.findIndex((v) => v.id === key);
        lastFork = beat;
      } else if (beat.next === null) {
        break;
      } else {
        assert.equal(await links.count(), 1);
        await links.first().click();
        index =
          beat.next === undefined
            ? index + 1
            : scenes.findIndex((v) => v.id === beat.next);
      }
    }
    assert.ok(lastFork);
    await play.getByText("End of route", exact).waitFor();
    const download = p.waitForEvent("download");
    await click("Download this route");
    const text = await readFile(await (await download).path(), "utf8");
    assert.deepEqual(
      [...text.matchAll(/^= (.+)$/gm)].map((m) => m[1]),
      route,
    );
    assert.equal(await play.locator(".eraTrack button:enabled").count(), 6);
    await click("Replay last decision");
    assert.equal(await heading.innerText(), lastFork.title);
    assert.equal(await links.count(), lastFork.choices.length);
    const previous = scenes.findLast(
      (b) => route.includes(b.title) && b.year === "1835",
    );
    await play
      .getByRole("button", {
        name: "1835 · Rewind to " + previous.title,
        exact: true,
      })
      .click();
    assert.equal(await heading.innerText(), previous.title);
    assert.ok((await play.locator(".eraTrack button:enabled").count()) < 6);
    await click("Restart");
    assert.equal(await heading.innerText(), scenes[0].title);
    assert.ok(await button("Back").isDisabled());
    assert.equal(await play.locator(".eraTrack button:enabled").count(), 0);
    await p.keyboard.press("Escape");
    await jump.waitFor();
    assert.equal(await jump.locator("option").count(), scenes.length);
    assert.equal(await p.locator(".project b").textContent(), game.title);
    await saved.waitFor({ state: "attached" });
  }

  for (const [i, game] of campaigns.entries()) {
    if (i) await showShelf();
    const entry = titles.filter({ hasText: game.title });
    assert.ok((await entry.innerText()).includes(game.hook));
    const stats = await entry.locator(".gameCounts span").allTextContents();
    assert.deepEqual(stats, [
      game.scenes.length + " scenes",
      game.scenes.filter((b) => b.choices?.length).length + " decisions",
      game.scenes.filter((b) => b.next === null).length + " endings",
    ]);
    await card(game.title).click();
    if (i === 0) {
      await click("Play now");
    } else {
      await click("Open in Flow");
      await jump.waitFor();
      await tool("Play from this scene");
    }
    await run(game);
  }

  await p.reload();
  await jump.waitFor();
  assert.equal(
    await p.locator(".project b").textContent(),
    campaigns.at(-1).title,
  );
  await tool("My stories");
  for (const game of campaigns) {
    const project = p.locator("article").filter({ hasText: game.title });
    assert.match(await project.locator("p").innerText(), /Game · \d+ scenes/);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p
    .locator(".startList")
    .getByRole("button", { name: /^Burnt Records/ })
    .tap();
  await shelf.waitFor();
  await card(campaigns[0].title).tap();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth));
  await button("Play now").tap();
  await play.waitFor();
  assert.equal(
    await play.locator("h2").last().innerText(),
    campaigns[0].scenes[0].title,
  );
  await p.keyboard.press("Escape");
  await jump.waitFor();
  await p.setViewportSize({ width: 1440, height: 930 });

  // The games are also regular template seeds. Blend one with a sample.
  await tool("Story tools");
  await p.locator("aside").getByText("Templates", exact).click();
  await click("Chicago 4D · 3");
  await card(campaigns[0].title).click();
  await click("Samples · 24");
  await card("Driving Miss Daisy").click();
  await click("Open story mixer");
  assert.deepEqual(await p.locator(".mixSource .row b").allTextContents(), [
    campaigns[0].title,
    "Driving Miss Daisy",
  ]);
  await click("Keep original names");
  await p.getByLabel("Structure").selectOption("Branching quest");
  await click("Create combined story");
  await jump.waitFor();
  await p
    .locator(".flowRoster")
    .getByTitle(Object.values(campaigns[0].cast)[0][0], exact)
    .waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Chicago 4D shelf, three game routes, downloads, library, mobile and mixing passed",
  );
} finally {
  await browser.close();
}
