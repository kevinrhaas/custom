// -----------------------------------------------------------------------
// admin.js — the Keeper's page (/memories/admin/). config.js has already signed
// the person in and checked they are the owner or an admin (js/session.js).
//
// Tabs (#tab=<name>, and #album=<id> for the album the middle three are about):
//   Albums     make an album; rename it or change its link name; archive, restore, delete
//   People     who can see the selected album, requests to see it, its link to share
//   Settings   the selected album's title, names, photos and look (settings.js)
//   Tag photos the selected album's tags (tagging.js)
//   Admins     the owner only: who else can make albums
//   Help       how to add photos
// The owner sees every album; an admin sees the albums they made.
// -----------------------------------------------------------------------

import { SESSION, SHARED_DRIVE_KEY } from '../js/config.js';
import { newAlbumSettings } from '../js/config.js';
import { validEmail, memberId, slugify, SLUG_RE } from '../js/store.js';
import { icon, registerIcons } from '../vendor/polecat-shell/icons.js';
import qrcode from '../vendor/qrcode/qrcode.mjs';

registerIcons({
  share: '<path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5"/><path d="M5 11.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
});

const ALBUM_ROOT = new URL('../', location.href).href.split('?')[0].split('#')[0];
const { store, person, isOwner } = SESSION;
const me = memberId(person.email);
const TABS = ['albums', 'people', 'photos', 'settings', 'tags', 'admins', 'help'];
const ALBUM_TABS = new Set(['people', 'photos', 'settings', 'tags']);

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const albumLink = (album) => `${ALBUM_ROOT}?a=${encodeURIComponent(album.slug)}`;

// ---- invite emails -------------------------------------------------------
// "Email them a sign-in link": Firebase sends its sign-in email from the album's
// own address (noreply@albums.polecat.live). The link signs them in as that email
// and opens the page; once it expires it still opens the page, and they sign in
// the usual way. A dev-album invite keeps ?env=dev, so it opens the dev album.
const INVITE_PREF = 'memories.admin.invite';
function inviteTarget(url) {
  const u = new URL(url);
  const env = SESSION.env?.name;
  if (env && env !== 'prod' && env !== 'emulator') u.searchParams.set('env', env);
  return u.href;
}
async function sendInvite(email, url, albumId = '') {
  await SESSION.invite({ email, albumId, url: inviteTarget(url) });
}
// Each box remembers on this device whether it was last ticked.
function rememberInvite(box) {
  const key = `${INVITE_PREF}.${box.id}`;
  try { box.checked = localStorage.getItem(key) !== 'off'; } catch {}
  box.addEventListener('change', () => { try { localStorage.setItem(key, box.checked ? 'on' : 'off'); } catch {} });
}
const KEEPER_URL = `${ALBUM_ROOT}admin/`;
const canManage = (album) => isOwner || album.createdBy === me || (album.keepers || []).includes(me);
/** The owner and an album's maker may delete it and choose its keepers; a keeper may not. */
const canOwn = (album) => isOwner || album.createdBy === me;

// ---- chrome --------------------------------------------------------------

paintIcons(document);
rememberInvite($('#addInvite'));
rememberInvite($('#adminInvite'));
$('#whoEmail').textContent = person.email;
$('#whoRole').textContent = isOwner ? 'Owner' : 'Admin';
if (SESSION.env && SESSION.env.name !== 'prod') $('#whoEnv').textContent = ` · ${SESSION.env.label}`;
$('#signOut').addEventListener('click', async (e) => { e.currentTarget.disabled = true; await SESSION.signOut(); });
$('#tab-admins').hidden = !isOwner;
$$('[data-link-base]').forEach((el) => { el.textContent = `${ALBUM_ROOT.replace(/^https?:\/\//, '')}?a=`; });
$('#main').hidden = false;

function paintIcons(root) {
  $$('[data-icon]', root).forEach((el) => {
    if (!el.firstChild) el.innerHTML = icon(el.dataset.icon, 20);
  });
}

