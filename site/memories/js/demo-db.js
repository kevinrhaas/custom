// -----------------------------------------------------------------------
// demo-db.js — an in-memory stand-in for firestore.js, for local previews and
// the browser tests (localhost only: …/memories/?demo=admin). Same calls, same
// preconditions, kept in sessionStorage so a reload keeps what was saved.
// No Firebase and no network. Never used on the live site.
//
//   ?demo=admin    signed in as an admin          ?demo=member  signed in as a member
//   ?demo=guest    signed in, not yet a member    ?demo=signin  the sign-in panel
// -----------------------------------------------------------------------

import { FirestoreError } from './firestore.js';

export const DEMO_KEY = 'memories.demo.db';
export const DEMO_PEOPLE = Object.freeze({
  admin: { uid: 'demo-admin', email: 'admin@example.com', name: 'Demo Admin', method: 'google' },
  member: { uid: 'demo-member', email: 'member@example.com', name: 'Demo Member', method: 'microsoft' },
  guest: { uid: 'demo-guest', email: 'guest@example.com', name: 'Demo Guest', method: 'email' },
});

export function demoSeed(settingsDocument) {
  const now = new Date().toISOString();
  return {
    'members/admin@example.com': { email: 'admin@example.com', name: 'Demo Admin', role: 'admin', notify: true, addedBy: '', addedAt: now },
    'members/member@example.com': { email: 'member@example.com', name: 'Demo Member', role: 'member', notify: false, addedBy: 'admin@example.com', addedAt: now },
    'requests/demo-cousin': { uid: 'demo-cousin', email: 'cousin@example.com', name: 'Cousin Pat', method: 'google', note: 'Aunt June said to ask!', at: now },
    'album/settings': { json: JSON.stringify(settingsDocument), updatedBy: 'admin@example.com', updatedAt: now },
    'album/notify': { emails: [] },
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
  return {
    projectId: 'demo',
    async get(path) { return out(path) || null; },
    async list(collection) {
      return Object.keys(docs).filter((p) => p.startsWith(`${collection}/`) && !p.slice(collection.length + 1).includes('/')).map(out);
    },
    set(path, data, { stamp = [], ifUpdateTime = '', ifMissing = false } = {}) {
      return { op: 'set', path, data, stamp, ifUpdateTime, ifMissing };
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
        const data = structuredClone(w.data);
        for (const field of w.stamp) data[field] = time;
        docs[w.path] = { data, updateTime: time };
      }
      persist();
      return {};
    },
  };
}
