// -----------------------------------------------------------------------
// firebase-config.js — which Firebase project (database + sign-in) this page uses.
//
// One Firebase project serves both environments (the owner, 2026-11-28, as
// 4D Chicago does). Sign-in accounts are shared; each environment keeps its own
// people list and data under its own root in Firestore, so dev never touches
// the family's album:
//   prod  envs/prod/…   the live album, custom.polecat.live/memories/
//   dev   envs/dev/…    localhost, and the live address with ?env=dev
//
// A Firebase web config is public by design: it names a project, it does not
// unlock it. What protects the album is the Firestore security rules in
// memories/firebase/firestore.rules (only signed-in members of an environment
// can read it, only its admins can change settings or add people).
//
// Values come from the Firebase console: Project settings → Your apps → Web app
// → SDK setup and configuration → Config. Each page host must also be listed in
// Authentication → Settings → Authorized domains. See memories/FIREBASE.md.
// -----------------------------------------------------------------------

export const FIREBASE = Object.freeze({
  apiKey: 'AIzaSyBB4E3LhalKpGFRyt0sfbOtYGGNPrV1PZE',
  authDomain: 'favorable-beach-192305.firebaseapp.com',
  projectId: 'favorable-beach-192305',
  appId: '1:118884815809:web:3ceaf6ffc90d07d7fd1540',
});

// The album's mail function (memories/firebase/functions) sends invitations and
// request emails through Resend from noreply@albums.polecat.live. Turn it on only
// once that function and the rules that allow invites/ are deployed; until then
// "Email them a sign-in link" sends Firebase's own sign-in email instead.
export const MAIL_FUNCTION = true;

export const ENVIRONMENTS = Object.freeze({
  prod: { label: 'Live', hosts: ['custom.polecat.live'], root: 'envs/prod', firebase: FIREBASE },
  dev: { label: 'Dev', hosts: ['localhost', '127.0.0.1'], root: 'envs/dev', firebase: FIREBASE },
});

// Local Firebase emulators (firebase emulators:start, memories/firebase/): the real
// page, sign-in SDK, REST calls and security rules, with nothing in the cloud.
// localhost only, with ?emulator=1 (or ?emulator=off to stop); for the browser tests.
export const EMULATOR = Object.freeze({
  label: 'Emulator', hosts: [], root: 'envs/dev',
  firebase: Object.freeze({ apiKey: 'demo-key', authDomain: 'demo-memories.firebaseapp.com', projectId: 'demo-memories', appId: 'demo' }),
  emulator: Object.freeze({ auth: 'http://127.0.0.1:9099', firestore: 'http://127.0.0.1:8080' }),
});
export const EMULATOR_TAB_KEY = 'memories.emulator';

// Sign-in pages served from the album's own address (custom.polecat.live/__/auth/…),
// copied from Firebase at every deploy (.github/workflows/deploy.yml). Google and
// Microsoft come back to the same site the album is on, so sign-in works in Safari,
// on iPhones and in other browsers that keep each site's storage apart. The
// firebaseapp.com address (FIREBASE.authDomain) is still used everywhere else
// (localhost, the emulator). See memories/FIREBASE.md § Sign-in on the album's address.
export const SAME_SITE_AUTH_HOSTS = Object.freeze(['custom.polecat.live']);

/** The sign-in address a page on this host uses. Pure, so tests can hold it. */
export function authDomainFor(hostname = '', firebase = {}, hosts = SAME_SITE_AUTH_HOSTS) {
  return hosts.includes(hostname) ? hostname : firebase.authDomain;
}

export const ENV_KEY = 'memories.env';
export const DEMO_TAB_KEY = 'memories.demo';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

/** Is this Firebase config complete enough to start? */
export function configured(firebase = {}) {
  return ['apiKey', 'authDomain', 'projectId', 'appId'].every((key) => String(firebase[key] || '').trim());
}

/**
 * Pick the environment for a page. Pure, so tests can hold every branch.
 *   ?env=dev / ?env=prod   choose, and remember the choice on this device
 *   otherwise              the remembered choice, else the host's own environment
 *   ?demo=<role>           localhost only: an in-memory album with no Firebase (?demo=off ends it)
 * Returns { name, label, root, firebase, demo, ready }.
 */
export function pickEnvironment({ hostname = '', search = '', storage = null, tabStorage = null, envs = ENVIRONMENTS } = {}) {
  let params;
  try { params = new URLSearchParams(search); } catch { params = new URLSearchParams(); }
  // The demo stays on for this tab (sessionStorage) as you move between the album and admin.
  let demo = '';
  if (LOCAL_HOSTS.has(hostname)) {
    demo = params.get('demo') || '';
    try {
      if (demo === 'off') { tabStorage?.removeItem(DEMO_TAB_KEY); demo = ''; }
      else if (demo) tabStorage?.setItem(DEMO_TAB_KEY, demo);
      else demo = tabStorage?.getItem(DEMO_TAB_KEY) || '';
    } catch {}
  }
  if (LOCAL_HOSTS.has(hostname)) {
    let emu = params.get('emulator') || '';
    try {
      if (emu === 'off') { tabStorage?.removeItem(EMULATOR_TAB_KEY); emu = ''; }
      else if (emu) tabStorage?.setItem(EMULATOR_TAB_KEY, '1');
      else emu = tabStorage?.getItem(EMULATOR_TAB_KEY) || '';
    } catch {}
    if (emu && !demo) {
      return { name: 'emulator', label: EMULATOR.label, root: EMULATOR.root, firebase: EMULATOR.firebase, emulator: EMULATOR.emulator, demo: '', ready: true };
    }
  }
  let name = params.get('env');
  if (name && envs[name]) {
    try { storage?.setItem(ENV_KEY, name); } catch {}
  } else {
    name = '';
    try { name = storage?.getItem(ENV_KEY) || ''; } catch {}
    if (!envs[name]) name = Object.keys(envs).find((key) => envs[key].hosts.includes(hostname)) || 'dev';
  }
  const env = envs[name];
  const firebase = env.firebase?.authDomain ? { ...env.firebase, authDomain: authDomainFor(hostname, env.firebase) } : env.firebase;
  return { name, label: env.label, root: env.root, firebase, demo, ready: !!demo || configured(firebase) };
}
