// -----------------------------------------------------------------------
// gate.js — the album's front door, drawn by session.js.
//
//   const gate = openGate(mountEl, CONFIG);
//   await gate.signIn(handlers)     the ways in: Google, Microsoft, email
//   await gate.verify(handlers)     a password account confirms its email
//   await gate.request(opts)        signed in but not on an album's list: ask to see it
//   await gate.pick(albums)         more than one album: choose one
//   gate.notice({ lead, sub, ... }) a calm message (not set up, offline, admins only)
//   await gate.close()
//
// Every screen keeps the album's title and names at the top, so a relative
// always knows where they are. Styles: css/gate.css, skin tokens only.
// -----------------------------------------------------------------------

import { icon, registerIcons } from '../vendor/polecat-shell/icons.js';
import { slowMailHint } from './mail-hint.js';

registerIcons({
  'gate-photo': '<path d="M12 20s-7.5-4.6-9.2-9.4C1.6 7 3.9 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.3 0 5.6 3 4.4 6.6C19.5 15.4 12 20 12 20z"/>',
  'gate-mail': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
});

const GOOGLE_G = '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M21.6 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.4a4.62 4.62 0 0 1-2 3.03v2.5h3.24c1.9-1.75 2.96-4.33 2.96-7.34z"/><path d="M12 22c2.7 0 4.97-.9 6.63-2.43l-3.24-2.5c-.9.6-2.04.96-3.39.96-2.6 0-4.81-1.76-5.6-4.12H3.06v2.58A10 10 0 0 0 12 22z" opacity=".8"/><path d="M6.4 13.9a6 6 0 0 1 0-3.8V7.52H3.06a10 10 0 0 0 0 8.96L6.4 13.9z" opacity=".6"/><path d="M12 5.98c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.94 5.52L6.4 10.1C7.19 7.74 9.4 5.98 12 5.98z" opacity=".9"/></svg>';
const MICROSOFT_LOGO = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M3 3h8.5v8.5H3z"/><path d="M12.5 3H21v8.5h-8.5z" opacity=".8"/><path d="M3 12.5h8.5V21H3z" opacity=".8"/><path d="M12.5 12.5H21V21h-8.5z" opacity=".6"/></svg>';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const validEmail = (v) => EMAIL_RE.test(String(v || '').trim()) && String(v).trim().length <= 254;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const calm = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function openGate(mountEl, CONFIG) {
  const doc = mountEl.ownerDocument;
  const root = doc.createElement('section');
  root.className = 'gate';
  root.setAttribute('aria-labelledby', 'gate-title');
  const honorees = (CONFIG.honorees || []).filter((h) => h && h.name);
  root.innerHTML = `
    <div class="gate-card">
      <div class="gate-mark" aria-hidden="true">${icon('gate-photo', 30)}</div>
      <h1 class="gate-title" id="gate-title"></h1>
      ${honorees.length ? '<p class="gate-kicker">The moments we hold close</p><ul class="gate-names"></ul>' : ''}
      <div class="gate-rule" aria-hidden="true"><span></span></div>
      <div class="gate-body"></div>
    </div>`;
  root.querySelector('.gate-title').textContent = CONFIG.title || 'Family album';
  const list = root.querySelector('.gate-names');
  for (const h of honorees) {
    const li = doc.createElement('li');
    li.className = 'gate-name';
    li.textContent = h.name;
    if (h.years) { const y = doc.createElement('span'); y.className = 'gate-years'; y.textContent = h.years; li.append(y); }
    list.append(li);
  }
  const body = root.querySelector('.gate-body');
  mountEl.append(root);
  ensureStyles(doc);

  /** Shared wiring: busy state, a status line, and an attempt() that shows errors. */
  function screen(html, screenName) {
    body.innerHTML = html;
    root.dataset.screen = screenName;
    const msg = body.querySelector('.gate-msg');
    const say = (text, ok = false) => {
      if (!msg) return;
      msg.textContent = text || '';
      msg.classList.toggle('gate-msg-ok', !!ok);
    };
    let busy = false;
    const attempt = async (fn) => {
      if (busy) return undefined;
      busy = true;
      const buttons = [...body.querySelectorAll('button')];
      buttons.forEach((b) => { b.disabled = true; });
      body.setAttribute('aria-busy', 'true');
      say('');
      let result;
      try {
        result = await fn();
        if (typeof result === 'string') say(result, true);
      } catch (err) {
        say(err?.message || 'That did not work. Try again.');
      }
      busy = false;
      buttons.forEach((b) => { b.disabled = false; });
      body.removeAttribute('aria-busy');
      return result;
    };
    const q = (s) => body.querySelector(s);
    return { q, say, attempt };
  }

  return {
    root,
    /** Resolves once someone has signed in (true from a handler). */
    signIn(handlers, { error = '' } = {}) {
      const { q, say, attempt } = screen(`
        <p class="gate-lead">These albums are just for family.</p>
        <p class="gate-sub">Sign in so we know it's you. The first time, the person who shared the album lets you in.</p>
        <div class="gate-inapp" hidden>
          <p><b>This page is open inside another app.</b> Google and Microsoft sign-in often fail here.
            Open it in Safari or Chrome instead (tap <b>⋯</b> or the share button, then <b>Open in browser</b>), or use your email below.</p>
          <button type="button" class="gate-link" data-act="copy">Copy the album's link</button>
        </div>
        <div class="gate-ways">
          <button type="button" class="gate-btn gate-way" data-way="google">${GOOGLE_G}<span>Continue with Google</span></button>
          <button type="button" class="gate-btn gate-way" data-way="microsoft">${MICROSOFT_LOGO}<span>Continue with Microsoft</span></button>
          <button type="button" class="gate-link" data-act="email" aria-expanded="false" aria-controls="gate-email">No Google or Microsoft account? Use your email</button>
        </div>
        <form class="gate-form" id="gate-email" novalidate hidden data-mode="link">
          <label class="gate-label" for="gate-email-input">Your email</label>
          <input class="gate-input gate-field" id="gate-email-input" type="email" inputmode="email" autocomplete="email"
            autocapitalize="off" spellcheck="false" placeholder="you@example.com" required>
          <div class="gate-pw" hidden>
            <label class="gate-label" for="gate-password-input">Password</label>
            <input class="gate-input gate-field" id="gate-password-input" type="password" autocomplete="current-password" minlength="6">
          </div>
          <button class="gate-btn" type="submit"><span class="gate-btn-text">Email me a sign-in link</span></button>
          <p class="gate-links">
            <button type="button" class="gate-link" data-to="signin">Use a password instead</button>
            <button type="button" class="gate-link" data-to="create">New here? Make a password</button>
            <button type="button" class="gate-link" data-act="reset">Forgot your password?</button>
            <button type="button" class="gate-link" data-to="link">Email me a link instead</button>
          </p>
        </form>
        <p class="gate-msg" role="status" aria-live="polite"></p>`, 'signin');
      if (error) say(error);
      const form = q('#gate-email');
      const input = q('#gate-email-input');
      const pw = q('#gate-password-input');
      const WORDS = { link: 'Email me a sign-in link', signin: 'Sign in', create: 'Make my account' };
      let mode = 'link';
      const paint = () => {
        form.dataset.mode = mode;
        q('.gate-pw').hidden = mode === 'link';
        pw.autocomplete = mode === 'create' ? 'new-password' : 'current-password';
        q('.gate-btn-text').textContent = WORDS[mode];
        for (const link of form.querySelectorAll('.gate-link')) {
          const to = link.dataset.to; const act = link.dataset.act;
          link.hidden = !((to === 'signin' && mode !== 'signin') || (to === 'create' && mode === 'signin')
            || (act === 'reset' && mode === 'signin') || (to === 'link' && mode !== 'link'));
        }
      };
      paint();
      if (handlers.inApp) {
        // Inside another app's browser: say so, and open the email way, which works anywhere.
        q('.gate-inapp').hidden = false;
        form.hidden = false;
        q('[data-act="email"]').hidden = true;
        q('[data-act="email"]').setAttribute('aria-expanded', 'true');
        q('[data-act="copy"]').addEventListener('click', async () => {
          const href = doc.defaultView?.location?.href || '';
          try { await doc.defaultView.navigator.clipboard.writeText(href); say('Link copied. Paste it into Safari or Chrome.', true); }
          catch { say(`Copy this link into Safari or Chrome: ${href}`, true); }
        });
      }
      try { q('[data-way="google"]').focus({ preventScroll: true }); } catch {}
      return new Promise((resolve) => {
        const go = async (fn) => { if (await attempt(fn) === true) resolve(true); };
        q('[data-way="google"]').addEventListener('click', () => go(handlers.google));
        q('[data-way="microsoft"]').addEventListener('click', () => go(handlers.microsoft));
        q('[data-act="email"]').addEventListener('click', (e) => {
          form.hidden = false; e.currentTarget.hidden = true; e.currentTarget.setAttribute('aria-expanded', 'true');
          try { input.focus({ preventScroll: true }); } catch {}
        });
        for (const link of form.querySelectorAll('.gate-link')) {
          link.addEventListener('click', () => {
            if (link.dataset.to) { mode = link.dataset.to; say(''); paint(); return; }
            const email = input.value.trim();
            if (!validEmail(email)) { say('Type your email first, then tap Forgot your password.'); input.focus(); return; }
            void attempt(() => handlers.reset(email));
          });
        }
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const email = input.value.trim();
          if (!validEmail(email)) { say('That email does not look right.'); input.focus(); return; }
          if (mode === 'link') { void go(() => handlers.sendLink(email)); return; }
          if (pw.value.length < 6) { say('Use a password of at least 6 characters.'); pw.focus(); return; }
          void go(() => handlers.password(email, pw.value, mode === 'create'));
        });
      });
    },

    /** A password account that has not confirmed its email yet. Resolves when confirmed. */
    verify({ email, refresh, resend, signOut }) {
      const { q, say, attempt } = screen(`
        <div class="gate-mark gate-mark-sm" aria-hidden="true">${icon('gate-mail', 26)}</div>
        <p class="gate-lead">Check your email</p>
        <p class="gate-sub">We sent a note to <b class="gate-who"></b>. Tap the link in it to confirm it's you, then come back here.</p>
        <p class="gate-sub gate-hint"></p>
        <button class="gate-btn" type="button" data-act="done">I've confirmed my email</button>
        <p class="gate-links">
          <button type="button" class="gate-link" data-act="resend">Send it again</button>
          <button type="button" class="gate-link" data-act="out">Use a different account</button>
        </p>
        <p class="gate-msg" role="status" aria-live="polite"></p>`, 'verify');
      q('.gate-who').textContent = email;
      q('.gate-hint').textContent = slowMailHint(email);
      return new Promise((resolve) => {
        q('[data-act="done"]').addEventListener('click', async () => {
          const ok = await attempt(async () => {
            const person = await refresh();
            return person?.verified ? true : 'Not confirmed yet. Open the email and tap its link first.';
          });
          if (ok === true) resolve(true);
        });
        q('[data-act="resend"]').addEventListener('click', () => attempt(resend));
        q('[data-act="out"]').addEventListener('click', () => attempt(signOut));
        say('');
      });
    },

    /**
     * Signed in, but not on the album's list. Shows "Ask for access", or that the
     * request is waiting. Never resolves: an admin's yes takes effect on the next visit
     * (the "Check again" button reloads).
     */
    request({ person, pending, send, signOut, recheck, albumName = '' }) {
      const what = albumName ? `<b class="gate-album"></b>` : 'the album';
      const draw = (waiting) => {
        const { q, attempt } = screen(waiting ? `
          <p class="gate-lead">Your request is in</p>
          <p class="gate-sub">We let the people who look after ${what} know that <b class="gate-who"></b> would like to see it. Once one of them says yes, this page opens it.</p>
          <button class="gate-btn" type="button" data-act="recheck">Check again</button>
          <p class="gate-links"><button type="button" class="gate-link" data-act="out">Use a different account</button></p>
          <p class="gate-msg" role="status" aria-live="polite"></p>` : `
          <p class="gate-lead">You're signed in, but not on the list yet</p>
          <p class="gate-sub">You're signed in as <b class="gate-who"></b>. Ask to see ${what}, and the person who looks after it will let you in.</p>
          <form class="gate-form" novalidate>
            <label class="gate-label" for="gate-note">A note for them (optional)</label>
            <textarea class="gate-input gate-note" id="gate-note" rows="2" maxlength="500" placeholder="For example: It's Amber, Lee's niece"></textarea>
            <button class="gate-btn" type="submit">Ask for access</button>
          </form>
          <p class="gate-links"><button type="button" class="gate-link" data-act="out">Use a different account</button></p>
          <p class="gate-msg" role="status" aria-live="polite"></p>`, waiting ? 'pending' : 'request');
        q('.gate-who').textContent = person.email;
        if (q('.gate-album')) q('.gate-album').textContent = albumName;
        q('[data-act="out"]').addEventListener('click', () => attempt(signOut));
        q('[data-act="recheck"]')?.addEventListener('click', () => attempt(recheck));
        q('.gate-form')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          const note = q('.gate-note').value;
          const ok = await attempt(async () => { await send(note); return true; });
          if (ok === true) draw(true);
        });
      };
      draw(!!pending);
      return new Promise(() => {});
    },

    /** Several albums: resolves with the one chosen ({ name, slug, status, ... }). */
    pick(albums, { person, signOut } = {}) {
      return new Promise((resolve) => {
        const { q, attempt } = screen(`
          <p class="gate-lead">Your albums</p>
          <p class="gate-sub">Choose one to open. You're signed in as <b class="gate-who"></b>.</p>
          <ul class="gate-albums"></ul>
          <p class="gate-links"><button type="button" class="gate-link" data-act="out">Use a different account</button></p>
          <p class="gate-msg" role="status" aria-live="polite"></p>`, 'pick');
        q('.gate-who').textContent = person?.email || '';
        for (const album of albums) {
          const li = doc.createElement('li');
          const b = doc.createElement('button');
          b.type = 'button';
          b.className = 'gate-album-btn';
          b.dataset.slug = album.slug;
          b.innerHTML = '<span class="gate-album-name"></span><span class="gate-album-meta"></span>';
          b.querySelector('.gate-album-name').textContent = album.name;
          b.querySelector('.gate-album-meta').textContent = album.status === 'archived' ? 'Archived' : '';
          b.addEventListener('click', () => resolve(album));
          li.append(b);
          q('.gate-albums').append(li);
        }
        q('[data-act="out"]').addEventListener('click', () => attempt(signOut));
        try { q('.gate-album-btn')?.focus({ preventScroll: true }); } catch {}
      });
    },

    /** A calm message with optional buttons [{ label, run, quiet }]. */
    notice({ lead, sub = '', actions = [], name = 'notice' }) {
      const { q, attempt } = screen(`
        <p class="gate-lead"></p>
        <p class="gate-sub"></p>
        <div class="gate-actions"></div>
        <p class="gate-msg" role="status" aria-live="polite"></p>`, name);
      q('.gate-lead').textContent = lead;
      q('.gate-sub').textContent = sub;
      for (const a of actions) {
        const b = doc.createElement('button');
        b.type = 'button';
        b.className = a.quiet ? 'gate-link' : 'gate-btn';
        b.textContent = a.label;
        b.addEventListener('click', () => attempt(a.run));
        q('.gate-actions').append(b);
      }
    },

    /** Fade out and remove. */
    close() {
      root.classList.add('gate-leaving');
      return new Promise((resolve) => setTimeout(() => { root.remove(); resolve(); }, calm() ? 0 : 420));
    },
  };
}

function ensureStyles(doc) {
  const href = new URL('../css/gate.css', import.meta.url).href;
  if ([...doc.querySelectorAll('link[rel="stylesheet"]')].some((l) => l.href === href)) return;
  const link = doc.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  doc.head.append(link);
}
