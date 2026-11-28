// -----------------------------------------------------------------------
// firestore.js — a small Firestore REST client (the SDK is about a megabyte;
// the album needs a handful of reads and writes). Every call carries the
// signed-in person's Firebase ID token, so the security rules in
// memories/firebase/firestore.rules decide what each person may do.
//
//   const db = createFirestore({ projectId, getToken, prefix: 'envs/prod' });
//   (every path below is inside `prefix`, the environment's own root)
//   await db.get('album/settings')       → { id, path, data, updateTime } | null
//   await db.list('members')              → [{ id, path, data, updateTime }]
//   await db.commit([db.set('members/a@b.c', {...}), db.remove('requests/x')])
//   await db.query('albums', { where: [['viewers', 'array-contains', 'a@b.c']] })
// -----------------------------------------------------------------------

/** Firestore Value ⇄ plain JS. Only the shapes the album stores. */
export function encode(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === 'object') return { mapValue: { fields: encodeFields(value) } };
  throw new TypeError(`Cannot store ${typeof value}`);
}
export function encodeFields(object) {
  return Object.fromEntries(Object.entries(object).filter(([, v]) => v !== undefined).map(([k, v]) => [k, encode(v)]));
}
export function decode(value = {}) {
  if ('stringValue' in value) return value.stringValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return value.doubleValue;
  if ('timestampValue' in value) return value.timestampValue;
  if ('nullValue' in value) return null;
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(decode);
  if ('mapValue' in value) return decodeFields(value.mapValue.fields || {});
  return null;
}
export function decodeFields(fields = {}) {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decode(v)]));
}

export class FirestoreError extends Error {
  constructor(status, code, message) {
    super(message || code || `Firestore request failed (${status})`);
    this.status = status;
    this.code = code || '';
  }
  get conflict() { return this.code === 'FAILED_PRECONDITION' || this.code === 'ALREADY_EXISTS' || this.status === 409; }
  get denied() { return this.status === 403 || this.code === 'PERMISSION_DENIED'; }
}

const segment = (s) => encodeURIComponent(s);
const pathUrl = (path) => String(path).split('/').map(segment).join('/');

export function createFirestore({ projectId, getToken, fetchImpl = (...a) => fetch(...a), database = '(default)', origin = 'https://firestore.googleapis.com', prefix = '' }) {
  const docs = `projects/${projectId}/databases/${database}/documents`;
  const root = prefix ? `${docs}/${prefix}` : docs;
  const base = `${origin}/v1/${root}`; // origin: the emulator in tests
  const fromDoc = (doc) => doc && ({
    id: decodeURIComponent(doc.name.split('/').pop()),
    path: doc.name.slice(root.length + 1),
    data: decodeFields(doc.fields),
    updateTime: doc.updateTime || '',
  });

  async function request(url, { keepalive = false, ...init } = {}) {
    const token = await getToken();
    const res = await fetchImpl(url, {
      // Only for a save made while the page is closing: some browsers refuse a
      // keepalive request that needs a CORS preflight, so it is never the default.
      ...(keepalive && init.body && init.body.length < 60000 ? { keepalive: true } : {}),
      ...init,
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init.headers || {}) },
    });
    if (res.status === 404) return null;
    let body = null;
    try { body = await res.json(); } catch {}
    if (!res.ok) {
      const err = Array.isArray(body) ? body[0]?.error : body?.error;
      throw new FirestoreError(res.status, err?.status, err?.message);
    }
    return body ?? {};
  }

  return {
    projectId,
    /** One document, or null when it does not exist. */
    async get(path) {
      return fromDoc(await request(`${base}/${pathUrl(path)}`));
    },
    /** Every document in a collection (paged). */
    async list(collection, { pageSize = 300 } = {}) {
      const out = [];
      let pageToken = '';
      do {
        const q = new URLSearchParams({ pageSize: String(pageSize) });
        if (pageToken) q.set('pageToken', pageToken);
        const body = await request(`${base}/${pathUrl(collection)}?${q}`);
        for (const doc of body?.documents || []) out.push(fromDoc(doc));
        pageToken = body?.nextPageToken || '';
      } while (pageToken);
      return out;
    },
    /**
     * A write that replaces the document (or, with `fields`, only those fields).
     * `stamp` names fields set to the server's time.
     * `ifUpdateTime` makes the write fail (FirestoreError.conflict) if someone else saved
     * since; `ifMissing` makes it fail if the document already exists.
     */
    set(path, data, { stamp = [], ifUpdateTime = '', ifMissing = false, fields = null } = {}) {
      const write = { update: { name: `${root}/${path}`, fields: encodeFields(data) } };
      // `fields`: change only these fields and keep the rest of the document.
      if (fields) write.updateMask = { fieldPaths: fields };
      if (stamp.length) write.updateTransforms = stamp.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' }));
      if (ifUpdateTime) write.currentDocument = { updateTime: ifUpdateTime };
      else if (ifMissing) write.currentDocument = { exists: false };
      return write;
    },
    remove(path) {
      return { delete: `${root}/${path}` };
    },
    /**
     * Documents in one collection (directly under `prefix`) that match every
     * [field, op, value] in `where`. op: '==', 'array-contains'.
     */
    async query(collection, { where = [] } = {}) {
      const OPS = { '==': 'EQUAL', 'array-contains': 'ARRAY_CONTAINS' };
      const filters = where.map(([field, op, value]) => ({ fieldFilter: { field: { fieldPath: field }, op: OPS[op], value: encode(value) } }));
      const structuredQuery = { from: [{ collectionId: collection }] };
      if (filters.length === 1) structuredQuery.where = filters[0];
      else if (filters.length > 1) structuredQuery.where = { compositeFilter: { op: 'AND', filters } };
      const rows = await request(`${base}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery }) });
      return (Array.isArray(rows) ? rows : []).filter((r) => r.document).map((r) => fromDoc(r.document));
    },
    /** Apply writes atomically: all of them or none. `keepalive` for a save while the page closes. */
    async commit(writes, { keepalive = false } = {}) {
      return request(`${origin}/v1/${docs}:commit`, { method: 'POST', body: JSON.stringify({ writes }), keepalive });
    },
  };
}
