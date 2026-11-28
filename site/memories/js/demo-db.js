// -----------------------------------------------------------------------
// demo-db.js — an in-memory stand-in for firestore.js, for local previews and
// the browser tests (localhost only: …/memories/?demo=owner). Same calls, same
// preconditions, kept in sessionStorage so a reload keeps what was saved.
// No Firebase, no network, and no security rules (the emulator tests hold those).
// Never used on the live site.
//
//   ?demo=owner    the owner: every album, the Admins tab
//   ?demo=admin    an admin: the albums they made
//   ?demo=viewer   someone who can see one album        ?demo=guest   signed in, on no list
//   ?demo=signin   the sign-in panel
// -----------------------------------------------------------------------

import { FirestoreError } from './firestore.js';

export const DEMO_KEY = 'memories.demo.db';
export const DEMO_PEOPLE = Object.freeze({
  owner: { uid: 'demo-owner', email: 'owner@example.com', name: 'Demo Owner', method: 'google' },
  admin: { uid: 'demo-admin', email: 'admin@example.com', name: 'Demo Admin', method: 'google' },
  viewer: { uid: 'demo-viewer', email: 'viewer@example.com', name: 'Demo Viewer', method: 'microsoft' },
  guest: { uid: 'demo-guest', email: 'guest@example.com', name: 'Demo Guest', method: 'email' },
});

/** Two albums: the owner's family album (shared with the viewer) and the admin's. */
export function demoSeed(settingsDocument) {
  const now = new Date().toISOString();
  const json = (doc) => ({ json: JSON.stringify(doc), updatedBy: 'owner@example.com', updatedAt: now });
  const second = { ...settingsDocument, revision: 'demo-2', settings: { ...settingsDocument.settings, title: 'Summers at the Lake', honorees: [{ name: 'The cousins', years: '' }] } };
  return {
    'members/owner@example.com': { email: 'owner@example.com', name: 'Demo Owner', role: 'owner', notify: true, addedBy: '', addedAt: now },
    'members/admin@example.com': { email: 'admin@example.com', name: 'Demo Admin', role: 'admin', notify: false, addedBy: 'owner@example.com', addedAt: now },
    'config/notify': { emails: ['owner@example.com'] },
    'albums/family': { name: 'Our family', slug: 'our-family', status: 'active', createdBy: 'owner@example.com', createdAt: now, updatedAt: now, viewers: ['viewer@example.com'], names: { 'viewer@example.com': 'Demo Viewer' } },
    'albums/family/data/settings': json(settingsDocument),
    'albums/family/requests/demo-cousin': { uid: 'demo-cousin', email: 'cousin@example.com', name: 'Cousin Pat', method: 'google', note: 'Aunt June said to ask!', at: now },
    'slugs/our-family': { albumId: 'family', name: 'Our family', notify: ['owner@example.com'] },
    'albums/lake': { name: 'Summers at the Lake', slug: 'lake', status: 'active', createdBy: 'admin@example.com', createdAt: now, updatedAt: now, viewers: [], names: {} },
    'albums/lake/data/settings': json(second),
    'slugs/lake': { albumId: 'lake', name: 'Summers at the Lake', notify: ['admin@example.com'] },
  };
}

export function createDemoDb({ storage = null, seed = {} } = {}) {
  let docs;
  try { docs = JSON.parse(storage?.getItem(DEMO_KEY) || 'null'); } catch { docs = null; }
  if (!docs) {
    docs = {};
    for (const [path, data] of Object.entries(seed)) docs[path] = { data, updateTime: new Date().toISOString() };
  }
  let tick = 0;
  const persist = () => { try { storage?.setItem(DEMO_KEY, JSON.stringify(docs)); } catch {} };
  persist();
  const out = (path) => docs[path] && ({ id: path.split('/').pop(), path, data: structuredClone(docs[path].data), updateTime: docs[path].updateTime });
  const inCollection = (collection) => Object.keys(docs).filter((p) => p.startsWith(`${collection}/`) && !p.slice(collection.length + 1).includes('/'));
  return {
    projectId: 'demo',
    async get(path) { return out(path) || null; },
    async list(collection) { return inCollection(collection).map(out); },
    async query(collection, { where = [] } = {}) {
      return inCollection(collection).map(out).filter((d) => where.every(([field, op, value]) =>
        (op === 'array-contains' ? Array.isArray(d.data[field]) && d.data[field].includes(value) : d.data[field] === value)));
    },
    set(path, data, { stamp = [], ifUpdateTime = '', ifMissing = false, fields = null } = {}) {
      return { op: 'set', path, data, stamp, ifUpdateTime, ifMissing, fields };
    },
    remove(path) { return { op: 'remove', path }; },
    async commit(writes) {
      for (const w of writes) {
        const have = docs[w.path];
        if (w.ifMissing && have) throw new FirestoreError(409, 'ALREADY_EXISTS', 'Document already exists');
        if (w.ifUpdateTime && have?.updateTime !== w.ifUpdateTime) throw new FirestoreError(400, 'FAILED_PRECONDITION', 'Document changed');
      }
      for (const w of writes) {
        if (w.op === 'remove') { delete docs[w.path]; continue; }
        const time = new Date(Date.now() + (++tick)).toISOString();
        const base = w.fields && docs[w.path] ? structuredClone(docs[w.path].data) : {};
        const data = Object.assign(base, structuredClone(w.data));
        for (const field of w.stamp) data[field] = time;
        docs[w.path] = { data, updateTime: time };
      }
      persist();
      return {};
    },
  };
}
