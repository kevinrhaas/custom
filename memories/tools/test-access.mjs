// Offline checks for the sign-in plumbing: which Firebase project a page uses, the
// Firestore REST encoding, the store's document shapes, and the local demo database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pickEnvironment, configured, ENVIRONMENTS, FIREBASE, authDomainFor } from '../../site/memories/js/firebase-config.js';
import { inAppBrowser } from '../../site/memories/js/auth.js';
import { encode, decode, encodeFields, decodeFields, createFirestore } from '../../site/memories/js/firestore.js';
import { createStore, memberFields, requestFields, memberId, slugify, checkSlug, checkName } from '../../site/memories/js/store.js';
import { createDemoDb, demoSeed } from '../../site/memories/js/demo-db.js';
import { brandSubtitle, shortName } from '../../site/memories/js/brand.js';
import { methodOf, trustedEmail, inviteUrl, linkEmail } from '../../site/memories/js/auth.js';

const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const full = { apiKey: 'k', authDomain: 'd', projectId: 'p', appId: 'a' };
const envs = { prod: { label: 'Live', hosts: ['custom.polecat.live'], root: 'envs/prod', firebase: full }, dev: { label: 'Dev', hosts: ['localhost', '127.0.0.1'], root: 'envs/dev', firebase: full } };

test('the live site uses prod, localhost uses dev, ?env= switches and is remembered', () => {
  assert.equal(pickEnvironment({ hostname: 'custom.polecat.live', envs }).name, 'prod');
  assert.equal(pickEnvironment({ hostname: 'custom.polecat.live', envs }).root, 'envs/prod');
  assert.equal(pickEnvironment({ hostname: 'localhost', envs }).root, 'envs/dev');
  assert.equal(pickEnvironment({ hostname: 'localhost', envs }).name, 'dev');
  assert.equal(pickEnvironment({ hostname: 'elsewhere.test', envs }).name, 'dev');
  const storage = mem();
  assert.equal(pickEnvironment({ hostname: 'custom.polecat.live', search: '?env=dev', storage, envs }).name, 'dev');
  assert.equal(pickEnvironment({ hostname: 'custom.polecat.live', storage, envs }).name, 'dev', 'remembered');
  assert.equal(pickEnvironment({ hostname: 'custom.polecat.live', search: '?env=prod', storage, envs }).name, 'prod');
  assert.equal(pickEnvironment({ hostname: 'custom.polecat.live', search: '?env=nope', storage, envs }).name, 'prod');
});

test('the demo only runs on localhost, and stays on for the tab until ?demo=off', () => {
  assert.equal(pickEnvironment({ hostname: 'custom.polecat.live', search: '?demo=admin', envs }).demo, '');
  const tab = mem();
  assert.equal(pickEnvironment({ hostname: '127.0.0.1', search: '?demo=admin', tabStorage: tab, envs }).demo, 'admin');
  assert.equal(pickEnvironment({ hostname: '127.0.0.1', tabStorage: tab, envs }).demo, 'admin');
  assert.equal(pickEnvironment({ hostname: '127.0.0.1', search: '?demo=off', tabStorage: tab, envs }).demo, '');
  assert.equal(pickEnvironment({ hostname: '127.0.0.1', tabStorage: tab, envs }).demo, '');
});

test('an unfilled project is not ready (the page says "almost ready" instead of failing)', () => {
  assert.equal(configured({ apiKey: 'k' }), false);
  assert.equal(configured(full), true);
  const blank = { prod: { ...envs.prod, firebase: {} }, dev: envs.dev };
  assert.equal(pickEnvironment({ hostname: 'custom.polecat.live', envs: blank }).ready, false);
  for (const env of Object.values(ENVIRONMENTS)) assert.ok(Array.isArray(env.hosts) && env.firebase === FIREBASE && /^envs\/(prod|dev)$/.test(env.root));
});

