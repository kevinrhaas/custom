import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
test("Switch libraries without losing a scene or leaving Play", async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 800 },
    });
    page.setDefaultTimeout(6000);
    await page.goto(process.env.URL || "http://localhost:5184/");
    const click = (t) => page.getByText(t, { exact: true }).first().click();
    await page.locator(".flowNode").first().waitFor();
    assert.equal(await page.locator('symbol[id^="motif-"]').count(), 415);
    for (const [name, key] of [
      ["Blueprint", "lucide"],
      ["Duotone", "ph"],
      ["Stickers", "fluent-emoji-flat"],
      ["Poster", "mdi"],
      ["Arcade", "pixelarticons"],
    ]) {
      await page.locator(".flowTitle").getByTitle("Scene icons").click();
      await page.locator(".styleShelf").getByText(name).click();
      await click("Apply to story");
      const all = await page
        .locator(".flowNode .sceneGlyph use")
        .evaluateAll((nodes) =>
          nodes.map((n) => [
            n.closest(".symbolArt").dataset.library,
            n.getBBox().width,
            n.getBBox().height,
          ]),
        );
      assert.ok(
        all.length &&
          all.every(([pack, w, h]) => pack === key && w > 0 && h > 0),
      );
    }
    await page
      .locator(".flowNode")
      .getByText("First Contact", { exact: true })
      .dblclick();
    await click("Image");
    await page.getByLabel("Find a symbol").fill("key");
    await page.locator(".symbolGrid").getByText("Key", { exact: true }).click();
    await click("Save scene");
    await page.locator(".flowNode [data-symbol=Key]").first().waitFor();
    await page
      .locator('.project span[title="Saved locally"]')
      .waitFor({ state: "attached" });
    await page.reload();
    await page
      .locator(".flowNode [data-symbol=Key][data-library=pixelarticons]")
      .first()
      .waitFor();
    await page.getByTitle("Play from this scene").click();
    await click("Mira Chen · Decode the signal");
    await page.locator("dialog").getByTitle("Scene icons").click();
    await page.locator(".styleShelf").getByText("Blueprint").click();
    await click("Apply to story");
    await page
      .locator(".playart [data-library=lucide][data-symbol=Cipher]")
      .waitFor();
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator(".flowTitle").getByTitle("Scene icons").click();
    await page.locator(".styleShelf").getByText("Stickers").click();
    await click("Apply to story");
  } finally {
    await browser.close();
  }
});
