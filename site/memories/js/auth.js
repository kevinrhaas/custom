// -----------------------------------------------------------------------
// auth.js — sign-in with Firebase Authentication, the same ways in as
// 4D Chicago (kevinrhaas/chicago js/sign-in.js): Google, Microsoft, and email.
// Email here is either a sign-in link (no password to remember) or an email and
// password, which must be confirmed from the inbox before the album opens, so
// nobody can claim an address they do not own.
//
//   const auth = await startAuth(firebaseConfig);
//   auth.person()            → the signed-in person, or null
//   await auth.google() / auth.microsoft()
//   await auth.sendLink(email) / auth.password(email, pw, create) / auth.reset(email)
//   await auth.invite(email, url)  a keeper emails someone else a sign-in link to url
//   await auth.signOut()
//
// The SDK files are vendored (vendor/firebase-13.3.0/) and loaded only here.
// -----------------------------------------------------------------------

import { slowMailHint } from './mail-hint.js';
const FIREBASE = new URL('../vendor/firebase-13.3.0/', import.meta.url).href;
export const LINK_EMAIL_KEY = 'memories.signin.email';
/** An invite link names who it was sent to, so it signs them in on any device. */
export const INVITE_PARAM = 'invited';

/** The link a keeper's invite email opens: the page, plus who it is for. */
export function inviteUrl(url, email) {
  const u = new URL(url);
  u.hash = '';
  u.searchParams.set(INVITE_PARAM, String(email || '').trim().toLowerCase());
  return u.href;
}

/** Who an emailed link was for: the invite's address, else the one this device asked with. */
export function linkEmail(href, stored = '') {
  let invited = '';
  try {
    const u = new URL(href);
    invited = u.searchParams.get(INVITE_PARAM) || '';
    // Firebase sends the link through its own page, with our address as continueUrl.
    if (!invited && u.searchParams.get('continueUrl')) invited = new URL(u.searchParams.get('continueUrl')).searchParams.get(INVITE_PARAM) || '';
  } catch {}
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invited) ? invited : stored;
}

const METHOD_OF_PROVIDER = { 'google.com': 'google', 'microsoft.com': 'microsoft', password: 'password', emailLink: 'link' };
export const METHOD_LABEL = Object.freeze({ google: 'Google', microsoft: 'Microsoft', password: 'email and password', link: 'an email link', email: 'email' });

/** How someone signed in, from the provider Firebase reports. */
export function methodOf(user, signInMethod = '') {
  if (!user) return 'none';
  if (signInMethod && METHOD_OF_PROVIDER[signInMethod]) return METHOD_OF_PROVIDER[signInMethod];
  const provider = user.providerData?.[0]?.providerId || '';
  return METHOD_OF_PROVIDER[provider] || provider || 'other';
}

/**
 * Has this person proven they own the address? Google and Microsoft vouch for it;
 * an email-link sign-in proves it; a password account must click its confirmation.
 * The security rules hold the same line (firestore.rules § trusted()).
 */
export function trustedEmail(user) {
  if (!user?.email) return false;
  if (user.emailVerified) return true;
  return (user.providerData || []).some((p) => p.providerId === 'google.com' || p.providerId === 'microsoft.com');
}

/** What the person reads for each Firebase error code. */
export const AUTH_ERRORS = {
  'auth/popup-closed-by-user': 'Sign-in was closed. Try again, or use another way.',
  'auth/cancelled-popup-request': 'Sign-in was closed. Try again, or use another way.',
  'auth/user-cancelled': 'Sign-in was cancelled. Try again, or use another way.',
  'auth/network-request-failed': 'No connection just now. Try again in a moment.',
  'auth/account-exists-with-different-credential': 'That email has signed in here another way. Use the same way as last time.',
  'auth/operation-not-allowed': 'That way of signing in is not switched on yet. Use another way.',
  'auth/unauthorized-domain': 'Sign-in is not set up for this address yet.',
  'auth/invalid-credential': 'That email and password do not match. Try again, or reset your password.',
  'auth/invalid-login-credentials': 'That email and password do not match. Try again, or reset your password.',
  'auth/wrong-password': 'That email and password do not match. Try again, or reset your password.',
  'auth/user-not-found': 'That email and password do not match. Try again, or create an account.',
  'auth/email-already-in-use': 'That email already has an account. Sign in instead.',
  'auth/weak-password': 'Use a password of at least 6 characters.',
  'auth/invalid-email': 'That email does not look right.',
  'auth/invalid-action-code': 'That sign-in link has already been used or is too old. Ask for a new one.',
  'auth/expired-action-code': 'That sign-in link is too old. Ask for a new one.',
  'auth/too-many-requests': 'Too many tries. Wait a minute, then try again.',
};
export const said = (err, fallback) => new Error(AUTH_ERRORS[err?.code] || fallback);

