import { $, icon, text, art, keys, time } from './ui.mjs?v=home1'
import {
  board,
  makeClip,
  defaultLane,
  ink,
  clipTypes,
  hooks as starters,
  materialize,
} from './clips.mjs?v=canvas1'
import { phrase } from './engine.mjs?v=canvas1'
import { Player } from './player.mjs?v=walk1'
import { Samples } from './sample.mjs?v=canvas1'
import * as cloud from './sync.mjs?v=walk1'

// Home is always an audition. Even if the instrument is connected, previews use
// an independent sample player and never send MIDI or change the active draft.
const samples = new Samples()
let audition, sleepTimer
const lengthOf = (s) =>
  s.bars && !s.camera && !s.arr ? (s.duration * [70, 116][s.id - 20]) / s.bpm : s.duration || 60

export function stopHomePreview() {
  if (!audition) return
  const { player, button, name, timer } = audition
  audition = null
  clearInterval(timer)
  player.halt(false)
  player.worker.terminate()
  samples.clear()
  // Let the room tail finish, then idle the audio graph until the next gesture.
  sleepTimer = setTimeout(() => samples.ctx?.suspend().catch(() => {}), 3200)
  button.classList.remove('isPlaying')
  button.setAttribute('aria-label', 'Listen to ' + name + ' with FM-1 samples')
  button.innerHTML = icon('play') + (button.id === 'homePlay' ? 'Listen' : '')
  const row = button.closest('.auditionRow')
  if (!row) return
  row.style.removeProperty('--elapsed')
  const status = row.querySelector('.previewTime')
  if (status) status.textContent = ''
}

async function listen(button, song, name) {
  const same = audition?.button === button
  stopHomePreview()
  const message = $('listenStatus')
  message.textContent = ''
  if (same) return
  if (
    song.arr &&
    !song.arr.some(
      (track, i) =>
        track.some((c) => c?.notes.length) &&
        song.tracks[i].vol &&
        !song.tracks[i].mute &&
        (!song.tracks.some((t) => t.solo) || song.tracks[i].solo),
    )
  ) {
    message.textContent = 'Add a hook or unmute a track in Compose to hear this song.'
    return
  }
  clearTimeout(sleepTimer)
  const stamp = button.closest('.auditionRow').querySelector('.previewTime')
  const duration = lengthOf(song)
  let player
  try {
    player = new Player(samples)
  } catch {
    message.textContent = 'This browser cannot start the preview.'
    return
  }
  button.classList.add('isPlaying')
  button.setAttribute('aria-label', 'Stop ' + name)
  button.innerHTML = icon('stop') + (button.id === 'homePlay' ? 'Stop' : '')
  if (stamp) stamp.textContent = 'Loading…'
  const current = (audition = { button, name, player, song })
  player.onend = () => {
    if (audition === current) stopHomePreview()
  }
  player.onerror = () => {
    if (audition !== current) return
    stopHomePreview()
    $('listenStatus').textContent = 'Couldn’t play this preview. Check your connection and try again.'
  }
  try {
    await player.start(song, 2, false)
    // Navigation or a second Listen click can win the race with sample loading.
    if (audition !== current) return
    const paint = () => {
      const row = button.closest('.auditionRow')
      const stamp = row.querySelector('.previewTime')
      row.style.setProperty('--elapsed', Math.min(1, player.elapsed / duration))
      if (stamp) stamp.textContent = time(player.elapsed) + ' / ' + time(duration)
    }
    paint()
    current.timer = setInterval(paint, 100)
  } catch {
    player.onerror()
  }
}
window.addEventListener('pagehide', stopHomePreview)

function soloClip(scene, hook) {
  const s = { ...scene, tracks: structuredClone(scene.tracks), name: hook.name }
  const lane = defaultLane[hook.type]
  s.density = s.complexity = s.variation = 50
  s.tracks[lane].mute = false
  s.tracks[lane].solo = true
  s.tracks[lane].vol ||= 80
  return board(
    s,
    s.tracks.map((_, i) => [i === lane ? makeClip(s, hook) : null]),
  )
}