let toastTimer = 0;
function toast(msg, ms = 2800) {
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
const firstName = (s) => String(s || '').trim().split(/\s+/)[0] || '';
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const friendly = (err, fallback) => (err?.denied
  ? "Firebase said no. Check that you still look after this album, then reload this page."
  : err?.message && !/fetch|network|failed \(/i.test(err.message) ? err.message : fallback);
const NET = 'That did not save. Check the connection and try again.';

/** Run a button's action once at a time, with errors as a toast. */
async function busy(button, fn) {
  if (button?.disabled) return undefined;
  if (button) button.disabled = true;
  try { return await fn(); }
  catch (err) { toast(friendly(err, NET), 5000); return undefined; }
  finally { if (button) button.disabled = false; }
}

// ---- state: albums, the selected album, the open tab -------------------------------

let albums = [];
let selectedId = '';
let tab = 'albums';
const selected = () => albums.find((a) => a.id === selectedId) || null;

function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  return { album: h.get('album') || '', tab: TABS.includes(h.get('tab')) ? h.get('tab') : '' };
}
function writeHash() {
  const h = new URLSearchParams();
  if (selectedId) h.set('album', selectedId);
  h.set('tab', tab);
  history.replaceState(null, '', `#${h}`);
}

async function loadAlbums() {
  albums = await store.listAlbums({ role: SESSION.role, email: person.email });
  albums = albums.filter(canManage);
  if (!albums.some((a) => a.id === selectedId)) selectedId = albums.find((a) => a.status === 'active')?.id || albums[0]?.id || '';
  renderAlbumPick();
}

function renderAlbumPick() {
  const pick = $('#albumPick');
  pick.replaceChildren(...albums.map((a) => {
    const o = document.createElement('option');
    o.value = a.id;
    o.textContent = a.status === 'archived' ? `${a.name} (archived)` : a.name;
    return o;
  }));
  pick.value = selectedId;
  const album = selected();
  $('#albumStatus').hidden = !album || album.status !== 'archived';
}

$('#albumPick').addEventListener('change', (e) => { selectAlbum(e.target.value); });

function selectAlbum(id, nextTab = tab) {
  if (id !== selectedId) {
    selectedId = id;
    mounted.settings = mounted.tags = '';
  }
  renderAlbumPick();
  showTab(nextTab);
}

const mounted = { settings: '', tags: '' };
function showTab(name) {
  tab = TABS.includes(name) && !(name === 'admins' && !isOwner) ? name : 'albums';
  for (const t of TABS) {
    const b = $(`#tab-${t}`);
    const on = t === tab;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    $(`#panel-${t}`).hidden = !on;
  }
  const needsAlbum = ALBUM_TABS.has(tab);
  $('#albumBar').hidden = !needsAlbum || !albums.length;
  writeHash();
  if (needsAlbum && !selected()) {
    $(`#panel-${tab}`).hidden = true;
    $('#panel-albums').hidden = false;
    $('#albumsStatus').textContent = 'Make an album first.';
    return;
  }
  if (tab === 'albums') renderAlbums();
  if (tab === 'people') renderPeople();
  if (tab === 'photos' || tab === 'settings') mountSettingsTab(tab === 'photos' ? 'photos' : 'details');
  if (tab === 'tags' && mounted.tags !== selectedId) mountTagsTab();
  if (tab === 'admins') renderAdmins();
}

// Tabs: click, and arrow keys between them (WAI-ARIA tabs pattern).
$('.adm-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (b) showTab(b.dataset.tab);
});
$('.adm-tabs').addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  const tabs = $$('.adm-tab').filter((b) => !b.hidden);
  const i = tabs.indexOf(document.activeElement);
  if (i < 0) return;
  e.preventDefault();
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  tabs[next].focus();
  showTab(tabs[next].dataset.tab);
});

// ---- Albums tab ----------------------------------------------------------------

function renderAlbums() {
  const active = albums.filter((a) => a.status === 'active');
  const archived = albums.filter((a) => a.status === 'archived');
  $('#albumsStatus').textContent = albums.length ? '' : (isOwner ? 'No albums yet. Make the first one.' : 'You have not made an album yet. Make your first one.');
  $('#albums').replaceChildren(...active.map(albumCard));
  $('#archived').replaceChildren(...archived.map(albumCard));
  for (const id of ['#archivedHead', '#archivedNote', '#archived']) $(id).hidden = !archived.length;
  renderSamples();
}

function renderSamples() {
  const list = $('#samples');
  list.replaceChildren(...samples.map((a) => {
    const li = document.createElement('li');
    li.className = 'adm-item';
    li.innerHTML = `<div class="adm-item-main"><p class="adm-item-name"></p><p class="adm-item-email">Sample album</p></div>
      <div class="adm-item-actions">
        <a class="adm-btn adm-small-btn" target="_blank" rel="noopener">${icon('eye', 18)}<span>Look at it</span></a>
        <button class="adm-btn adm-small-btn" type="button">${icon('plus', 18)}<span>Start an album from it</span></button>
      </div>`;
    $('.adm-item-name', li).textContent = a.name;
    $('a', li).href = albumLink(a);
    $('button', li).addEventListener('click', () => {
      newForm.hidden = false;
      $('#newAlbumBtn').setAttribute('aria-expanded', 'true');
      $('#newStart').value = `sample:${a.id}`;
      newForm.scrollIntoView({ block: 'start', behavior: 'smooth' });
      $('#newName').focus({ preventScroll: true });
    });
    return li;
  }));
  $('#samplesNote').textContent = samples.length
    ? 'Finished albums to look at, or to start a new album from. Starting from one copies its photo folder, look and tags; the name and people are yours.'
    : isOwner
      ? 'None yet. Press "Add to samples" on one of your albums to put it here for every admin. New albums can also start with the basic sample photos.'
      : 'None yet. New albums can start with the basic sample photos.';
}

