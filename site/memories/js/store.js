// -----------------------------------------------------------------------
// store.js — everything the albums keep, in Firestore (one Firebase project; each
// environment under its own root, see firebase-config.js). Layout, mirrored by the
// security rules in memories/firebase/firestore.rules:
//
//   members/<email>        the owner and the admins: { email, name, role, notify, addedBy, addedAt }
//                          role 'owner' (set by hand; sees every album, adds admins) or 'admin'
//                          (creates albums, manages the ones they created)
//   config/notify          { emails }: owners who asked to hear about every request
//   slugs/<link name>      { albumId, name, notify }: an album's link name, and who hears
//                          about requests to see it
//   albums/<id>            { name, slug, status, createdBy, createdAt, updatedAt, viewers, names, keepers? }
//                          status 'active' or 'archived'; viewers: emails who may open it;
//                          names: { email: name } for the list on the Keeper's page
//   albums/<id>/data/settings   the album's settings, as one validated JSON document
//   albums/<id>/data/approved   approved tags, names and captions (metadata.js), JSON
//   albums/<id>/drafts/<uid>    a manager's unfinished tagging work, theirs alone
//   albums/<id>/loved/<uid>     { ids }: the photos a viewer loved, theirs alone
//   albums/<id>/requests/<uid>  someone with the link asking to see it
//   album/settings, album/approved   the first single album, before albums (imported once)
//
// JSON documents are kept as one string field so the rules can cap their size and
// the album's own validators (settings.js, metadata.js) stay the only schema.
// -----------------------------------------------------------------------

import { validateSettingsDocument } from './settings.js';
import { validateMetadata } from './metadata.js';

export const ROLES = Object.freeze(['owner', 'admin']);
export const memberId = (email) => String(email || '').trim().toLowerCase();
const EMAIL_RE = /^[^\s@/]+@[^\s@/]+\.[^\s@/]{2,}$/;
export const validEmail = (value) => EMAIL_RE.test(String(value || '').trim()) && String(value).trim().length <= 254;
export const MAX_VIEWERS = 500;
export const MAX_KEEPERS = 20;

const clip = (value, max) => String(value ?? '').trim().slice(0, max);

/** A link name from an album name: lower case letters, digits and dashes. */
export function slugify(name) {
  const s = String(name || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return s.length >= 2 ? s : (s ? `${s}-album` : 'album');
}
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,59}$/;
export function checkSlug(value) {
  const s = String(value || '').trim().toLowerCase();
  if (!SLUG_RE.test(s)) throw new Error('Use 2 to 60 lower-case letters, numbers or dashes for the link name.');
  return s;
}
export function checkName(value) {
  const s = String(value || '').trim().replace(/\s+/g, ' ');
  if (!s || s.length > 120) throw new Error('Give the album a name of up to 120 characters.');
  return s;
}

/** The fields a members/<email> document holds (the rules check the same list). */
export function memberFields({ email, name = '', role = 'admin', notify = false, addedBy = '' }) {
  const id = memberId(email);
  if (!validEmail(id)) throw new Error('That email does not look right.');
  if (!ROLES.includes(role)) throw new Error('Choose owner or admin.');
  return { email: id, name: clip(name, 120), role, notify: !!notify, addedBy: clip(addedBy, 254) };
}

/** The fields a requests/<uid> document holds. */
export function requestFields({ uid, email, name = '', method = '', note = '' }) {
  return { uid: clip(uid, 128), email: memberId(email), name: clip(name, 120), method: clip(method, 20), note: clip(note, 500) };
}

const randomId = () => {
  const a = new Uint8Array(12);
  (globalThis.crypto || {}).getRandomValues?.(a);
  return [...a].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('') || `a${Date.now().toString(36)}`;
};
const toAlbum = (doc) => doc && ({
  id: doc.id,
  name: doc.data.name || '',
  slug: doc.data.slug || '',
  status: doc.data.status === 'archived' ? 'archived' : 'active',
  createdBy: doc.data.createdBy || '',
  createdAt: doc.data.createdAt || '',
  updatedAt: doc.data.updatedAt || '',
  viewers: Array.isArray(doc.data.viewers) ? doc.data.viewers : [],
  keepers: Array.isArray(doc.data.keepers) ? doc.data.keepers : [],
  names: doc.data.names && typeof doc.data.names === 'object' ? doc.data.names : {},
  sample: doc.data.sample === true,
  updateTime: doc.updateTime || '',
});
const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

