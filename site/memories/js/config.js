// The album's defaults, and the signed-in session that the album and the
// admin page wait for before drawing anything (js/session.js). Settings an
// admin saves live in Firestore (album/settings) and override these defaults;
// these are what the sign-in page shows and what a brand-new album starts from.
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
  // Who keeps the album. Used in "Ask Lauren for your link" and "Made by Lauren".
  keeper: 'Lauren',
  // Who maintains the site (named on the admin page for help).
  helper: 'Kevin',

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

const page = typeof location !== 'undefined' && /\/admin\/?/.test(location.pathname) ? 'admin' : 'album';
// Node-based tools use the bootstrap without signing in.
export const SESSION = typeof window !== 'undefined'
  ? await (await import('./session.js')).startSession({ page, defaults: { ...BOOTSTRAP_CONFIG } })
  : { person: null, member: null, isAdmin: false, store: null, settings: null, approved: null, demo: false };

export const SETTINGS_STATE = SESSION.settings
  ? { document: SESSION.settings.document, source: 'firebase', updateTime: SESSION.settings.updateTime }
  : { document: { version: 1, revision: 'bootstrap', settings: DEFAULT_SETTINGS }, source: 'defaults' };
export const CONFIG = {
  ...BOOTSTRAP_CONFIG,
  ...(SESSION.demo ? { source: 'manifest', sample: true, drive: { apiKey: '', folderId: '' } } : {}),
  ...SETTINGS_STATE.document.settings,
  approvedMetadata: SESSION.approved?.document || null,
};