function albumCard(album) {
  const li = document.createElement('li');
  li.className = `adm-album${album.status === 'archived' ? ' is-archived' : ''}`;
  li.dataset.id = album.id;
  const by = album.createdBy === me ? 'you' : (album.createdBy || 'someone');
  li.innerHTML = `
    <div class="adm-album-main">
      <h3 class="adm-album-name"></h3>
      <p class="adm-album-link"><a target="_blank" rel="noopener"></a></p>
      <p class="adm-album-meta"></p>
      <p class="adm-album-photos adm-small"></p>
    </div>
    <div class="adm-album-actions">
      <button class="adm-btn adm-small-btn" type="button" data-do="people">${icon('users', 18)}<span>People</span></button>
      <button class="adm-btn adm-small-btn" type="button" data-do="photos">${icon('folder', 18)}<span>Photos</span></button>
      <button class="adm-btn adm-small-btn" type="button" data-do="settings">${icon('sliders', 18)}<span>Settings</span></button>
      <button class="adm-btn adm-small-btn" type="button" data-do="copy">${icon('copy', 18)}<span>Copy link</span></button>
      ${isOwner && album.status === 'active' ? `<button class="adm-btn adm-small-btn adm-quiet" type="button" data-do="sample">${icon('star', 18)}<span>${album.sample ? 'Take out of samples' : 'Add to samples'}</span></button>` : ''}
      <button class="adm-btn adm-small-btn adm-quiet" type="button" data-do="edit" aria-expanded="false">${icon('edit', 18)}<span>Rename</span></button>
      <button class="adm-btn adm-small-btn adm-quiet" type="button" data-do="archive">${icon('archive', 18)}<span>${album.status === 'archived' ? 'Restore' : 'Archive'}</span></button>
      ${canOwn(album) ? `<button class="adm-btn adm-small-btn adm-quiet adm-danger" type="button" data-do="delete">${icon('trash', 18)}<span>Delete</span></button>` : ''}
    </div>
    <form class="adm-album-edit" novalidate hidden>
      <label class="adm-label">Album name<input class="adm-field" name="name" type="text" maxlength="120" autocomplete="off"></label>
      <label class="adm-label">Link name<span class="adm-slug"><span class="adm-slug-base"></span><input class="adm-field" name="slug" type="text" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false"></span></label>
      <p class="adm-small adm-muted">Changing the link name stops the old link from working.</p>
      <p class="adm-error" role="alert"></p>
      <div class="adm-actions">
        <button class="adm-btn adm-primary" type="submit">Save</button>
        <button class="adm-btn adm-quiet" type="button" data-do="cancel">Cancel</button>
      </div>
    </form>`;
  $('.adm-album-name', li).textContent = album.name;
  const a = $('.adm-album-link a', li);
  a.href = albumLink(album);
  a.textContent = albumLink(album).replace(/^https?:\/\//, '');
  $('.adm-album-meta', li).textContent = [
    album.sample ? 'in the sample library' : '',
    plural(album.viewers.length, 'person', 'people'),
    `made by ${by}`,
    album.keepers?.includes(me) ? 'you help look after it' : '',
    album.createdAt ? fmtDate(album.createdAt) : '',
  ].filter(Boolean).join(' · ');
  showPhotoSource(album, $('.adm-album-photos', li));
  $('.adm-slug-base', li).textContent = '?a=';
  const form = $('.adm-album-edit', li);
  form.name.value = album.name;
  form.slug.value = album.slug;

  li.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-do]');
    if (!b) return;
    const act = b.dataset.do;
    if (act === 'people' || act === 'photos' || act === 'settings') { selectAlbum(album.id, act); return; }
    if (act === 'copy') { copyText(albumLink(album)); return; }
    if (act === 'edit' || act === 'cancel') {
      form.hidden = act === 'cancel' ? true : !form.hidden;
      $('[data-do="edit"]', li).setAttribute('aria-expanded', String(!form.hidden));
      if (!form.hidden) form.name.focus();
      return;
    }
    if (act === 'sample') {
      await busy(b, async () => {
        await store.setAlbumSample(album, !album.sample);
        await Promise.all([loadAlbums(), loadSamples()]);
        renderAlbums();
        toast(album.sample ? `${album.name} is out of the sample library.` : `${album.name} is in the sample library. Every admin can look at it and start an album from it.`, 4500);
      });
      return;
    }
    if (act === 'archive') {
      const to = album.status === 'archived' ? 'active' : 'archived';
      if (to === 'archived' && !confirm(`Archive ${album.name}? The ${plural(album.viewers.length, 'person', 'people')} it's shared with won't be able to open it until you restore it.`)) return;
      await busy(b, async () => {
        await store.setAlbumStatus(album, to);
        await loadAlbums();
        renderAlbums();
        toast(to === 'archived' ? `${album.name} is archived.` : `${album.name} is back.`);
      });
      return;
    }
    if (act === 'delete') {
      const typed = prompt(`Delete ${album.name} for good? Its settings, tags and list of people are removed and its link stops working. The photos in Google Drive are not touched.\n\nType the album's name to delete it:`);
      if (typed === null) return;
      if (typed.trim().toLowerCase() !== album.name.trim().toLowerCase()) { toast('The name did not match, so nothing was deleted.', 4000); return; }
      await busy(b, async () => {
        await store.deleteAlbum(album);
        if (selectedId === album.id) selectedId = '';
        await loadAlbums();
        renderAlbums();
        toast(`${album.name} was deleted.`);
      });
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('.adm-error', form);
    err.textContent = '';
    const slug = form.slug.value.trim().toLowerCase();
    if (!SLUG_RE.test(slug)) { err.textContent = 'Use 2 to 60 lower-case letters, numbers or dashes for the link name.'; return; }
    if (slug !== album.slug && !confirm(`Change the link to …?a=${slug}? The old link will stop working.`)) return;
    const button = $('button[type="submit"]', form);
    button.disabled = true;
    try {
      await store.renameAlbum(album, { name: form.name.value, slug });
      await loadAlbums();
      renderAlbums();
      toast('Saved.');
    } catch (error) {
      err.textContent = friendly(error, NET);
    } finally {
      button.disabled = false;
    }
  });
  return li;
}