test('the live album signs in on its own address; everywhere else uses firebaseapp.com', () => {
  assert.equal(authDomainFor('custom.polecat.live', FIREBASE), 'custom.polecat.live');
  assert.equal(authDomainFor('localhost', FIREBASE), FIREBASE.authDomain);
  assert.equal(pickEnvironment({ hostname: 'custom.polecat.live', envs }).firebase.authDomain, 'custom.polecat.live');
  assert.equal(pickEnvironment({ hostname: 'custom.polecat.live', search: '?env=dev', envs }).firebase.authDomain, 'custom.polecat.live', 'dev data, same page host');
  assert.equal(pickEnvironment({ hostname: 'localhost', envs }).firebase.authDomain, full.authDomain);
  assert.equal(FIREBASE.authDomain, 'favorable-beach-192305.firebaseapp.com', 'the helper pages are copied from here at deploy');
});

test('other apps\' built-in browsers are spotted; real browsers are not', () => {
  const yes = [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.0]',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  ];
  const no = [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    '',
  ];
  for (const ua of yes) assert.equal(inAppBrowser(ua), true, ua);
  for (const ua of no) assert.equal(inAppBrowser(ua), false, ua);
});

test('Firestore values round-trip', () => {
  const value = { s: 'x', b: true, n: 3, f: 1.5, a: ['a', 'b'], m: { k: null } };
  assert.deepEqual(decodeFields(encodeFields(value)), value);
  assert.deepEqual(encode(new Date('2026-01-01T00:00:00Z')), { timestampValue: '2026-01-01T00:00:00.000Z' });
  assert.equal(decode({ integerValue: '7' }), 7);
});

test('REST calls carry the token, 404 reads as missing, errors carry the code', async () => {
  const calls = [];
  const db = createFirestore({ projectId: 'p', prefix: 'envs/prod', getToken: async () => 'T', fetchImpl: async (url, init) => {
    calls.push({ url, init });
    if (url.includes('missing')) return { status: 404, ok: false, json: async () => ({}) };
    if (init.method === 'POST') return { status: 400, ok: false, json: async () => ({ error: { status: 'FAILED_PRECONDITION', message: 'changed' } }) };
    return { status: 200, ok: true, json: async () => ({ name: 'projects/p/databases/(default)/documents/envs/prod/members/a@b.co', fields: { role: { stringValue: 'admin' } }, updateTime: 't1' }) };
  } });
  assert.equal(await db.get('members/missing'), null);
  const doc = await db.get('members/a@b.co');
  assert.deepEqual(doc, { id: 'a@b.co', path: 'members/a@b.co', data: { role: 'admin' }, updateTime: 't1' });
  assert.equal(calls[1].init.headers.Authorization, 'Bearer T');
  assert.match(calls[1].url, /documents\/envs\/prod\/members\/a%40b\.co$/);
  await assert.rejects(db.commit([db.set('album/approved', { json: '{}' }, { ifUpdateTime: 't1' })]), e => e.conflict && e.code === 'FAILED_PRECONDITION');
  const body = JSON.parse(calls[2].init.body);
  assert.deepEqual(body.writes[0].currentDocument, { updateTime: 't1' });
  assert.equal(body.writes[0].update.name, 'projects/p/databases/(default)/documents/envs/prod/album/approved');
  assert.match(calls[2].url, /documents:commit$/);
});

