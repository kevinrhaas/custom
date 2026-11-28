import { DEFAULT_SETTINGS, SHARED_DRIVE_KEY } from '../js/config.js';
import { settingsFromConfig, validateSettings, normalizeFolderId, settingsDocument } from '../js/settings.js';
import { SKINS } from '../js/skins.js';
import { loadDrive } from '../js/sources/drive.js';
import { DRIVE_SHARE, CLOUD_KEY } from './guide-pics.js';

const labels = text => text.split(/[,;\n]+/).map(value => value.trim()).filter(Boolean);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * One album's settings, saved to Firestore (albums/<id>/data/settings) for everyone
 * who opens it. `store` is that album's store; `initial` its saved settings document.
 */
export function mountSettings(container, { store, person, part = 'all', albumName = '', initial = null, albumUrl = '../', onSave = () => {} } = {}) {
  let disposed = false, busy = false, rowNumber = 0;
  let savedSettings = settingsFromConfig(initial?.settings || DEFAULT_SETTINGS);
  container.innerHTML = `
    <p class="adm-small adm-muted" data-settings-where>Saved for everyone who opens this album.</p>
    <form id="albumSettingsForm" novalidate>
      <fieldset class="settings-fields">
        <legend class="sr">Album settings</legend>
      <div data-part="photos">
        <h3 class="settings-heading settings-heading-first">Where this album's photos come from</h3>
        <label class="adm-label" for="albumSourceInput">Photos</label>
        <select class="adm-field" id="albumSourceInput"><option value="drive">A Google Drive folder</option><option value="manifest">The basic sample photos</option><option value="none">No photos yet</option></select>
        <div data-settings-drive>
          <label class="adm-label" for="albumFolderInput">Google Drive folder link</label>
          <ol class="settings-steps" aria-label="How to get the folder link">
            <li>Open <a href="https://drive.google.com/drive/my-drive" target="_blank" rel="noopener">Google Drive</a> and make a folder for this album (or pick one). Each album can have its own folder.</li>
            <li>Right-click the folder (on a phone, tap ⋮) and choose <b>Share</b>.</li>
            <li>Under <b>General access</b>, choose <b>Anyone with the link</b>, as <b>Viewer</b>.</li>
            <li>Tap <b>Copy link</b>, then paste it below. It checks itself.</li>
          </ol>
          <figure class="settings-pic">${DRIVE_SHARE}<figcaption>The Share window in Google Drive (a simplified drawing). Set ① to Anyone with the link, then press ② Copy link.</figcaption></figure>
          <input class="adm-field" id="albumFolderInput" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://drive.google.com/drive/folders/…">
          <button class="adm-btn" data-settings-check-drive type="button">Check folder</button>
          <p data-settings-drive-status class="adm-muted" role="status" aria-live="polite"></p>
          <ul data-settings-drive-chapters class="adm-chapters"></ul>
          <label class="adm-label" for="albumApiKeyInput">Google key for this album (optional)</label>
          <input class="adm-field" id="albumApiKeyInput" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="albumApiKeyHelp" placeholder="Empty: uses the site's key">
          <p class="adm-small adm-muted" id="albumApiKeyHelp">Leave this empty and the album uses the site's own key, which opens any folder shared with Anyone with the link. Paste a key only if you want this album to use your own.</p>
          <details class="settings-help">
            <summary>How to make your own key</summary>
            <ol class="settings-steps">
              <li>Open <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener">Google Drive API</a> in Google Cloud, pick or make a project, and press <b>Enable</b>.</li>
              <li>Open <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Credentials</a>, then <b>Create credentials</b> → <b>API key</b>.</li>
              <li>On the key, under <b>API restrictions</b>, choose <b>Google Drive API</b>, and save.</li>
              <li>Copy the key (it starts with AIza) and paste it above.</li>
            </ol>
            <figure class="settings-pic">${CLOUD_KEY}<figcaption>The Credentials page in Google Cloud (a simplified drawing). Press ① Create credentials, then ② API key.</figcaption></figure>
          </details>
        </div>
      </div>
      <div data-part="details">
        <label class="adm-label" for="albumTitleInput">Album title</label>
        <input class="adm-field" id="albumTitleInput" type="text" maxlength="120" required>
        <h3 class="settings-heading">Names on the album</h3>
        <div data-settings-honorees></div>
        <button class="adm-btn" data-settings-add-person type="button">Add a person</button>
        <label class="adm-label" for="albumDedicationInput">Welcome message</label>
        <textarea class="adm-field" id="albumDedicationInput" rows="4" maxlength="4000"></textarea>
        <label class="adm-label" for="albumSkinInput">Look</label>
        <select class="adm-field" id="albumSkinInput"></select>
        <details class="settings-help">
          <summary>More settings</summary>
          <label class="adm-label" for="albumPeopleInput">Names to find in captions</label>
          <textarea class="adm-field" id="albumPeopleInput" rows="3" aria-describedby="albumPeopleHelp"></textarea>
          <p class="adm-small adm-muted" id="albumPeopleHelp">Separate names with commas or put one on each line.</p>
        </details>
      </div>
        <div class="settings-actions">
          <button class="adm-btn adm-primary" id="settingsSave" type="submit">Save</button>
          <a class="adm-btn" id="settingsOpenAlbum" href="../">Open the album</a>
        </div>
      </fieldset>
    </form>
    <p data-settings-status class="adm-muted" role="status" aria-live="polite"></p>`;
  const $ = selector => container.querySelector(selector);
  // The Photos tab shows the photo part and the Settings tab the rest; Save keeps both.
  function setPart(next) {
    part = next;
    for (const box of container.querySelectorAll('[data-part]')) box.hidden = part !== 'all' && box.dataset.part !== part;
    $('[data-settings-where]').textContent = part === 'photos'
      ? 'Each album has its own folder. This one is only for this album.'
      : 'Saved for everyone who opens this album.';
  }
  if (albumName) $('.settings-heading-first').textContent = `Photos for ${albumName}`;
  const status = (message, error = false) => {
    if (disposed) return;
    $('[data-settings-status]').textContent = message;
    $('[data-settings-status]').className = error ? 'adm-error' : 'adm-muted';
  };
  const friendly = error => /API|AIza|browser key|publishing|document|schema/i.test(error?.message || '')
    ? 'Check the Google key in the Photos tab, or empty it to use the site\'s key.'
    : error?.message || 'The settings could not be saved. Please try again.';
  for (const skin of SKINS) {
    const option = document.createElement('option'); option.value = skin.id; option.textContent = skin.name;
    $('#albumSkinInput').append(option);
  }
  function setBusy(value) {
    busy = value;
    $('.settings-fields').disabled = value;
  }
  function clearFolderCheck() {
    $('[data-settings-drive-status]').textContent = '';
    $('[data-settings-drive-chapters]').replaceChildren();
  }
  // A blank album shows the folder box too: pasting a link is how it gets its photos.
  function updateSource() { $('[data-settings-drive]').hidden = $('#albumSourceInput').value === 'manifest'; clearFolderCheck(); }
  function updatePeopleButtons() {
    const rows = [...container.querySelectorAll('[data-settings-person]')];
    $('[data-settings-add-person]').disabled = rows.length >= 8;
    rows.forEach(row => { row.querySelector('button').disabled = rows.length <= 1; });
  }
  function addPerson(person = { name: '', years: '' }) {
    const number = ++rowNumber;
    const row = document.createElement('div'); row.className = 'settings-person'; row.dataset.settingsPerson = '';
    const addField = (labelText, field, value, limit) => {
      const wrap = document.createElement('div');
      const label = document.createElement('label'); label.className = 'adm-label'; label.htmlFor = `honoree-${field}-${number}`; label.textContent = labelText;
      const input = document.createElement('input'); input.className = 'adm-field'; input.id = label.htmlFor; input.type = 'text'; input.maxLength = limit; input.value = value;
      input.dataset[field === 'name' ? 'honoreeName' : 'honoreeYears'] = '';
      wrap.append(label, input); row.append(wrap);
    };
    addField('Name', 'name', person.name, 120); addField('Dates or a short note (optional)', 'years', person.years, 100);
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'adm-btn adm-quiet'; remove.textContent = 'Remove person';
    remove.addEventListener('click', () => { row.remove(); updatePeopleButtons(); status('You have unsaved changes.'); });
    row.append(remove); $('[data-settings-honorees]').append(row); updatePeopleButtons();
  }
  function fill(settings) {
    $('#albumTitleInput').value = settings.title;
    $('#albumDedicationInput').value = settings.dedication;
    $('#albumPeopleInput').value = settings.people.join('\n');
    $('#albumSourceInput').value = settings.source;
    // The site's key shows as empty ("Using the site's key"); only a different key is shown.
    $('#albumApiKeyInput').value = settings.drive.apiKey === SHARED_DRIVE_KEY ? '' : settings.drive.apiKey;
    $('#albumFolderInput').value = settings.drive.folderId;
    $('#albumSkinInput').value = settings.defaultSkin;
    $('[data-settings-honorees]').replaceChildren(); settings.honorees.forEach(addPerson);
    updateSource();
  }
  function read() {
    let source = $('#albumSourceInput').value;
    if (source === 'none' && $('#albumFolderInput').value.trim()) source = 'drive';
    return validateSettings({
      title: $('#albumTitleInput').value, dedication: $('#albumDedicationInput').value,
      honorees: [...container.querySelectorAll('[data-settings-person]')].map(row => ({ name: row.querySelector('[data-honoree-name]').value, years: row.querySelector('[data-honoree-years]').value })),
      people: labels($('#albumPeopleInput').value), source, sample: source === 'manifest',
      drive: { apiKey: $('#albumApiKeyInput').value.trim() || SHARED_DRIVE_KEY, folderId: normalizeFolderId($('#albumFolderInput').value) },
      defaultSkin: $('#albumSkinInput').value,
    });
  }
  function applyLook(document) {
    const skin = document.settings.defaultSkin;
    // Keep the chosen light/dark mode and text size when changing the look.
    const key = 'memories.prefs';
    try {
      const previous = JSON.parse(localStorage.getItem(key) || '{}');
      localStorage.setItem(key, JSON.stringify({ ...previous, skin, settingsRevision: document.revision }));
    } catch { /* The settings themselves are already saved and take priority on next open. */ }
    window.document.documentElement.dataset.skin = skin;
  }
  $('[data-settings-add-person]').addEventListener('click', () => {
    addPerson(); $('[data-settings-honorees]').lastElementChild.querySelector('input').focus(); status('You have unsaved changes.');
  });
  $('#albumSourceInput').addEventListener('change', updateSource);
  // Pasting a folder link checks it straight away.
  let autoCheck = 0;
  $('#albumFolderInput').addEventListener('input', () => {
    clearFolderCheck();
    clearTimeout(autoCheck);
    let id = '';
    try { id = normalizeFolderId($('#albumFolderInput').value); } catch { id = ''; }
    if (id && $('#albumSourceInput').value === 'none') $('#albumSourceInput').value = 'drive';
    if (id) autoCheck = setTimeout(() => $('[data-settings-check-drive]').click(), 400);
  });
  $('#albumApiKeyInput').addEventListener('input', clearFolderCheck);
  $('#albumSettingsForm').addEventListener('input', () => status('You have unsaved changes.'));
  $('[data-settings-check-drive]').addEventListener('click', async () => {
    if (busy) return;
    const output = $('[data-settings-drive-status]');
    let settings;
    try { settings = read(); } catch (error) {
      output.className = 'adm-error';
      output.textContent = $('#albumFolderInput').value.trim()
        ? "That doesn't look like a Google Drive folder link. In Drive, use Share → Copy link on the folder."
        : 'Paste the folder link first.';
      return;
    }
    setBusy(true);
    output.className = 'adm-muted'; output.textContent = 'Opening the folder…';
    $('[data-settings-drive-chapters]').replaceChildren();
    try {
      const library = await loadDrive(settings.drive);
      if (disposed) return;
      output.className = 'adm-ok';
      output.textContent = `It works: ${library.chapters.length} ${library.chapters.length === 1 ? 'chapter' : 'chapters'} and ${library.photos.length} photos. Press Save to use it.`;
      for (const chapter of library.chapters) {
        const li = document.createElement('li');
        const title = document.createElement('span'); title.textContent = chapter.title;
        const count = document.createElement('span'); count.className = 'adm-muted'; count.textContent = `${library.photos.filter(photo => photo.chapter === chapter.id).length} photos`;
        li.append(title, count); $('[data-settings-drive-chapters]').append(li);
      }
    } catch (error) {
      if (!disposed) {
        output.className = 'adm-error';
        output.textContent = error?.code === 'not-shared' || error?.code === 'forbidden'
          ? "Google won't open that folder. In Drive, open Share on the folder and set General access to Anyone with the link."
          : error?.message || 'The folder could not be opened. Check its link and sharing.';
      }
    } finally { if (!disposed) setBusy(false); }
  });
  $('#albumSettingsForm').addEventListener('submit', async event => {
    event.preventDefault(); if (busy) return;
    let settings;
    try { settings = read(); } catch (error) { status(friendly(error), true); return; }
    setBusy(true); status('Saving…');
    try {
      const saved = await store.saveSettings(settingsDocument(settings), { by: person?.email || '' });
      if (disposed) return;
      const libraryChanged = settings.source !== savedSettings.source || !same(settings.drive, savedSettings.drive) || !same(settings.people, savedSettings.people);
      savedSettings = saved.settings;
      applyLook(saved);
      fill(saved.settings);
      status('Saved. Everyone sees these settings the next time they open the album.');
      try { onSave(saved, { libraryChanged }); }
      catch { status('Saved. Reopen the album to use your settings.'); }
    } catch (error) {
      status(error?.denied ? 'Firebase said no. Check that you are still an admin, then reload this page.' : /fetch|network/i.test(error?.message || '') ? 'No connection just now. Your changes are still here; try Save again.' : friendly(error), true);
    } finally { if (!disposed) setBusy(false); }
  });
  $('#settingsOpenAlbum').href = albumUrl;
  fill(savedSettings);
  if (!initial) status('These are the starting settings. Press Save to keep them for everyone.');
  setPart(part);
  return { setPart, destroy() { if (disposed) return; disposed = true; container.replaceChildren(); } };
}