// Each card says where the album's photos come from, read from its own settings.
async function showPhotoSource(album, out) {
  out.textContent = '';
  let drive = null, source = '';
  try {
    const saved = await store.album(album.id).readSettings();
    source = saved?.document?.settings?.source || '';
    drive = saved?.document?.settings?.drive || null;
  } catch { return; }
  if (!out.isConnected) return;
  const set = source === 'drive' && drive?.folderId;
  out.className = `adm-album-photos adm-small ${set ? 'adm-muted' : 'adm-warn-text'}`;
  out.textContent = set ? `Photos: its own Google Drive folder${drive.apiKey && drive.apiKey !== SHARED_DRIVE_KEY ? ', with its own key' : ''}`
    : source === 'none' ? 'Photos: none yet. Press Photos to link its Google Drive folder.'
      : 'Photos: the basic sample photos. Press Photos to link its own Drive folder.';
}

// ---- The sample library ------------------------------------------------------------
// Albums the owner marked sample. Every admin can start a new album from one: its photo
// folder, key, look and approved tags are copied; the name and people are the new album's.
let samples = [];
async function loadSamples() {
  try { samples = await store.listSamples(); } catch { samples = []; }
  const pick = $('#newStart');
  for (const o of [...pick.options]) if (o.value.startsWith('sample:')) o.remove();
  for (const a of samples) {
    const o = document.createElement('option');
    o.value = `sample:${a.id}`;
    o.textContent = `Sample: ${a.name}`;
    pick.append(o);
  }
}

async function startingPoint(name, start) {
  const doc = (settings) => ({ version: 1, revision: `new-${Date.now()}`, settings });
  const from = start.startsWith('sample:') && samples.find((a) => `sample:${a.id}` === start);
  if (!from) return { settings: doc(newAlbumSettings(name, { start: start === 'blank' ? 'blank' : 'sample' })) };
  const sampleStore = store.album(from.id);
  const [saved, approved] = await Promise.all([sampleStore.readSettings().catch(() => null), sampleStore.readApproved().catch(() => null)]);
  const base = newAlbumSettings(name);
  const its = saved?.document?.settings;
  const settings = its ? { ...base, source: its.source, sample: its.sample, drive: its.drive, defaultSkin: its.defaultSkin, people: its.people } : base;
  return { settings: doc(settings), approved: approved?.document || null };
}