/**
 * Is this page open inside another app's built-in browser (Facebook, Instagram,
 * Messenger, TikTok, Snapchat, LINE, an Android app's web view…)? Google refuses
 * to sign anyone in there, and those views often drop the sign-in halfway. Pure, so
 * tests can hold it. iPhone apps that open Safari's own sheet (Kindle, Mail…) look
 * exactly like Safari and are not caught here; same-site sign-in covers them.
 */
export function inAppBrowser(ua = '') {
  const s = String(ua || '');
  if (/\bFBAN\/|\bFBAV\/|\bFB_IAB\b|FBIOS|Instagram|\bLine\/|Snapchat|musical_ly|BytedanceWebview|TikTok|Twitter|LinkedInApp|Pinterest|MicroMessenger|KAKAOTALK/i.test(s)) return true;
  // Android System WebView marks itself "; wv)".
  if (/Android/.test(s) && /;\s*wv\)/.test(s)) return true;
  // An iPhone/iPad web view inside an app has no "Safari/" token (Safari, Chrome,
  // Firefox and Edge for iOS all carry one).
  if (/iPhone|iPad|iPod/.test(s) && /AppleWebKit/.test(s) && !/Safari\//.test(s)) return true;
  return false;
}

const read = (s, k) => { try { return s?.getItem(k) || ''; } catch { return ''; } };
const write = (s, k, v) => { try { s?.setItem(k, v); } catch {} };
const forget = (s, k) => { try { s?.removeItem(k); } catch {} };
const timeout = (promise, ms, what) => Promise.race([promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error(`${what} timed out`)), ms))]);

