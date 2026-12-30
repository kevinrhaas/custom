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
  await p.getByLabel("Flow layout").selectOption("Canvas");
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
    assert.equal(await jump.locator("option").count(), m.graphSize, title);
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
        : map.findLastIndex((c) => c.kind === "Anecdote" || c.paths);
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
    assert.equal(await go.locator("option").count(), m.pivots, title);
    const pos = +(await go.inputValue());
    await click("Show in Flow");
    await jump.waitFor();
    assert.equal(await jump.evaluate((el) => el.selectedIndex), pos);
    await p
      .locator(".flowNode")
      .filter({ hasText: map[pos].title })
      .first()
      .waitFor();
    await p.locator(".flowGuide .whatIf").click();
    const decisions = p.getByLabel("Compare a decision");
    await decisions.waitFor();
    assert.equal(await decisions.locator("option").count(), m.decisions);
    const expanded = map
      .flatMap((c) => c.paths || [])
      .filter((v) => v.expanded);
    assert.ok(expanded.length > 0);
    const toggle = p.getByRole("button", {
      name: "New branches · " + expanded.length,
      exact: true,
    });
    await toggle.click();
    assert.equal(await decisions.locator("option").count(), expanded.length);
    const selected = Math.floor(expanded.length / 2);
    await decisions.selectOption({ index: selected });
    await p.getByText("Story milestones", { exact: true }).click();
    assert.deepEqual(
      await p.locator(".pathSteps p").allTextContents(),
      expanded[selected].beats,
    );
    await p.getByText("Story milestones", { exact: true }).click();
    await toggle.click();
    await decisions.selectOption({ index: m.decisions - 1 });
    assert.equal(await p.locator(".pathSteps p").count(), 3);
    assert.match(
      await p.locator(".reflowTotal").innerText(),
      new RegExp(m.cards + " total"),
    );
    await p.getByLabel("Review scene").waitFor();
    if (title === "Hamlet") await shot("compare12");
    if (title === "Macbeth") {
      await p.getByLabel("Search decisions").fill("musket");
      await click("Clear filters");
      await p.getByLabel("Search decisions").fill("buy banquo");
      const review = p.getByLabel("Review scene");
      assert.ok((await review.locator("option").count()) > 3);
      await p.getByLabel("Next passage", { exact: true }).click();
      await click("Keep original");
      await click("Use automatic choice");
      await click("Save alternate draft");
      await p.getByText(/Version saved · Buy Banquo/).waitFor();
      await p
        .locator(".flowTitle b")
        .filter({ hasText: "Buy Banquo" })
        .waitFor();
      assert.equal(await jump.locator("option").count(), m.cards);
    } else await p.keyboard.press("Escape");
    await p.getByTitle("Flow", { exact: true }).click();
    await p.getByLabel("Flow layout").selectOption("Canvas");
    console.log(title, m.cards, "cards");
    count++;
  }
  assert.deepEqual(errors, []);
  console.log(count, "full-text editions passed");
} finally {
  await b.close();
}
