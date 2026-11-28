import { CONFIG } from '../js/config.js';
import { loadLibrary } from '../js/library.js';
import { loadMetadata, uniqueLabels, validateMetadata } from '../js/metadata.js';
import { reconcileApproved } from './tagging-state.js';

const ROOT = new URL('../', import.meta.url);
const MAX_IMPORT = 5 * 1024 * 1024;
const empty = () => ({ version: 1, photos: Object.create(null) });
const copy = (value) => ({ version: 1, photos: Object.assign(Object.create(null), JSON.parse(JSON.stringify(value.photos))) });
const count = (value) => Object.keys(value.photos).length;

// Only explicitly saved approvals reach search. Drafts, image files and face
// descriptors never enter that saved copy. Importing a suggestion cannot approve it.
// Approved additions are saved to Firestore (albums/<id>/data/approved) for everyone
// who sees the album; a keeper's unfinished work is kept in albums/<id>/drafts/<uid>,
// theirs alone, on every device. `store` is that album's store (store.album(id)).
export async function mountTagging(container, { store, person, settings = null } = {}) {
  let disposed = false;
  let faces;
  let currentId = '';
  const albumConfig = { ...CONFIG, ...(settings || {}), drive: { ...((settings || CONFIG).drive || {}) } };
  // Drafts are scoped to the photo source, so switching folders never mixes work.
  const draftSource = albumConfig.source === 'drive' ? `drive.${albumConfig.drive?.folderId || ''}` : 'manifest';
  let savedUpdateTime = '';
  container.innerHTML = `
    <p>Help the family find a horse, a place, or someone they love. Review each photo before saving its additions.</p>
    <p class="adm-muted adm-small">Your unfinished work is kept with your account. Use Save approved tags to make approved additions searchable for everyone.</p>
    <p class="adm-muted" data-tag-status role="status" aria-live="polite">Loading the album…</p>
    <p class="adm-error" data-tag-storage-warning role="alert"></p>
    <div data-tag-controls hidden>
      <details class="tag-help">
        <summary>Get suggestions or restore your work</summary>
        <p>When AI suggestions are ready, choose their draft file below. Review each photo before approving it.</p>
        <button class="adm-btn" type="button" data-tag-ai-list>Download AI photo list</button>
        <p class="adm-small adm-muted">The separate suggestion tool sends selected photos to Claude. Suggested captions can be wrong; check them against what your family knows.</p>
        <label class="adm-label" for="tagDraftFile">Import AI draft suggestions</label>
        <input class="adm-field tag-file" id="tagDraftFile" type="file" accept=".json,application/json">
        <label class="adm-label" for="tagApprovedFile">Restore an approved backup</label>
        <input class="adm-field tag-file" id="tagApprovedFile" type="file" accept=".json,application/json">
        <p class="adm-small adm-muted">Restore merges previously approved additions. AI drafts always need individual approval.</p>
      </details>
      <label class="adm-label" for="tagFilter">Find a photo to tag</label>
      <input class="adm-field" id="tagFilter" type="search" placeholder="Title, year, or file name">
      <label class="adm-label" for="tagPhoto">Photo</label>
      <select class="adm-field" id="tagPhoto"></select>
      <div data-tag-editor>
        <figure class="tag-preview"><img data-tag-image alt=""><figcaption data-tag-source></figcaption></figure>
        <p class="adm-muted adm-small" data-tag-original></p>
        <form data-tag-form>
          <label class="adm-label" for="tagLabels">Additional tags</label>
          <input class="adm-field" id="tagLabels" type="text" placeholder="horse, county fair, Ferris wheel">
          <label class="adm-label" for="tagPeople">Additional people</label>
          <input class="adm-field" id="tagPeople" type="text" placeholder="Kevin, Lee">
          <p class="adm-small adm-muted">Separate tags and names with commas. These add to the names and tags already in the photo’s description.</p>
          <label class="tag-check"><input id="tagReplaceCaption" type="checkbox"> Use a reviewed caption instead of the original</label>
          <p class="adm-small adm-muted">Replacing a caption can change which names search finds. Names from the original caption are added to People for you to check; remove any that are wrong.</p>
          <label class="adm-label" for="tagCaption">Reviewed caption</label>
          <textarea class="adm-field" id="tagCaption" rows="4" disabled></textarea>
          <p class="adm-small" data-tag-review-state></p>
          <div class="adm-actions">
            <button class="adm-btn adm-primary" type="submit">Approve this photo</button>
            <button class="adm-btn" type="button" data-tag-next>Next photo</button>
            <button class="adm-btn adm-quiet" type="button" data-tag-reset>Discard this draft</button>
            <button class="adm-btn adm-quiet" type="button" data-tag-remove>Remove approved additions</button>
          </div>
        </form>
      </div>
      <details class="tag-help" data-tag-faces>
        <summary>Find people in local scans</summary>
        <div data-tag-face-tool></div>
      </details>
      <div class="tag-export">
        <h3>Save the approved additions</h3>
        <p data-tag-count></p>
        <button class="adm-btn adm-primary" type="button" data-tag-save>Save approved tags</button>
        <p class="adm-small adm-muted">Saved additions appear in the album for everyone. Draft suggestions stay out of search.</p>
        <button class="adm-btn" type="button" data-tag-export>Download a backup</button>
        <button class="adm-btn adm-quiet" type="button" data-tag-clear>Discard unsaved work</button>
      </div>
    </div>`;
  const $ = (selector) => container.querySelector(selector);
  const status = (text, error = false) => {
    if (disposed) return;
    $('[data-tag-status]').textContent = text;
    $('[data-tag-status]').className = error ? 'adm-error' : 'adm-muted';
  };
  let approved = empty();
  let drafts = empty();
  let defaults = empty();
  let savedMetadata = empty();
  let savedWarning = '';
  const conflicts = new Set();
  let photos;
  try {
    const config = { ...albumConfig, metadataUrl: false, approvedMetadata: null,
      manifestUrl: new URL(albumConfig.manifestUrl || 'data/library.json', ROOT).href };
    const library = await loadLibrary(config);
    photos = library.photos;
    if (!photos.length) throw new Error('Add photos to the album before tagging them.');
    if (albumConfig.metadataUrl !== false && albumConfig.metadataUrl !== null) {
      defaults = copy(await loadMetadata(new URL(albumConfig.metadataUrl || 'data/tags.json', ROOT)) || empty());
    }
    let remote = null;
    try { remote = await store.readApproved(); }
    catch { savedWarning = 'The saved additions could not be read. Check the connection; restore a backup if you have one.'; }
    savedUpdateTime = remote?.updateTime || '';
    savedMetadata = copy(remote?.document || defaults);
    approved = copy(savedMetadata);
    let state = null;
    try { state = await store.readDrafts(person.uid); }
    catch { savedWarning = savedWarning || 'Your unfinished work could not be read. Check the connection, then reload.'; }
    if (state && state.source !== undefined && state.source !== draftSource) state = null;
    if (state) {
      try {
        drafts = copy(validateMetadata(state.drafts));
        // Old work, including approvals awaiting a former shared save, remains
        // staged until the administrator explicitly saves it.
        const baseline = state.baseline ? validateMetadata(state.baseline) : empty();
        const reconciled = reconcileApproved(savedMetadata, validateMetadata(state.approved), baseline);
        approved = reconciled.approved;
        const knownIds = new Set(photos.map((photo) => String(photo.id)));
        for (const id of state.conflicts || []) if (knownIds.has(id)) conflicts.add(id);
        for (const conflict of reconciled.conflicts) {
          if (!knownIds.has(conflict.id)) continue;
          conflicts.add(conflict.id);
          if (!drafts.photos[conflict.id]) drafts.photos[conflict.id] = conflict.local || {};
        }
        if (conflicts.size) savedWarning = 'Saved additions changed while you were working. Review the marked photos before saving.';
      } catch {
        savedWarning = 'Your unfinished work could not be restored. Saved additions are still available; restore a backup if you have one.';
      }
    }
  } catch (error) {
    status(`Could not open tagging: ${error.message}`, true);
    const retry = document.createElement('button');
    retry.className = 'adm-btn'; retry.textContent = 'Try again';
    retry.addEventListener('click', () => location.reload());
    container.append(retry);
    return { destroy() { disposed = true; container.replaceChildren(); } };
  }
  if (disposed) return;
  const byId = new Map(photos.map((photo) => [String(photo.id), photo]));
  // Unfinished work is saved to drafts/<uid> a moment after each change.
  let draftTimer = 0;
  let draftWrite = Promise.resolve();
  const writeDrafts = ({ keepalive = false } = {}) => {
    draftTimer = 0;
    const state = { source: draftSource, approved, drafts, baseline: savedMetadata, conflicts: [...conflicts] };
    draftWrite = store.saveDrafts(person.uid, JSON.parse(JSON.stringify(state)), { by: person.email, keepalive })
      .then(() => { if (!disposed) $('[data-tag-storage-warning]').textContent = ''; })
      .catch(() => { if (!disposed) $('[data-tag-storage-warning]').textContent = 'Your unfinished work could not be saved just now. Download a backup before leaving.'; });
  };
  const save = () => {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(writeDrafts, 600);
  };
  const flushDrafts = () => { if (draftTimer) { clearTimeout(draftTimer); draftTimer = 0; } };
  // Leaving or reloading the page right after an edit still saves it.
  const saveNow = (closing = false) => { if (draftTimer) { clearTimeout(draftTimer); writeDrafts({ keepalive: closing === true }); } };
  const onPageHide = () => saveNow(true);
  const onHidden = () => { if (document.visibilityState === 'hidden') saveNow(true); };
  addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', onHidden);
  function updateCounts() {
    $('[data-tag-count]').textContent = `${count(approved)} photos have approved additions. ${count(drafts)} photos have drafts awaiting review.`;
    if (conflicts.size) $('[data-tag-count]').textContent += ` ${conflicts.size} changed saved photos need a decision before saving.`;
    $('[data-tag-export]').disabled = conflicts.size > 0;
    $('[data-tag-save]').disabled = conflicts.size > 0;
  }
  function renderOptions() {
    const query = $('#tagFilter').value.trim().toLocaleLowerCase();
    const visible = photos.filter((photo) => `${photo.title} ${photo.year || ''} ${photo.downloadName || ''} ${photo.id}`.toLocaleLowerCase().includes(query));
    $('#tagPhoto').replaceChildren(...visible.map((photo) => {
      const option = document.createElement('option');
      option.value = String(photo.id);
      option.textContent = `${conflicts.has(String(photo.id)) ? 'Review changes · ' : ''}${photo.year ? `${photo.year} · ` : ''}${photo.title}`;
      return option;
    }));
    if (visible.some((photo) => String(photo.id) === currentId)) $('#tagPhoto').value = currentId;
    currentId = $('#tagPhoto').value;
    $('[data-tag-editor]').hidden = !currentId;
    if (!currentId) status('No photos match that search.');
    else renderPhoto();
  }
  function renderPhoto() {
    const photo = byId.get(currentId);
    if (!photo) return;
    const values = drafts.photos[currentId] || approved.photos[currentId] || {};
    $('#tagLabels').value = (values.tags || []).join(', ');
    $('#tagPeople').value = (values.people || []).join(', ');
    const hasCaption = Object.hasOwn(values, 'caption');
    $('#tagReplaceCaption').checked = hasCaption;
    $('#tagCaption').disabled = !hasCaption;
    $('#tagCaption').value = hasCaption ? values.caption : photo.caption || '';
    const img = $('[data-tag-image]');
    img.alt = photo.title;
    img.onerror = () => {
      img.onerror = null;
      if (photo.thumbFallback || photo.fallback) img.src = new URL(photo.thumbFallback || photo.fallback, ROOT);
    };
    img.src = new URL(photo.thumb || photo.src, ROOT);
    $('[data-tag-source]').textContent = photo.caption ? `Original caption: ${photo.caption}` : 'No original caption yet.';
    const originals = [photo.tags?.length ? `Tags: ${photo.tags.join(', ')}` : '', photo.people?.length ? `People: ${photo.people.join(', ')}` : ''].filter(Boolean);
    $('[data-tag-original]').textContent = originals.length ? `From the original description · ${originals.join(' · ')}` : 'Add tags or people to make this photo easier to find.';
    updateReviewState();
  }
  function updateReviewState() {
    $('[data-tag-review-state]').textContent = conflicts.has(currentId) ? 'Saved additions changed. Approve your draft to replace them, discard the draft to keep the saved additions, or remove additions.' : drafts.photos[currentId] ? 'Draft · review and approve when ready.' : approved.photos[currentId] ? 'Approved · use Save approved tags to add it to search for everyone.' : 'No additions approved yet.';
    updateCounts();
  }
  function readFields() {
    const fields = { tags: uniqueLabels($('#tagLabels').value), people: uniqueLabels($('#tagPeople').value) };
    if ($('#tagReplaceCaption').checked) fields.caption = $('#tagCaption').value.trim();
    return fields;
  }
  function editDraft() {
    if (!currentId) return;
    drafts.photos[currentId] = readFields();
    save(); updateReviewState();
  }
  $('[data-tag-form]').addEventListener('input', editDraft);
  $('#tagReplaceCaption').addEventListener('change', () => {
    $('#tagCaption').disabled = !$('#tagReplaceCaption').checked;
    if ($('#tagReplaceCaption').checked) $('#tagPeople').value = uniqueLabels([...uniqueLabels($('#tagPeople').value), ...(byId.get(currentId)?.people || [])]).join(', ');
    editDraft();
  });
  $('#tagPhoto').addEventListener('change', () => { currentId = $('#tagPhoto').value; renderPhoto(); });
  $('#tagFilter').addEventListener('input', renderOptions);
  $('[data-tag-form]').addEventListener('submit', (event) => {
    event.preventDefault();
    approved.photos[currentId] = readFields();
    delete drafts.photos[currentId];
    conflicts.delete(currentId);
    save(); updateReviewState(); status('Approved. Use Save approved tags to add it to search for everyone.');
  });
  $('[data-tag-next]').addEventListener('click', () => {
    const select = $('#tagPhoto');
    select.selectedIndex = (select.selectedIndex + 1) % select.options.length;
    currentId = select.value; renderPhoto(); select.focus();
  });
  $('[data-tag-reset]').addEventListener('click', () => {
    delete drafts.photos[currentId]; conflicts.delete(currentId); save(); renderPhoto(); status('Draft discarded. Approved additions are kept.');
  });
  $('[data-tag-remove]').addEventListener('click', () => {
    delete approved.photos[currentId]; delete drafts.photos[currentId];
    conflicts.delete(currentId);
    save(); renderPhoto(); status('Removed from your next save. Original photo descriptions are kept.');
  });
  async function importFile(input, isApproved) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_IMPORT) { status('That file is too large. Choose a smaller draft file or backup.', true); input.value = ''; return; }
      const data = validateMetadata(JSON.parse(await file.text()));
      if (disposed) return;
      let added = 0; let skipped = 0;
      for (const [id, item] of Object.entries(data.photos)) {
        if (!byId.has(id)) { skipped++; continue; }
        if (isApproved) { approved.photos[id] = item; conflicts.delete(id); }
        else {
          const previous = drafts.photos[id] || approved.photos[id] || {};
          const retainedNames = Object.hasOwn(item, 'caption') && !Object.hasOwn(item, 'people') ? byId.get(id).people || [] : [];
          drafts.photos[id] = { ...previous, ...item, tags: uniqueLabels([...(previous.tags || []), ...(item.tags || [])]), people: uniqueLabels([...(previous.people || []), ...(item.people || []), ...retainedNames]) };
        }
        added++;
      }
      save(); renderPhoto();
      status(`${added} ${isApproved ? 'approved additions restored' : 'drafts imported for review'}.${skipped ? ` ${skipped} photos outside this album skipped.` : ''}`);
    } catch { status('Could not open that file. Choose a draft suggestions file or an approved backup.', true); }
    input.value = '';
  }
  $('#tagDraftFile').addEventListener('change', (event) => importFile(event.target, false));
  $('#tagApprovedFile').addEventListener('change', (event) => importFile(event.target, true));
  function downloadJSON(value, filename) {
    const url = URL.createObjectURL(new Blob([`${JSON.stringify(value, null, 2)}\n`], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = filename;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $('[data-tag-ai-list]').addEventListener('click', () => {
    const candidates = photos.flatMap((photo) => {
      let filename = photo.downloadName;
      if (!filename && albumConfig.source !== 'drive') {
        try { filename = decodeURIComponent(new URL(photo.download || photo.src, ROOT).pathname.split('/').pop()); } catch {}
      }
      if (!filename || /[\\/]/.test(filename) || !/\.(jpe?g|png)$/i.test(filename)) return [];
      return [{ id: photo.id, path: filename, title: photo.title, caption: photo.caption || '' }];
    });
    const names = new Map();
    for (const photo of candidates) names.set(photo.path.toLocaleLowerCase(), (names.get(photo.path.toLocaleLowerCase()) || 0) + 1);
    const mapped = candidates.filter((photo) => names.get(photo.path.toLocaleLowerCase()) === 1);
    const duplicates = candidates.length - mapped.length;
    if (!mapped.length) { status(duplicates ? 'The original file names are duplicated. Give each scan a unique name before making an AI photo list.' : 'No JPG or PNG original file names are available. Add scans to the album first.', true); return; }
    downloadJSON({ photos: mapped }, 'photo-list.json');
    status(`Downloaded a list of ${mapped.length} photos.${candidates.length !== photos.length ? ' Files without a JPG or PNG original name were skipped.' : ''}${duplicates ? ` ${duplicates} photos with duplicate file names were skipped; give each original a unique name first.` : ''} Use this list with the separate suggestion tool.`);
  });
  function reconcileSaved(latest) {
    const reconciled = reconcileApproved(latest, approved, savedMetadata);
    savedMetadata = copy(latest);
    approved = reconciled.approved;
    for (const conflict of reconciled.conflicts) {
      if (!byId.has(conflict.id)) continue;
      conflicts.add(conflict.id);
      if (!drafts.photos[conflict.id]) drafts.photos[conflict.id] = conflict.local || {};
    }
    save(); renderOptions();
  }
  let saving = false;
  $('[data-tag-save]').addEventListener('click', async () => {
    if (conflicts.size || saving) return;
    saving = true;
    const button = $('[data-tag-save]');
    button.disabled = true;
    status('Saving…');
    try {
      // Another admin (or another tab) may have saved since this one opened.
      const current = await store.readApproved();
      if ((current?.updateTime || '') !== savedUpdateTime) {
        savedUpdateTime = current?.updateTime || '';
        reconcileSaved(current?.document || defaults);
        if (conflicts.size) {
          status('Someone else saved tags while you were working. Review the marked photos before saving.', true);
          return;
        }
      }
      const result = await store.saveApproved(approved, { by: person.email, ifUpdateTime: savedUpdateTime });
      savedUpdateTime = result.updateTime;
      approved = copy(result.document);
      savedMetadata = copy(approved);
      save(); renderPhoto();
      status('Approved additions saved for everyone. Reopen the album to find them in search.');
    } catch (error) {
      if (error?.conflict) status('Someone else saved tags at the same moment. Press Save approved tags again to review their changes.', true);
      else if (error?.denied) status('Firebase said no. Check that you are still an admin, then reload this page.', true);
      else status(/fetch|network/i.test(error?.message || '') ? 'No connection just now. Your work is kept; try again in a moment.' : error.message, true);
    } finally {
      saving = false;
      if (!disposed) button.disabled = conflicts.size > 0;
    }
  });
  $('[data-tag-export]').addEventListener('click', () => {
    if (conflicts.size) { status('Resolve the changed saved photos before downloading a backup.', true); return; }
    downloadJSON(validateMetadata(approved), 'tags.json');
    status('Downloaded a backup of approved tags. Use Save approved tags to update the album for everyone.');
  });
  $('[data-tag-clear]').addEventListener('click', async () => {
    if (!confirm('Discard your drafts and unsaved approvals? Your saved additions will stay.')) return;
    flushDrafts();
    let latest;
    try {
      await draftWrite.catch(() => {});
      await store.clearDrafts(person.uid);
      latest = await store.readApproved();
    } catch {
      status('Your unfinished work could not be discarded just now. Try again.', true);
      return;
    }
    savedUpdateTime = latest?.updateTime || '';
    savedMetadata = copy(latest?.document || defaults);
    approved = copy(savedMetadata); drafts = empty();
    conflicts.clear();
    faces?.destroy?.(); faces = undefined;
    $('[data-tag-face-tool]').replaceChildren(); $('[data-tag-faces]').open = false;
    renderPhoto(); status('Unfinished work discarded. Saved additions are still available.');
  });
  $('[data-tag-faces]').addEventListener('toggle', async () => {
    if (!$('[data-tag-faces]').open || faces) return;
    faces = { loading: true };
    const faceContainer = $('[data-tag-face-tool]');
    try {
      const { mountFaceTool } = await import('./faces.js');
      if (disposed) return;
      faces = await mountFaceTool(faceContainer, { photos, onApprove: (named) => {
        if (disposed) return;
        for (const [id, additions] of Object.entries(named)) {
          if (!byId.has(id)) continue;
          const previous = drafts.photos[id] || approved.photos[id] || {};
          drafts.photos[id] = { ...previous, people: uniqueLabels([...(previous.people || []), ...(additions.people || [])]) };
        }
        save(); renderPhoto(); status('Names added to photo drafts. Review each photo before approving.');
      } });
    } catch (error) {
      faces = undefined; faceContainer.textContent = `Could not open face grouping: ${error.message}`;
    }
  });
  $('[data-tag-controls]').hidden = false;
  renderOptions(); status(savedWarning || 'Ready. Choose a photo, or import suggestions to review.', !!savedWarning);
  return { destroy() { disposed = true; saveNow(); removeEventListener('pagehide', onPageHide); document.removeEventListener('visibilitychange', onHidden); faces?.destroy?.(); container.replaceChildren(); } };
}
