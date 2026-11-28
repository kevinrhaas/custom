// Sign-in, asking for access, and the admin's People list, on the local demo
// (?demo=, localhost only: no Firebase). Phone and desktop widths, zero page errors.
//   (cd site && python3 -m http.server 8765) &
//   CHROMIUM_PATH=/path/to/chromium node memories/tools/test-access-e2e.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = (process.env.ALBUM_TEST_URL || 'http://127.0.0.1:8765/memories/').replace(/\/?$/, '/');
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw new Error('The demo runs on a local preview only.');
const shots = process.env.QA_SHOTS || '/tmp/memories-access-qa';
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
const failures = [];
const noOverflow = async (page, label) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${label} overflows sideways`);
try {
  for (const viewport of [{ width: 390, height: 780 }, { width: 1280, height: 800 }]) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce', serviceWorkers: 'block', colorScheme: viewport.width === 390 ? 'light' : 'dark' });
    context.setDefaultTimeout(10000);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = (name) => page.screenshot({ path: resolve(shots, `${name}-${viewport.width}.png`), fullPage: true });
    try {
      // Someone new signs in and asks.
      await page.goto(`${base}?demo=signin`);
      await page.locator('.gate[data-screen="signin"]').waitFor();
      await noOverflow(page, 'Sign-in');
      await page.getByRole('button', { name: 'No Google or Microsoft account? Use your email' }).click();
      await page.getByRole('button', { name: 'Use a password instead' }).click();
      assert.equal(await page.locator('#gate-password-input').isVisible(), true);
      await page.getByRole('button', { name: 'Email me a link instead' }).click();
      await page.locator('#gate-email-input').fill('not an email');
      await page.locator('#gate-email .gate-btn').click();
      assert.match(await page.locator('.gate-msg').innerText(), /does not look right/);
      await shot('signin');
      await page.locator('#gate-email-input').fill('guest@example.com');
      await page.locator('#gate-email .gate-btn').click();
      await page.locator('.gate[data-screen="request"]').waitFor();
      assert.match(await page.locator('.gate-sub').innerText(), /guest@example\.com/);
      await page.locator('#gate-note').fill("It's the guest, Lee's niece");
      await page.getByRole('button', { name: 'Ask for access' }).click();
      await page.locator('.gate[data-screen="pending"]').waitFor();
      await noOverflow(page, 'Request sent');
      await shot('pending');
      await page.reload();
      await page.locator('.gate[data-screen="pending"]').waitFor();
      assert.equal(await page.locator('#topbar').isVisible(), false, 'nothing of the album shows before approval');

      // An admin lets them in.
      await page.goto(`${base}admin/?demo=admin`);
      await page.locator('#people .adm-item').first().waitFor();
      await page.locator('#requests .adm-item').first().waitFor();
      assert.equal(await page.locator('#requests .adm-item').count(), 2);
      await noOverflow(page, 'Admin');
      await shot('admin');
      const guestRow = page.locator('#requests .adm-item', { hasText: 'guest@example.com' });
      assert.match(await guestRow.innerText(), /Lee's niece/);
      await guestRow.getByRole('button', { name: 'Let them in' }).click();
      await page.locator('#people .adm-item[data-email="guest@example.com"]').waitFor();
      assert.equal(await page.locator('#requests .adm-item').count(), 1);
      page.once('dialog', (d) => d.accept());
      await page.locator('#requests .adm-item').getByRole('button', { name: 'Decline' }).click();
      await page.locator('#requestsCard').waitFor({ state: 'hidden' });

      // Add someone by email, make them an admin, then remove them.
      await page.locator('#addEmail').fill('Amber@Example.com');
      await page.locator('#addName').fill('Amber');
      await page.locator('#addForm button[type="submit"]').click();
      await page.locator('#result').waitFor();
      assert.equal(await page.locator('#resultLink').inputValue(), base);
      assert.match(await page.locator('[data-act="mail"]').getAttribute('href'), /^mailto:amber%40example\.com\?/);
      const amber = page.locator('#people .adm-item[data-email="amber@example.com"]');
      await amber.getByRole('button', { name: 'Make an admin' }).click();
      await amber.locator('.adm-role').waitFor();
      page.once('dialog', (d) => d.accept());
      await amber.getByRole('button', { name: 'Remove' }).click();
      await amber.waitFor({ state: 'detached' });

      // Album settings save for everyone (they are in the shared store, not this page).
      await page.locator('#albumTitleInput').fill('Our Demo Album');
      await page.locator('#settingsSave').click();
      await page.locator('[data-settings-status]', { hasText: 'Saved' }).waitFor();
      await page.reload();
      await page.locator('#people .adm-item').first().waitFor();
      assert.equal(await page.locator('#albumTitleInput').inputValue(), 'Our Demo Album');
      assert.equal(await page.locator('#albumName').innerText(), 'Our Demo Album');

      // The approved guest now gets the album, without the admin link.
      await page.goto(`${base}?demo=guest`);
      await page.locator('[data-play="all"]').waitFor();
      assert.equal(await page.locator('#brandTitle').innerText(), 'Our Demo Album');
      assert.match(await page.locator('#footWho').innerText(), /guest@example\.com/);
      assert.equal(await page.locator('#footKeeper a[href="admin/"]').count(), 0);
      await noOverflow(page, 'Album');
      await page.goto(`${base}admin/`);
      await page.locator('.gate[data-screen="admins"]').waitFor();
      await shot('members-only');

      // Signing out returns to the sign-in page.
      await page.goto(base);
      await page.locator('#signOut').click();
      await page.locator('.gate[data-screen="signin"]').waitFor();
      assert.deepEqual(errors, []);
      console.log(`ok ${viewport.width}`);
    } catch (error) {
      failures.push({ viewport, error: error.stack, errors });
      await page.screenshot({ path: resolve(shots, `failure-${viewport.width}.png`), fullPage: true }).catch(() => {});
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
if (failures.length) { console.error(JSON.stringify(failures, null, 2)); process.exitCode = 1; } else console.log(`screenshots: ${shots}`);