// New album
const newForm = $('#newAlbumForm');
let slugTouched = false;
$('#newAlbumBtn').addEventListener('click', () => {
  newForm.hidden = !newForm.hidden;
  $('#newAlbumBtn').setAttribute('aria-expanded', String(!newForm.hidden));
  if (!newForm.hidden) $('#newName').focus();
});
$('[data-act="cancel"]', newForm).addEventListener('click', () => {
  newForm.hidden = true; newForm.reset(); slugTouched = false; $('#newError').textContent = '';
  $('#newAlbumBtn').setAttribute('aria-expanded', 'false');
});
$('#newName').addEventListener('input', () => { if (!slugTouched) $('#newSlug').value = slugify($('#newName').value); });
$('#newSlug').addEventListener('input', () => { slugTouched = true; });
newForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#newError');
  err.textContent = '';
  const name = $('#newName').value.trim();
  const slug = ($('#newSlug').value.trim() || slugify(name)).toLowerCase();
  if (!name) { err.textContent = 'Give the album a name.'; $('#newName').focus(); return; }
  if (!SLUG_RE.test(slug)) { err.textContent = 'Use 2 to 60 lower-case letters, numbers or dashes for the link name.'; $('#newSlug').focus(); return; }
  const button = $('button[type="submit"]', newForm);
  button.disabled = true;
  try {
    const album = await store.createAlbum({ name, slug, by: person.email, ...await startingPoint(name, $('#newStart').value) });
    newForm.reset(); newForm.hidden = true; slugTouched = false;
    $('#newAlbumBtn').setAttribute('aria-expanded', 'false');
    await loadAlbums();
    selectedId = album.id;
    renderAlbums();
    selectAlbum(album.id, 'photos');
    toast(`${album.name} is ready. Paste its Google Drive folder link here, then add people.`, 4500);
  } catch (error) {
    err.textContent = friendly(error, NET);
  } finally {
    button.disabled = false;
  }
});

// ---- People tab ------------------------------------------------------------------

async function renderPeople() {
  const album = selected();
  if (!album) return;
  $('#shareTitle').textContent = `Share ${album.name}`;
  drawShare(album);
  const names = album.names || {};
  $('#peopleCount').textContent = album.viewers.length ? `Who can see it (${album.viewers.length})` : 'Who can see it';
  $('#peopleStatus').textContent = album.viewers.length ? '' : 'Nobody yet. Add someone above, then send them the link.';
  $('#people').replaceChildren(...album.viewers.map((email) => {
    const li = document.createElement('li');
    li.className = 'adm-item';
    li.innerHTML = `
      <div class="adm-item-main"><p class="adm-item-name"></p><p class="adm-item-email"></p></div>
      <div class="adm-item-actions">
        <button class="adm-btn adm-small-btn adm-quiet" type="button" data-do="invite">${icon('mail', 18)}<span>Email link</span></button>
        <button class="adm-btn adm-small-btn adm-quiet" type="button" data-do="remove">${icon('trash', 18)}<span>Remove</span></button>
      </div>`;
    $('.adm-item-name', li).textContent = names[email] || email;
    $('.adm-item-email', li).textContent = names[email] ? email : '';
    $('[data-do="invite"]', li).addEventListener('click', (e) => busy(e.currentTarget, async () => {
      await sendInvite(email, albumLink(album), album.id);
      toast(`We emailed ${names[email] || email} a sign-in link to ${album.name}.`, 4000);
    }));
    $('[data-do="remove"]', li).addEventListener('click', (e) => busy(e.currentTarget, async () => {
      if (!confirm(`Remove ${names[email] || email} from ${album.name}? They won't be able to open it until someone adds them again.`)) return;
      replaceAlbum(await store.removeViewer(album, email));
      toast(`${names[email] || email} was removed.`);
      renderPeople();
    }));
    return li;
  }));
  renderKeepers(album);
  renderRequests(album);
}

function renderKeepers(album) {
  const card = $('#keepersCard');
  card.hidden = !canOwn(album);
  if (card.hidden) return;
  $('#keepers').replaceChildren(...album.keepers.map((email) => {
    const li = document.createElement('li');
    li.className = 'adm-item';
    li.innerHTML = `
      <div class="adm-item-main"><p class="adm-item-name"></p></div>
      <div class="adm-item-actions"><button class="adm-btn adm-small-btn adm-quiet" type="button" data-do="remove">${icon('trash', 18)}<span>Remove</span></button></div>`;
    $('.adm-item-name', li).textContent = email;
    $('[data-do="remove"]', li).addEventListener('click', (e) => busy(e.currentTarget, async () => {
      if (!confirm(`Stop ${email} looking after ${album.name}? They keep their own albums.`)) return;
      replaceAlbum(await store.removeKeeper(album, email));
      toast(`${email} no longer looks after ${album.name}.`);
      renderPeople();
    }));
    return li;
  }));
}

$('#keeperForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const album = selected();
  const err = $('#keeperError');
  err.textContent = '';
  const email = $('#keeperEmail').value.trim();
  if (!validEmail(email)) { err.textContent = 'Type their whole email, like pat@example.com.'; $('#keeperEmail').focus(); return; }
  const button = $('button[type="submit"]', e.currentTarget);
  button.disabled = true;
  try {
    replaceAlbum(await store.addKeeper(album, email));
    $('#keeperEmail').value = '';
    toast(`${memberId(email)} can look after ${album.name} now. It shows on their Keeper's page.`, 4500);
    renderPeople();
  } catch (error) {
    err.textContent = friendly(error, NET);
  } finally {
    button.disabled = false;
  }
});

