import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const rows = JSON.parse(
  readFileSync(new URL("../src/sampleStories.json", import.meta.url), "utf8"),
);
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 980 } });
  p.setDefaultTimeout(6500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/api.openai|api.anthropic|api\/write/.test(r.url()))
      errors.push(r.url());
  });
  await p.goto(process.env.URL || "http://localhost:5184/");
  await p.getByLabel("Flow layout").selectOption("Canvas");
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const shot = (n) => p.screenshot({ path: "/tmp/sl-samples-" + n + ".png" });
  let count = 0;
  for (const [title, script] of Object.entries(rows)) {
    await click("Templates");
    await click("Samples · 24");
    await p.locator(".library").getByText(title, { exact: true }).click();
    if (!count) await shot("library");
    await click("Open sample");
    const jump = p.getByLabel("Jump to scene");
    await jump.waitFor();
    assert.equal(await jump.locator("option").count(), script.scenes.length);
    assert.equal(
      await p.locator(".flowRoster button").count(),
      script.cast.length,
    );
    const i = script.scenes.findIndex((v) => v.choices);
    await jump.selectOption({ index: i });
    if (!count) await shot("flow");
    await p.getByTitle("Play from this scene").click();
    const play = p.locator("dialog");
    assert.equal(
      await play.locator("h2").last().innerText(),
      script.scenes[i].title,
    );
    assert.equal(
      await play.locator(".spoken").count(),
      script.scenes[i].lines.length,
    );
    if (!count) await shot("play");
    const choice = script.scenes[i].choices[1];
    await play
      .getByText(script.cast[choice.actor] + " · " + choice.label, {
        exact: true,
      })
      .click();
    assert.equal(
      await play.locator("h2").last().innerText(),
      script.scenes[choice.next].title,
    );
    assert.equal(await play.locator("em").innerText(), choice.outcome);
    await p.keyboard.press("Escape");
    await p.getByTitle("Flow", { exact: true }).click();
    await p.getByLabel("Flow layout").selectOption("Canvas");
    count++;
  }
  await p.reload();
  await p.getByLabel("Flow layout").selectOption("Flow");
  await p.getByLabel("Jump to scene").waitFor();
  assert.match(await p.locator(".project b").innerText(), /Ocean’s Eleven/);
  assert.deepEqual(errors, []);
  console.log(count + " written samples opened and played successfully");
} finally {
  await b.close();
}
