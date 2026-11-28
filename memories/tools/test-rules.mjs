// Firestore security rules (memories/firebase/firestore.rules), checked in the
// Firestore emulator. Needs Java and two dev packages that are not part of the site:
//
//   npm i --prefix /tmp/rules firebase-tools@13 @firebase/rules-unit-testing@3 firebase@10
//   RULES_DEPS=/tmp/rules /tmp/rules/node_modules/.bin/firebase emulators:exec \
//     --only firestore --project demo-memories --config memories/firebase/firebase.json \
//     "node --test memories/tools/test-rules.mjs"
//
// The cast: the owner (sees and manages every album, picks the admins), an admin (makes
// albums and manages only their own), a viewer (on one album's list), and a stranger.
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(`${process.env.RULES_DEPS || '.'}/package.json`);
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, serverTimestamp, writeBatch } = require('firebase/firestore');

const env = await initializeTestEnvironment({
  projectId: 'demo-memories',
  firestore: { rules: await readFile(new URL('../firebase/firestore.rules', import.meta.url), 'utf8') },
});

const google = (uid, email) => env.authenticatedContext(uid, { email, email_verified: true, firebase: { sign_in_provider: 'google.com' } });
const microsoft = (uid, email) => env.authenticatedContext(uid, { email, email_verified: false, firebase: { sign_in_provider: 'microsoft.com' } });
const unverified = (uid, email) => env.authenticatedContext(uid, { email, email_verified: false, firebase: { sign_in_provider: 'password' } });

const owner = () => google('u-owner', 'Owner@Example.com').firestore();
const admin = () => google('u-admin', 'admin@example.com').firestore();
const admin2 = () => google('u-admin2', 'admin2@example.com').firestore();
const viewer = () => microsoft('u-viewer', 'viewer@example.com').firestore();
const stranger = () => google('u-stranger', 'stranger@example.com').firestore();
const P = 'envs/prod';
const json = (value) => ({ json: JSON.stringify(value), updatedBy: 'x@example.com', updatedAt: serverTimestamp() });
const person = (email, role = 'admin') => ({ email, name: 'Someone', role, notify: false, addedBy: 'owner@example.com', addedAt: serverTimestamp() });
const album = (id, by, extra = {}) => ({ name: `Album ${id}`, slug: `slug-${id}`, status: 'active', createdBy: by, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), viewers: [], names: {}, ...extra });
const seedAlbum = (db, id, by, extra = {}) => Promise.all([
  setDoc(doc(db, `${P}/albums/${id}`), { ...album(id, by, extra), createdAt: new Date(), updatedAt: new Date() }),
  setDoc(doc(db, `${P}/slugs/slug-${id}`), { albumId: id, name: `Album ${id}`, notify: [by] }),
  setDoc(doc(db, `${P}/albums/${id}/data/settings`), { json: '{}', updatedBy: '', updatedAt: new Date() }),
]);

test.beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, `${P}/members/owner@example.com`), { ...person('owner@example.com', 'owner'), addedAt: new Date() });
    await setDoc(doc(db, `${P}/members/admin@example.com`), { ...person('admin@example.com'), addedAt: new Date() });
    await setDoc(doc(db, `${P}/members/admin2@example.com`), { ...person('admin2@example.com'), addedAt: new Date() });
    await seedAlbum(db, 'fam', 'owner@example.com', { viewers: ['viewer@example.com'] });
    await seedAlbum(db, 'lake', 'admin@example.com');
    await setDoc(doc(db, `${P}/album/settings`), { json: '{}', updatedBy: '', updatedAt: new Date() });
  });
});
test.after(() => env.cleanup());

test('viewers open their album; strangers, other albums and the signed-out do not', async () => {
  await assertSucceeds(getDoc(doc(viewer(), `${P}/albums/fam`)));
  await assertSucceeds(getDoc(doc(viewer(), `${P}/albums/fam/data/settings`)));
  await assertFails(getDoc(doc(viewer(), `${P}/albums/lake/data/settings`)));
  await assertFails(getDoc(doc(stranger(), `${P}/albums/fam/data/settings`)));
  await assertFails(getDoc(doc(stranger(), `${P}/albums/fam`)));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), `${P}/albums/fam/data/settings`)));
  await assertSucceeds(getDoc(doc(stranger(), `${P}/slugs/slug-fam`)), 'the link resolves for the request screen');
});