async function renderRequests(album) {
  let list = [];
  try { list = await store.album(album.id).listRequests(); } catch (err) { console.warn('[memories] requests', err); }
  if (album.id !== selectedId) return;
  $('#requestsCard').hidden = list.length === 0;
  $('#requestBadge').hidden = list.length === 0;
  $('#requestBadge').textContent = String(list.length);
  $('#requestsTitle').textContent = `Asking to see it (${list.length})`;
  $('#requests').replaceChildren(...list.map((req) => {
    const li = document.createElement('li');
    li.className = 'adm-item';
    li.innerHTML = `
      <div class="adm-item-main">
        <p class="adm-item-name"></p><p class="adm-item-email"></p><p class="adm-item-meta"></p>
        ${req.note ? '<p class="adm-item-note"></p>' : ''}
      </div>
      <div class="adm-item-actions">
        <button class="adm-btn adm-primary adm-small-btn" type="button" data-do="yes">${icon('check', 18)}<span>Let them in</span></button>
        <button class="adm-btn adm-small-btn adm-quiet" type="button" data-do="no">${icon('close', 18)}<span>Decline</span></button>
      </div>`;
    $('.adm-item-name', li).textContent = req.name || req.email;
    $('.adm-item-email', li).textContent = req.email;
    $('.adm-item-meta', li).textContent = req.at ? `Asked ${fmtDate(req.at)}` : '';
    if (req.note) $('.adm-item-note', li).textContent = `"${req.note}"`;
    li.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]');
      if (!b) return;
      busy(b, async () => {
        if (b.dataset.do === 'yes') {
          replaceAlbum(await store.addViewer(album, { email: req.email, name: req.name }, { requestUid: req.uid }));
          toast(`${req.name || req.email} can open ${album.name} now.`);
        } else {
          if (!confirm(`Decline ${req.name || req.email}? They can ask again later.`)) return;
          await store.album(album.id).declineRequest(req.uid);
          toast('Declined.');
        }
        renderPeople();
      });
    });
    return li;
  }));
}

function replaceAlbum(fresh) {
  if (!fresh) return;
  albums = albums.map((a) => (a.id === fresh.id ? fresh : a));
}

$('#addForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const album = selected();
  const err = $('#addError');
  err.textContent = '';
  const email = $('#addEmail').value.trim();
  const name = $('#addName').value.trim().replace(/\s+/g, ' ').slice(0, 120);
  if (!validEmail(email)) { err.textContent = 'Type their whole email, like amber@example.com.'; $('#addEmail').focus(); return; }
  const button = $('button[type="submit"]', e.currentTarget);
  button.disabled = true;
  try {
    const id = memberId(email);
    const waiting = (await store.album(album.id).listRequests().catch(() => [])).find((r) => r.email === id);
    replaceAlbum(await store.addViewer(album, { email: id, name }, { requestUid: waiting?.uid || '' }));
    $('#addEmail').value = ''; $('#addName').value = '';
    if ($('#addInvite').checked) {
      try {
        await sendInvite(id, albumLink(album), album.id);
        toast(`${name || id} can open ${album.name} now. We emailed them a sign-in link.`, 4500);
      } catch (mailError) {
        toast(`${name || id} can open ${album.name} now, but the email did not go: ${friendly(mailError, "it could not be sent just now.")} Send them the link below.`, 7000);
      }
    } else {
      toast(`${name || id} can open ${album.name} now. Send them the link.`, 4500);
    }
    await renderPeople();
    drawShare(selected(), { email: id, name });
    $('#share').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  } catch (error) {
    err.textContent = friendly(error, NET);
  } finally {
    button.disabled = false;
  }
});

/** The note to send someone who was just added. */
export function messages(album, rec = {}) {
  const link = albumLink(album);
  const hi = rec.name ? `Hi ${firstName(rec.name)}` : 'Hi';
  const how = rec.email ? `Open it and sign in with Google, Microsoft, or your email, ${rec.email}.` : 'Open it and sign in with Google, Microsoft, or your email.';
  const sms = `${hi}, you're invited to see ${album.name}. ${how} ${link}`;
  const subject = `You're invited to see ${album.name}`;
  const body = [
    `${hi}, you're invited to see ${album.name}.`,
    '',
    link,
    '',
    `${how} If you choose email, we'll send you a link to tap, so there's no password to remember. It remembers your phone or computer, so next time it opens straight away.`,
    '',
    firstName(person.name) || '',
  ].join('\n').trim();
  return { sms, subject, body, link };
}

