// The album's own REST writes (site/memories/js/store.js + firestore.js) against the
// real security rules in the Firestore emulator: the shapes the site sends are the
// shapes the rules allow. Run it the same way as test-rules.mjs (see that file).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFirestore } from '../../site/memories/js/firestore.js';
import { createStore, notifyAdmins } from '../../site/memories/js/store.js';
import { settingsDocument } from '../../site/memories/js/settings.js';

const projectId = 'demo-memories-store';
const origin = `http://${process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080'}`;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
// The emulator accepts unsigned tokens, so each test person is just a set of claims.
const token = (uid, email, provider = 'google.com', verified = true) => `${b64({ alg: 'none', kid: 'x' })}.${b64({
  iss: `https://securetoken.google.com/${projectId}`, aud: projectId, sub: uid, user_id: uid,
  iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, auth_time: Math.floor(Date.now() / 1000),
  email, email_verified: verified, firebase: { sign_in_provider: provider, identities: {} },
})}.`;
const as = (uid, email, provider, verified, prefix = 'envs/prod') => createStore(createFirestore({ projectId, origin, prefix, getToken: async () => token(uid, email, provider, verified) }));
const owner = createFirestore({ projectId, origin, prefix: 'envs/prod', getToken: async () => 'owner' });

const settings = () => settingsDocument({
  title: 'Test album', honorees: [{ name: 'June', years: '' }], dedication: '', keeper: 'Lauren', helper: 'Kevin',
  people: ['June'], sample: true, source: 'manifest', drive: { apiKey: '', folderId: '' }, defaultSkin: 'heirloom',
});

test.before(async () => {
  const rules = await readFile(new URL('../firebase/firestore.rules', import.meta.url), 'utf8');
  const res = await fetch(`${origin}/emulator/v1/projects/${projectId}:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ content: rules }] } }) });
  assert.ok(res.ok, 'rules loaded');
  await fetch(`${origin}/emulator/v1/projects/${projectId}/databases/(default)/documents`, { method: 'DELETE' });
  await owner.commit([owner.set('members/admin@example.com', { email: 'admin@example.com', name: 'Admin', role: 'admin', notify: true, addedBy: '' }, { stamp: ['addedAt'] })]);
});

test('request → approve → member reads the album, through the site\'s own calls', async () => {
  const admin = as('u-admin', 'admin@example.com');
  const pat = as('u-pat', 'Pat@Example.com');
  assert.equal(await pat.readMember('pat@example.com'), null);
  await admin.saveMember({ email: 'admin@example.com', name: 'Admin', role: 'admin', notify: true });
  assert.deepEqual(await pat.readNotify(), ['admin@example.com']);
  const req = await pat.sendRequest({ uid: 'u-pat', email: 'Pat@Example.com', name: 'Pat', method: 'google', note: 'hi' });
  assert.equal((await pat.readRequest('u-pat')).email, 'pat@example.com');
  await assert.rejects(pat.listRequests(), (e) => e.denied);
  assert.equal((await admin.listRequests()).length, 1);
  await admin.approveRequest(req, { addedBy: 'admin@example.com' });
  assert.equal((await admin.listRequests()).length, 0);
  assert.equal((await pat.readMember('pat@example.com')).role, 'member');
  await admin.saveSettings(settings(), { by: 'admin@example.com' });
  assert.equal((await pat.readSettings()).document.settings.title, 'Test album');
  await assert.rejects(pat.saveSettings(settings()), (e) => e.denied);
  await pat.saveLoved('u-pat', new Set(['p1', 'p2']));
  assert.deepEqual(await pat.readLoved('u-pat'), ['p1', 'p2']);
  const before = (await admin.listMembers()).find((m) => m.email === 'pat@example.com');
  await admin.saveMember({ ...before, role: 'admin' });
  const after = (await admin.listMembers()).find((m) => m.email === 'pat@example.com');
  assert.equal(after.role, 'admin');
  assert.equal(after.addedAt, before.addedAt, 'changing a role keeps the added date');
  await admin.removeMember('pat@example.com');
  assert.equal(await pat.readMember('pat@example.com'), null);
  await assert.rejects(pat.readSettings(), (e) => e.denied);
});

test('approved tags save with a conflict check; drafts are the admin\'s own', async () => {
  const admin = as('u-admin', 'admin@example.com');
  const meta = { version: 1, photos: { p1: { tags: ['horse'] } } };
  const first = await admin.saveApproved(meta, { by: 'admin@example.com' });
  assert.ok(first.updateTime);
  await assert.rejects(admin.saveApproved(meta, { by: 'a' }), (e) => e.conflict, 'a second "first save" is a conflict');
  const second = await admin.saveApproved(meta, { by: 'a', ifUpdateTime: first.updateTime });
  await assert.rejects(admin.saveApproved(meta, { by: 'a', ifUpdateTime: first.updateTime }), (e) => e.conflict);
  assert.equal((await admin.readApproved()).updateTime, second.updateTime);
  await admin.saveDrafts('u-admin', { source: 'manifest', drafts: { version: 1, photos: {} } }, { by: 'admin@example.com' });
  assert.equal((await admin.readDrafts('u-admin')).source, 'manifest');
  await admin.clearDrafts('u-admin');
  assert.equal(await admin.readDrafts('u-admin'), null);
});

test('the dev album is separate: prod membership does not open it', async () => {
  const devAdmin = as('u-admin', 'admin@example.com', 'google.com', true, 'envs/dev');
  assert.equal(await devAdmin.readMember('admin@example.com'), null);
  await assert.rejects(devAdmin.readSettings(), (e) => e.denied);
  await devAdmin.sendRequest({ uid: 'u-admin', email: 'admin@example.com', name: 'Admin' });
  const prodAdmin = as('u-admin', 'admin@example.com');
  assert.equal((await prodAdmin.listRequests()).length, 0, 'a dev request is not in prod');
});

test('an unconfirmed password account is refused even with an approved address', async () => {
  const fake = as('u-fake', 'admin@example.com', 'password', false);
  await assert.rejects(fake.readMember('admin@example.com'), (e) => e.denied);
  await assert.rejects(fake.sendRequest({ uid: 'u-fake', email: 'admin@example.com' }), (e) => e.denied);
});

test('the request email goes to the opted-in admins, the rest copied', async () => {
  const calls = [];
  const ok = await notifyAdmins(['a@example.com', 'b@example.com', 'bad'], { name: 'Pat' }, async (url, init) => { calls.push([url, JSON.parse(init.body)]); return { ok: true }; });
  assert.ok(ok);
  assert.equal(calls[0][0], 'https://formsubmit.co/ajax/a%40example.com');
  assert.equal(calls[0][1]._cc, 'b@example.com');
  assert.equal(await notifyAdmins([], {}), false);
});
