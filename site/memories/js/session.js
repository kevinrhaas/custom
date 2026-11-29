// -----------------------------------------------------------------------
// session.js — who is here, and what they may see. Runs once per page, from
// config.js, before an album or the Keeper's page draws anything:
//
//   1. pick the environment (firebase-config.js: prod, or dev; one Firebase project)
//   2. sign in (gate.js): Google, Microsoft, an email link, or email + password
//   3. look the person up in members/<email>: the owner or an admin (or neither)
//   4. album page: open the album named in the link (?a=<link name>), or the one
//      they were last in, or let them pick from theirs. Someone who is not on that
//      album's list can ask to see it; the request waits on the Keeper's page.
//      Keeper's page: only the owner and admins.
//   5. read that album's settings and approved tags
//
// Resolves { env, person, me, role, isOwner, isAdmin, store, album, albumStore,
// canManage, settings, approved, signOut, invite }. It never resolves for someone who may
// not come in: the gate stays up.
// -----------------------------------------------------------------------

import { pickEnvironment } from './firebase-config.js';
import { inAppBrowser } from './auth.js';
import { createFirestore } from './firestore.js';
import { createStore } from './store.js';
import { MAIL_FUNCTION } from './firebase-config.js';
import { openGate } from './gate.js';

const never = () => new Promise(() => {});
const local = () => { try { return globalThis.localStorage; } catch { return null; } };
const session = () => { try { return globalThis.sessionStorage; } catch { return null; } };