// Show the first eight phrases of this particular arrangement.
function preview(s) {
  const rows = materialize(s, phrase)
  return (
    '<svg viewBox="0 0 560 212" aria-hidden="true">' +
    rows
      .map((r, i) =>
        r
          .slice(0, 8)
          .map((clip, k) => {
            const x = k * 70,
              y = 3 + i * 26
            return `<g fill="${ink[i]}"><rect x="${x}" y="${y}" width="66" height="22" rx="4" opacity="${clip?.notes.length ? 0.16 : 0.035}"/>${(clip?.notes || []).map((n) => `<rect x="${x + 3 + n.at * 7.4}" y="${y + 16 - (n.note % 17) * 0.76}" width="${Math.max(0.5, Math.min(8 - n.at, n.beats) * 7.2)}" height="2.4" rx="1.2"/>`).join('')}</g>`
          })
          .join(''),
      )
      .join('') +
    '</svg>'
  )
}
const age = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
function listenButton(name, hero = false) {
  return `<button class="${hero ? 'primary' : 'rowPlay'}" ${hero ? 'id="homePlay"' : ''} aria-label="Listen to ${text(name)} with FM-1 samples" title="Preview with FM-1 samples">${icon('play')}${hero ? 'Listen' : ''}</button>`
}
function figure(scene, h) {
  return makeClip(scene, h)
    .notes.map(
      (n) =>
        `<rect x="${3 + n.at * 8}" y="${23 - (n.note % 19)}" width="${Math.max(2, Math.min(8 - n.at, n.beats) * 7.8)}" height="2.6" rx="1" fill="currentColor"/>`,
    )
    .join('')
}
function hookRow(scene, h, i) {
  const lines = figure(scene, h)
  return `<div class="auditionRow homeHook" style="--t:${ink[defaultLane[h.type]]}">
    ${listenButton(h.name)}
    <button class="libraryLine" data-hook-index="${i}" aria-description="Place in Compose" title="Choose a slot in Compose">
      <span><b>${text(h.name)}</b> <small>${clipTypes[h.type]} · 2 bars</small></span>
      <svg class="homeFigure" aria-hidden="true" viewBox="0 0 72 30">${lines}</svg>${icon('plus')}
    </button>
  </div>`
}
function recentSong(s, i) {
  return `<div class="auditionRow">
   ${listenButton(s.name)}
   <button class="libraryLine" data-recent="${i}">${art(s.id, true)}
    <span><b>${text(s.name)}</b><small>${s.fromPhone ? 'iPhone camera' : s.camera ? 'Camera' : 'Song'} · ${keys[s.key]} · ${s.bpm} BPM</small></span>
    <small>${age(s.savedAt)}</small>${icon('arrow')}
   </button>
 </div>`
}
function projectRow(p, i) {
  const count = p.sections.reduce((total, s) => total + s.cues.length, 0)
  return `<button class="libraryLine projectLine" data-recent-project="${i}">
 ${icon('city')}<span><b>${text(p.name)}</b><small>${p.sections.length} ${p.sections.length === 1 ? 'section' : 'sections'} · ${count} ${count === 1 ? 'cue' : 'cues'}</small></span>
 <small>${age(p.savedAt)}</small>${icon('arrow')}</button>`
}
export function homePage({ scene, dirty, hasDraft, hw, open, library, hook, panel }) {
  $('workspace').addEventListener('close', stopHomePreview, { once: true })
  const all = cloud.songs(),
    mine = cloud.hooks(),
    phone = all.filter((s) => s.fromPhone),
    projects = cloud.projects().slice(0, 3)
  const hooks = (mine.length ? mine : starters).slice(0, 5)
  const latest = all.slice(0, 5 - projects.length)
  const resume = !hasDraft && all.length ? all[0] : scene
  const signed = !!cloud.account,
    local = signed && cloud.localCount()
  const card = (id, symbol, title, caption) =>
    `<button id="${id}">${icon(symbol)}<span><b>${title}</b><small>${caption}</small></span>${icon('arrow')}</button>`
  const guide = `<div class="firstSong">
    <div class="hookRoute" aria-hidden="true">
      <span>Daybreak<svg viewBox="0 0 72 30">${figure(scene, starters[0])}</svg></span>
      ${icon('arrow')}
      <span>${icon('plus')}</span>
    </div>
    <p>A hook is a short musical phrase. Try Daybreak, tap an empty slot in Compose, then press Play to hear your change.</p>
    <div><button id="firstHook" class="outline">${icon('spark')} Try Daybreak</button>
    <button id="seeExamples">Browse examples ${icon('arrow')}</button></div>
  </div>`
  // Firestore metadata updates can refresh Home while a preview is playing.
  const active = audition
  const focused = $('landing').contains(document.activeElement) ? document.activeElement : null
  $('landing').innerHTML =
    `<div class="welcome"><h1>Studio home</h1><button id="cloudStatus" class="outline">${icon('cloud')} ${signed ? 'Cloud · ' + text(cloud.summary()) : 'Set up cloud sync'}</button></div>
  <div class="startGrid">
    <div class="resume auditionRow${resume.name.length > 18 ? ' longTitle' : ''}">
      <div class="homeNotes">${preview(resume)}</div>
      <div class="homeInfo">
        <strong>${hasDraft ? (dirty ? 'Continue draft' : 'Last opened here') : resume !== scene ? 'Latest song' : 'Starter arrangement'}</strong>
        <h2 title="${text(resume.name)}">${text(resume.name)}</h2>
        <p>${keys[resume.key]} · ${resume.bpm} BPM · ${resume.bars ? resume.bars + ' bars' : '8 tracks'}${resume.fromPhone ? ' · iPhone' : ''}</p>
        <div class="heroActions">${listenButton(resume.name, true)}
         <button class="outline" id="resume">${icon('pad')} ${hasDraft ? 'Continue composing' : 'Open in Compose'}</button>
        </div>
        <div class="previewDetail">${icon('phones')} FM-1 samples <span class="previewTime"></span></div>
      </div>
    </div>
    <div class="quickStart">${card('createSong', 'plus', 'New song', 'Start blank or generate a piece')}${card('panelLaunch', 'keyboard', 'Play the FM-1', 'Explore the orange keyboard')}${card('cameraSong', 'camera', 'Camera composer', 'Turn movement into a melody')}${card('citySong', 'city', 'Score projects', 'Arrange music for Chicago 4D and more')}</div>
  </div>
  <div id="listenStatus" role="status"></div>
  ${local ? `<button class="moveLocal" id="importLocal">${icon('cloud')} Add ${local} local item${local === 1 ? '' : 's'} to this account ${icon('arrow')}</button>` : ''}
  <div class="homeLists">
    <section><div class="sectionHead"><h2>${projects.length ? 'Recent work' : latest.length ? 'Recent songs' : 'Your first song'}</h2><button id="allSongs">Library ${icon('arrow')}</button></div>
    ${
      [...latest.map((s) => ({ s })), ...projects.map((p) => ({ p }))]
        .sort((a, b) => (b.s || b.p).savedAt - (a.s || a.p).savedAt)
        .map(({ s, p }) => (p ? projectRow(p, projects.indexOf(p)) : recentSong(s, latest.indexOf(s))))
        .join('') || guide
    }
    </section>
    <section><div class="sectionHead"><h2>${mine.length ? 'My hooks' : 'Try a hook'}</h2><button id="allMyHooks">Hook palette ${icon('arrow')}</button></div>
      ${hooks.map((h, i) => hookRow(scene, h, i)).join('')}
    </section>
  </div>
  <div class="homeFoot">${card('linkPhone', 'mobile', phone.length ? 'iPhone camera songs' : 'Link iPhone', phone.length ? phone.length + ' in Library · Camera' : 'Sync scores from your phone')}${card('setupHardware', 'usb', hw ? 'FM-1 connected' : 'Connect FM-1', hw ? 'Manage or disconnect' : 'Use USB for live sound and recording')}</div>`
  function bind(button, song) {
    if (
      active &&
      !active.button.isConnected &&
      active.button.id === button.id &&
      JSON.stringify(active.song) === JSON.stringify(song)
    ) {
      button.replaceWith(active.button)
      button = active.button
      if (focused === button) button.focus({ preventScroll: true })
    }
    button.onclick = () => listen(button, song, song.name)
  }
  bind($('homePlay'), resume)
  $('resume').onclick = () => (resume === scene ? $('studio').click() : open(resume))
  $('createSong').onclick = () => $('new').click()
  $('panelLaunch').onclick = () => $('device').click()
  $('cameraSong').onclick = () => $('camera').click()
  $('citySong').onclick = () => $('chicago').click()
  $('allSongs').onclick = () => library('mine')
  $('allMyHooks').onclick = () => {
    $('studio').click()
    $(mine.length ? 'myHooks' : 'allHooks').click()
    if (getComputedStyle($('openPalette')).display !== 'none') $('palette').classList.add('expanded')
  }
  if ($('seeExamples')) $('seeExamples').onclick = () => library('examples')
  if ($('firstHook')) $('firstHook').onclick = () => hook(starters[0])
  $('linkPhone').onclick = () => (phone.length ? library('camera') : panel())
  $('setupHardware').onclick = () => $('connect').click()
  $('cloudStatus').onclick = panel
  if (local) $('importLocal').onclick = panel
  document.querySelectorAll('[data-recent]').forEach((b) => {
    const s = latest[b.dataset.recent]
    b.onclick = () => open(s)
    const play = b.previousElementSibling
    bind(play, s)
  })
  document.querySelectorAll('[data-recent-project]').forEach(
    (b) =>
      (b.onclick = () => {
        const p = projects[b.dataset.recentProject]
        const key = cloud.scoped('fm1.currentProject')
        const current = JSON.parse(localStorage.getItem(key) || '[]')
        if (current[0] !== p.projectId)
          localStorage.setItem(key, JSON.stringify([p.projectId, p.sections[0].key]))
        $('chicago').click()
      }),
  )
  document.querySelectorAll('[data-hook-index]').forEach((b, i) => {
    const h = hooks[i]
    b.onclick = () => hook(h)
    const play = b.previousElementSibling
    bind(play, soloClip(scene, h))
  })
  if (active && !active.button.isConnected) stopHomePreview()
  if (focused?.id) $(focused.id)?.focus({ preventScroll: true })
  $('landing').onclick = (e) => {
    if (!e.composedPath().some((node) => node.matches?.('#homePlay,.rowPlay'))) stopHomePreview()
  }
}

