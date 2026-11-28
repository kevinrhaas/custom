// -----------------------------------------------------------------------
// store.js — everything the album keeps, in Firestore (one project per
// environment, see firebase-config.js). Layout, mirrored by the security rules
// in memories/firebase/firestore.rules:
//
//   members/<email>   who may open the album: { email, name, role, notify, addedBy, addedAt }
//                     role is 'admin' (can add people and change the album) or 'member'
//   requests/<uid>    a signed-in person asking to be let in: { uid, email, name, method, note, at }
//   album/settings    the album's settings, as one validated JSON document
//   album/approved    approved tags, names and captions (metadata.js format), JSON
//   album/notify      { emails }: admins who asked to be emailed about new requests
//   drafts/<uid>      an admin's unfinished tagging work, JSON, theirs alone
//   loved/<uid>       { ids }: the photos a person loved, theirs alone, on every device
//
// JSON documents are kept as one string field so the rules can cap their size and
// the album's own validators (settings.js, metadata.js) stay the only schema.
// -----------------------------------------------------------------------

import { validateSettingsDocument } from './settings.js';
import { validateMetadata } from './metadata.js';

export const ROLES = Object.freeze(['member', 'admin']);
export const memberId = (email) => String(email || '').trim().toLowerCase();
const EMAIL_RE = /^[^\s@/]+@[^\s@/]+\.[^\s@/]{2,}$/;
export const validEmail = (value) => EMAIL_RE.test(String(value || '').trim()) && String(value).trim().length <= 254;

const clip = (value, max) => String(value ?? '').trim().slice(0, max);

/** The fields a members/<email> document holds (the rules check the same list). */
export function memberFields({ email, name = '', role = 'member', notify = false, addedBy = '' }) {
  const id = memberId(email);
  if (!validEmail(id)) throw new Error('That email does not look right.');
  if (!ROLES.includes(role)) throw new Error('Choose member or admin.');
  return { email: id, name: clip(name, 120), role, notify: role === 'admin' && !!notify, addedBy: clip(addedBy, 254) };
}

/** The fields a requests/<uid> document holds. */
export function requestFields({ uid, email, name = '', method = '', note = '' }) {
  return { uid: clip(uid, 128), email: memberId(email), name: clip(name, 120), method: clip(method, 20), note: clip(note, 500) };
}

