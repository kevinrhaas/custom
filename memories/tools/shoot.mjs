// shoot.mjs — screenshot + smoke the album. Usage:
//   node memories/tools/shoot.mjs [outDir] [skins=heirloom]
// Serves site/ itself, opens the local demo (?demo=, no Firebase) as a member,
// and visits every view at 390×780 and 1280×800, failing on pageerrors.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.env.SITE_ROOT || new URL('../../site', import.meta.url).pathname);
const out = path.resolve(process.argv[2] || '/tmp/shots');
const skins = (process.argv[3] || 'heirloom').split(',');
fs.mkdirSync(out, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;
const base = `http://localhost:${port}/memories/`;

const errors = [];
const browser = await chromium.launch();
for (const [vw, vh, tag] of [[390, 780, 'm'], [1280, 800, 'd']]) {
  for (const scheme of ['light', 'dark']) {
    for (const skin of skins) {
      const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, colorScheme: scheme, deviceScaleFactor: tag === 'm' ? 2 : 1 });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${tag}/${scheme}/${skin}: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_NAME|Failed to load resource/.test(m.text())) errors.push(`${tag}/${scheme}/${skin} console: ${m.text()}`); });
      await page.addInitScript((s) => { localStorage.setItem('memories.prefs', JSON.stringify({ skin: s, mode: 'auto', text: 'regular' })); }, skin);
      const snap = async (name, full = true) => { await page.waitForTimeout(700); await page.screenshot({ path: `${out}/${tag}-${scheme}-${skin}-${name}.png`, fullPage: full }); };
      if (skin === skins[0] && scheme === 'light') { await page.goto(`${base}?demo=signin`); await page.waitForTimeout(600); await snap('gate', false); }
      await page.goto(`${base}?demo=member`);
      await page.waitForSelector('.hero', { timeout: 10000 });
      await snap('home');
      await page.goto(`${base}#/chapter/growing`); await page.waitForSelector('.tile'); await snap('chapter');
      await page.locator('.tile').nth(2).click(); await page.waitForSelector('#viewer:not([hidden])'); await snap('viewer', false);
      await page.keyboard.press('Escape');
      await page.goto(`${base}#/years/1960`); await snap('years', false);
      await page.goto(`${base}#/search?q=horse`); await page.waitForTimeout(400); await snap('search');
      if (skin === skins[0] && scheme === 'light') {
        await page.goto(`${base}#/`); await page.waitForSelector('.hero');
        await page.locator(tag === 'm' ? '[data-look]' : '#lookButton').click(); await snap('look', false);
        await page.keyboard.press('Escape');
        await page.locator('[data-play="all"]').click(); await page.waitForTimeout(1800); await snap('show', false);
      }
      await ctx.close();
    }
  }
}
await browser.close(); server.close();
console.log(errors.length ? `ERRORS (${errors.length}):\n` + [...new Set(errors)].join('\n') : 'zero pageerrors');
process.exit(errors.length ? 1 : 0);