export function cloudPanel({ modal, notice, close }) {
  const a = cloud.account,
    n = cloud.localCount()
  modal(
    'Cloud sync',
    a
      ? `<p>Signed in as <b>${text(a.email)}</b></p><p>${text(cloud.summary())} · ${cloud.songs().length} songs · ${cloud.hooks().length} hooks · ${cloud.projects().length} projects</p>
 <p>Save a song or hook to sync it. Drafts stay on this device until you save. Deleting a synced item removes it from your account.</p>
 ${n ? `<button id="bring" class="primary filled">Move ${n} device items to this account</button>` : ''}
 <h3>iPhone camera</h3><p>Link once to send saved scores here. Each link allows uploads only. Camera images stay on your phone.</p>
 <button id="pair" class="outline filled">${icon('mobile')} Link iPhone</button><div id="deviceList"></div>
 <button id="logout" class="outline">Sign out</button>`
      : `<p>Sign in with the same Google account on each device. Saved songs, projects and hooks will sync automatically. You can also link your iPhone camera app.</p>
 <p>${n ? `You have ${n} local items. After sign-in, choose whether to move them to your account.` : 'Your current draft stays on this device.'}</p>
 <button class="primary filled" id="login">Continue with Google</button>`,
  )
  const run = (id, fn) =>
    ($(id).onclick = async (e) => {
      const b = e.currentTarget
      b.disabled = true
      try {
        await fn()
      } catch (err) {
        notice(err.message || 'Check your connection and try again.')
      } finally {
        b.disabled = false
      }
    })
  if (!a) {
    run('login', cloud.login)
    return
  }
  if (n)
    run('bring', async () => {
      notice('Moving saved songs, projects and hooks…')
      await cloud.importLocal()
      close()
      notice('Saved to cloud library')
    })
  run('logout', cloud.logout)
  run('pair', async () => {
    notice('Creating private link…')
    const { image, code } = await cloud.pair()
    modal(
      'Link iPhone',
      `<p>In FM1 Ambient Studio on iPhone, open <b>Saved → Link this iPhone</b> and scan this code. You can also copy the link and paste it there.</p>
   <img class="privateQR" src="${image}" alt="Private FM1 pairing code"><p>Keep this code private. Revoke this link anytime from Cloud sync.</p>
   <div class="dialogActions"><button id="copyPair" class="outline">Copy link</button><button class="primary" id="pairDone">Done</button></div>`,
    )
    run('copyPair', async () => {
      await navigator.clipboard.writeText(code)
      notice('Copied. Paste in the iPhone app.')
    })
    $('dialog').addEventListener(
      'close',
      () => {
        if ($('copyPair')) $('content').replaceChildren()
      },
      { once: true },
    )
    $('pairDone').onclick = close
  })
  const target = $('deviceList')
  cloud
    .deviceList()
    .then((list) =>
      list
        .sort((a, b) => b.created - a.created)
        .forEach((x) => {
          const b = document.createElement('button')
          b.textContent = 'Revoke link · ' + new Date(x.created).toLocaleString()
          b.onclick = async () => {
            if (confirm('Stop uploads through this link? Existing songs will stay in your library.'))
              try {
                await x.revoke()
                b.remove()
              } catch {
                notice('Could not revoke. Try again online.')
              }
          }
          target.append(b)
        }),
    )
    .catch(() => (target.textContent = 'Connect to manage devices.'))
}