test('member, album and request documents hold exactly the fields the rules allow', async () => {
  const rules = await readFile(new URL('../firebase/firestore.rules', import.meta.url), 'utf8');
  const allowed = (match) => JSON.parse(rules.split(`match /${match}/{`)[1].match(/hasOnly\((\[[^\]]*\])\)/)[1].replace(/'/g, '"'));
  assert.deepEqual(Object.keys(memberFields({ email: 'A@B.co' })).concat('addedAt').sort(), allowed('members').sort());
  assert.deepEqual(Object.keys(requestFields({ uid: 'u', email: 'a@b.co' })).concat('at').sort(), allowed('requests').sort());
  assert.equal(memberId(' Amber@Example.COM '), 'amber@example.com');
  assert.throws(() => memberFields({ email: 'not an email' }));
  assert.throws(() => memberFields({ email: 'a@b.co', role: 'member' }), /owner or admin/);
  assert.equal(memberFields({ email: 'a@b.co' }).role, 'admin');
});

test('album link names', () => {
  assert.equal(slugify('Kevin & Lee'), 'kevin-and-lee');
  assert.equal(slugify('  Grandma Rosé’s 90th!  '), 'grandma-rose-s-90th');
  assert.equal(slugify('x'), 'x-album');
  assert.equal(slugify('***'), 'album');
  assert.ok(slugify('a'.repeat(200)).length <= 60);
  for (const ok of ['ab', 'our-family', '1990s']) assert.equal(checkSlug(ok), ok);
  for (const bad of ['a', '-ab', 'has space', 'ÄB', 'a'.repeat(61), '../x']) assert.throws(() => checkSlug(bad));
  assert.equal(checkName('  Summers   at the Lake '), 'Summers at the Lake');
  assert.throws(() => checkName('   '));
});

test('the emulator is only for localhost and stays on for the tab', () => {
  const tab = mem();
  assert.notEqual(pickEnvironment({ hostname: 'custom.polecat.live', search: '?emulator=1', tabStorage: tab, envs }).name, 'emulator');
  const emu = pickEnvironment({ hostname: 'localhost', search: '?emulator=1', tabStorage: tab, envs });
  assert.equal(emu.name, 'emulator');
  assert.equal(emu.root, 'envs/dev');
  assert.match(emu.emulator.firestore, /^http:\/\/127\.0\.0\.1:/);
  assert.equal(pickEnvironment({ hostname: 'localhost', tabStorage: tab, envs }).name, 'emulator', 'remembered');
  assert.equal(pickEnvironment({ hostname: 'localhost', search: '?emulator=off', tabStorage: tab, envs }).name, 'dev');
});

test('an invite link names who it is for, so it signs them in on any device', () => {
  const url = inviteUrl('https://custom.polecat.live/memories/?a=june-hale#top', ' Amber@Example.com ');
  assert.equal(url, 'https://custom.polecat.live/memories/?a=june-hale&invited=amber%40example.com');
  // Back from the email: the page address carries it.
  assert.equal(linkEmail(`${url}&oobCode=x&mode=signIn`, ''), 'amber@example.com');
  // An invite wins over a different address this device asked with.
  assert.equal(linkEmail(`${url}&oobCode=x`, 'kevin@example.com'), 'amber@example.com');
  // Through Firebase's own page, inside continueUrl.
  const via = `https://favorable-beach-192305.firebaseapp.com/__/auth/action?mode=signIn&oobCode=x&continueUrl=${encodeURIComponent(url)}`;
  assert.equal(linkEmail(via, ''), 'amber@example.com');
  // A link someone asked for on this device: the stored address, as before.
  assert.equal(linkEmail('https://custom.polecat.live/memories/?oobCode=x', 'pat@example.com'), 'pat@example.com');
  assert.equal(linkEmail('https://custom.polecat.live/memories/?oobCode=x', ''), '');
  assert.equal(linkEmail('https://custom.polecat.live/memories/?invited=not-an-email', ''), '');
});

test('who counts as owning their email', () => {
  assert.equal(trustedEmail({ email: 'a@b.co', emailVerified: true, providerData: [] }), true);
  assert.equal(trustedEmail({ email: 'a@b.co', emailVerified: false, providerData: [{ providerId: 'microsoft.com' }] }), true);
  assert.equal(trustedEmail({ email: 'a@b.co', emailVerified: false, providerData: [{ providerId: 'password' }] }), false);
  assert.equal(trustedEmail({ email: '', emailVerified: true }), false);
  assert.equal(methodOf({ providerData: [{ providerId: 'google.com' }] }), 'google');
  assert.equal(methodOf({ providerData: [{ providerId: 'password' }] }, 'emailLink'), 'link');
});

test('the demo database: albums, people, requests, rename, archive, delete', async () => {
  const settings = { version: 1, revision: 'r', settings: { title: 'T', honorees: [{ name: 'A', years: '' }], dedication: '', people: [], sample: true, source: 'manifest', drive: { apiKey: '', folderId: '' }, defaultSkin: 'heirloom' } };
  const tab = mem();
  const store = createStore(createDemoDb({ storage: tab, seed: demoSeed(settings) }));
  assert.deepEqual((await store.listAlbums({ role: 'owner' })).map((a) => a.id).sort(), ['family', 'lake']);
  assert.deepEqual((await store.listAlbums({ role: 'admin', email: 'admin@example.com' })).map((a) => a.id), ['lake']);
  assert.deepEqual((await store.listAlbums({ email: 'viewer@example.com' })).map((a) => a.id), ['family']);
  assert.deepEqual(await store.listAlbums({ email: 'guest@example.com' }), []);
  assert.equal((await store.readSlug('our-family')).albumId, 'family');

  const made = await store.createAlbum({ name: 'Rose turns 90', slug: '', by: 'Owner@Example.com', settings });
  assert.equal(made.slug, 'rose-turns-90');
  assert.equal(made.createdBy, 'owner@example.com');
  assert.equal((await store.album(made.id).readSettings()).document.settings.title, 'T');
  await assert.rejects(store.createAlbum({ name: 'Again', slug: 'rose-turns-90', by: 'owner@example.com', settings }), /taken/);

  const one = store.album('family');
  const req = await one.sendRequest({ uid: 'u1', email: 'New@Example.com', name: 'New' });
  assert.equal((await one.listRequests()).length, 2);
  let family = await store.getAlbum('family');
  family = await store.addViewer(family, { email: req.email, name: req.name }, { requestUid: req.uid });
  assert.ok(family.viewers.includes('new@example.com'));
  assert.equal(family.names['new@example.com'], 'New');
  assert.equal((await one.listRequests()).length, 1);
  await assert.rejects(store.addViewer(family, { email: 'nope' }));
  family = await store.removeViewer(family, 'NEW@example.com');
  assert.ok(!family.viewers.includes('new@example.com'));

  const renamed = await store.renameAlbum(made, { name: 'Rose at 90', slug: 'rose-90' });
  assert.equal(renamed.slug, 'rose-90');
  assert.equal(await store.readSlug('rose-turns-90'), null, 'the old link stops working');
  assert.equal((await store.readSlug('rose-90')).name, 'Rose at 90');
  await assert.rejects(store.renameAlbum(renamed, { slug: 'our-family' }), /taken/);
  assert.equal((await store.setAlbumStatus(renamed, 'archived')).status, 'archived');
  await store.deleteAlbum(await store.getAlbum(made.id));
  assert.equal(await store.getAlbum(made.id), null);
  assert.equal(await store.readSlug('rose-90'), null);
  assert.equal(await store.album(made.id).readSettings(), null);

  const first = await one.saveApproved({ version: 1, photos: {} });
  await assert.rejects(one.saveApproved({ version: 1, photos: {} }), e => e.conflict);
  await one.saveApproved({ version: 1, photos: {} }, { ifUpdateTime: first.updateTime });
  const again = createStore(createDemoDb({ storage: tab }));
  assert.equal((await again.getAlbum('family')).name, 'Our family', 'kept across a reload');
});

test('the top bar\'s name line never shows a lone "The"', () => {
  assert.equal(brandSubtitle('The Polecat Family', [{ name: 'The Polecat Family' }]), '');
  assert.equal(brandSubtitle('Our Life in Pictures', [{ name: 'Kevin Haas' }, { name: 'Lee' }]), 'Kevin & Lee');
  assert.equal(brandSubtitle('Kevin & Lee', [{ name: 'Kevin' }, { name: 'Lee' }]), '');
  assert.equal(brandSubtitle('Grandma at 90', [{ name: 'The Hales' }]), 'The Hales');
  assert.equal(shortName('June Hale'), 'June');
  assert.equal(shortName('The Polecat Family'), 'The Polecat Family');
});