export async function startAuth(cfg, {
  emulator = '',
  loc = globalThis.location,
  storage = (() => { try { return globalThis.localStorage; } catch { return null; } })(),
  history = globalThis.history,
} = {}) {
  const [appMod, authMod] = await timeout(Promise.all([
    import(`${FIREBASE}firebase-app.js`),
    import(`${FIREBASE}firebase-auth.js`),
  ]), 15000, 'Sign-in');
  const app = appMod.initializeApp({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId, appId: cfg.appId });
  const auth = authMod.getAuth(app);
  if (emulator) authMod.connectAuthEmulator(auth, emulator, { disableWarnings: true });
  let lastMethod = '';
  let linkError = null;

  // Back from a redirect sign-in (a blocked popup): settle it before reading the user,
  // and say so if it failed, rather than showing the sign-in page as if nothing happened.
  await timeout(authMod.getRedirectResult(auth).catch((err) => {
    console.warn('[memories] sign-in: redirect', err?.code || err);
    linkError = said(err, 'Sign-in did not finish on this browser. Try again, or use your email below.');
    return null;
  }), 8000, 'redirect').catch(() => null);
  await timeout(auth.authStateReady(), 8000, 'sign-in state');

  // Back from an emailed sign-in link: finish it, then tidy the address bar.
  if (authMod.isSignInWithEmailLink(auth, loc.href)) {
    const stored = read(storage, LINK_EMAIL_KEY);
    const email = linkEmail(loc.href, stored);
    if (email) {
      try {
        await authMod.signInWithEmailLink(auth, email, loc.href);
        lastMethod = 'link';
        if (email === stored) forget(storage, LINK_EMAIL_KEY);
      } catch (err) {
        // An old invite still opens the album: they sign in the usual way.
        linkError = email !== stored && /action-code/.test(err?.code || '')
          ? new Error(`That email's sign-in link has expired. Sign in below with ${email}, and the album opens.`)
          : said(err, 'That sign-in link did not work. Ask for a new one.');
      }
    } else {
      linkError = new Error('Open the sign-in link on the same phone or computer you asked for it on, or ask for a new one here.');
    }
    try {
      const clean = new URL(loc.href);
      for (const k of ['apiKey', 'oobCode', 'mode', 'continueUrl', 'lang', 'tenantId', INVITE_PARAM]) clean.searchParams.delete(k);
      history?.replaceState?.(null, '', clean.href);
    } catch {}
  }

  const popup = async (provider, who) => {
    try {
      await authMod.signInWithPopup(auth, provider);
      return true;
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await authMod.signInWithRedirect(auth, provider);
        return false; // the page leaves for the provider and comes back signed in
      }
      console.warn(`[memories] sign-in: ${who}`, code);
      throw said(err, `${who} sign-in did not work here. Try another way.`);
    }
  };
  const continueUrl = () => { const u = new URL(loc.href); u.hash = ''; return u.href; };

  return {
    linkError,
    inApp: inAppBrowser(globalThis.navigator?.userAgent || ''),
    /** The signed-in person, or null. */
    person() {
      const user = auth.currentUser;
      if (!user) return null;
      const email = user.email || user.providerData?.find((p) => p.email)?.email || '';
      return {
        uid: user.uid,
        email,
        name: user.displayName || user.providerData?.find((p) => p.displayName)?.displayName || '',
        method: methodOf(user, lastMethod),
        verified: trustedEmail(user),
        getToken: (force = false) => user.getIdToken(force),
      };
    },
    async google() {
      const provider = new authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      return popup(provider, 'Google');
    },
    async microsoft() {
      const provider = new authMod.OAuthProvider('microsoft.com');
      provider.setCustomParameters({ prompt: 'select_account' });
      return popup(provider, 'Microsoft');
    },
    async sendLink(email) {
      try {
        await authMod.sendSignInLinkToEmail(auth, email, { url: continueUrl(), handleCodeInApp: true });
        write(storage, LINK_EMAIL_KEY, email);
        return `We sent a sign-in link to ${email}. Open it on this device to come in. ${slowMailHint(email)}`;
      } catch (err) {
        throw said(err, 'The sign-in link could not be sent. Try again, or use another way.');
      }
    },
    /**
     * Email someone else a sign-in link that opens url (an album, or the Keeper's
     * page). Firebase sends it from the album's own address. It does not touch
     * this device's own pending sign-in.
     */
    async invite(email, url) {
      try {
        await authMod.sendSignInLinkToEmail(auth, email, { url: inviteUrl(url, email), handleCodeInApp: true });
        return true;
      } catch (err) {
        throw said(err, 'The email could not be sent. Try again, or send them the link yourself.');
      }
    },
    async password(email, password, create) {
      try {
        if (create) {
          const cred = await authMod.createUserWithEmailAndPassword(auth, email, password);
          // A failure here shows on the next screen, where "Send it again" retries it.
          await authMod.sendEmailVerification(cred.user, { url: continueUrl() }).catch((err) => { console.warn('verification email', err?.code || err); });
        } else {
          await authMod.signInWithEmailAndPassword(auth, email, password);
        }
        lastMethod = 'password';
        return true;
      } catch (err) {
        throw said(err, 'That did not work. Try again, or use another way.');
      }
    },
    async reset(email) {
      try { await authMod.sendPasswordResetEmail(auth, email); } catch (err) {
        if (err?.code === 'auth/invalid-email' || err?.code === 'auth/too-many-requests') throw said(err, '');
        // Anything else reads like success, so the page never says who has an account.
      }
      return 'If that email has an account, a reset link is on its way.';
    },
    /** Send the confirmation email again (password accounts). */
    async resendVerification() {
      if (!auth.currentUser) return '';
      try { await authMod.sendEmailVerification(auth.currentUser, { url: continueUrl() }); }
      catch (err) { throw said(err, 'The email could not be sent. Try again in a minute.'); }
      return `Sent. ${slowMailHint(auth.currentUser.email || '')}`;
    },
    /** Re-read the account after the person confirmed their email elsewhere. */
    async refresh() {
      if (!auth.currentUser) return null;
      await authMod.reload(auth.currentUser);
      await auth.currentUser.getIdToken(true);
      return this.person();
    },
    async signOut() {
      try { await authMod.signOut(auth); } catch (err) { console.warn('[memories] sign-out', err); }
    },
  };
}
