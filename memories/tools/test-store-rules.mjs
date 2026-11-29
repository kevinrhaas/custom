// The album's own REST writes (site/memories/js/store.js + firestore.js) against the
// real security rules in the Firestore emulator: the shapes the site sends are the
// shapes the rules allow. Run it the same way as test-rules.mjs (see that file).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFirestore } from '../../site/memories/js/firestore.js';
import { createStore } from '../../site/memories/js/store.js';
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
// 'owner' is the emulator's admin token: it skips the rules, for seeding and checking.
const root = createFirestore({ projectId, origin, prefix: 'envs/prod', getToken: async () => 'owner' });

const settings = (title = 'Test album') => settingsDocument({
  title, honorees: [{ name: 'June', years: '' }], dedication: '',
  people: ['June'], sample: true, source: 'manifest', drive: { apiKey: '', folderId: '' }, defaultSkin: 'heirloom',
});
const OWNER = ['u-owner', 'owner@example.com'];
const ADMIN = ['u-admin', 'admin@example.com'];

test.before(async () => {
  const rules = await readFile(new URL('../firebase/firestore.rules', import.meta.url), 'utf8');
  const res = await fetch(`${origin}/emulator/v1/projects/${projectId}:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ content: rules }] } }) });
  assert.ok(res.ok, 'rules loaded');
  await fetch(`${origin}/emulator/v1/projects/${projectId}/databases/(default)/documents`, { method: 'DELETE' });
  await root.commit([root.set('members/owner@example.com', { email: 'owner@example.com', name: 'Owner', role: 'owner', notify: false, addedBy: '' }, { stamp: ['addedAt'] })]);
});

test('the owner adds an admin, who makes an album and shares it with a person', async () => {
  const owner = as(...OWNER);
  await owner.saveMember({ email: 'Admin@Example.com', name: 'Admin', role: 'admin', addedBy: 'owner@example.com' });
  assert.equal((await owner.listMembers()).length, 2);
  const admin = as(...ADMIN);
  await assert.rejects(admin.listMembers(), (e) => e.denied);
  await assert.rejects(admin.saveMember({ email: 'x@example.com', name: 'X' }), (e) => e.denied);

  const made = await admin.createAlbum({ name: 'Summers at the Lake', slug: '', by: 'admin@example.com', settings: settings('Lake') });
  assert.equal(made.slug, 'summers-at-the-lake');
  await assert.rejects(admin.createAlbum({ name: 'Copy', slug: 'summers-at-the-lake', by: 'admin@example.com', settings: settings() }), (e) => e.conflict);

  // Adding a person: the step that was reported not to work.
  const pat = as('u-pat', 'Pat@Example.com');
  await assert.rejects(pat.album(made.id).readSettings(), (e) => e.denied);
  const shared = await admin.addViewer(made, { email: 'Pat@Example.com', name: 'Pat' });
  assert.deepEqual(shared.viewers, ['pat@example.com']);
  assert.equal((await pat.album(made.id).readSettings()).document.settings.title, 'Lake');
  assert.deepEqual((await pat.listAlbums({ email: 'pat@example.com' })).map((a) => a.id), [made.id]);
  await assert.rejects(pat.album(made.id).saveSettings(settings()), (e) => e.denied);
  await pat.album(made.id).saveLoved('u-pat', new Set(['p1', 'p2']));
  assert.deepEqual(await pat.album(made.id).readLoved('u-pat'), ['p1', 'p2']);

  // Everyone sees what they should.
  assert.deepEqual((await admin.listAlbums({ role: 'admin', email: 'admin@example.com' })).map((a) => a.id), [made.id]);
  assert.ok((await owner.listAlbums({ role: 'owner' })).some((a) => a.id === made.id));
  const mine = await owner.createAlbum({ name: 'Our family', slug: 'our-family', by: 'owner@example.com', settings: settings() });
  assert.ok(!(await admin.listAlbums({ role: 'admin', email: 'admin@example.com' })).some((a) => a.id === mine.id));
  await assert.rejects(admin.addViewer(mine, { email: 'sneak@example.com' }), (e) => e.denied);
  await owner.addViewer(made, { email: 'aunt@example.com', name: 'Aunt' }, {});

  // Removing them closes it again.
  await admin.removeViewer(await admin.getAlbum(made.id), 'pat@example.com');
  await assert.rejects(pat.album(made.id).readSettings(), (e) => e.denied);
});

test('requests: asked with the link, seen and let in by the album\'s managers', async () => {
  const owner = as(...OWNER);
  const admin = as(...ADMIN);
  await owner.setOwnerNotify(await owner.readMember('owner@example.com'), true);
  const album = await admin.createAlbum({ name: 'Reunion 2024', slug: '', by: 'admin@example.com', settings: settings() });
  const kim = as('u-kim', 'kim@example.com', 'microsoft.com', false);
  const link = await kim.readSlug('reunion-2024');
  assert.equal(link.albumId, album.id);
  assert.deepEqual(link.notify, ['admin@example.com']);
  assert.deepEqual(await kim.readNotify(), ['owner@example.com']);
  const req = await kim.album(link.albumId).sendRequest({ uid: 'u-kim', email: 'Kim@Example.com', name: 'Kim', method: 'microsoft', note: 'hi' });
  assert.equal((await kim.album(album.id).readRequest('u-kim')).email, 'kim@example.com');
  await assert.rejects(kim.album(album.id).listRequests(), (e) => e.denied);
  assert.equal((await admin.album(album.id).listRequests()).length, 1);
  assert.equal((await owner.album(album.id).listRequests()).length, 1);
  await admin.addViewer(album, { email: req.email, name: req.name }, { requestUid: req.uid });
  assert.equal((await admin.album(album.id).listRequests()).length, 0);
  assert.ok((await kim.album(album.id).readSettings()));
});

test('rename, archive, restore and delete an album', async () => {
  const admin = as(...ADMIN);
  const viewer = as('u-lee', 'lee@example.com');
  let album = await admin.createAlbum({ name: 'Grandma 90', slug: '', by: 'admin@example.com', settings: settings() });
  album = await admin.addViewer(album, { email: 'lee@example.com' });
  album = await admin.renameAlbum(album, { name: 'Grandma turns 90', slug: 'grandma-turns-90' });
  assert.equal(album.name, 'Grandma turns 90');
  assert.equal(await viewer.readSlug('grandma-90'), null, 'the old link stops working');
  assert.equal((await viewer.readSlug('grandma-turns-90')).albumId, album.id);
  album = await admin.renameAlbum(album, { name: 'Grandma at 90' });
  assert.equal((await viewer.readSlug('grandma-turns-90')).name, 'Grandma at 90');
  await assert.rejects(admin.renameAlbum(album, { slug: 'our-family' }), (e) => e.conflict);

  album = await admin.setAlbumStatus(album, 'archived');
  assert.equal((await viewer.getAlbum(album.id)).status, 'archived', 'they can be told it was put away');
  await assert.rejects(viewer.album(album.id).readSettings(), (e) => e.denied);
  album = await admin.setAlbumStatus(album, 'active');
  assert.ok(await viewer.album(album.id).readSettings());

  await admin.album(album.id).saveApproved({ version: 1, photos: {} }, { by: 'admin@example.com' });
  await admin.album(album.id).saveDrafts('u-admin', { drafts: {} }, { by: 'admin@example.com' });
  await viewer.album(album.id).saveLoved('u-lee', new Set(['a']));
  await admin.deleteAlbum(album);
  assert.equal(await admin.getAlbum(album.id), null);
  assert.equal(await viewer.readSlug('grandma-turns-90'), null);
  assert.equal(await root.get(`albums/${album.id}/data/settings`), null);
  assert.equal(await root.get(`albums/${album.id}/loved/u-lee`), null);
});

test('approved tags save with a conflict check; drafts are the manager\'s own', async () => {
  const admin = as(...ADMIN);
  const album = await admin.createAlbum({ name: 'Tags test', slug: '', by: 'admin@example.com', settings: settings() });
  const one = admin.album(album.id);
  const meta = { version: 1, photos: { p1: { tags: ['horse'] } } };
  const first = await one.saveApproved(meta, { by: 'admin@example.com' });
  assert.ok(first.updateTime);
  await assert.rejects(one.saveApproved(meta, { by: 'a' }), (e) => e.conflict, 'a second "first save" is a conflict');
  const second = await one.saveApproved(meta, { by: 'a', ifUpdateTime: first.updateTime });
  await assert.rejects(one.saveApproved(meta, { by: 'a', ifUpdateTime: first.updateTime }), (e) => e.conflict);
  assert.equal((await one.readApproved()).updateTime, second.updateTime);
  await one.saveDrafts('u-admin', { source: 'manifest', drafts: { version: 1, photos: {} } }, { by: 'admin@example.com' });
  assert.equal((await one.readDrafts('u-admin')).source, 'manifest');
  await one.clearDrafts('u-admin');
  assert.equal(await one.readDrafts('u-admin'), null);
});

test('the first single album is brought in by the owner, then cleared', async () => {
  const owner = as(...OWNER);
  await root.commit([
    root.set('album/settings', { json: JSON.stringify(settings('Old album')), updatedBy: '' }, { stamp: ['updatedAt'] }),
    root.set('album/approved', { json: JSON.stringify({ version: 1, photos: {} }), updatedBy: '' }, { stamp: ['updatedAt'] }),
  ]);
  assert.equal(await as(...ADMIN).readLegacy(), null, 'an admin cannot read it');
  const legacy = await owner.readLegacy();
  assert.equal(legacy.settings.settings.title, 'Old album');
  const album = await owner.createAlbum({ name: 'Old album', slug: '', by: 'owner@example.com', settings: legacy.settings, approved: legacy.approved });
  assert.ok(await owner.album(album.id).readApproved());
  await owner.clearLegacy();
  assert.equal(await owner.readLegacy(), null);
});

test('dev is separate: a prod owner is nobody there', async () => {
  const devOwner = as(...OWNER, 'google.com', true, 'envs/dev');
  assert.equal(await devOwner.readMember('owner@example.com'), null);
  await assert.rejects(devOwner.listAlbums({ role: 'owner' }), (e) => e.denied);
  assert.deepEqual(await devOwner.listAlbums({ email: 'owner@example.com' }), []);
});

test('an unconfirmed password account is refused even with a known address', async () => {
  const fake = as('u-fake', 'owner@example.com', 'password', false);
  await assert.rejects(fake.readMember('owner@example.com'), (e) => e.denied);
  await assert.rejects(fake.listAlbums({ role: 'owner' }), (e) => e.denied);
});

test('keepers: an admin the owner or maker names manages that album only, never deletes it', async () => {
  const owner = as(...OWNER);
  const admin = as(...ADMIN);
  await owner.saveMember({ email: 'maura@example.com', name: 'Maura', role: 'admin', addedBy: 'owner@example.com' });
  const maura = as('u-maura', 'maura@example.com');
  const family = await owner.createAlbum({ name: 'Kept family', slug: '', by: 'owner@example.com', settings: settings() });
  const other = await owner.createAlbum({ name: 'Not hers', slug: '', by: 'owner@example.com', settings: settings() });
  // Before: nothing of the owner's shows on her Keeper's page, and she cannot change it.
  assert.ok(!(await maura.listAlbums({ role: 'admin', email: 'maura@example.com' })).some((a) => a.id === family.id));
  await assert.rejects(maura.addViewer(family, { email: 'x@example.com' }), (e) => e.denied);
  // Only admins can be keepers; the owner names her.
  await assert.rejects(owner.addKeeper(family, 'stranger@example.com'), /Only admins/);
  const kept = await owner.addKeeper(family, 'Maura@Example.com');
  assert.deepEqual(kept.keepers, ['maura@example.com']);
  const hers = await maura.listAlbums({ role: 'admin', email: 'maura@example.com' });
  assert.ok(hers.some((a) => a.id === family.id));
  assert.ok(!hers.some((a) => a.id === other.id));
  // She manages it: people, settings, the invite email, requests.
  await maura.addViewer(family, { email: 'cousin@example.com' });
  await maura.album(family.id).saveSettings(settings('Renamed by Maura'));
  await maura.sendInvite({ email: 'cousin@example.com', albumId: family.id, by: 'maura@example.com' });
  assert.deepEqual(await maura.album(family.id).listRequests(), []);
  // But not delete it, choose its keepers, or touch the other album.
  await assert.rejects(maura.deleteAlbum(await maura.getAlbum(family.id)), (e) => e.denied);
  await assert.rejects(maura.addKeeper(await maura.getAlbum(family.id), 'admin@example.com'), (e) => e.denied);
  await assert.rejects(maura.addViewer(other, { email: 'x@example.com' }), (e) => e.denied);
  // An admin's own album: they choose its keepers too.
  const lake = await admin.createAlbum({ name: 'Keepers lake', slug: '', by: 'admin@example.com', settings: settings() });
  await admin.addKeeper(lake, 'maura@example.com');
  await maura.addViewer(lake, { email: 'friend@example.com' });
  // Taken off the list, she is out again.
  await owner.removeKeeper(await owner.getAlbum(family.id), 'maura@example.com');
  await assert.rejects(maura.addViewer(await owner.getAlbum(family.id), { email: 'y@example.com' }), (e) => e.denied);
});

test('"Email them a sign-in link": only for people on your own album, or (the owner) an admin', async () => {
  const owner = as(...OWNER);
  const admin = as(...ADMIN);
  const album = await admin.addViewer(await admin.createAlbum({ name: 'Invites', slug: '', by: 'admin@example.com', settings: settings() }), { email: 'jo@example.com' });
  const ownerAlbum = await owner.createAlbum({ name: 'Owner only', slug: '', by: 'owner@example.com', settings: settings() });
  const key = await admin.sendInvite({ email: 'Jo@Example.com', albumId: album.id, by: 'admin@example.com' });
  const saved = await root.get(`invites/${key}`);
  assert.equal(saved.data.email, 'jo@example.com');
  assert.equal(saved.data.by, 'admin@example.com');
  await owner.sendInvite({ email: 'jo@example.com', albumId: album.id, by: 'owner@example.com' });
  // Not on the list, not their album, someone else's name, or a stranger: refused.
  await assert.rejects(admin.sendInvite({ email: 'stranger@example.com', albumId: album.id, by: 'admin@example.com' }), (e) => e.denied);
  await assert.rejects(admin.sendInvite({ email: 'jo@example.com', albumId: ownerAlbum.id, by: 'admin@example.com' }), (e) => e.denied);
  await assert.rejects(admin.sendInvite({ email: 'jo@example.com', albumId: album.id, by: 'owner@example.com' }), (e) => e.denied);
  await assert.rejects(as('u-jo', 'jo@example.com').sendInvite({ email: 'jo@example.com', albumId: album.id, by: 'jo@example.com' }), (e) => e.denied);
  // Admins: only the owner, and only for someone on the members list.
  await owner.sendInvite({ email: 'admin@example.com', by: 'owner@example.com' });
  await assert.rejects(owner.sendInvite({ email: 'nobody@example.com', by: 'owner@example.com' }), (e) => e.denied);
  await assert.rejects(admin.sendInvite({ email: 'admin@example.com', by: 'admin@example.com' }), (e) => e.denied);
});

test('the sample library: the owner adds an album, an admin starts a new album from it', async () => {
  const owner = as(...OWNER);
  const admin = as(...ADMIN);
  await owner.saveMember({ email: 'admin@example.com', name: 'Admin', role: 'admin', addedBy: 'owner@example.com' });
  const sample = await owner.createAlbum({ name: 'A sample family', slug: 'a-sample-family', by: 'owner@example.com', settings: settings('Sample') });
  assert.equal(sample.sample, false);
  await assert.rejects(admin.setAlbumSample(sample, true), (e) => e.denied);
  assert.ok(!(await admin.listSamples()).some((a) => a.id === sample.id));
  const marked = await owner.setAlbumSample(sample, true);
  assert.equal(marked.sample, true);
  const found = await admin.listSamples();
  assert.ok(found.some((a) => a.id === sample.id));
  // The admin reads its settings and copies them into an album of their own.
  const its = await admin.album(sample.id).readSettings();
  assert.equal(its.document.settings.title, 'Sample');
  const copy = await admin.createAlbum({ name: 'From the sample', slug: '', by: 'admin@example.com', settings: { ...its.document, revision: 'copy-1' } });
  assert.equal(copy.createdBy, 'admin@example.com');
  assert.equal(copy.sample, false);
  // Still not theirs to change; out of the library, it is closed to them again.
  await assert.rejects(admin.album(sample.id).saveSettings(settings()), (e) => e.denied);
  await owner.setAlbumSample(await owner.getAlbum(sample.id), false);
  await assert.rejects(admin.album(sample.id).readSettings(), (e) => e.denied);
});