test('an unconfirmed password account cannot pass as a viewer', async () => {
  const db = unverified('u-fake', 'viewer@example.com').firestore();
  await assertFails(getDoc(doc(db, `${P}/albums/fam/data/settings`)));
  await assertFails(setDoc(doc(db, `${P}/albums/fam/requests/u-fake`), { uid: 'u-fake', email: 'viewer@example.com', name: '', method: 'password', note: '', at: serverTimestamp() }));
});

test('album lists: the owner sees all, an admin their own, a viewer theirs', async () => {
  await assertSucceeds(getDocs(collection(owner(), `${P}/albums`)));
  await assertFails(getDocs(collection(admin(), `${P}/albums`)));
  await assertSucceeds(getDocs(query(collection(admin(), `${P}/albums`), where('createdBy', '==', 'admin@example.com'))));
  await assertFails(getDocs(query(collection(admin(), `${P}/albums`), where('createdBy', '==', 'owner@example.com'))));
  await assertSucceeds(getDocs(query(collection(viewer(), `${P}/albums`), where('viewers', 'array-contains', 'viewer@example.com'))));
  await assertFails(getDocs(query(collection(stranger(), `${P}/albums`), where('viewers', 'array-contains', 'viewer@example.com'))));
});

test('admins manage only the albums they made; the owner manages every album', async () => {
  await assertSucceeds(updateDoc(doc(admin(), `${P}/albums/lake`), { name: 'Lake days', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(admin(), `${P}/albums/fam`), { name: 'Mine now', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(admin2(), `${P}/albums/lake`), { viewers: ['admin2@example.com'], updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(owner(), `${P}/albums/lake`), { viewers: ['viewer@example.com'], updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(viewer(), `${P}/albums/fam`), { viewers: ['viewer@example.com', 'friend@example.com'], updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(owner(), `${P}/albums/lake`), { createdBy: 'owner@example.com', updatedAt: serverTimestamp() }), 'createdBy never changes');
  await assertFails(updateDoc(doc(owner(), `${P}/albums/lake`), { status: 'gone', updatedAt: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(admin(), `${P}/albums/lake/data/settings`), json({ a: 1 })));
  await assertFails(setDoc(doc(admin2(), `${P}/albums/lake/data/settings`), json({ a: 1 })));
  await assertFails(setDoc(doc(viewer(), `${P}/albums/fam/data/settings`), json({ a: 1 })));
  await assertFails(setDoc(doc(admin(), `${P}/albums/lake/data/settings`), json('x'.repeat(200001))));
  await assertFails(setDoc(doc(admin(), `${P}/albums/lake/data/other`), json({})));
  await assertFails(deleteDoc(doc(admin(), `${P}/albums/fam`)));
  await assertSucceeds(deleteDoc(doc(admin(), `${P}/albums/lake`)));
  await assertSucceeds(deleteDoc(doc(owner(), `${P}/albums/fam`)));
});

test('creating an album: admins only, as themselves, with a link name pointing at it', async () => {
  const make = (db, id, by, slug = `slug-${id}`) => {
    const b = writeBatch(db);
    b.set(doc(db, `${P}/albums/${id}`), album(id, by, { slug }));
    b.set(doc(db, `${P}/slugs/${slug}`), { albumId: id, name: `Album ${id}`, notify: [by] });
    return b.commit();
  };
  await assertSucceeds(make(admin(), 'new1', 'admin@example.com'));
  await assertFails(make(admin(), 'new2', 'owner@example.com'), 'not in someone else\'s name');
  await assertFails(make(viewer(), 'new3', 'viewer@example.com'));
  await assertFails(make(stranger(), 'new4', 'stranger@example.com'));
  await assertFails(make(admin(), 'new5', 'admin@example.com', 'Bad Slug'));
  await assertFails(setDoc(doc(admin(), `${P}/slugs/slug-fam`), { albumId: 'new1', name: 'x', notify: [] }), 'cannot take another album\'s link');
  await assertFails(setDoc(doc(admin(), `${P}/albums/new6`), { ...album('new6', 'admin@example.com'), extra: 1 }));
});

test('archived albums close to viewers but stay listed so they can be told', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => updateDoc(doc(ctx.firestore(), `${P}/albums/fam`), { status: 'archived' }));
  await assertSucceeds(getDoc(doc(viewer(), `${P}/albums/fam`)));
  await assertFails(getDoc(doc(viewer(), `${P}/albums/fam/data/settings`)));
  await assertSucceeds(getDoc(doc(owner(), `${P}/albums/fam/data/settings`)));
});

test('only the owner lists, adds and removes admins; nobody makes an owner', async () => {
  await assertSucceeds(getDoc(doc(viewer(), `${P}/members/viewer@example.com`)), 'a missing own entry is readable');
  await assertSucceeds(getDoc(doc(admin(), `${P}/members/admin@example.com`)));
  await assertFails(getDoc(doc(viewer(), `${P}/members/admin@example.com`)));
  await assertSucceeds(getDocs(collection(owner(), `${P}/members`)));
  await assertFails(getDocs(collection(admin(), `${P}/members`)));
  await assertSucceeds(setDoc(doc(owner(), `${P}/members/new@example.com`), person('new@example.com')));
  await assertFails(setDoc(doc(admin(), `${P}/members/new2@example.com`), person('new2@example.com')));
  await assertFails(setDoc(doc(owner(), `${P}/members/x@example.com`), person('x@example.com', 'owner')));
  await assertFails(setDoc(doc(owner(), `${P}/members/New@example.com`), person('New@example.com')));
  await assertFails(setDoc(doc(admin(), `${P}/members/admin@example.com`), person('admin@example.com', 'owner')));
  await assertSucceeds(setDoc(doc(owner(), `${P}/members/owner@example.com`), { ...person('owner@example.com', 'owner'), notify: true }), 'the owner keeps their own role');
  await assertFails(deleteDoc(doc(owner(), `${P}/members/owner@example.com`)));
  await assertSucceeds(deleteDoc(doc(owner(), `${P}/members/admin2@example.com`)));
  await assertFails(setDoc(doc(admin(), `${P}/config/notify`), { emails: ['admin@example.com'] }));
  await assertSucceeds(setDoc(doc(owner(), `${P}/config/notify`), { emails: ['owner@example.com'] }));
});

test('anyone signed in may ask to see an album, only as themselves; its managers let them in', async () => {
  const ask = { uid: 'u-stranger', email: 'stranger@example.com', name: 'Pat', method: 'google', note: 'Hi', at: serverTimestamp() };
  const R = `${P}/albums/lake/requests`;
  await assertFails(setDoc(doc(stranger(), `${R}/u-other`), { ...ask, uid: 'u-other' }));
  await assertFails(setDoc(doc(stranger(), `${R}/u-stranger`), { ...ask, email: 'admin@example.com' }));
  await assertFails(setDoc(doc(stranger(), `${R}/u-stranger`), { ...ask, role: 'admin' }));
  await assertFails(setDoc(doc(stranger(), `${P}/albums/nope/requests/u-stranger`), ask), 'only for an album that exists');
  await assertSucceeds(setDoc(doc(stranger(), `${R}/u-stranger`), ask));
  await assertSucceeds(getDoc(doc(stranger(), `${R}/u-stranger`)));
  await assertFails(getDocs(collection(viewer(), R)));
  await assertFails(getDocs(collection(admin2(), R)));
  await assertSucceeds(getDocs(collection(owner(), R)));
  const db = admin();
  const b = writeBatch(db);
  b.update(doc(db, `${P}/albums/lake`), { viewers: ['stranger@example.com'], names: { 'stranger@example.com': 'Pat' }, updatedAt: serverTimestamp() });
  b.delete(doc(db, `${R}/u-stranger`));
  await assertSucceeds(b.commit());
  await assertSucceeds(getDoc(doc(stranger(), `${P}/albums/lake/data/settings`)));
});

test('drafts and loved photos belong to their owner', async () => {
  const A = `${P}/albums/lake`;
  await assertSucceeds(setDoc(doc(admin(), `${A}/drafts/u-admin`), json({ drafts: {} })));
  await assertFails(setDoc(doc(admin2(), `${A}/drafts/u-admin2`), json({ drafts: {} })));
  await assertFails(getDoc(doc(owner(), `${A}/drafts/u-admin`)));
  await assertSucceeds(setDoc(doc(viewer(), `${P}/albums/fam/loved/u-viewer`), { ids: ['a', 'b'], updatedAt: serverTimestamp() }));
  await assertFails(getDoc(doc(owner(), `${P}/albums/fam/loved/u-viewer`)));
  await assertFails(setDoc(doc(stranger(), `${P}/albums/fam/loved/u-stranger`), { ids: [], updatedAt: serverTimestamp() }));
});

test('dev and prod keep separate lists: a prod owner is a stranger to dev', async () => {
  await assertFails(getDocs(collection(owner(), 'envs/dev/albums')));
  await assertFails(getDoc(doc(owner(), 'envs/other/members/owner@example.com')));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'envs/dev/members/viewer@example.com'), { ...person('viewer@example.com', 'owner'), addedAt: new Date() });
  });
  await assertSucceeds(getDocs(collection(viewer(), 'envs/dev/albums')));
  await assertFails(getDocs(collection(viewer(), `${P}/albums`)), 'a dev owner is only a viewer in prod');
});

