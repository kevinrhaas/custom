import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1390, height: 948 },
    deviceScaleFactor: 0.8,
  });
  const issues = [];
  p.on("pageerror", (e) => issues.push(e.message));
  p.on("request", (r) => {
    if (/api\.openai|api\.anthropic|\/api\/write|run.app\/write/.test(r.url()))
      issues.push("unexpected write");
  });
  p.setDefaultTimeout(8000);
  const shot = async (name) => {
    if (process.env.STUDIO_SHOTS) {
      await p.waitForTimeout(300);
      await p.screenshot({
        path: process.env.STUDIO_SHOTS + "/" + name + ".png",
      });
    }
  };
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const keys = (k) => p.keyboard.press(k);
  await p.goto(process.env.URL || "http://localhost:5184/");
  await p.locator(".flowNode").first().waitFor();
  await keys("?");
  await p.locator(".desk").waitFor();
  await shot("desk");
  await p
    .locator(".desk .tags button")
    .filter({ hasText: "Decisions" })
    .click();
  assert.ok((await p.locator(".deskRows>div").count()) > 0);
  await click("Open writing room");
  const draft = p.getByLabel("Scene draft", { exact: true });
  await draft.waitFor();
  await p.getByTitle("Scene context").click();
  await shot("room");
  await draft.fill("A new line of dialogue.");
  await keys("Escape");
  await p.getByTitle("Undo", { exact: true }).click();
  await keys("/");
  await p.getByLabel("Find a command or scene").fill("writing room");
  await keys("Enter");
  assert.notEqual(await draft.inputValue(), "A new line of dialogue.");
  await keys("Escape");
  await p.getByTitle("Redo", { exact: true }).click();
  await keys("/");
  await p.getByLabel("Find a command or scene").fill("writing room");
  await keys("Enter");
  assert.equal(await draft.inputValue(), "A new line of dialogue.");
  await keys("Alt+ArrowDown");
  assert.equal(
    await p.getByLabel("Writing scene").evaluate((e) => e.selectedIndex),
    1,
  );
  await keys("Escape");
  await keys("Control+k");
  const field = p.getByLabel("Find a command or scene");
  await field.fill("dialogue.");
  await shot("find");
  await keys("Enter");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.reload();
  await p.locator(".flowNode").first().waitFor();
  await keys("/");
  await field.fill("writing room");
  await keys("Enter");
  await draft.waitFor();
  await p.getByTitle("Previous scene").click();
  assert.equal(await draft.inputValue(), "A new line of dialogue.");
  await keys("Escape");
  for (const width of [
    1536, 1390, 1230, 1080, 960, 820, 768, 620, 430, 390, 360, 320,
  ]) {
    await p.setViewportSize({ width, height: 840 });
    const bad = await p.evaluate(() => {
      const sel = [
        "header .brand",
        "header .project",
        "header .tabs",
        "header .end",
      ];
      const rects = sel.map((k) =>
        document.querySelector(k).getBoundingClientRect(),
      );
      return rects
        .flatMap((a, i) =>
          rects
            .slice(0, i)
            .filter(
              (b) =>
                b.right > a.left + 1 &&
                b.bottom > a.top &&
                a.right > b.left &&
                a.bottom > b.top,
            )
            .map(() => sel[i]),
        )
        .concat(
          rects.some((a) => a.right > innerWidth + 1) ? ["overflow"] : [],
        );
    });
    if (bad.length) issues.push([width, bad]);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByTitle("Story desk (?)").click();
  await p.locator(".desk").waitFor();
  await shot("deskPhone");
  assert.ok(
    await p
      .locator("dialog")
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
  );
  await keys("Escape");
  await p.getByTitle("My stories").click();
  await p.locator(".startList button").first().click();
  await shot("starter");
  await p
    .locator("dialog textarea")
    .first()
    .fill("Mara and Inez rescue a stranded pilot.");
  await click("Create story");
  await p.locator(".flowNode").first().waitFor();
  assert.deepEqual(issues, []);
  console.log(
    "Story desk, writing persistence, keyboard navigation, responsive header and quick start passed.",
  );
} finally {
  await browser.close();
}
