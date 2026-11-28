// Firestore security rules (memories/firebase/firestore.rules), checked in the
// Firestore emulator. Needs Java and two dev packages that are not part of the site:
//
//   npm i --prefix /tmp/rules firebase-tools@13 @firebase/rules-unit-testing@3 firebase@10
//   RULES_DEPS=/tmp/rules /tmp/rules/node_modules/.bin/firebase emulators:exec \
//     --only firestore --project demo-memories --config memories/firebase/firebase.json \
//     "node --test memories/tools/test-rules.mjs"
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(`${process.env.RULES_DEPS || '.'}/package.json`);
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, deleteDoc, collection, getDocs, serverTimestamp, writeBatch } = require('firebase/firestore');

const env = await initializeTestEnvironment({
  projectId: 'demo-memories',
  firestore: { rules: await readFile(new URL('../firebase/firestore.rules', import.meta.url), 'utf8') },
});

const google = (uid, email) => env.authenticatedContext(uid, { email, email_verified: true, firebase: { sign_in_provider: 'google.com' } });
const microsoft = (uid, email) => env.authenticatedContext(uid, { email, email_verified: false, firebase: { sign_in_provider: 'microsoft.com' } });
const unverified = (uid, email) => env.authenticatedContext(uid, { email, email_verified: false, firebase: { sign_in_provider: 'password' } });

const admin = () => google('u-admin', 'Admin@Example.com').firestore();
const member = () => microsoft('u-member', 'member@example.com').firestore();
const stranger = () => google('u-stranger', 'stranger@example.com').firestore();
const json = (value) => ({ json: JSON.stringify(value), updatedBy: 'admin@example.com', updatedAt: serverTimestamp() });
const person = (email, role = 'member') => ({ email, name: 'Someone', role, notify: false, addedBy: 'admin@example.com', addedAt: serverTimestamp() });

test.beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'envs/prod/members/admin@example.com'), { ...person('admin@example.com', 'admin'), addedAt: new Date() });
    await setDoc(doc(db, 'envs/prod/members/member@example.com'), { ...person('member@example.com'), addedAt: new Date() });
    await setDoc(doc(db, 'envs/prod/album/settings'), { json: '{}', updatedBy: '', updatedAt: new Date() });
  });
});
test.after(() => env.cleanup());

test('members read the album; strangers and the signed-out do not', async () => {
  await assertSucceeds(getDoc(doc(member(), 'envs/prod/album/settings')));
  await assertSucceeds(getDoc(doc(admin(), 'envs/prod/album/settings')));
  await assertFails(getDoc(doc(stranger(), 'envs/prod/album/settings')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'envs/prod/album/settings')));
});

test('an unconfirmed password account cannot pass as an approved email', async () => {
  const db = unverified('u-fake', 'member@example.com').firestore();
  await assertFails(getDoc(doc(db, 'envs/prod/members/member@example.com')));
  await assertFails(getDoc(doc(db, 'envs/prod/album/settings')));
  await assertFails(setDoc(doc(db, 'envs/prod/requests/u-fake'), { uid: 'u-fake', email: 'member@example.com', name: '', method: 'password', note: '', at: serverTimestamp() }));
});

test('a person reads only their own member entry; only admins list or change people', async () => {
  await assertSucceeds(getDoc(doc(member(), 'envs/prod/members/member@example.com')));
  await assertSucceeds(getDoc(doc(stranger(), 'envs/prod/members/stranger@example.com')));
  await assertFails(getDoc(doc(member(), 'envs/prod/members/admin@example.com')));
  await assertFails(getDocs(collection(member(), 'envs/prod/members')));
  await assertSucceeds(getDocs(collection(admin(), 'envs/prod/members')));
  await assertFails(setDoc(doc(member(), 'envs/prod/members/member@example.com'), person('member@example.com', 'admin')));
  await assertFails(setDoc(doc(stranger(), 'envs/prod/members/stranger@example.com'), person('stranger@example.com')));
  await assertSucceeds(setDoc(doc(admin(), 'envs/prod/members/new@example.com'), person('new@example.com')));
  await assertFails(setDoc(doc(admin(), 'envs/prod/members/New@example.com'), person('New@example.com')));
  await assertFails(setDoc(doc(admin(), 'envs/prod/members/x@example.com'), { ...person('x@example.com'), role: 'owner' }));
  await assertSucceeds(deleteDoc(doc(admin(), 'envs/prod/members/member@example.com')));
});

