// Sign-in, asking to see an album, and the Keeper's page (albums, people, settings,
// admins), on the local demo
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
      // Someone new signs in from an album's link and asks to see it.
      await page.goto(`${base}?demo=signin&a=our-family`);
      await page.locator('.gate[data-screen="signin"]').waitFor();
      await noOverflow(page, 'Sign-in');
      assert.doesNotMatch(await page.locator('body').innerText(), /Lauren/);
      await page.getByRole('button', { name: 'No Google or Microsoft account? Use your email' }).click();
      await page.getByRole('button', { name: 'Use a password instead' }).click();
      assert.equal(await page.locator('#gate-password-input').isVisible(), true);
      await page.getByRole('button', { name: 'Email me a link instead' }).click();
      await page.locator('#gate-email-input').fill('not an email');
      await page.locator('#gate-email .gate-btn').click();
      assert.match(await page.locator('.gate-msg').innerText(), /does not look right/);
      await shot('signin');
      await page.goto(`${base}?demo=guest&a=our-family`);
      await page.locator('.gate[data-screen="request"]').waitFor();
      assert.match(await page.locator('.gate').innerText(), /Our family/);
      assert.match(await page.locator('.gate-sub').innerText(), /guest@example\.com/);
      await page.locator('#gate-note').fill("It's the guest, Lee's niece");
      await page.getByRole('button', { name: 'Ask for access' }).click();
      await page.locator('.gate[data-screen="pending"]').waitFor();
      await noOverflow(page, 'Request sent');
      await shot('pending');
      await page.reload();
      await page.locator('.gate[data-screen="pending"]').waitFor();
      assert.equal(await page.locator('#topbar').isVisible(), false, 'nothing of the album shows before they are let in');
      await page.goto(`${base}?demo=guest&a=no-such-album`);
      await page.locator('.gate[data-screen="missing"]').waitFor();

      // An admin sees only the album they made, and cannot see the Admins tab.
      await page.goto(`${base}admin/?demo=admin`);
      await page.locator('#albums .adm-album').first().waitFor();
      assert.deepEqual(await page.locator('#albums .adm-album-name').allInnerTexts(), ['Summers at the Lake']);
      assert.equal(await page.locator('#tab-admins').isVisible(), false);

      // The owner sees every album, lets the guest in and declines the cousin.
      await page.goto(`${base}admin/?demo=owner#album=family&tab=people`);
      await page.locator('#requests .adm-item').first().waitFor();
      assert.equal(await page.locator('#requests .adm-item').count(), 2);
      assert.equal(await page.locator('#requestBadge').innerText(), '2');
      await noOverflow(page, 'People');
      await shot('people');
      const guestRow = page.locator('#requests .adm-item', { hasText: 'guest@example.com' });
      assert.match(await guestRow.innerText(), /Lee's niece/);
      await guestRow.getByRole('button', { name: 'Let them in' }).click();
      await page.locator('#people .adm-item', { hasText: 'guest@example.com' }).waitFor();
      assert.equal(await page.locator('#requests .adm-item').count(), 1);
      page.once('dialog', (d) => d.accept());
      await page.locator('#requests .adm-item').getByRole('button', { name: 'Decline' }).click();
      await page.locator('#requestsCard').waitFor({ state: 'hidden' });

      // Add someone by email (the step that was reported broken), then remove them.
      await page.locator('#addEmail').fill('Amber@Example.com');
      await page.locator('#addName').fill('Amber');
      await page.locator('#addForm button[type="submit"]').click();
      const amber = page.locator('#people .adm-item', { hasText: 'amber@example.com' });
      await amber.waitFor();
      await page.locator('#share').waitFor();
      assert.equal(await page.locator('#shareLink').inputValue(), `${base}?a=our-family`);
      assert.match(await page.locator('#share [data-act="mail"]').getAttribute('href'), /^mailto:amber%40example\.com\?/);
      // "Email them a sign-in link" is ticked by default: the album link, with who it is for.
      const invites = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('memories.demo.invites') || '[]'));
      assert.deepEqual((await invites()).at(-1), { email: 'amber@example.com', url: `${base}?a=our-family&env=dev` });
      assert.match(await page.locator('#toast').innerText(), /We emailed them a sign-in link/);
      await amber.getByRole('button', { name: 'Email link' }).click();
      assert.equal((await invites()).length, 2);
      // Unticked, nobody is emailed, and the choice is remembered.
      await page.locator('#addInvite').uncheck();
      await page.locator('#addEmail').fill('quiet@example.com');
      await page.locator('#addForm button[type="submit"]').click();
      await page.locator('#people .adm-item', { hasText: 'quiet@example.com' }).waitFor();
      assert.equal((await invites()).length, 2);
      await page.reload();
      await page.locator('#tab-people').click();
      assert.equal(await page.locator('#addInvite').isChecked(), false);
      await page.locator('#addInvite').check();
      page.once('dialog', (d) => d.accept());
      await page.locator('#people .adm-item', { hasText: 'quiet@example.com' }).getByRole('button', { name: 'Remove' }).click();
      await page.locator('#people .adm-item', { hasText: 'quiet@example.com' }).waitFor({ state: 'detached' });
      page.once('dialog', (d) => d.accept());
      await amber.getByRole('button', { name: 'Remove' }).click();
      await amber.waitFor({ state: 'detached' });

      // The owner names an admin as a keeper of Our family; only admins can be keepers.
      await page.locator('#keepersCard').waitFor();
      await page.locator('#keeperEmail').fill('viewer@example.com');
      await page.locator('#keeperForm button[type="submit"]').click();
      assert.match(await page.locator('#keeperError').innerText(), /Only admins/);
      await page.locator('#keeperEmail').fill('Admin@Example.com');
      await page.locator('#keeperForm button[type="submit"]').click();
      await page.locator('#keepers .adm-item', { hasText: 'admin@example.com' }).waitFor();
      await noOverflow(page, 'Keepers');
      // The admin now looks after it too, but cannot delete it or choose its keepers.
      await page.goto(`${base}admin/?demo=admin`);
      await page.locator('#albums .adm-album', { hasText: 'Our family' }).waitFor();
      assert.deepEqual((await page.locator('#albums .adm-album-name').allInnerTexts()).sort(), ['Our family', 'Summers at the Lake']);
      const kept = page.locator('#albums .adm-album', { hasText: 'Our family' });
      assert.equal(await kept.getByRole('button', { name: 'Delete' }).count(), 0);
      await kept.getByRole('button', { name: 'People' }).click();
      await page.locator('#people').waitFor();
      assert.equal(await page.locator('#keepersCard').isVisible(), false);
      await page.goto(`${base}admin/?demo=owner#album=family&tab=people`);
      page.once('dialog', (d) => d.accept());
      await page.locator('#keepers .adm-item', { hasText: 'admin@example.com' }).getByRole('button', { name: 'Remove' }).click();
      await page.locator('#keepers .adm-item').first().waitFor({ state: 'detached' });

      // A new album: named, its link name made from the name, then renamed.
      await page.locator('#tab-albums').click();
      await page.locator('#newAlbumBtn').click();
      assert.equal(await page.locator('#newStart').inputValue(), 'blank', 'a new album starts with no photos');
      await page.locator('#newName').fill('Grandma Rose 90th');
      assert.equal(await page.locator('#newSlug').inputValue(), 'grandma-rose-90th');
      await page.locator('#newAlbumForm button[type="submit"]').click();
      // A new album opens on its own Photos tab: the folder link, the drawing, the optional key.
      await page.locator('#panel-photos #albumFolderInput').waitFor();
      assert.equal(await page.locator('#tab-photos').getAttribute('aria-selected'), 'true');
      assert.equal(await page.locator('#albumPick').inputValue() !== '', true);
      assert.match(await page.locator('#panel-photos .settings-heading-first').textContent(), /Photos for Grandma Rose 90th/);
      assert.equal(await page.locator('#panel-photos .settings-pic svg').count() >= 1, true);
      assert.equal(await page.locator('#albumApiKeyInput').isVisible(), true);
      assert.equal(await page.locator('#albumTitleInput').isVisible(), false, 'the Photos tab shows only the photo settings');
      await page.locator('#albumFolderInput').fill('not a link');
      await page.locator('[data-settings-check-drive]').click();
      await page.locator('[data-settings-drive-status].adm-error').waitFor();
      await noOverflow(page, 'Photos');
      await shot('photos');
      await page.locator('#albumFolderInput').fill('');
      await page.locator('#tab-albums').click();
      const rose = page.locator('.adm-album', { hasText: 'Grandma Rose 90th' });
      await rose.locator('.adm-album-photos', { hasText: 'none yet' }).waitFor();
      await rose.waitFor();
      await rose.getByRole('button', { name: 'Rename' }).click();
      await rose.locator('input[name="name"]').fill('Rose turns 90');
      await rose.locator('input[name="slug"]').fill('rose-90');
      page.once('dialog', (d) => d.accept());
      await rose.locator('button[type="submit"]').click();
      const rose2 = page.locator('.adm-album', { hasText: 'Rose turns 90' });
      await rose2.locator('a', { hasText: '?a=rose-90' }).waitFor();
      await shot('albums');

      // The owner puts an album in the sample library; anyone making an album can start from it.
      const fam = page.locator('#albums .adm-album', { hasText: 'Our family' });
      await fam.getByRole('button', { name: 'Add to samples' }).click();
      const sampleRow = page.locator('#samples .adm-item', { hasText: 'Our family' });
      await sampleRow.waitFor();
      await fam.getByRole('button', { name: 'Take out of samples' }).waitFor();
      await sampleRow.getByRole('button', { name: 'Start an album from it' }).click();
      assert.equal(await page.locator('#newStart').inputValue(), 'sample:family');
      await noOverflow(page, 'Sample library');
      await page.locator('#newAlbumForm [data-act="cancel"]').click();

      // Its own settings save for everyone who opens it.
      await rose2.getByRole('button', { name: 'Settings' }).click();
      await page.locator('#panel-settings #albumTitleInput').waitFor();
      assert.equal(await page.locator('#albumFolderInput').isVisible(), false, 'Settings leaves the photos to the Photos tab');
      assert.equal(await page.locator('#albumTitleInput').count(), 1, 'one settings form, not two');
      await page.locator('#albumTitleInput').fill('Rose at Ninety');
      await page.locator('#settingsSave').click();
      await page.locator('[data-settings-status]', { hasText: 'Saved' }).waitFor();
      await noOverflow(page, 'Settings');

      // Archive, restore, then delete (only once its name is typed).
      await page.locator('#tab-albums').click();
      page.once('dialog', (d) => d.accept());
      await rose2.getByRole('button', { name: 'Archive' }).click();
      await page.locator('#archived .adm-album', { hasText: 'Rose turns 90' }).waitFor();
      await page.locator('.adm-album', { hasText: 'Rose turns 90' }).getByRole('button', { name: 'Restore' }).click();
      await page.locator('#albums .adm-album', { hasText: 'Rose turns 90' }).waitFor();
      page.once('dialog', (d) => d.accept('wrong name'));
      await page.locator('.adm-album', { hasText: 'Rose turns 90' }).getByRole('button', { name: 'Delete' }).click();
      await page.waitForTimeout(300);
      assert.equal(await page.locator('.adm-album', { hasText: 'Rose turns 90' }).count(), 1, 'a wrong name deletes nothing');
      page.once('dialog', (d) => d.accept('Rose turns 90'));
      await page.locator('.adm-album', { hasText: 'Rose turns 90' }).getByRole('button', { name: 'Delete' }).click();
      await page.locator('.adm-album', { hasText: 'Rose turns 90' }).waitFor({ state: 'detached' });

      // The owner adds an admin.
      await page.locator('#tab-admins').click();
      await page.locator('#adminEmail').fill('sis@example.com');
      await page.locator('#adminName').fill('Sis');
      await page.locator('#adminForm button[type="submit"]').click();
      await page.locator('#admins .adm-item', { hasText: 'sis@example.com' }).waitFor();
      assert.deepEqual((await page.evaluate(() => JSON.parse(sessionStorage.getItem('memories.demo.invites')))).at(-1),
        { email: 'sis@example.com', url: `${base}admin/?env=dev` });
      await page.locator('#admins .adm-item', { hasText: 'sis@example.com' }).getByRole('button', { name: 'Email link' }).waitFor();
      await noOverflow(page, 'Admins');
      await shot('admins');

      // The guest, now let in, gets the album, without the Keeper's link.
      await page.goto(`${base}?demo=guest`);
      await page.locator('[data-play="all"]').waitFor();
      assert.match(page.url(), /[?&]a=our-family/);
      assert.match(await page.locator('#footWho').innerText(), /guest@example\.com/);
      assert.equal(await page.locator('#footKeeper a[href^="admin/"]').count(), 0);
      await noOverflow(page, 'Album');
      await page.goto(`${base}admin/`);
      await page.locator('.gate[data-screen="admins"]').waitFor();
      await shot('keepers-only');

      // Someone with two albums picks one.
      await page.goto(`${base}?demo=owner&pick=1`);
      await page.locator('.gate[data-screen="pick"]').waitFor();
      await page.locator('.gate-album-btn', { hasText: 'Summers at the Lake' }).click();
      await page.locator('[data-play="all"]').waitFor();
      assert.match(page.url(), /[?&]a=lake/);

      // Signing out returns to the sign-in page.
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
