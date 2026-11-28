// -----------------------------------------------------------------------
// admin.js — the admin page (/memories/admin/). config.js has already signed
// the person in and checked they are an admin (js/session.js); everyone else
// sees the sign-in page or a "this page is for the album's admins" note.
//
//   •  Asking to come in: people who signed in and asked; let them in or decline.
//   1. Who can see the album: add someone by email (member or admin), change a
//      role, remove someone, and choose to be emailed about new requests.
//   2. Album settings, saved to Firestore for everyone (settings.js).
//   3. Tag photos, saved to Firestore for everyone (tagging.js).
// -----------------------------------------------------------------------

import { CONFIG, SETTINGS_STATE, SESSION } from '../js/config.js';
import { validEmail, memberId } from '../js/store.js';
import { icon, registerIcons } from '../vendor/polecat-shell/icons.js';
import qrcode from '../vendor/qrcode/qrcode.mjs';

registerIcons({
  share: '<path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5"/><path d="M5 11.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
});

const ALBUM_ROOT = new URL('../', location.href).href.split('?')[0].split('#')[0];
const { store, person } = SESSION;
let KEEPER = CONFIG.keeper || 'the family';

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

// ---- chrome --------------------------------------------------------------

if (CONFIG.defaultSkin) {
  const prefsKey = 'memories.prefs';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(prefsKey) || '{}') || {}; } catch {}
  // A newly saved album look applies once; later Text & look choices stay the visitor's.
  const newLook = SETTINGS_STATE.source === 'firebase' && saved.settingsRevision !== SETTINGS_STATE.document.revision;
  if (newLook || !saved.skin) document.documentElement.dataset.skin = CONFIG.defaultSkin;
  if (newLook) {
    try { localStorage.setItem(prefsKey, JSON.stringify({ ...saved, skin: CONFIG.defaultSkin, settingsRevision: SETTINGS_STATE.document.revision })); } catch {}
  }
}
paintIcons(document);
$('#albumName').textContent = CONFIG.title || 'Family album';
document.title = `Care for the album · ${CONFIG.title || 'Family album'}`;
$$('.helperName').forEach((el) => { el.textContent = CONFIG.helper || 'Kevin'; });
$('#whoami').hidden = false;
$('#whoEmail').textContent = person.email;
if (SESSION.env && SESSION.env.name !== 'prod') $('#whoEnv').textContent = ` · ${SESSION.env.label} album`;
$('#signOut').addEventListener('click', async (e) => { e.currentTarget.disabled = true; await SESSION.signOut(); });
$('#main').hidden = false;

function paintIcons(root) {
  $$('[data-icon]', root).forEach((el) => {
    if (!el.firstChild) el.innerHTML = icon(el.dataset.icon, 22);
  });
}

let toastTimer = 0;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

async function copyText(text, el) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Older browsers / insecure contexts: copy from a selected field.
    const ta = el || Object.assign(document.createElement('textarea'), { value: text });
    if (!el) { ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); }
    ta.select();
    try { document.execCommand('copy'); } catch {}
    if (!el) ta.remove();
  }
  toast('Copied. You can paste it into a message now.');
}

const fmtDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(+d) ? '' : d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
};
const possessive = (name) => (/s$/i.test(name) ? `${name}'` : `${name}'s`);
const firstName = (s) => String(s || '').trim().split(/\s+/)[0] || '';
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const friendly = (err, fallback) => (err?.denied
  ? 'Firebase said no. Check that you are still an admin, then reload this page.'
  : err?.message && !/fetch|network/i.test(err.message) ? err.message : fallback);

// ---- requests ------------------------------------------------------------------

async function renderRequests() {
  let list = [];
  try { list = await store.listRequests(); } catch (err) { console.warn('[memories] requests', err); }
  $('#requestsCard').hidden = list.length === 0;
  $('#requestsTitle').textContent = list.length ? `Asking to come in (${list.length})` : 'Asking to come in';
  $('#requests').replaceChildren(...list.map((req) => {
    const li = document.createElement('li');
    li.className = 'adm-item';
    li.innerHTML = `
      <div class="adm-item-main">
        <p class="adm-item-name"></p>
        <p class="adm-item-email"></p>
        <p class="adm-item-meta"></p>
        ${req.note ? '<p class="adm-item-note"></p>' : ''}
      </div>
      <div class="adm-item-actions">
        <button class="adm-btn adm-primary adm-small-btn" type="button" data-do="yes">${icon('check', 20)}<span>Let them in</span></button>
        <button class="adm-btn adm-small-btn adm-quiet" type="button" data-do="no">${icon('close', 20)}<span>Decline</span></button>
      </div>`;
    $('.adm-item-name', li).textContent = req.name || req.email;
    $('.adm-item-email', li).textContent = req.email;
    $('.adm-item-meta', li).textContent = [req.method ? `Signed in with ${req.method[0].toUpperCase()}${req.method.slice(1)}` : '', req.at ? `asked ${fmtDate(req.at)}` : ''].filter(Boolean).join(', ');
    if (req.note) $('.adm-item-note', li).textContent = `“${req.note}”`;
    li.addEventListener('click', async (e) => {
      const what = e.target.closest('[data-do]')?.dataset.do;
      if (!what) return;
      const buttons = $$('button', li);
      buttons.forEach((b) => { b.disabled = true; });
      try {
        if (what === 'yes') {
          await store.approveRequest(req, { addedBy: person.email });
          toast(`${req.name || req.email} can open the album now.`);
        } else {
          if (!confirm(`Decline ${req.name || req.email}? They can ask again later.`)) { buttons.forEach((b) => { b.disabled = false; }); return; }
          await store.declineRequest(req.uid);
          toast('Declined.');
        }
        await Promise.all([renderRequests(), renderPeople()]);
      } catch (err) {
        buttons.forEach((b) => { b.disabled = false; });
        toast(friendly(err, 'That did not save. Check the connection and try again.'), 4500);
      }
    });
    return li;
  }));
}