test('anyone signed in may ask, only as themselves; admins approve in one step', async () => {
  const ask = { uid: 'u-stranger', email: 'stranger@example.com', name: 'Pat', method: 'google', note: 'Hi', at: serverTimestamp() };
  await assertFails(setDoc(doc(stranger(), 'envs/prod/requests/u-other'), { ...ask, uid: 'u-other' }));
  await assertFails(setDoc(doc(stranger(), 'envs/prod/requests/u-stranger'), { ...ask, email: 'admin@example.com' }));
  await assertFails(setDoc(doc(stranger(), 'envs/prod/requests/u-stranger'), { ...ask, role: 'admin' }));
  await assertSucceeds(setDoc(doc(stranger(), 'envs/prod/requests/u-stranger'), ask));
  await assertSucceeds(getDoc(doc(stranger(), 'envs/prod/requests/u-stranger')));
  await assertFails(getDocs(collection(member(), 'envs/prod/requests')));
  await assertSucceeds(getDocs(collection(admin(), 'envs/prod/requests')));
  const adminDb = admin();
  const batch = writeBatch(adminDb);
  batch.set(doc(adminDb, 'envs/prod/members/stranger@example.com'), person('stranger@example.com'));
  batch.delete(doc(adminDb, 'envs/prod/requests/u-stranger'));
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(doc(stranger(), 'envs/prod/album/settings')));
});

test('only admins save settings and approved tags, within size', async () => {
  await assertFails(setDoc(doc(member(), 'envs/prod/album/settings'), json({ a: 1 })));
  await assertSucceeds(setDoc(doc(admin(), 'envs/prod/album/settings'), json({ a: 1 })));
  await assertSucceeds(setDoc(doc(admin(), 'envs/prod/album/approved'), json({ version: 1, photos: {} })));
  await assertFails(setDoc(doc(admin(), 'envs/prod/album/approved'), { ...json({}), extra: true }));
  await assertFails(setDoc(doc(admin(), 'envs/prod/album/settings'), json('x'.repeat(200001))));
  await assertSucceeds(getDoc(doc(stranger(), 'envs/prod/album/notify')));
  await assertFails(setDoc(doc(member(), 'envs/prod/album/notify'), { emails: ['member@example.com'] }));
  await assertSucceeds(setDoc(doc(admin(), 'envs/prod/album/notify'), { emails: ['admin@example.com'] }));
});

test('dev and prod keep separate lists: a prod member is a stranger to dev', async () => {
  await assertFails(getDoc(doc(member(), 'envs/dev/album/settings')));
  await assertFails(setDoc(doc(admin(), 'envs/dev/album/settings'), json({ a: 1 })));
  await assertFails(getDoc(doc(admin(), 'envs/other/album/settings')));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'envs/dev/members/member@example.com'), { ...person('member@example.com', 'admin'), addedAt: new Date() });
  });
  await assertSucceeds(setDoc(doc(member(), 'envs/dev/album/settings'), json({ a: 1 })));
  await assertFails(setDoc(doc(member(), 'envs/prod/album/settings'), json({ a: 1 })), 'a dev admin is only a member in prod');
  await assertFails(setDoc(doc(stranger(), 'envs/other/requests/u-stranger'), { uid: 'u-stranger', email: 'stranger@example.com', name: '', method: 'google', note: '', at: serverTimestamp() }));
});

test('drafts and loved photos belong to their owner', async () => {
  await assertSucceeds(setDoc(doc(admin(), 'envs/prod/drafts/u-admin'), json({ drafts: {} })));
  await assertFails(setDoc(doc(member(), 'envs/prod/drafts/u-member'), json({ drafts: {} })));
  await assertFails(getDoc(doc(member(), 'envs/prod/drafts/u-admin')));
  await assertSucceeds(setDoc(doc(member(), 'envs/prod/loved/u-member'), { ids: ['a', 'b'], updatedAt: serverTimestamp() }));
  await assertFails(getDoc(doc(admin(), 'envs/prod/loved/u-member')));
  await assertFails(setDoc(doc(stranger(), 'envs/prod/loved/u-stranger'), { ids: [], updatedAt: serverTimestamp() }));
});
