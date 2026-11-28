// Offline checks for the sign-in plumbing: which Firebase project a page uses, the
// Firestore REST encoding, the store's document shapes, and the local demo database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pickEnvironment, configured, ENVIRONMENTS, FIREBASE } from '../../site/memories/js/firebase-config.js';
import { encode, decode, encodeFields, decodeFields, createFirestore } from '../../site/memories/js/firestore.js';
import { createStore, memberFields, requestFields, memberId } from '../../site/memories/js/store.js';
import { createDemoDb, demoSeed } from '../../site/memories/js/demo-db.js';
import { methodOf, trustedEmail } from '../../site/memories/js/auth.js';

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

test('member and request documents hold exactly the fields the rules allow', async () => {
  const rules = await readFile(new URL('../firebase/firestore.rules', import.meta.url), 'utf8');
  const allowed = (match) => JSON.parse(rules.split(`match /${match}/{`)[1].match(/hasOnly\((\[[^\]]*\])\)/)[1].replace(/'/g, '"'));
  assert.deepEqual(Object.keys(memberFields({ email: 'A@B.co' })).concat('addedAt').sort(), allowed('members').sort());
  assert.deepEqual(Object.keys(requestFields({ uid: 'u', email: 'a@b.co' })).concat('at').sort(), allowed('requests').sort());
  assert.equal(memberId(' Amber@Example.COM '), 'amber@example.com');
  assert.throws(() => memberFields({ email: 'not an email' }));
  assert.throws(() => memberFields({ email: 'a@b.co', role: 'owner' }));
  assert.equal(memberFields({ email: 'a@b.co', role: 'member', notify: true }).notify, false, 'only admins are emailed');
});

test('who counts as owning their email', () => {
  assert.equal(trustedEmail({ email: 'a@b.co', emailVerified: true, providerData: [] }), true);
  assert.equal(trustedEmail({ email: 'a@b.co', emailVerified: false, providerData: [{ providerId: 'microsoft.com' }] }), true);
  assert.equal(trustedEmail({ email: 'a@b.co', emailVerified: false, providerData: [{ providerId: 'password' }] }), false);
  assert.equal(trustedEmail({ email: '', emailVerified: true }), false);
  assert.equal(methodOf({ providerData: [{ providerId: 'google.com' }] }), 'google');
  assert.equal(methodOf({ providerData: [{ providerId: 'password' }] }, 'emailLink'), 'link');
});

test('the demo database: request, approve, conflict-checked tag saves', async () => {
  const settings = { version: 1, revision: 'r', settings: { title: 'T', honorees: [{ name: 'A', years: '' }], dedication: '', keeper: 'K', helper: 'H', people: [], sample: true, source: 'manifest', drive: { apiKey: '', folderId: '' }, defaultSkin: 'heirloom' } };
  const tab = mem();
  const store = createStore(createDemoDb({ storage: tab, seed: demoSeed(settings) }));
  assert.equal((await store.readSettings()).document.settings.title, 'T');
  const req = await store.sendRequest({ uid: 'u1', email: 'New@Example.com', name: 'New' });
  assert.equal((await store.listRequests()).length, 2);
  await store.approveRequest(req, { addedBy: 'admin@example.com' });
  assert.equal((await store.readMember('new@example.com')).role, 'member');
  assert.equal((await store.listRequests()).length, 1);
  const first = await store.saveApproved({ version: 1, photos: {} });
  await assert.rejects(store.saveApproved({ version: 1, photos: {} }), e => e.conflict);
  await store.saveApproved({ version: 1, photos: {} }, { ifUpdateTime: first.updateTime });
  const again = createStore(createDemoDb({ storage: tab }));
  assert.equal((await again.readMember('new@example.com')).name, 'New', 'kept across a reload');
});