// ---- people ----------------------------------------------------------------------

async function renderPeople() {
  let list;
  try {
    list = await store.listMembers();
  } catch (err) {
    $('#peopleStatus').textContent = friendly(err, 'The list could not be loaded. Check the connection, then reload this page.');
    return;
  }
  const admins = list.filter((m) => m.role === 'admin').length;
  $('#peopleCount').textContent = `${plural(list.length, 'person', 'people')} can see the album`;
  $('#peopleStatus').textContent = '';
  $('#people').replaceChildren(...list.map((m) => {
    const me = m.email === memberId(person.email);
    const li = document.createElement('li');
    li.className = 'adm-item';
    li.dataset.email = m.email;
    li.innerHTML = `
      <div class="adm-item-main">
        <p class="adm-item-name"><span></span>${m.role === 'admin' ? '<span class="adm-role">Admin</span>' : ''}</p>
        <p class="adm-item-email"></p>
        <p class="adm-item-meta"></p>
        ${m.role === 'admin' && me ? `<label class="adm-check"><input type="checkbox" data-do="notify"${m.notify ? ' checked' : ''}><span>Email me when someone asks to come in</span></label>` : ''}
      </div>
      <div class="adm-item-actions">
        ${me ? '' : `<button class="adm-btn adm-small-btn" type="button" data-do="role">${icon('users', 20)}<span>${m.role === 'admin' ? 'Make a member' : 'Make an admin'}</span></button>
        <button class="adm-btn adm-small-btn adm-quiet" type="button" data-do="remove">${icon('trash', 20)}<span>Remove</span></button>`}
      </div>`;
    $('.adm-item-name span', li).textContent = (m.name || m.email) + (me ? ' (you)' : '');
    $('.adm-item-email', li).textContent = m.email;
    $('.adm-item-meta', li).textContent = m.addedAt ? `Added ${fmtDate(m.addedAt)}${m.addedBy ? ` by ${m.addedBy}` : ''}` : '';
    li.addEventListener('change', async (e) => {
      if (e.target.dataset.do !== 'notify') return;
      try {
        await store.saveMember({ ...m, notify: e.target.checked, addedBy: m.addedBy });
        toast(e.target.checked ? "We'll email you when someone asks." : "We won't email you about requests.");
      } catch (err) {
        e.target.checked = !e.target.checked;
        toast(friendly(err, 'That did not save. Try again.'), 4500);
      }
    });
    li.addEventListener('click', async (e) => {
      const what = e.target.closest('button[data-do]')?.dataset.do;
      if (!what) return;
      const who = m.name || m.email;
      try {
        if (what === 'role') {
          const role = m.role === 'admin' ? 'member' : 'admin';
          if (role === 'member' && admins <= 1) { toast('The album needs at least one admin.'); return; }
          await store.saveMember({ ...m, role, notify: role === 'admin' ? m.notify : false });
          toast(role === 'admin' ? `${who} is an admin now.` : `${who} can see the album, but not this page.`);
        } else if (what === 'remove') {
          if (!confirm(`Remove ${who}? They won't be able to open the album until someone adds them again.`)) return;
          await store.removeMember(m.email);
          toast(`${who} was removed.`);
        }
        await renderPeople();
      } catch (err) {
        toast(friendly(err, 'That did not save. Check the connection and try again.'), 4500);
      }
    });
    return li;
  }));
}

let current = null;

