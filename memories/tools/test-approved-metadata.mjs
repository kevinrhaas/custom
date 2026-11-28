import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from '../../site/memories/js/library.js';

// Approved tags come from Firestore (album/approved), read by session.js and handed
// to the library as config.approvedMetadata. Drafts never reach the album.
const config = { source: 'manifest', people: [] };
const file = (photos = {}) => ({ version: 1, photos });
const store = () => {
  const values = new Map();
  return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
};
async function withBrowser(storage, fetchImpl, run) {
  const before = { storage: globalThis.localStorage, fetch: globalThis.fetch, location: globalThis.location };
  globalThis.localStorage = storage;
  globalThis.fetch = fetchImpl;
  globalThis.location = { href: 'https://album.test/memories/' };
  try { await run(); }
  finally {
    globalThis.fetch = before.fetch;
    for (const [key, value] of [['localStorage', before.storage], ['location', before.location]]) {
      if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
    }
  }
}
const source = () => ({ chapters: [{ id: 'chapter', title: 'The album' }], photos: [{ id: 'p1', chapter: 'chapter', title: 'A photo', caption: 'Original caption', tags: ['source-label'], src: 'photo.jpg' }] });

test('saved approvals replace the published sidecar; without them the sidecar applies', async () => {
  const requested = [];
  await withBrowser(store(), async url => {
    requested.push(String(url));
    return { ok: true, json: async () => String(url).endsWith('tags.json') ? file({ p1: { tags: ['shared-label'] } }) : source() };
  }, async () => {
    let loaded = await loadLibrary(config);
    assert.match(loaded.photos[0].search, /shared-label/);
    requested.length = 0;
    loaded = await loadLibrary({ ...config, approvedMetadata: file({ p1: { tags: ['saved-label'], people: ['Lee'], caption: 'Approved caption' } }) });
    assert.match(loaded.photos[0].search, /saved-label/);
    assert.match(loaded.photos[0].search, /lee/);
    assert.match(loaded.photos[0].search, /source-label/);
    assert.equal(loaded.photos[0].caption, 'Approved caption');
    assert.doesNotMatch(loaded.photos[0].search, /shared-label/);
    assert.equal(requested.some(url => url.endsWith('tags.json')), false, 'saved approvals load without the sidecar');
    const original = await loadLibrary({ ...config, metadataUrl: false, approvedMetadata: null });
    assert.deepEqual(original.photos[0].tags, ['source-label']);
    assert.equal(original.photos[0].caption, 'Original caption');
  });
});

test('Drive offline cache never crosses folders or trusts the old unscoped cache', async () => {
  const storage = store();
  const folderA = { ...config, source: 'drive', metadataUrl: false, drive: { folderId: 'folder-AAAAA', apiKey: 'test-key' } };
  const folderB = { ...folderA, drive: { ...folderA.drive, folderId: 'folder-BBBBB' } };
  let offline = false;
  await withBrowser(storage, async url => {
    if (offline) throw new TypeError('offline');
    const parsed = new URL(url);
    if (parsed.pathname.endsWith('/folder-AAAAA')) return { ok: true, json: async () => ({ id: 'folder-AAAAA', mimeType: 'application/vnd.google-apps.folder' }) };
    return { ok: true, json: async () => ({ files: [{ id: 'photo-A', name: '1948 - Folder A photo.jpg', mimeType: 'image/jpeg' }] }) };
  }, async () => {
    assert.equal((await loadLibrary(folderA)).photos[0].id, 'photo-A');
    assert.ok(storage.getItem('memories.library.v2.drive.folder-AAAAA'));
    offline = true;
    const cached = await loadLibrary(folderA);
    assert.equal(cached.photos[0].id, 'photo-A');
    assert.equal(cached.stale, true);
    storage.setItem('memories.library.v1', JSON.stringify({ raw: source() }));
    await assert.rejects(loadLibrary(folderB), /couldn't reach Google Drive/);
    assert.equal(storage.getItem('memories.library.v2.drive.folder-BBBBB'), null);
  });
});