let shareFor = {};
function drawShare(album, rec = {}) {
  shareFor = rec;
  const m = messages(album, rec);
  const box = $('#share');
  $('#shareLink').value = m.link;
  $('#shareWhen').textContent = rec.email
    ? `Send ${rec.name ? firstName(rec.name) : rec.email} this link. They sign in with ${rec.email}.`
    : 'Send them this link. They sign in with Google, Microsoft or the email you added.';
  $('[data-act="sms"]', box).href = `sms:?&body=${encodeURIComponent(m.sms)}`;
  $('[data-act="mail"]', box).href = `mailto:${rec.email ? encodeURIComponent(rec.email) : ''}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
  $('[data-act="share"]', box).hidden = !navigator.share;
  if (!$('#qrWrap').hidden) $('#qr').innerHTML = qrSvg(m.link);
}
$('#share').addEventListener('click', async (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  const album = selected();
  if (!act || !album) return;
  const m = messages(album, shareFor);
  if (act === 'copy') copyText(m.link, $('#shareLink'));
  if (act === 'share') { try { await navigator.share({ title: m.subject, text: m.sms.replace(m.link, '').trim(), url: m.link }); } catch {} }
  if (act === 'qr') {
    const wrap = $('#qrWrap');
    wrap.hidden = !wrap.hidden;
    e.target.closest('[data-act]').setAttribute('aria-expanded', String(!wrap.hidden));
    if (!wrap.hidden) $('#qr').innerHTML = qrSvg(m.link);
  }
});
$('#shareLink').addEventListener('focus', (e) => e.target.select());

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
  return `<svg viewBox="0 0 ${s} ${s}" role="img" aria-label="QR code for the album's link" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

// ---- Settings and Tag photos tabs -------------------------------------------------------

// The Photos and Settings tabs are two views of one settings form (one saved document),
// so it is mounted once per album and moved into whichever of the two tabs is open.
let settingsController;
const settingsHost = document.createElement('div');
async function mountSettingsTab(part) {
  const album = selected();
  $(part === 'photos' ? '#photosTools' : '#settingsTools').append(settingsHost);
  if (mounted.settings === album.id) { settingsController?.setPart?.(part); return; }
  mounted.settings = album.id;
  settingsController?.destroy?.();
  settingsHost.textContent = 'Opening the settings…';
  try {
    const albumStore = store.album(album.id);
    const [{ mountSettings }, initial] = await Promise.all([import('./settings.js'), albumStore.readSettings().catch(() => null)]);
    if (selectedId !== album.id) return;
    settingsHost.replaceChildren();
    const box = document.createElement('div');
    settingsHost.append(box);
    settingsController = mountSettings(box, {
      store: albumStore,
      person,
      part: tab === 'photos' ? 'photos' : 'details',
      albumName: album.name,
      initial: initial?.document || null,
      albumUrl: albumLink(album),
      onSave: (_saved, { libraryChanged }) => { if (libraryChanged) mounted.tags = ''; },
    });
  } catch (error) {
    mounted.settings = '';
    settingsHost.textContent = `The settings could not open. Reload this page to try again. ${error.message || ''}`;
  }
}

let taggingController;
async function mountTagsTab() {
  const album = selected();
  const host = $('#tagTools');
  mounted.tags = album.id;
  taggingController?.destroy?.();
  host.replaceChildren();
  const box = document.createElement('div');
  box.textContent = 'Opening photo tags…';
  host.append(box);
  try {
    const albumStore = store.album(album.id);
    const [{ mountTagging }, saved] = await Promise.all([import('./tagging.js'), albumStore.readSettings().catch(() => null)]);
    if (selectedId !== album.id) return;
    taggingController = await mountTagging(box, { store: albumStore, person, settings: saved?.document?.settings || newAlbumSettings(album.name) });
  } catch (error) {
    mounted.tags = '';
    box.textContent = `Photo tagging could not open. Reload this page to try again. ${error.message || ''}`;
  }
}

// ---- Admins tab (the owner) ---------------------------------------------------------------

async function renderAdmins() {
  let list;
  try {
    list = await store.listMembers();
  } catch (err) {
    $('#adminsStatus').textContent = friendly(err, 'The list could not be loaded. Check the connection, then reload this page.');
    return;
  }
  const mine = list.find((m) => m.email === me);
  $('#ownerNotify').checked = !!mine?.notify;
  $('#adminsStatus').textContent = list.some((m) => m.role === 'admin') ? '' : 'No other admins yet.';
  $('#admins').replaceChildren(...list.map((m) => {
    const isMe = m.email === me;
    const li = document.createElement('li');
    li.className = 'adm-item';
    li.innerHTML = `
      <div class="adm-item-main">
        <p class="adm-item-name"><span></span> <span class="adm-role">${m.role === 'owner' ? 'Owner' : 'Admin'}</span></p>
        <p class="adm-item-email"></p><p class="adm-item-meta"></p>
      </div>
      <div class="adm-item-actions">${isMe || m.role === 'owner' ? '' : `
        <button class="adm-btn adm-small-btn adm-quiet" type="button" data-do="invite">${icon('mail', 18)}<span>Email link</span></button>
        <button class="adm-btn adm-small-btn adm-quiet" type="button" data-do="remove">${icon('trash', 18)}<span>Remove</span></button>`}</div>`;
    $('.adm-item-name span', li).textContent = (m.name || m.email) + (isMe ? ' (you)' : '');
    $('.adm-item-email', li).textContent = m.email;
    $('.adm-item-meta', li).textContent = m.addedAt ? `Added ${fmtDate(m.addedAt)}${m.addedBy ? ` by ${m.addedBy}` : ''}` : '';
    $('[data-do="invite"]', li)?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
      await sendInvite(m.email, KEEPER_URL);
      toast(`We emailed ${m.name || m.email} a sign-in link to the Keeper's page.`, 4000);
    }));
    $('[data-do="remove"]', li)?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
      if (!confirm(`Remove ${m.name || m.email} as an admin? Their albums stay, and you can still manage them.`)) return;
      await store.removeMember(m.email);
      toast(`${m.name || m.email} is no longer an admin.`);
      renderAdmins();
    }));
    return li;
  }));
}

