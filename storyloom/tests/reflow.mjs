import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { cards } = JSON.parse(
  readFileSync("public/editions/macbeth.json", "utf8"),
);
const pivot = cards.findIndex((c) =>
  c.paths?.some((p) => p.alternate.startsWith("Buy Banquo")),
);
assert.ok(pivot > 0);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 940 } });
  p.setDefaultTimeout(7000);
  const errors = [],
    requests = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const label = (t) => p.getByLabel(t, { exact: true });
  const url = process.env.URL || "http://localhost:5184/";
  await p.route("**/api/write", async (route) => {
    const body = route.request().postDataJSON();
    requests.push(body);
    const text = body.prompt.startsWith("Edit a story")
      ? requests.length > 1
        ? "[]"
        : JSON.stringify([
            [
              pivot + 2,
              "Terms of peace",
              "Banquo sends Fleance to collect the signed agreement.",
            ],
          ])
      : "The torches sputter. Banquo pulls a chair up to the council table.";
    await route.fulfill({
      json: {
        text,
        usage: { input: 320, output: 80 },
        windows: [{ kind: "tokens", limit: 3500, remaining: 3100 }],
      },
    });
  });
  await p.goto(url);
  await p.getByTitle("Story tools").click();
  await p.locator("aside").getByText("Templates", { exact: true }).click();
  await click("Full texts · 16");
  await click("Pride and Prejudice");
  await click("Open in Flow");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.locator(".flowNode.chosen .flowCopy").waitFor();
  const chosen = p.locator(".flowNode.chosen .flowCopy");
  assert.match(await chosen.innerText(), /Longbourn/);
  assert.ok((await chosen.locator("span").last().innerText()).length > 12);
  await p.getByTitle("Edit scene", { exact: true }).click();
  assert.equal(
    await label("Scene setting").locator("option:checked").innerText(),
    "Longbourn",
  );
  await click("Elements");
  const group = p.locator(".elementGroup").first();
  assert.equal(await group.locator("button.on").count(), 2);
  assert.match(
    await group.locator("button.on").last().innerText(),
    /Mrs. Bennet/,
  );
  assert.equal(await group.locator("details[open]").count(), 0);
  await label("Filter story elements").fill("Lady Catherine");
  await group
    .locator("button")
    .filter({ hasText: "Lady Catherine de Bourgh" })
    .click();
  assert.ok(
    await group
      .locator("button.on")
      .filter({ hasText: "Catherine de Bourgh" })
      .count(),
  );
  await click("Story");
  await label("Scene setting").selectOption("new");
  await label("New location name").fill("Bennet library");
  await click("Save scene");
  await chosen.filter({ hasText: "Bennet library" }).waitFor();
  await p.getByTitle("Story tools").click();
  await p.locator("aside").getByText("Templates", { exact: true }).click();
  await click("Full texts · 16");
  await click("Macbeth");
  await click("Open in Flow");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.getByLabel("Jump to scene").selectOption({ index: pivot });
  await p
    .locator(".flowConnections button")
    .filter({ hasText: "Buy Banquo" })
    .click();
  await p
    .locator(".reflowTotal")
    .filter({ hasText: cards.length + " total" })
    .waitFor();
  if (url.includes("localhost")) {
    await p.getByLabel("Write revised scenes").selectOption("OpenAI");
    assert.equal(requests.length, 0);
    const check = p.getByRole("button", { name: /Check continuity ·/ });
    const batches = Number((await check.innerText()).match(/\d+/)[0]);
    assert.ok(batches > 0);
    await check.click();
    await p
      .getByText((400 * batches).toLocaleString("en-US") + " tokens used", {
        exact: false,
      })
      .waitFor();
    await click("Write this scene");
    await p
      .getByText(
        (400 * (batches + 1)).toLocaleString("en-US") + " tokens used",
        { exact: false },
      )
      .waitFor();
    await p.getByText(/3,100 left/).waitFor();
    assert.equal(requests.length, batches + 1);
    assert.ok(requests.at(-1).prompt.includes("signed agreement"));
    await p.screenshot({ path: "/tmp/sl-meter12.png" });
  }
  await click("Save alternate draft");
  await p.getByText(/Version saved · Buy Banquo/).waitFor();
  assert.equal(
    await p.getByLabel("Jump to scene").locator("option").count(),
    cards.length,
  );
  if (requests.length)
    await p
      .locator(".flowNode.chosen")
      .filter({ hasText: "torches sputter" })
      .waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Settings, cast filtering, alternate route, full version and " +
      requests.length +
      " simulated writer requests passed",
  );
} finally {
  await browser.close();
}
