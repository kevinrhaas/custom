import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(4500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const label = (name) => p.getByLabel(name, { exact: true });
  const card = (name) => p.locator(".flowNode").filter({ hasText: name });
  await p.goto(process.env.URL || "http://localhost:5184/");
  await p.getByLabel("Flow layout").selectOption("Flow");
  await click("Scenes");
  await click("Meeting");
  assert.equal(await label("Include a decision").isChecked(), false);
  await label("Scene title").fill("The summit");
  await label("Include a decision").check();
  await label("Who decides 1").selectOption({ label: "Mira Chen" });
  await label("Choice 1").fill("Decipher the message");
  await label("Who decides 2").selectOption({ label: "Ren Ito" });
  await label("Choice 2").fill("Break the seal");
  await label("Scene title 2").fill("The vault");
  await label("Consequence 2").fill("An alarm sounds.");
  await click("Add choice");
  await label("Who decides 3").selectOption({ label: "Vera Okafor" });
  await label("Choice 3").fill("Take the shuttle");
  await label("Scene title 3").fill("The launch");
  await click("Add scene");
  await card("The summit").locator(".flowFork").waitFor();
  assert.equal(await card("The summit").locator(".flowFork").innerText(), "3");
  assert.equal(
    await p.locator(".flowConnections button[aria-pressed]").count(),
    3,
  );
  await click("Reflow a choice");
  await p.locator(".reflowTotal").waitFor();
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);
  await p.reload();
  await p.getByLabel("Flow layout").selectOption("Flow");
  await card("The summit").click();
  await p.waitForTimeout(250);
  await p.screenshot({ path: "/tmp/sl-three.png" });
  assert.match(
    await p.locator(".flowConnections").innerText(),
    /Vera Okafor.*Take the shuttle/s,
  );
  await click("Branch");
  await p.screenshot({ path: "/tmp/sl-three-edit.png" });
  await click("Remove choice 3");
  await click("Save choices");
  assert.equal(await card("The summit").locator(".flowFork").innerText(), "2");
  assert.equal(await label("Jump to scene").locator("option").count(), 10);
  await click("Branch");
  await click("Remove choice 2");
  await click("Keep one route");
  assert.equal(await card("The summit").locator(".flowFork").count(), 0);
  await p.getByTitle("Undo", { exact: true }).click();
  await p.getByTitle("Undo", { exact: true }).click();
  await click("Scenes");
  await click("Decision");
  assert.equal(await label("Include a decision").isChecked(), true);
  await click("Cancel");
  await p.getByTitle("Flow", { exact: true }).click();
  await p.getByLabel("Flow layout").selectOption("Canvas");
  await p.getByText("Play", { exact: true }).first().click();
  await click("Mira Chen · Decode the signal");
  await click("Ren Ito · Break the seal");
  await p.getByText("An alarm sounds.", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Optional meeting decision, three character paths, reload, detach, undo, standalone and playback passed",
  );
} finally {
  await b.close();
}
