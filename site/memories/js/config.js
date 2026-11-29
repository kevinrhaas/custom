// The albums' defaults, and the signed-in session that an album and the Keeper's
// page wait for before drawing anything (js/session.js). Each album's settings
// live in Firestore (albums/<id>/data/settings) and override these defaults.
import { settingsFromConfig } from './settings.js';

const BOOTSTRAP_CONFIG = {
  // Shown on the welcome page and the browser tab.
  title: 'Our Life in Pictures',
  // Names on the album. Keep it to the names you use.
  honorees: [
    { name: 'Kevin', years: '' },
    { name: 'Lee', years: '' },
  ],
  // One or two sentences. Shown under the names on the welcome page.
  dedication:
    "The places we've been, the people we love, and the moments we want to keep.",
  // Names that appear in captions. The app finds them in photo titles and
  // captions automatically, so nobody has to tag anything by hand.
  people: ['Kevin', 'Lee'],

  // true while the sample photos are showing. Adds a small "Sample photos" note.
  sample: false,

  // ---- where the photos come from ---------------------------------------
  // 'manifest' → data/library.json in this folder (the sample set).
  // 'drive'    → a Google Drive folder shared "Anyone with the link can view".
  //              Subfolders become chapters; the file's Drive description is the
  //              caption; a year at the start of the file name dates the photo.
  source: 'drive',
  manifestUrl: 'data/library.json',
  // Approved tags, names and caption edits exported from the admin review tool.
  // Set false to use only the photo source's descriptions. Never put drafts here.
  metadataUrl: 'data/tags.json',
  drive: {
    // A Google API key restricted to the Drive API and to this site's address
    // (HTTP referrer custom.polecat.live/*). Safe to publish once restricted.
    apiKey: 'AIzaSyASZFkUdwLnHwtjxm3O-VcXybTVZIOEyY8',
    // The ID at the end of the folder's share link: drive.google.com/drive/folders/<ID>
    folderId: '16sNwmbN-tsJHJ6jCAamgFCG3MKpdZ06E',
  },

  // Skin shown on first visit. Visitors can change it; their choice is kept.
  defaultSkin: 'heirloom',
};


export const DEFAULT_SETTINGS = settingsFromConfig(BOOTSTRAP_CONFIG);
// The site's own Drive key (restricted to this site's address): every album uses it
// unless a keeper pastes a different one.
export const SHARED_DRIVE_KEY = BOOTSTRAP_CONFIG.drive.apiKey;

/**
 * What a brand-new album starts with: its name, the shared Drive key, and either no
 * photos yet (start 'blank', waiting for its Drive folder) or the basic sample photos.
 */
export function newAlbumSettings(name, { start = 'sample' } = {}) {
  const title = String(name || '').trim().slice(0, 120) || 'Memory album';
  const blank = start === 'blank';
  return settingsFromConfig({ ...BOOTSTRAP_CONFIG, title, honorees: [{ name: title, years: '' }], people: [],
    source: blank ? 'none' : 'manifest', sample: !blank, drive: { apiKey: BOOTSTRAP_CONFIG.drive.apiKey, folderId: '' } });
}

// Before anyone signs in, the sign-in page is the same for every album.
const GATE_DEFAULTS = { title: 'Memory albums', honorees: [] };

const page = typeof location !== 'undefined' && /\/admin\/?/.test(location.pathname) ? 'admin' : 'album';
// Node-based tools use the bootstrap without signing in.
export const SESSION = typeof window !== 'undefined'
  ? await (await import('./session.js')).startSession({ page, defaults: { ...GATE_DEFAULTS }, albumDefaults: { ...BOOTSTRAP_CONFIG } })
  : { person: null, me: null, role: '', isOwner: false, isAdmin: false, store: null, album: null, albumStore: null, canManage: false, settings: null, approved: null, demo: false };

export const SETTINGS_STATE = SESSION.settings
  ? { document: SESSION.settings.document, source: 'firebase', updateTime: SESSION.settings.updateTime }
  : { document: { version: 1, revision: 'bootstrap', settings: DEFAULT_SETTINGS }, source: 'defaults' };
export const CONFIG = {
  ...BOOTSTRAP_CONFIG,
  ...(SESSION.demo ? { source: 'manifest', sample: true, drive: { apiKey: '', folderId: '' } } : {}),
  ...SETTINGS_STATE.document.settings,
  approvedMetadata: SESSION.approved?.document || null,
};
