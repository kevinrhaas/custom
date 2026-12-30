import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const rows = JSON.parse(
  readFileSync(new URL("../src/editions.json", import.meta.url), "utf8"),
);
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
  const errors = [];
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/api.openai|api.anthropic|api\/write/.test(r.url()))
      errors.push(r.url());
  });
  await p.goto(process.env.URL || "http://localhost:5184/");
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const shot = (n) => p.screenshot({ path: "/tmp/sl-" + n + ".png" });
  let count = 0;
  for (const [title, m] of Object.entries(rows)) {
    await click("Templates");
    await click("Full texts · 16");
    await p.locator(".library").getByText(title, { exact: true }).click();
    if (!count) await shot("library5");
    await click("Open in Flow");
    const jump = p.getByLabel("Jump to scene");
    await jump.waitFor();
    assert.equal(await jump.locator("option").count(), m.cards, title);
    assert.equal(
      await p.locator(".flowRoster button").count(),
      m.characters,
      title,
    );
    const map = JSON.parse(
      readFileSync(
        new URL("../public/editions/" + m.slug + ".json", import.meta.url),
        "utf8",
      ),
    ).cards;
    const ix =
      m.slug === "macbeth"
        ? 1
        : map.findLastIndex((c) => c.kind === "Anecdote" || c.decision);
    const index = ix < 0 ? m.cards - 1 : ix;
    await jump.selectOption({ index });
    if (title === "Macbeth") {
      await p
        .locator(".flowConnections")
        .getByText(/When shall we three meet again/i)
        .first()
        .waitFor();
    }
    if (m.cards > 500 || title === "Macbeth") await shot("flow5-" + m.slug);
    await p.getByTitle("Read this passage").click();
    await p.locator(".reader section").waitFor();
    const go = p.getByLabel("Go to passage");
    assert.equal(await go.inputValue(), String(index));
    const actor = p.locator('option[value^="actor-"]').first();
    const actorCount = Number((await actor.textContent()).split(" · ").at(-1));
    await p
      .getByLabel("Filter passages")
      .selectOption(await actor.getAttribute("value"));
    assert.equal(await go.locator("option").count(), actorCount);
    if (m.anecdotes) {
      await p.getByLabel("Filter passages").selectOption("Anecdote");
      assert.equal(await go.locator("option").count(), m.anecdotes);
      if (!count) await shot("reader5");
    }
    await p.getByLabel("Filter passages").selectOption("Decisions");
    assert.equal(await go.locator("option").count(), m.decisions, title);
    const pos = +(await go.inputValue());
    await click("Show in Flow");
    await jump.waitFor();
    assert.equal(await jump.evaluate((el) => el.selectedIndex), pos);
    await p
      .locator(".flowNode")
      .filter({ hasText: map[pos].title })
      .first()
      .waitFor();
    await click("Canvas");
    console.log(title, m.cards, "cards");
    count++;
  }
  assert.deepEqual(errors, []);
  console.log(count, "full-text editions passed");
} finally {
  await b.close();
}