test('the first single album: the owner reads it once and deletes it', async () => {
  await assertSucceeds(getDoc(doc(owner(), `${P}/album/settings`)));
  await assertFails(getDoc(doc(admin(), `${P}/album/settings`)));
  await assertFails(setDoc(doc(owner(), `${P}/album/settings`), json({})));
  await assertSucceeds(deleteDoc(doc(owner(), `${P}/album/settings`)));
});

test('the sample library: only the owner adds an album; every admin may open and copy it', async () => {
  // An admin cannot make their own album a sample, nor create one as a sample.
  await assertFails(updateDoc(doc(admin(), `${P}/albums/lake`), { sample: true, updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(admin(), `${P}/albums/new1`), album('new1', 'admin@example.com', { sample: true })));
  await assertSucceeds(setDoc(doc(admin(), `${P}/albums/new2`), album('new2', 'admin@example.com', { sample: false })));
  // Before it is a sample, another admin cannot read the owner's album.
  await assertFails(getDoc(doc(admin2(), `${P}/albums/fam/data/settings`)));
  // The owner adds it to the samples; a non-sample field type is refused.
  await assertFails(updateDoc(doc(owner(), `${P}/albums/fam`), { sample: 'yes', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(owner(), `${P}/albums/fam`), { sample: true, updatedAt: serverTimestamp() }));
  await assertSucceeds(getDocs(query(collection(admin2(), `${P}/albums`), where('sample', '==', true))));
  await assertSucceeds(getDoc(doc(admin2(), `${P}/albums/fam`)));
  await assertSucceeds(getDoc(doc(admin2(), `${P}/albums/fam/data/settings`)));
  // Opening it is not managing it, and viewers and strangers still cannot read it.
  await assertFails(updateDoc(doc(admin2(), `${P}/albums/fam`), { name: 'Mine now', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(admin2(), `${P}/albums/fam/data/settings`), json({})));
  await assertFails(getDoc(doc(stranger(), `${P}/albums/fam/data/settings`)));
  await assertFails(getDocs(query(collection(stranger(), `${P}/albums`), where('sample', '==', true))));
  // An admin cannot take it out of the samples; archived, it leaves the library.
  await assertFails(updateDoc(doc(admin2(), `${P}/albums/fam`), { sample: false, updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(owner(), `${P}/albums/fam`), { status: 'archived', updatedAt: serverTimestamp() }));
  await assertFails(getDoc(doc(admin2(), `${P}/albums/fam/data/settings`)));
});