$('#addForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#addError');
  err.textContent = '';
  const email = $('#addEmail').value.trim();
  const name = $('#addName').value.trim().replace(/\s+/g, ' ').slice(0, 120);
  const role = $('input[name="role"]:checked')?.value || 'member';
  if (!validEmail(email)) { err.textContent = 'Type their whole email, like amber@example.com.'; $('#addEmail').focus(); return; }
  const button = $('button[type="submit"]', e.currentTarget);
  button.disabled = true;
  try {
    const existing = await store.readMember(email);
    if (existing && !confirm(`${existing.name || existing.email} is already on the list. Update them?`)) return;
    current = await store.saveMember({ email, name: name || existing?.name || '', role, notify: role === 'admin', addedBy: existing?.addedBy || person.email, addedAt: existing?.addedAt });
    // Someone who already asked does not need to wait any longer.
    const waiting = (await store.listRequests().catch(() => [])).find((r) => r.email === current.email);
    if (waiting) await store.declineRequest(waiting.uid).catch(() => {});
    $('#addEmail').value = ''; $('#addName').value = '';
    showResult(current);
    await Promise.all([renderPeople(), renderRequests()]);
  } catch (error) {
    err.textContent = friendly(error, 'That did not save. Check the connection and try again.');
  } finally {
    button.disabled = false;
  }
});

function firstNames() {
  const names = (CONFIG.honorees || []).map((h) => firstName(h.name)).filter(Boolean);
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** The note to send someone who was just added. */
export function messages(rec, link = ALBUM_ROOT) {
  const hi = rec.name ? `Hi ${firstName(rec.name)}` : 'Hi';
  const who = firstNames();
  const about = who ? ` (all the photos of ${who})` : '';
  const how = `Open it and sign in with Google, Microsoft, or your email, ${rec.email}.`;
  const sms = `${hi}, you're invited to the family album${about}. ${how} ${link}`;
  const subject = `You're invited to ${CONFIG.title || 'the family album'}`;
  const body = [
    `${hi}, you're invited to the family album${about}.`,
    '',
    link,
    '',
    `${how} If you choose email, we'll send you a link to tap, so there's no password to remember. It remembers your phone or computer, so next time it opens straight away.`,
    '',
    'You can look through the photos, read the stories and save copies of any you like.',
    '',
    'With love,',
    KEEPER,
  ].join('\n');
  return { sms, subject, body };
}

function showResult(rec) {
  const box = $('#result');
  box.hidden = false;
  const who = rec.name || rec.email;
  $('#resultTitle').textContent = `${who} is on the list`;
  $('#resultWhen').textContent = `Send them the album's address. They sign in with ${rec.email}${rec.role === 'admin' ? ', and can use this page too' : ''}.`;
  const field = $('#resultLink');
  field.value = ALBUM_ROOT;
  const m = messages(rec);
  $('[data-act="sms"]', box).href = `sms:?&body=${encodeURIComponent(m.sms)}`;
  $('[data-act="mail"]', box).href = `mailto:${encodeURIComponent(rec.email)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
  $('[data-act="share"]', box).hidden = !navigator.share;
  $('#qr').innerHTML = qrSvg(ALBUM_ROOT);
  $('#qr').setAttribute('aria-label', `QR code for the album's address, for ${possessive(who)} phone`);
  box.focus({ preventScroll: true });
  box.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

$('#result').addEventListener('click', async (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act || !current) return;
  if (act === 'copy') copyText(ALBUM_ROOT, $('#resultLink'));
  if (act === 'share') {
    const m = messages(current);
    try { await navigator.share({ title: m.subject, text: m.sms.replace(ALBUM_ROOT, '').trim(), url: ALBUM_ROOT }); } catch {}
  }
});
$('#resultLink').addEventListener('focus', (e) => e.target.select());

function qrSvg(text) {
  const qr = qrcode(0, 'L');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const q = 4; // quiet zone, in modules
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`;
  }
  const s = n + q * 2;
  return `<svg viewBox="0 0 ${s} ${s}" role="img" aria-hidden="true" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

// ---- settings and tags ---------------------------------------------------------------

let taggingController;
async function mountTags() {
  const host = $('#tagTools');
  taggingController?.destroy?.();
  host.replaceChildren();
  const box = document.createElement('div');
  box.textContent = 'Opening photo tags…';
  host.append(box);
  try {
    const { mountTagging } = await import('./tagging.js');
    taggingController = await mountTagging(box, { store, person });
  } catch (error) {
    box.textContent = `Photo tagging could not open. Reload this page to try again. ${error.message}`;
  }
}

async function mountSettingsCard() {
  const host = $('#settingsTools');
  host.textContent = 'Opening album settings…';
  try {
    const { mountSettings } = await import('./settings.js');
    host.replaceChildren();
    const box = document.createElement('div');
    host.append(box);
    mountSettings(box, {
      store,
      person,
      onSave: (saved, { libraryChanged }) => {
        KEEPER = saved.settings.keeper;
        $('#albumName').textContent = saved.settings.title;
        document.title = `Care for the album · ${saved.settings.title}`;
        $$('.helperName').forEach((el) => { el.textContent = saved.settings.helper; });
        if (libraryChanged) mountTags();
      },
    });
  } catch {
    host.textContent = 'Album settings could not open. Reload this page to try again.';
  }
}

renderRequests();
renderPeople();
mountSettingsCard();
mountTags();
