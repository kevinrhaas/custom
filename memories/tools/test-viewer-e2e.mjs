// test-viewer-e2e.mjs — the photo viewer's touch gestures on a phone (and the mouse
// on a computer), against the local demo (no Firebase). Usage:
//   node memories/tools/test-viewer-e2e.mjs
// Pinch zooms and one finger pans; two taps zoom in and out; "Fit to screen" and the
// Zoom button work; a sideways swipe moves on and a swipe down closes; a tall photo
// fits above the caption; the year never shows twice; zero pageerrors.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(new URL('../../site', import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const base = `http://localhost:${server.address().port}/memories/`;
const errors = [];
const browser = await chromium.launch();

async function openViewer(page) {
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?demo=member`); await page.waitForSelector('.hero');
  await page.goto(`${base}#/chapter/growing`); await page.waitForSelector('.tile');
  await page.locator('.tile').first().click(); await page.waitForSelector('#viewer:not([hidden])');
  await page.waitForTimeout(900);
}
const state = (page) => page.evaluate(() => {
  const img = document.querySelector('#vImg');
  const m = /scale\(([\d.]+)\)/.exec(img.style.transform);
  const r = (s) => document.querySelector(s).getBoundingClientRect();
  return {
    scale: m ? +m[1] : 1, zoomed: document.querySelector('#vStage').classList.contains('zoomed'),
    count: document.querySelector('#vCount').textContent, meta: document.querySelector('#vMeta').textContent,
    info: getComputedStyle(document.querySelector('.viewer-info')).display, open: !document.querySelector('#viewer').hidden,
    img: r('#vImg'), stage: r('#vStage'),
  };
});

try {
  // ---- phone -------------------------------------------------------------
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  await openViewer(page);
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const drag = async (from, to, n = 8) => {
    await touch('touchStart', [from]);
    for (let i = 1; i <= n; i++) { await touch('touchMove', [[from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n]]); await page.waitForTimeout(16); }
    await touch('touchEnd', []); await page.waitForTimeout(450);
  };
  const doubleTap = async (x, y) => { for (let k = 0; k < 2; k++) { await touch('touchStart', [[x, y]]); await touch('touchEnd', []); await page.waitForTimeout(80); } await page.waitForTimeout(450); };

  let s = await state(page);
  assert.equal(s.count, '1 of 7');
  // A tall photo fits inside the stage, above the caption.
  assert.ok(s.img.bottom <= s.stage.bottom + 1 && s.img.top >= s.stage.top - 1, 'photo fits its frame');
  const cx = s.stage.x + s.stage.width / 2, cy = s.stage.y + s.stage.height / 2;

  await touch('touchStart', [[cx - 20, cy], [cx + 20, cy]]);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', [[cx - 20 - i * 10, cy], [cx + 20 + i * 10, cy]]); await page.waitForTimeout(16); }
  await touch('touchEnd', []); await page.waitForTimeout(450);
  s = await state(page);
  assert.ok(s.zoomed && s.scale > 1.5, `pinch zooms in (${s.scale})`);
  assert.equal(s.info, 'none', 'zoomed in, the photo gets the whole screen');

  const before = s.img;
  await drag([cx, cy], [cx + 100, cy + 40]);
  s = await state(page);
  assert.ok(Math.abs(s.img.x - before.x) > 20, 'one finger pans');
  assert.equal(s.count, '1 of 7', 'panning a zoomed photo never changes photo');

  await doubleTap(cx, cy);
  s = await state(page);
  assert.ok(!s.zoomed && s.info !== 'none', 'two taps zoom back out');

  await doubleTap(cx + 60, cy - 40);
  assert.ok((await state(page)).zoomed, 'two taps zoom in');
  await page.locator('[data-v="unzoom"]').tap(); await page.waitForTimeout(400);
  assert.ok(!(await state(page)).zoomed, '"Fit to screen" zooms out');

  await drag([cx + 120, cy], [cx - 80, cy + 2]);
  s = await state(page);
  assert.equal(s.count, '2 of 7', 'a sideways swipe moves on');
  assert.ok(!/(\b\d{4}\b).*·\s*\1\b/.test(s.meta), `year shown once: ${s.meta}`);

  await page.locator('[data-v="zoom"]').tap(); await page.waitForTimeout(400);
  assert.ok((await state(page)).zoomed, 'the Zoom in button zooms');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  assert.ok(!(await state(page)).zoomed && (await state(page)).open, 'Escape zooms out first');

  await drag([cx, cy - 50], [cx, cy + 150]);
  assert.equal((await state(page)).open, false, 'a swipe down closes the viewer');
  await ctx.close();

  // ---- computer ----------------------------------------------------------
  const d = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await openViewer(d);
  const box = await d.locator('#vImg').boundingBox();
  await d.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await d.waitForTimeout(400);
  assert.ok((await state(d)).zoomed, 'a click zooms in');
  await d.mouse.move(box.x + 100, box.y + 100); await d.mouse.down(); await d.mouse.move(box.x + 200, box.y + 150, { steps: 5 }); await d.mouse.up();
  await d.waitForTimeout(300);
  assert.ok((await state(d)).zoomed, 'dragging pans and stays zoomed');
  await d.keyboard.press('Escape'); await d.waitForTimeout(300);
  await d.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await d.mouse.wheel(0, -300); await d.waitForTimeout(300);
  assert.ok((await state(d)).scale > 1.5, 'the wheel zooms');
  assert.deepEqual(errors, []);
  console.log('viewer gestures: ok');
} finally {
  await browser.close(); server.close();
}
