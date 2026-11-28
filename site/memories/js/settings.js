// The album settings an admin can change, and their validation. Saved settings
// live in Firestore (album/settings, js/store.js); this module is the only schema
// for them, so nothing unknown is ever stored or read back.
import { SKINS } from './skins.js';

export const EDITABLE_FIELDS = Object.freeze(['title', 'honorees', 'dedication', 'keeper', 'helper', 'people', 'sample', 'source', 'drive', 'defaultSkin']);
const skinIds = new Set(SKINS.map(skin => skin.id));
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function text(value, label, max, { optional = false, multiline = false } = {}) {
  if (typeof value !== 'string') throw new Error(`${label} must be text.`);
  const clean = value.normalize('NFC').replace(/\r\n?/g, '\n').trim();
  if ((!optional && !clean) || clean.length > max) throw new Error(`${label} ${optional ? 'must be' : 'is required and must be'} ${max} characters or fewer.`);
  const controls = multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/;
  if (controls.test(clean)) throw new Error(`Remove unusual characters from ${label.toLowerCase()}.`);
  return clean;
}

export function normalizeFolderId(value) {
  const input = text(value, 'Drive folder', 1000, { optional: true });
  if (!input) return '';
  let id = input;
  if (/^https?:\/\//i.test(input)) {
    let url;
    try { url = new URL(input); } catch { throw new Error('Paste the link to your Google Drive folder.'); }
    if (url.protocol !== 'https:' || url.hostname !== 'drive.google.com' || url.username || url.password) throw new Error('Paste the link to your Google Drive folder.');
    const match = url.pathname.match(/\/folders\/([A-Za-z0-9_-]+)\/?$/);
    id = match?.[1] || (url.pathname === '/open' ? url.searchParams.get('id') : '') || '';
  }
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(id)) throw new Error('Check the link to your Google Drive folder.');
  return id;
}

/** Return only the public fields that the admin can edit. */
export function settingsFromConfig(config) {
  return validateSettings(Object.fromEntries(EDITABLE_FIELDS.map(field => [field, config[field]])));
}

/** Strictly validate known fields and discard every unknown field. */
export function validateSettings(value) {
  if (!record(value)) throw new Error("These album settings couldn’t be read. Please try again.");
  if (!Array.isArray(value.honorees) || value.honorees.length < 1 || value.honorees.length > 8) throw new Error('Add between one and eight names for the album.');
  const honorees = value.honorees.map(person => {
    if (!record(person)) throw new Error("Check each person's name and optional note.");
    return { name: text(person.name, 'Name', 120), years: text(person.years, 'Dates or note', 100, { optional: true }) };
  });
  if (!Array.isArray(value.people) || value.people.length > 300) throw new Error('Use up to 300 names to find in captions.');
  const seen = new Set();
  const people = value.people.map(name => text(name, 'Searchable name', 120)).filter(name => {
    const key = name.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  if (!['manifest', 'drive'].includes(value.source)) throw new Error('Choose sample photos or the Google Drive folder.');
  if (typeof value.sample !== 'boolean' || value.sample !== (value.source === 'manifest')) throw new Error('Choose sample photos or Google Drive photos.');
  if (!record(value.drive)) throw new Error('Add your Google Drive folder and its connection key.');
  const apiKey = text(value.drive.apiKey, 'Google Drive connection key', 120, { optional: true });
  if (apiKey && !/^AIza[A-Za-z0-9_-]{35}$/.test(apiKey)) throw new Error('Check the Google Drive connection key and try again.');
  const folderId = normalizeFolderId(value.drive.folderId);
  if (value.source === 'drive' && (!apiKey || !folderId)) throw new Error('Add both your Google Drive folder and its connection key before choosing Drive photos.');
  if (!skinIds.has(value.defaultSkin)) throw new Error('Choose one of the available album looks.');
  return {
    title: text(value.title, 'Album title', 120),
    honorees,
    dedication: text(value.dedication, 'Welcome message', 4000, { optional: true, multiline: true }),
    keeper: text(value.keeper, 'Album keeper', 120),
    helper: text(value.helper, 'Site helper', 120),
    people,
    sample: value.sample,
    source: value.source,
    drive: { apiKey, folderId },
    defaultSkin: value.defaultSkin,
  };
}

export function validateSettingsDocument(value) {
  if (!record(value) || value.version !== 1) throw new Error("These saved settings couldn’t be read. Please try again.");
  const revision = text(value.revision, 'Saved settings', 120);
  return { version: 1, revision, settings: validateSettings(value.settings) };
}

let revisionCounter = 0;
function newRevision() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now()}-${++revisionCounter}`;
}

/** A fresh, validated settings document ready to save. */
export function settingsDocument(value) {
  return { version: 1, revision: newRevision(), settings: validateSettings(value) };
}