$('#adminForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#adminError');
  err.textContent = '';
  const email = $('#adminEmail').value.trim();
  const name = $('#adminName').value.trim().replace(/\s+/g, ' ').slice(0, 120);
  if (!validEmail(email)) { err.textContent = 'Type their whole email, like pat@example.com.'; $('#adminEmail').focus(); return; }
  if (memberId(email) === me) { err.textContent = "That's you. You're the owner already."; return; }
  const button = $('button[type="submit"]', e.currentTarget);
  button.disabled = true;
  try {
    const existing = await store.readMember(email);
    if (existing?.role === 'owner') { err.textContent = 'They are an owner already.'; return; }
    await store.saveMember({ email, name: name || existing?.name || '', role: 'admin', notify: false, addedBy: existing?.addedBy || person.email, addedAt: existing?.addedAt });
    $('#adminEmail').value = ''; $('#adminName').value = '';
    const where = KEEPER_URL.replace(/^https?:\/\//, '');
    if ($('#adminInvite').checked) {
      try {
        await sendInvite(memberId(email), KEEPER_URL);
        toast(`${name || email} is an admin. We emailed them a sign-in link to the Keeper's page.`, 5000);
      } catch (mailError) {
        toast(`${name || email} is an admin, but the email did not go: ${friendly(mailError, "it could not be sent just now.")} Send them ${where} to start.`, 7000);
      }
    } else {
      toast(`${name || email} is an admin. Send them ${where} to start.`, 5000);
    }
    renderAdmins();
  } catch (error) {
    err.textContent = friendly(error, NET);
  } finally {
    button.disabled = false;
  }
});

$('#ownerNotify').addEventListener('change', async (e) => {
  const box = e.currentTarget;
  box.disabled = true;
  try {
    const mine = await store.readMember(person.email);
    await store.setOwnerNotify(mine, box.checked);
    toast(box.checked ? "We'll email you when anyone asks to see an album." : "We won't email you about requests.");
  } catch (err) {
    box.checked = !box.checked;
    toast(friendly(err, NET), 4500);
  } finally {
    box.disabled = false;
  }
});

// ---- start --------------------------------------------------------------------------------

/** The first single album (before albums existed) becomes the owner's first album. */
async function importLegacy() {
  if (!isOwner || albums.length) return false;
  const legacy = await store.readLegacy().catch(() => null);
  if (!legacy) return false;
  const names = legacy.settings.settings.honorees.map((h) => h.name).filter(Boolean);
  const name = names.length && names.length <= 3 ? names.join(' & ') : legacy.settings.settings.title;
  let slug = slugify(name);
  for (let i = 2; await store.readSlug(slug).catch(() => null); i++) slug = `${slugify(name).slice(0, 56)}-${i}`;
  await store.createAlbum({ name, slug, by: person.email, settings: legacy.settings, approved: legacy.approved });
  toast(`Your album is now "${name}", with its own link. Share it from People.`, 6000);
  return true;
}

(async () => {
  const want = readHash();
  try {
    await Promise.all([loadAlbums(), loadSamples()]);
    if (await importLegacy()) await loadAlbums();
  } catch (err) {
    $('#albumsStatus').textContent = friendly(err, 'Your albums could not be loaded. Check the connection, then reload this page.');
  }
  if (want.album && albums.some((a) => a.id === want.album)) selectedId = want.album;
  renderAlbumPick();
  showTab(want.tab || (want.album ? 'people' : 'albums'));
  // Requests waiting on any album show as a number on the People tab.
  if (selectedId) renderRequests(selected());
})();