export function createStore(db) {
  const readJson = async (path) => {
    const doc = await db.get(path);
    if (!doc) return null;
    return { json: JSON.parse(doc.data.json || 'null'), updateTime: doc.updateTime, updatedBy: doc.data.updatedBy || '', updatedAt: doc.data.updatedAt || '' };
  };
  const jsonWrite = (path, value, by, opts = {}) =>
    db.set(path, { json: JSON.stringify(value), updatedBy: clip(by, 254) }, { stamp: ['updatedAt'], ...opts });
  const albumWrite = (album, fields, opts = {}) =>
    db.set(`albums/${album.id}`, fields, { stamp: ['updatedAt'], fields: Object.keys(fields), ...opts });
  const slugWrite = (slug, album, opts = {}) =>
    db.set(`slugs/${slug}`, { albumId: album.id, name: album.name, notify: [album.createdBy].filter(validEmail) }, opts);

  const store = {
    db,
    // ---- the owner and the admins ----------------------------------------------------
    async readMember(email) {
      const doc = await db.get(`members/${memberId(email)}`);
      return doc ? doc.data : null;
    },
    async listMembers() {
      return (await db.list('members')).map((d) => d.data)
        .sort((a, b) => (a.role === b.role ? 0 : a.role === 'owner' ? -1 : 1) || String(a.name || a.email).localeCompare(String(b.name || b.email)));
    },
    /** Add or change an admin (only the owner may). Keeps an entry's original "added" date. */
    async saveMember(member) {
      const fields = memberFields(member);
      const since = member.addedAt ? new Date(member.addedAt) : null;
      const write = since && !Number.isNaN(+since)
        ? db.set(`members/${fields.email}`, { ...fields, addedAt: since })
        : db.set(`members/${fields.email}`, fields, { stamp: ['addedAt'] });
      await db.commit([write]);
      return fields;
    },
    async removeMember(email) {
      await db.commit([db.remove(`members/${memberId(email)}`)]);
    },
    /** The owner turns "email me about every request" on or off. */
    async setOwnerNotify(owner, on) {
      await store.saveMember({ ...owner, notify: !!on });
      const owners = (await store.listMembers()).filter((m) => m.role === 'owner' && m.notify).map((m) => m.email).slice(0, 20);
      await db.commit([db.set('config/notify', { emails: owners })]);
      return owners;
    },
    /**
     * "Email them a sign-in link": ask the album's mail function to email someone on
     * one of your albums (albumId), or an admin (albumId ''). The function checks it
     * is allowed, sends it, and marks the entry (memories/firebase/functions).
     */
    async sendInvite({ email, albumId = '', by }) {
      const id = memberId(email);
      if (!validEmail(id)) throw new Error('Type their whole email, like amber@example.com.');
      const key = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      await db.commit([db.set(`invites/${key}`, { email: id, albumId: String(albumId || ''), by: memberId(by) }, { stamp: ['at'] })]);
      return key;
    },
    async readNotify() {
      const doc = await db.get('config/notify');
      return Array.isArray(doc?.data?.emails) ? doc.data.emails : [];
    },

    // ---- albums ----------------------------------------------------------------------
    async readSlug(slug) {
      if (!SLUG_RE.test(String(slug || ''))) return null;
      const doc = await db.get(`slugs/${slug}`);
      return doc ? { slug, albumId: String(doc.data.albumId || ''), name: doc.data.name || '', notify: Array.isArray(doc.data.notify) ? doc.data.notify : [] } : null;
    },
    async getAlbum(id) {
      return toAlbum(await db.get(`albums/${id}`));
    },
    /** The albums this person may open or manage. */
    async listAlbums({ role = '', email = '' } = {}) {
      const me = memberId(email);
      let docs;
      if (role === 'owner') docs = await db.list('albums');
      else {
        const [mine, shared] = await Promise.all([
          role === 'admin' ? db.query('albums', { where: [['createdBy', '==', me]] }) : [],
          db.query('albums', { where: [['viewers', 'array-contains', me]] }),
        ]);
        // Albums the owner or their maker asked this admin to help look after.
        const kept = role === 'admin' ? await db.query('albums', { where: [['keepers', 'array-contains', me]] }).catch(() => []) : [];
        const seen = new Map();
        for (const d of [...mine, ...shared, ...kept]) seen.set(d.id, d);
        docs = [...seen.values()];
      }
      return docs.map(toAlbum).sort(byName);
    },
    /** A new album with its own link name and starting settings. Fails (err.conflict) if the link name is taken. */
    async createAlbum({ name, slug, by, settings, approved = null }) {
      const album = { id: randomId(), name: checkName(name), slug: checkSlug(slug || slugify(name)), status: 'active', createdBy: memberId(by), viewers: [], names: {} };
      const cleanSettings = validateSettingsDocument(settings);
      const cleanApproved = approved ? validateMetadata(approved) : null;
      try {
        await db.commit([
          db.set(`albums/${album.id}`, { name: album.name, slug: album.slug, status: 'active', createdBy: album.createdBy, viewers: [], names: {} }, { stamp: ['createdAt', 'updatedAt'], ifMissing: true }),
          slugWrite(album.slug, album, { ifMissing: true }),
        ]);
      } catch (err) {
        if (err?.conflict) throw Object.assign(new Error(`The link name "${album.slug}" is taken. Choose another.`), { conflict: true });
        throw err;
      }
      // Then its settings (the rules look the album up, so it must exist first).
      const writes = [jsonWrite(`albums/${album.id}/data/settings`, cleanSettings, by)];
      if (cleanApproved) writes.push(jsonWrite(`albums/${album.id}/data/approved`, cleanApproved, by));
      await db.commit(writes);
      return store.getAlbum(album.id);
    },
    /** Rename an album or change its link name (the old link stops working). */
    async renameAlbum(album, { name = album.name, slug = album.slug } = {}) {
      const next = { ...album, name: checkName(name), slug: checkSlug(slug) };
      const writes = [albumWrite(album, { name: next.name, slug: next.slug }, { ifUpdateTime: album.updateTime })];
      if (next.slug !== album.slug) {
        writes.push(slugWrite(next.slug, next, { ifMissing: true }), db.remove(`slugs/${album.slug}`));
      } else if (next.name !== album.name) {
        writes.push(slugWrite(next.slug, next));
      }
      try {
        await db.commit(writes);
      } catch (err) {
        if (err?.conflict && next.slug !== album.slug && await db.get(`slugs/${next.slug}`)) {
          throw Object.assign(new Error(`The link name "${next.slug}" is taken. Choose another.`), { conflict: true });
        }
        throw err;
      }
      return store.getAlbum(album.id);
    },
    /** The sample library: active albums the owner marked sample, open to every admin. */
    async listSamples() {
      const docs = await db.query('albums', { where: [['sample', '==', true]] });
      return docs.map(toAlbum).filter((a) => a.status === 'active').sort(byName);
    },
    /** The owner puts an album in the sample library, or takes it out. */
    async setAlbumSample(album, on) {
      await db.commit([albumWrite(album, { sample: !!on })]);
      return store.getAlbum(album.id);
    },
    async setAlbumStatus(album, status) {
      if (!['active', 'archived'].includes(status)) throw new Error('Unknown album status.');
      await db.commit([albumWrite(album, { status })]);
      return store.getAlbum(album.id);
    },
    /** Delete the album, everything saved for it, and its link. Cannot be undone. */
    async deleteAlbum(album) {
      const base = `albums/${album.id}`;
      const lists = await Promise.all(['data', 'drafts', 'loved', 'requests'].map((c) => db.list(`${base}/${c}`).catch(() => [])));
      const writes = lists.flat().map((d) => db.remove(d.path));
      for (let i = 0; i < writes.length; i += 400) await db.commit(writes.slice(i, i + 400));
      await db.commit([db.remove(`slugs/${album.slug}`), db.remove(base)]);
    },
    /** Let someone see the album (or change their name). Clears their request, if any. */
    async addViewer(album, { email, name = '' }, { requestUid = '' } = {}) {
      const id = memberId(email);
      if (!validEmail(id)) throw new Error('Type their whole email, like amber@example.com.');
      const fresh = await store.getAlbum(album.id);
      if (!fresh) throw new Error('That album is gone.');
      const viewers = fresh.viewers.includes(id) ? fresh.viewers : [...fresh.viewers, id];
      if (viewers.length > MAX_VIEWERS) throw new Error(`An album can have up to ${MAX_VIEWERS} people.`);
      const names = { ...fresh.names };
      if (clip(name, 120)) names[id] = clip(name, 120);
      const writes = [albumWrite(fresh, { viewers, names }, { ifUpdateTime: fresh.updateTime })];
      if (requestUid) writes.push(db.remove(`albums/${album.id}/requests/${requestUid}`));
      await db.commit(writes);
      return store.getAlbum(album.id);
    },
    /**
     * Another admin who may look after this album too (its people, photos, settings,
     * tags), though not delete it or change its keepers. Only the owner or the album's
     * maker changes this list, and only admins can be on it.
     */
    async addKeeper(album, email) {
      const id = memberId(email);
      if (!validEmail(id)) throw new Error('Type their whole email, like pat@example.com.');
      if (id === album.createdBy) throw new Error('They made this album, so they look after it already.');
      const member = await store.readMember(id).catch(() => null);
      if (!member || !['admin', 'owner'].includes(member.role)) throw new Error('Only admins can be keepers. The owner adds admins on the Admins tab.');
      if (member.role === 'owner') throw new Error('The owner looks after every album already.');
      const fresh = await store.getAlbum(album.id);
      if (!fresh) throw new Error('That album is gone.');
      if (fresh.keepers.includes(id)) return fresh;
      if (fresh.keepers.length >= MAX_KEEPERS) throw new Error(`An album can have up to ${MAX_KEEPERS} keepers.`);
      await db.commit([albumWrite(fresh, { keepers: [...fresh.keepers, id] }, { ifUpdateTime: fresh.updateTime })]);
      return store.getAlbum(album.id);
    },
    async removeKeeper(album, email) {
      const id = memberId(email);
      const fresh = await store.getAlbum(album.id);
      if (!fresh) throw new Error('That album is gone.');
      await db.commit([albumWrite(fresh, { keepers: fresh.keepers.filter((k) => k !== id) }, { ifUpdateTime: fresh.updateTime })]);
      return store.getAlbum(album.id);
    },
    async removeViewer(album, email) {
      const id = memberId(email);
      const fresh = await store.getAlbum(album.id);
      if (!fresh) throw new Error('That album is gone.');
      const names = { ...fresh.names };
      delete names[id];
      await db.commit([albumWrite(fresh, { viewers: fresh.viewers.filter((v) => v !== id), names }, { ifUpdateTime: fresh.updateTime })]);
      return store.getAlbum(album.id);
    },
    /** The first single album (before albums existed), if it is still there. */
    async readLegacy() {
      const settings = await readJson('album/settings').catch(() => null);
      if (!settings) return null;
      const approved = await readJson('album/approved').catch(() => null);
      return { settings: validateSettingsDocument(settings.json), approved: approved ? validateMetadata(approved.json) : null };
    },
    async clearLegacy() {
      await db.commit([db.remove('album/settings'), db.remove('album/approved'), db.remove('album/notify')]);
    },

    /** Everything kept for one album. */
    album(albumId) {
      const base = `albums/${albumId}`;
      const one = {
        albumId,
        async readSettings() {
          const saved = await readJson(`${base}/data/settings`);
          if (!saved) return null;
          return { ...saved, document: validateSettingsDocument(saved.json) };
        },
        async saveSettings(document, { by = '' } = {}) {
          const clean = validateSettingsDocument(document);
          await db.commit([jsonWrite(`${base}/data/settings`, clean, by)]);
          return clean;
        },
        async readApproved() {
          const saved = await readJson(`${base}/data/approved`);
          if (!saved) return null;
          return { ...saved, document: validateMetadata(saved.json) };
        },
        /** Fails with err.conflict when another admin saved since `ifUpdateTime`. */
        async saveApproved(metadata, { by = '', ifUpdateTime = '' } = {}) {
          const clean = validateMetadata(metadata);
          await db.commit([jsonWrite(`${base}/data/approved`, clean, by, ifUpdateTime ? { ifUpdateTime } : { ifMissing: true })]);
          const saved = await db.get(`${base}/data/approved`);
          return { document: clean, updateTime: saved?.updateTime || '' };
        },
        async readLoved(uid) {
          const doc = await db.get(`${base}/loved/${uid}`);
          return Array.isArray(doc?.data?.ids) ? doc.data.ids.map(String) : [];
        },
        async saveLoved(uid, ids) {
          await db.commit([db.set(`${base}/loved/${uid}`, { ids: [...ids].map(String).slice(0, 2000) }, { stamp: ['updatedAt'] })]);
        },
        async readDrafts(uid) {
          const saved = await readJson(`${base}/drafts/${uid}`);
          return saved?.json ?? null;
        },
        async saveDrafts(uid, state, { by = '', keepalive = false } = {}) {
          await db.commit([jsonWrite(`${base}/drafts/${uid}`, state, by)], { keepalive });
        },
        async clearDrafts(uid) {
          await db.commit([db.remove(`${base}/drafts/${uid}`)]);
        },
        async readRequest(uid) {
          const doc = await db.get(`${base}/requests/${uid}`);
          return doc ? doc.data : null;
        },
        async sendRequest(request) {
          const fields = requestFields(request);
          await db.commit([db.set(`${base}/requests/${fields.uid}`, fields, { stamp: ['at'] })]);
          return fields;
        },
        async listRequests() {
          return (await db.list(`${base}/requests`)).map((d) => d.data).sort((a, b) => String(b.at).localeCompare(String(a.at)));
        },
        async declineRequest(uid) {
          await db.commit([db.remove(`${base}/requests/${uid}`)]);
        },
      };
      return one;
    },
  };
  return store;
}
