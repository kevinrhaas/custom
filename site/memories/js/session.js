// -----------------------------------------------------------------------
// session.js — who is here, and what they may see. Runs once per page, from
// config.js, before the album or the admin page draws anything:
//
//   1. pick the environment (firebase-config.js: prod, or dev; one Firebase project)
//   2. sign in (gate.js): Google, Microsoft, an email link, or email + password
//   3. look the person up in members/<email>: a member opens the album, an
//      admin also gets the admin page; anyone else can ask for access, and the
//      request waits for an admin on the admin page (and in their email)
//   4. read the album's settings and approved tags from Firestore
//
// Resolves { env, person, member, isAdmin, store, settings, approved, signOut }.
// It never resolves for someone who may not come in: the gate stays up.
// -----------------------------------------------------------------------

import { pickEnvironment } from './firebase-config.js';
import { createFirestore } from './firestore.js';
import { createStore, notifyAdmins, requestEmail } from './store.js';
import { openGate } from './gate.js';

const never = () => new Promise(() => {});
const local = () => { try { return globalThis.localStorage; } catch { return null; } };
const session = () => { try { return globalThis.sessionStorage; } catch { return null; } };

export async function startSession({ page = 'album', defaults, mount, loc = globalThis.location } = {}) {
  const env = pickEnvironment({ hostname: loc.hostname, search: loc.search, storage: local(), tabStorage: session() });
  const gateHost = mount || document.getElementById('gate-root') || document.getElementById('main') || document.body;
  const gate = openGate(gateHost, defaults);
  const adminUrl = new URL(page === 'admin' ? './' : 'admin/', loc.href).href.split('#')[0].split('?')[0];

  if (!env.ready) {
    gate.notice({ name: 'setup', lead: 'The album is almost ready',
      sub: 'Sign-in is being set up. Please check back soon.' });
    return never();
  }

  let auth;
  let db;
  try {
    if (env.demo) {
      ({ auth, db } = await demoBackend(env.demo, defaults, loc));
    } else {
      const { startAuth } = await import('./auth.js');
      auth = await startAuth(env.firebase, { loc });
      db = null;
    }
  } catch (err) {
    console.warn('[memories] sign-in did not start', err);
    gate.notice({ name: 'offline', lead: "The album couldn't open just now",
      sub: 'Check your internet connection, then try again.',
      actions: [{ label: 'Try again', run: () => loc.reload() }] });
    return never();
  }

  const signOut = async () => { await auth.signOut(); loc.reload(); return true; };

  // ---- 2. sign in -------------------------------------------------------------
  let person = auth.person();
  if (!person) {
    await gate.signIn(auth, { error: auth.linkError?.message || '' });
    person = auth.person();
  }
  if (person && !person.verified) {
    await gate.verify({ email: person.email, refresh: () => auth.refresh(), resend: () => auth.resendVerification(), signOut });
    person = auth.person();
  }
  if (!person?.email) {
    gate.notice({ name: 'noemail', lead: "We couldn't see your email",
      sub: 'That account did not share an email address. Try another way to sign in.',
      actions: [{ label: 'Sign in another way', run: signOut }] });
    return never();
  }

  const store = createStore(db || createFirestore({ projectId: env.firebase.projectId, prefix: env.root, getToken: () => person.getToken() }));

  // ---- 3. on the list? -----------------------------------------------------------
  let member;
  try {
    member = await store.readMember(person.email);
  } catch (err) {
    console.warn('[memories] member lookup failed', err);
    gate.notice({ name: 'offline', lead: "The album couldn't open just now",
      sub: err?.denied ? 'The album is still being set up. Please check back soon.' : 'Check your internet connection, then try again.',
      actions: [{ label: 'Try again', run: () => loc.reload() }, { label: 'Sign out', run: signOut, quiet: true }] });
    return never();
  }
  if (!member) {
    const pending = await store.readRequest(person.uid).catch(() => null);
    gate.request({
      person,
      pending,
      signOut,
      recheck: () => { loc.reload(); return 'Checking…'; },
      send: async (note) => {
        const request = await store.sendRequest({ uid: person.uid, email: person.email, name: person.name, method: person.method, note });
        if (!env.demo) {
          // Best effort: the request is saved whether or not the email goes.
          void store.readNotify()
            .then((emails) => notifyAdmins(emails, requestEmail({ request, albumTitle: defaults.title, adminUrl })))
            .catch((err) => console.warn('[memories] admins not emailed', err));
        }
      },
    });
    return never();
  }
  const isAdmin = member.role === 'admin';
  if (page === 'admin' && !isAdmin) {
    gate.notice({ name: 'admins', lead: "This page is for the album's admins",
      sub: `You're signed in as ${person.email}. You can see everything in the album itself.`,
      actions: [{ label: 'Open the album', run: () => { loc.href = new URL('../', loc.href).href; return true; } },
        { label: 'Use a different account', run: signOut, quiet: true }] });
    return never();
  }

  // ---- 4. the album's settings and approved tags --------------------------------------
  const [settings, approved] = await Promise.all([
    store.readSettings().catch((err) => { console.warn('[memories] settings unreadable', err); return null; }),
    store.readApproved().catch((err) => { console.warn('[memories] approved tags unreadable', err); return null; }),
  ]);
  await gate.close();
  return { env, person, member, isAdmin, store, settings, approved, signOut, demo: !!env.demo };
}

// ---- the local demo (?demo=admin|member|guest|signin, localhost only) ----------------
async function demoBackend(role, defaults, loc) {
  const { createDemoDb, demoSeed, DEMO_PEOPLE } = await import('./demo-db.js');
  const { settingsFromConfig } = await import('./settings.js');
  const store = session();
  const db = createDemoDb({ storage: store, seed: demoSeed({ version: 1, revision: 'demo', settings: settingsFromConfig(sampleDefaults(defaults)) }) });
  // Who is signed in to the demo. A new ?demo= value starts over as that person;
  // signing out (or ?demo=signin) shows the sign-in panel, and any way in there
  // becomes a guest who is not on the list yet.
  const ROLE_KEY = 'memories.demo.who';
  const PARAM_KEY = 'memories.demo.param';
  const read = (k) => { try { return store?.getItem(k) || ''; } catch { return ''; } };
  const write = (k, v) => { try { store?.setItem(k, v); } catch {} };
  let who = read(ROLE_KEY);
  if (read(PARAM_KEY) !== role) { who = role === 'signin' ? 'out' : role; write(ROLE_KEY, who); write(PARAM_KEY, role); }
  const person = () => {
    const p = DEMO_PEOPLE[who];
    return p ? { ...p, verified: true, getToken: async () => 'demo' } : null;
  };
  const become = (w) => { who = w; write(ROLE_KEY, w); return true; };
  return {
    db,
    auth: {
      linkError: null,
      person,
      google: async () => become('guest'),
      microsoft: async () => become('guest'),
      sendLink: async () => become('guest'),
      password: async () => become('guest'),
      reset: async () => 'If that email has an account, a reset link is on its way.',
      resendVerification: async () => '',
      refresh: async () => person(),
      signOut: async () => { become('out'); },
    },
  };
}

/** The demo always shows the public sample photos, never the family's Drive folder. */
function sampleDefaults(defaults) {
  return { ...defaults, source: 'manifest', sample: true, drive: { apiKey: '', folderId: '' } };
}