export async function startSession({ page = 'album', defaults, albumDefaults = defaults, mount, loc = globalThis.location } = {}) {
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
      ({ auth, db } = await demoBackend(env.demo, albumDefaults, loc));
    } else {
      const { startAuth } = await import('./auth.js');
      auth = await startAuth(env.firebase, { loc, emulator: env.emulator?.auth || '' });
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
  // A keeper emails someone a sign-in link to an album ({ albumId }) or the Keeper's
  // page (albumId ''): through the album's mail function, worded as an invitation,
  // or (before that is deployed) Firebase's own sign-in email to url.
  let store;
  const invite = ({ email, albumId = '', url }) => (MAIL_FUNCTION && !env.demo
    ? store.sendInvite({ email, albumId, by: person.email })
    : auth.invite(email, url));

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

  store = createStore(db || createFirestore({ projectId: env.firebase.projectId, prefix: env.root, getToken: () => person.getToken(), ...(env.emulator ? { origin: env.emulator.firestore } : {}) }));

  // ---- 3. the owner, an admin, or neither ----------------------------------------
  let me;
  try {
    me = await store.readMember(person.email);
  } catch (err) {
    console.warn('[memories] lookup failed', err);
    gate.notice({ name: 'offline', lead: "The album couldn't open just now",
      sub: err?.denied ? 'The album is still being set up. Please check back soon.' : 'Check your internet connection, then try again.',
      actions: [{ label: 'Try again', run: () => loc.reload() }, { label: 'Sign out', run: signOut, quiet: true }] });
    return never();
  }
  const role = me?.role === 'owner' || me?.role === 'admin' ? me.role : '';
  const isOwner = role === 'owner';
  const isAdmin = !!role;
  const base = { env, person, me, role, isOwner, isAdmin, store, signOut, invite, demo: !!env.demo };

  if (page === 'admin') {
    if (!isAdmin) {
      gate.notice({ name: 'admins', lead: "The Keeper's page is for the album's keepers",
        sub: `You're signed in as ${person.email}. You can see your albums from the album page.`,
        actions: [{ label: 'Open my albums', run: () => { loc.href = new URL('../', loc.href).href; return true; } },
          { label: 'Use a different account', run: signOut, quiet: true }] });
      return never();
    }
    await gate.close();
    return { ...base, album: null, albumStore: null, canManage: false, settings: null, approved: null };
  }

  // ---- 4. which album ------------------------------------------------------------------
  const params = new URLSearchParams(loc.search);
  const lastKey = `memories.album.${env.name}`;
  const picking = params.has('pick');
  if (picking) {
    params.delete('pick');
    try { globalThis.history?.replaceState(null, '', `${loc.pathname}${params.size ? `?${params}` : ''}${loc.hash}`); } catch {}
  }
  const asked = picking ? '' : params.get('a') || '';
  let slug = asked || (picking ? '' : readLocal(lastKey));
  const canManageAlbum = (a) => isOwner || (isAdmin && (a.createdBy === person.email.toLowerCase() || (a.keepers || []).includes(person.email.toLowerCase())));
  const openList = async () => {
    let albums = [];
    try { albums = await store.listAlbums({ role, email: person.email }); } catch (err) { console.warn('[memories] albums unreadable', err); }
    albums = albums.filter((a) => a.status === 'active' || canManageAlbum(a));
    if (albums.length === 1) return albums[0];
    if (albums.length > 1) return gate.pick(albums, { person, signOut });
    gate.notice(isAdmin
      ? { name: 'none', lead: 'No albums yet', sub: "Make your first album on the Keeper's page.",
        actions: [{ label: "Open the Keeper's page", run: () => { loc.href = adminUrl; return true; } }, { label: 'Sign out', run: signOut, quiet: true }] }
      : { name: 'none', lead: 'No albums are shared with you yet',
        sub: `You're signed in as ${person.email}. Ask the person who looks after the album to send you its link, or to add this email.`,
        actions: [{ label: 'Use a different account', run: signOut, quiet: true }] });
    return never();
  };

  let album = null;
  let link = null;
  if (slug) {
    link = await store.readSlug(slug).catch(() => null);
    if (!link) {
      forgetLocal(lastKey);
      if (asked) {
        gate.notice({ name: 'missing', lead: "We couldn't find that album",
          sub: 'The link may have changed. Ask the person who shared it for a new one.',
          actions: [{ label: 'See my albums', run: () => { loc.href = loc.pathname; return true; } }, { label: 'Sign out', run: signOut, quiet: true }] });
        return never();
      }
      slug = '';
    }
  }
  if (link) {
    album = await store.getAlbum(link.albumId).catch(() => null);
    // Not on its list (the rules refuse the read anyway; the demo has no rules).
    if (album && !canManageAlbum(album) && !album.viewers.includes(person.email.toLowerCase()) && !(isAdmin && album.sample && album.status === 'active')) album = null;
    if (!album) {
      const albumStore = store.album(link.albumId);
      const pending = await albumStore.readRequest(person.uid).catch(() => null);
      gate.request({
        person,
        pending,
        signOut,
        albumName: link.name,
        recheck: () => { loc.reload(); return 'Checking…'; },
        send: async (note) => {
          // The album's mail function emails its keepers (memories/firebase/functions).
          await albumStore.sendRequest({ uid: person.uid, email: person.email, name: person.name, method: person.method, note });
        },
      });
      return never();
    }
  } else {
    album = await openList();
  }
  const canManage = canManageAlbum(album);
  if (album.status === 'archived' && !canManage) {
    gate.notice({ name: 'archived', lead: `${album.name} has been put away`,
      sub: 'The person who looks after it archived it for now. Ask them if you would like to see it again.',
      actions: [{ label: 'See my albums', run: () => { forgetLocal(lastKey); loc.href = loc.pathname; return true; } }, { label: 'Sign out', run: signOut, quiet: true }] });
    return never();
  }
  writeLocal(lastKey, album.slug);
  if (params.get('a') !== album.slug) {
    params.set('a', album.slug);
    try { globalThis.history?.replaceState(null, '', `${loc.pathname}?${params}${loc.hash}`); } catch {}
  }

  // ---- 5. the album's settings and approved tags --------------------------------------
  const albumStore = store.album(album.id);
  const [settings, approved] = await Promise.all([
    albumStore.readSettings().catch((err) => { console.warn('[memories] settings unreadable', err); return null; }),
    albumStore.readApproved().catch((err) => { console.warn('[memories] approved tags unreadable', err); return null; }),
  ]);
  await gate.close();
  return { ...base, album, albumStore, canManage, settings, approved };
}

const readLocal = (k) => { try { return local()?.getItem(k) || ''; } catch { return ''; } };
const writeLocal = (k, v) => { try { local()?.setItem(k, v); } catch {} };
const forgetLocal = (k) => { try { local()?.removeItem(k); } catch {} };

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
  if (read(PARAM_KEY) !== role) { who = role === 'signin' ? 'out' : (role === 'member' ? 'viewer' : role); write(ROLE_KEY, who); write(PARAM_KEY, role); }
  const person = () => {
    const p = DEMO_PEOPLE[who];
    return p ? { ...p, verified: true, getToken: async () => 'demo' } : null;
  };
  const become = (w) => { who = w; write(ROLE_KEY, w); return true; };
  return {
    db,
    auth: {
      linkError: null,
      inApp: inAppBrowser(globalThis.navigator?.userAgent || ''),
      person,
      google: async () => become('guest'),
      microsoft: async () => become('guest'),
      sendLink: async () => become('guest'),
      password: async () => become('guest'),
      reset: async () => 'If that email has an account, a reset link is on its way.',
      // The demo sends no email; it notes who would have had one, for the tests.
      invite: async (email, url) => {
        let sent = [];
        try { sent = JSON.parse(read('memories.demo.invites') || '[]'); } catch {}
        write('memories.demo.invites', JSON.stringify([...sent, { email, url }]));
        return true;
      },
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
