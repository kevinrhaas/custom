import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeFolderId, settingsDocument, settingsFromConfig, validateSettings, validateSettingsDocument } from '../../site/memories/js/settings.js';
import { CONFIG, DEFAULT_SETTINGS, SETTINGS_STATE, SESSION, newAlbumSettings } from '../../site/memories/js/config.js';

const fixture = () => ({
  title: 'Our album', honorees: [{ name: 'June', years: '1924 – 2011' }],
  dedication: 'For the family.', people: ['June'],
  sample: true, source: 'manifest', drive: { apiKey: '', folderId: '' }, defaultSkin: 'heirloom',
});
const document = (revision = 'initial', settings = fixture()) => ({ version: 1, revision, settings });
const key = `AIza${'x'.repeat(35)}`;
const store = () => {
  const values = new Map();
  return { getItem: name => values.get(name) ?? null, setItem: (name, value) => values.set(name, value), removeItem: name => values.delete(name), values };
};

test('schema strips nonpublic settings and copies nested fields', () => {
  const input = fixture();
  input.access = { enabled: false, publicKey: 'untrusted' };
  input.publishing = { token: 'never-save-this' };
  input.honorees[0].privateKey = 'private';
  input.drive.secret = 'private';
  const clean = validateSettingsDocument({ ...document(), settings: input, token: 'private' });
  assert.deepEqual(clean, document());
  input.honorees[0].name = 'Changed';
  assert.equal(clean.settings.honorees[0].name, 'June');
  assert.deepEqual(settingsFromConfig({ ...fixture(), metadataUrl: 'evil', access: { enabled: false } }), fixture());
});

test('prototype-like fields cannot change configuration boundaries', () => {
  const input = JSON.parse(JSON.stringify(fixture()));
  Object.defineProperty(input, '__proto__', { value: { source: 'drive' }, enumerable: true });
  input.constructor = { prototype: { polluted: true } };
  assert.deepEqual(validateSettings(input), fixture());
  assert.equal({}.polluted, undefined);
});

test('names and text normalize safely; blank dedication and years are supported', () => {
  const input = fixture();
  input.title = ' Album ';
  input.honorees[0].years = '';
  input.dedication = '';
  input.people = [' Jose\u0301 ', 'JOSÉ', 'Walter'];
  const clean = validateSettings(input);
  assert.equal(clean.title, 'Album');
  assert.equal(clean.honorees[0].years, '');
  assert.equal(clean.dedication, '');
  assert.deepEqual(clean.people, ['José', 'Walter']);
});

test('Drive links normalize and reject deceptive or unsupported hosts', () => {
  const id = '1234567890_abc-XYZ';
  assert.equal(normalizeFolderId(id), id);
  assert.equal(normalizeFolderId(`https://drive.google.com/drive/u/0/folders/${id}?usp=sharing`), id);
  assert.equal(normalizeFolderId(`https://drive.google.com/open?id=${id}`), id);
  for (const value of ['abc', `http://drive.google.com/drive/folders/${id}`, `https://drive.google.com.evil.test/drive/folders/${id}`, `https://user@drive.google.com/drive/folders/${id}`, `https://example.test/${id}`, '<script>']) {
    assert.throws(() => normalizeFolderId(value));
  }
  assert.equal(normalizeFolderId(''), '');
});

test('Drive mode requires a browser key and real-photo state', () => {
  const input = fixture();
  input.source = 'drive'; input.sample = false;
  assert.throws(() => validateSettings(input), /folder link/);
  input.drive = { apiKey: key, folderId: '1234567890_abc' };
  assert.deepEqual(validateSettings(input).drive, input.drive);
  for (const secret of ['github_pat_not_public', 'sk-ant-not-public', 'private-admin-key']) {
    assert.throws(() => validateSettings({ ...input, drive: { ...input.drive, apiKey: secret } }), /Google key/);
  }
  assert.throws(() => validateSettings({ ...input, sample: true }), /Choose sample photos/);
  assert.throws(() => validateSettings({ ...fixture(), sample: false }), /Choose sample photos/);
});

test('a blank album has no photos yet and needs no folder', () => {
  const blank = validateSettings({ ...fixture(), source: 'none', sample: false, drive: { apiKey: '', folderId: '' } });
  assert.equal(blank.source, 'none');
  assert.equal(blank.sample, false);
  assert.throws(() => validateSettings({ ...fixture(), source: 'none', sample: true }), /Choose sample photos/);
});

test('invalid settings documents fail without interpolating supplied values', () => {
  for (const value of [null, [], {}, { ...document(), version: 2 }, { ...document(), revision: '' }, { ...document(), revision: '\nsecret\nline' }, { ...document(), settings: [] }]) {
    assert.throws(() => validateSettingsDocument(value));
  }
  for (const patch of [{title:''}, {title:'x'.repeat(121)}, {title:'secret\u0000value'}, {honorees:[]}, {honorees:Array(9).fill({name:'A',years:''})}, {honorees:[{name:23,years:''}]}, {people:['']}, {people:Array(301).fill('A')}, {defaultSkin:'untrusted'}, {source:'remote'}, {drive:null}]) {
    assert.throws(() => validateSettings({ ...fixture(), ...patch }));
  }
});

test('a new settings document is validated and gets a fresh revision', () => {
  const a = settingsDocument(fixture());
  const b = settingsDocument(fixture());
  assert.deepEqual(validateSettingsDocument(a), a);
  assert.notEqual(a.revision, b.revision);
  assert.throws(() => settingsDocument({ ...fixture(), source: 'drive' }));
});

test('outside a browser the config uses the bootstrap defaults and no session', () => {
  assert.equal(SETTINGS_STATE.source, 'defaults');
  assert.equal(SESSION.store, null);
  assert.deepEqual(validateSettings(DEFAULT_SETTINGS), DEFAULT_SETTINGS);
  assert.equal(CONFIG.title, DEFAULT_SETTINGS.title);
  assert.equal(CONFIG.access, undefined, 'invite tokens are gone');
  assert.equal(CONFIG.approvedMetadata, null);
});

test('a new album starts blank or with the basic sample photos', () => {
  assert.equal(newAlbumSettings('Rose', { start: 'blank' }).source, 'none');
  assert.equal(newAlbumSettings('Rose', { start: 'blank' }).sample, false);
  assert.equal(newAlbumSettings('Rose').source, 'manifest');
  assert.equal(newAlbumSettings('Rose').title, 'Rose');
});