export function createStore(db) {
  const readJson = async (path) => {
    const doc = await db.get(path);
    if (!doc) return null;
    return { json: JSON.parse(doc.data.json || 'null'), updateTime: doc.updateTime, updatedBy: doc.data.updatedBy || '', updatedAt: doc.data.updatedAt || '' };
  };
  const jsonWrite = (path, value, by, opts = {}) =>
    db.set(path, { json: JSON.stringify(value), updatedBy: clip(by, 254) }, { stamp: ['updatedAt'], ...opts });

  const store = {
    db,
    // ---- people -------------------------------------------------------------
    async readMember(email) {
      const doc = await db.get(`members/${memberId(email)}`);
      return doc ? doc.data : null;
    },
    async listMembers() {
      return (await db.list('members')).map((d) => d.data)
        .sort((a, b) => (a.role === b.role ? 0 : a.role === 'admin' ? -1 : 1) || String(a.name || a.email).localeCompare(String(b.name || b.email)));
    },
    async saveMember(member, { requestUid = '' } = {}) {
      const fields = memberFields(member);
      // Keep the original "added" date when an entry is only being changed.
      const since = member.addedAt ? new Date(member.addedAt) : null;
      const keep = since && !Number.isNaN(+since);
      const writes = [keep
        ? db.set(`members/${fields.email}`, { ...fields, addedAt: since })
        : db.set(`members/${fields.email}`, fields, { stamp: ['addedAt'] })];
      if (requestUid) writes.push(db.remove(`requests/${requestUid}`));
      await db.commit(writes);
      await store.syncNotify().catch(() => {});
      return fields;
    },
    async removeMember(email) {
      await db.commit([db.remove(`members/${memberId(email)}`)]);
      await store.syncNotify().catch(() => {});
    },
    /** album/notify: the admins who asked to hear about new requests. */
    async syncNotify(members) {
      const list = members || await store.listMembers();
      const emails = list.filter((m) => m.role === 'admin' && m.notify).map((m) => m.email).slice(0, 20);
      await db.commit([db.set('album/notify', { emails })]);
      return emails;
    },
    async readNotify() {
      const doc = await db.get('album/notify');
      return Array.isArray(doc?.data?.emails) ? doc.data.emails : [];
    },
    // ---- requests -------------------------------------------------------------
    async readRequest(uid) {
      const doc = await db.get(`requests/${uid}`);
      return doc ? doc.data : null;
    },
    async sendRequest(request) {
      const fields = requestFields(request);
      await db.commit([db.set(`requests/${fields.uid}`, fields, { stamp: ['at'] })]);
      return fields;
    },
    async listRequests() {
      return (await db.list('requests')).map((d) => d.data).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    },
    async approveRequest(request, { role = 'member', addedBy = '' } = {}) {
      return store.saveMember({ email: request.email, name: request.name, role, addedBy }, { requestUid: request.uid });
    },
    async declineRequest(uid) {
      await db.commit([db.remove(`requests/${uid}`)]);
    },
    // ---- album ---------------------------------------------------------------
    async readSettings() {
      const saved = await readJson('album/settings');
      if (!saved) return null;
      return { ...saved, document: validateSettingsDocument(saved.json) };
    },
    async saveSettings(document, { by = '' } = {}) {
      const clean = validateSettingsDocument(document);
      await db.commit([jsonWrite('album/settings', clean, by)]);
      return clean;
    },
    async readApproved() {
      const saved = await readJson('album/approved');
      if (!saved) return null;
      return { ...saved, document: validateMetadata(saved.json) };
    },
    /** Fails with err.conflict when another admin saved since `ifUpdateTime`. */
    async saveApproved(metadata, { by = '', ifUpdateTime = '' } = {}) {
      const clean = validateMetadata(metadata);
      await db.commit([jsonWrite('album/approved', clean, by, ifUpdateTime ? { ifUpdateTime } : { ifMissing: true })]);
      const saved = await db.get('album/approved');
      return { document: clean, updateTime: saved?.updateTime || '' };
    },
    // ---- a person's loved photos ---------------------------------------------------
    async readLoved(uid) {
      const doc = await db.get(`loved/${uid}`);
      return Array.isArray(doc?.data?.ids) ? doc.data.ids.map(String) : [];
    },
    async saveLoved(uid, ids) {
      await db.commit([db.set(`loved/${uid}`, { ids: [...ids].map(String).slice(0, 2000) }, { stamp: ['updatedAt'] })]);
    },
    // ---- an admin's unfinished tagging work ---------------------------------------
    async readDrafts(uid) {
      const saved = await readJson(`drafts/${uid}`);
      return saved?.json ?? null;
    },
    async saveDrafts(uid, state, { by = '' } = {}) {
      await db.commit([jsonWrite(`drafts/${uid}`, state, by)]);
    },
    async clearDrafts(uid) {
      await db.commit([db.remove(`drafts/${uid}`)]);
    },
  };
  return store;
}

// ---- email to admins about a new request --------------------------------------
// Firestore cannot send mail without a paid Cloud Function, so the request page
// asks FormSubmit to email the admins who turned on "Email me about requests"
// (album/notify). Each address confirms FormSubmit once, the first time.
export function requestEmail({ request, albumTitle, adminUrl }) {
  return {
    _subject: `${request.name || request.email} asked to see ${albumTitle}`,
    _template: 'box',
    _captcha: 'false',
    name: request.name || '(no name)',
    email: request.email,
    message: [
      `${request.name || request.email} (${request.email}) signed in with ${request.method || 'an account'} and asked to see the album.`,
      request.note ? `Their note: ${request.note}` : '',
      `Approve or decline on the admin page: ${adminUrl}`,
    ].filter(Boolean).join('\n\n'),
  };
}

export async function notifyAdmins(emails, body, fetchImpl = (...a) => fetch(...a)) {
  const [to, ...cc] = (emails || []).filter(validEmail);
  if (!to) return false;
  const res = await fetchImpl(`https://formsubmit.co/ajax/${encodeURIComponent(to)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(cc.length ? { ...body, _cc: cc.join(',') } : body),
  });
  return res.ok;
}
