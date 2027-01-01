import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
import { chromium } from "playwright";
import { tsImport } from "tsx/esm/api";

const { contacts, linkedGame, records } = await tsImport(
  "../src/burnt/link.ts",
  import.meta.url,
);
const { locals, memories } = await tsImport(
  "../src/burnt/locals.ts",
  import.meta.url,
);
const { stops } = await tsImport("../src/burnt/chicago.ts", import.meta.url);
const story = linkedGame();
const start = new URL(
  "#fourth-bell",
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
    if (/api\.openai|api\.anthropic|api\/write/.test(r.url()))
      errors.push(r.url());
  });
  // Observe Chrome's actual audio clock. Jo's player is not attached to the DOM.
  await p.addInitScript(() => {
    window.Audio = class extends Audio {
      constructor(src) {
        super(src);
        window.lastAudio = this;
      }
    };
  });
  const playing = (i) =>
    p.waitForFunction((i) => {
      const a = window.lastAudio;
      return (
        a?.src.endsWith("/bell/" + i + ".mp3") && !a.paused && a.currentTime > 0
      );
    }, i);
  const game = p.locator('dialog[data-panel="explore"]');
  const button = (name) =>
    game.getByRole("button", { name, exact: typeof name === "string" });
  const click = (name) => button(name).click();
  const heading = (name) =>
    game.getByRole("heading", { name, exact: true }).waitFor();
  const map = game.getByRole("group", { name: /travel map/ });
  const time = game.getByLabel("Travel in time");
  const next = button(/^Next on the trek/);
  const saved = p.locator('.project span[title="Saved locally"]');
  const download = async (name, suffix) => {
    const [file] = await Promise.all([p.waitForEvent("download"), click(name)]);
    assert.ok(file.suggestedFilename().endsWith(suffix));
    return readFile(await file.path());
  };

  await p.goto(start.href);
  await heading("The Fourth Bell");
  assert.equal(new URL(p.url()).hash, "");
  await click("Guided trek");
  await heading(records[0][0]);
  assert.ok(
    (await game.locator("blockquote").textContent()).includes(records[0][1]),
  );
  await playing(0);
  await click("Stop narration");
  assert.ok(await p.evaluate(() => window.lastAudio.paused));
  await click("Listen");
  await playing(0);
  await click("Find Nell by the water");
  await heading("Nell Bell");
  assert.equal(await button("Trek").getAttribute("aria-pressed"), "true");

  // Follow the on-screen itinerary, independently checking the active pin,
  // conversation, choice outcome and visited marker at every stop.
  const seen = new Set();
  const chapters = new Set();
  const heard = new Set([0]);
  const itinerary = [];
  for (let i = 0; i < 21; i++) {
    if (i) await next.click();
    const year = await time.inputValue();
    const pin = map.getByRole("button", { pressed: true });
    const name = await pin.getAttribute("aria-label");
    const c = contacts.find(
      (c) => c.year === year && stops[year][c.anchor] === name,
    );
    assert.ok(c && !seen.has(c.id), year + " / " + name);
    assert.equal(await map.getByRole("button").count(), 3);
    assert.equal(await pin.getAttribute("data-visited"), "false");
    const local = locals[c.id];
    itinerary.push(c);
    const [query, answer] =
      i === 0 ? [memories[0].ask, memories[0].answer] : local.questions[i % 2];
    await click(/^Talk to /);
    assert.equal(await button("Follow this lead").count(), 0);
    await click(query);
    assert.ok(
      (await game.locator("blockquote").textContent()).includes(answer),
    );
    await click("Follow this lead");
    await heading(c.title);
    assert.equal(await game.locator(".bellDialogue").count(), c.lines.length);
    await click(c.choices?.[0][1] ?? "Record in casebook");
    await heading(c.branches[0]?.title ?? c.title);
    assert.equal(await pin.getAttribute("data-visited"), "true");
    seen.add(c.intro);
    seen.add(c.id);
    if (c.branches.length) seen.add(c.branches[0].id);
    if (!chapters.has(year)) {
      chapters.add(year);
      await click("See how the stories meet");
      await heading(story.scenes.find((s) => s.encounter === c.intro).title);
      await click("Return to the lead");
    }
    const memory = button(/^New memory/);
    if (await memory.isVisible()) {
      await memory.click();
      const quote = await game.locator("blockquote").textContent();
      const index = records.findIndex(([, text]) => quote.includes(text));
      assert.ok(index > 0 && index < 4);
      await playing(index);
      heard.add(index);
      await click("Continue");
    }
    if (i === 19) {
      await click("Answer the fourth bell");
      assert.ok(await button(/^Connect all three/).isDisabled());
      await click("Keep exploring");
    }
  }
  assert.equal(chapters.size, 7);
  assert.equal(heard.size, 4);
  assert.equal(await next.count(), 0);
  await click("Answer the fourth bell");
  await click("Connect all three");
  await heading("Room for one more");
  await playing(4);
  await click("Open casebook");
  assert.deepEqual(await game.locator("summary b").allTextContents(), [
    "7/7",
    "7/7",
    "7/7",
  ]);
  await game.getByText("The buyer’s side", { exact: true }).waitFor();

  // Check the public route format without opening a live Chicago 4D session.
  const link = new URL(
    await game
      .getByRole("link", { name: /Open latest route/ })
      .getAttribute("href"),
  );
  assert.equal(
    link.origin + link.pathname,
    "https://chicago.polecat.live/4d/walk/",
  );
  const native = JSON.parse(
    Buffer.from(link.searchParams.get("route"), "base64url").toString(),
  );
  assert.equal(native.y, "1933");
  const routes = Object.values(
    unzipSync(await download("Download Chicago 4D routes", ".zip")),
  ).map((b) => JSON.parse(strFromU8(b)));
  assert.equal(routes.length, 7);
  assert.deepEqual(new Set(routes.map((r) => r.year)), chapters);
  const expected = [
    "reel0",
    ...seen,
    ...records.slice(1).map((_, i) => "reel" + (i + 1)),
    "switch",
    "chorus",
  ];
  for (const r of routes) {
    assert.equal(r.format, "4d-chicago-route");
    assert.equal(r.version, 1);
    assert.deepEqual(
      r.stops.map((s) => s.id),
      itinerary.filter((c) => c.year === r.year).map((c) => c.anchor),
    );
    assert.ok(
      r.stops.every(
        (s) => s.kind === "spot" && stops[r.year][s.id] && s.note && s.question,
      ),
    );
    if (r.year === native.y)
      assert.deepEqual(
        native.s,
        r.stops.map((s, i) => ["v", s.id, String(i + 1)]),
      );
  }
  assert.equal(routes.flatMap((r) => r.stops).length, 21);
  const text = (
    await download("Save discovered scenes", ".fountain")
  ).toString();
  assert.ok(text.startsWith("Title: " + story.title));
  assert.ok(text.includes("JO BELL\n" + memories[0].ask));
  assert.ok(text.includes(memories[0].answer));
  assert.deepEqual(
    [...text.matchAll(/^= (.+)$/gm)].map((m) => m[1]),
    expected.map((key) => story.scenes.find((c) => c.encounter === key).title),
  );

  // Re-enter on a phone-sized viewport. Replay a choice from the map and
  // confirm the old ending and the incompatible clue are no longer current.
  await saved.waitFor({ state: "attached" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.getByLabel("Jump to scene").waitFor({ state: "attached" });
  await p.goto(start.href);
  await game.getByText(/21 encounters saved/).waitFor();
  await button("Casebook").tap();
  await button("Review ending").tap();
  await heading("Room for one more");
  await click("Keep exploring");
  await time.selectOption("1893");
  await map.getByRole("button", { name: "Grand Basin", exact: true }).tap();
  await heading("Nell Bell");
  assert.ok(await game.evaluate((d) => d.scrollWidth <= d.clientWidth));
  await click("Review encounter");
  await game.getByText("Review your conversation").click();
  assert.ok(
    (await game.locator("blockquote").textContent()).includes(
      memories[0].answer,
    ),
  );
  await click("Revisit this decision");
  await click(contacts.find((c) => c.id === "print").choices[1][1]);
  await game.getByText("An audience of six", { exact: true }).waitFor();
  await click(/^Casebook/);
  assert.equal(await button("Review ending").count(), 0);
  assert.equal(
    await game.getByText("The buyer’s side", { exact: true }).count(),
    0,
  );
  await game
    .getByRole("button", { name: "Answer the fourth bell", disabled: false })
    .waitFor();
  await click("Open in Flow");
  await game.waitFor({ state: "hidden" });
  assert.equal(
    await p.getByLabel("Jump to scene").locator("option").count(),
    story.scenes.length,
  );
  assert.deepEqual(errors, []);
  console.log(
    "The Fourth Bell guided trek, narration, 21 encounters, finale, exports, autosave and mobile replay passed",
  );
} finally {
  await browser.close();
}
