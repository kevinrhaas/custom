import { libraryKeys } from './panel-library.mjs'
import { createPanel } from './panel.mjs?v=follow1'
import { assignEdit, songRef, addFromLibrary } from './projects.mjs?v=orange1'
import * as cloud from './sync.mjs?v=walk1'
import { homePage, cloudPanel } from './home.mjs?v=orange1'
import { sketch } from './patterns.mjs?v=canvas1'
import { scenes, colors, design, sysex, modes, routes } from './engine.mjs?v=orange1'
import { Hardware, delay, programFor } from './hardware.mjs?v=orange1'
import { Player } from './player.mjs?v=walk1'
import { wav, midi, download, USB, score, portableMidi } from './files.mjs?v=orange1'
import {
  $,
  keys,
  art,
  options,
  icons,
  icon,
  range,
  mood,
  titles,
  text,
  time,
  pad,
} from './ui.mjs?v=home1'
import { Samples, timbres, voiceIndex, renderMix } from './sample.mjs?v=canvas1'
import { fresh, board, notes, rowsFrom, meter } from './clips.mjs?v=canvas1'
import { canvasEditor } from './canvas.mjs?v=walk1'
import { chicago } from './chicago.mjs?v=orange1'
import { openCamera } from './camera.mjs?v=walk1'
icons()
const hw = new Hardware(),
  usb = new USB(),
  sampler = new Samples(),
  player = new Player(sampler)
const dialog = $('dialog'),
  body = $('content'),
  workspace = $('workspace')
const draftKey = cloud.scoped('fm1.desk.2')
let panelSession
let cameraSession, projectSession, assignment
let scene = fresh(scenes[2]),
  route = 1,
  live = false,
  loop = false,
  dirty = false,
  draftFailed = false,
  busy = false,
  toastTimer,
  playing = '',
  recordTimer,
  lock
let page = 'studio',
  baseSong,
  historyStack = [],
  future = [],
  lastSnapshot,
  lastTime = 0,
  historyKey,
  playFrom = 0
let studioRoute = 1,
  chamberRoute = 3
const routeNames = ['1 part', '3 parts', '8 parts', 'Chamber']
const partNames = () => scene.tracks.map((t) => t.role)
const src = (id) => 'previews/' + pad(id + 1) + (scenes[id].chamber ? '.mp3?v=chamber1' : '.mp3')
const sampleAudition = new Samples()
let hearToken = 0,
  hearTimer
function stopHear() {
  hearToken++
  clearTimeout(hearTimer)
  sampleAudition.clear()
  $('hearStop').hidden = true
}
async function hear(clip, lane) {
  stopHear()
  const token = hearToken
  $('hearStop').hidden = false
  try {
    await sampleAudition.setup(scene)
    const start = performance.now() + 40
    if (token !== hearToken) return
    const period = ((60000 / scene.bpm) * meter(scene)) / 4
    for (const n of notes(scene, clip)) {
      const delay = period * n.at
      setTimeout(() => {
        if (token !== hearToken) return
        const t = start + delay
        sampleAudition.send([144 + lane, n.note, n.vel], t)
        setTimeout(
          () => {
            if (token === hearToken) sampleAudition.send([128 + lane, n.note, 0], t + n.beats * period)
          },
          Math.max(0, n.beats * period - 30),
        )
      }, delay)
    }
    hearTimer = setTimeout(stopHear, 8 * period + 220)
  } catch (e) {
    stopHear()
    error(e)
  }
}
$('hearStop').onclick = stopHear
const grid = canvasEditor({
  song: () => scene,
  change: changed,
  refresh: () => {
    setupParameters()
    describe()
  },
  hear,
  seek: jump,
  notify: notice,
  preset: instrument,
  loopRange: () => player.range,
})
$('hidePalette').onclick = () => $('palette').classList.remove('expanded')
function snapshot() {
  return JSON.stringify({ ...scene, route })
}
function persist() {
  try {
    localStorage.setItem(draftKey, JSON.stringify({ scene, route, dirty, baseSong }))
    if (draftFailed && dirty) $('draft').textContent = 'Draft · autosaved'
    draftFailed = false
  } catch {
    draftFailed = true
    $('draft').textContent = 'Draft · unsaved'
    notice('Browser storage full. Export your MIDI before leaving.')
  }
}
function state() {
  panelSession?.recordState()
  $('play').innerHTML = icon(playing ? 'pause' : 'play')
  $('play').disabled = busy
  $('liveMode').classList.toggle('on', live)
  $('previewMode').classList.toggle('on', !live)
  $('liveMode').setAttribute('aria-pressed', live)
  $('previewMode').setAttribute('aria-pressed', !live)
  $('record').hidden = !live
  $('record').innerHTML =
    icon(usb.recording ? 'stop' : 'record') + (usb.recording ? 'Finish WAV' : 'Rec')
  $('record').title = usb.recording ? 'Finish WAV' : 'Record FM-1 USB audio'
  $('disconnect').hidden = !(hw.ready || usb.ready)
  $('disconnect').disabled = busy
  if (page === 'camera' && cameraSession) cameraOutput()
  $('connect').classList.toggle('ready', !!hw.ready)
  $('connect').innerHTML = icon('usb') + (hw.ready ? 'FM-1 · V16' : 'Connect FM-1')
  $('loop').setAttribute('aria-pressed', loop)
  const range = player.range
  $('barLoop').hidden = !scene.arr
  $('barLoop').disabled = busy || usb.recording
  $('barLoop').setAttribute('aria-pressed', !!range)
  $('barLoop').textContent = range ? rangeLabel(range) : 'Loop bars'

  $('routing').innerHTML = icon('route') + routeNames[route]
  $('hint').textContent = live
    ? playing
      ? 'Live USB · Edits go to the FM-1'
      : player.paused
        ? 'Paused · FM-1 buffers in use'
        : 'Hardware · Play to send your mix'
    : 'Editable audio · Device untouched'
  document.body.classList.toggle('hardware', live)
  $('mixHint').textContent = live
    ? 'Stop restores voice and FX. Pan applies to stems and MIDI.'
    : 'Sample playback approximates FM-1 effects. Use Live FM-1 for hardware patches.'
  $('end').textContent = loop ? '∞' : time(displayDuration())
  $('wave').setAttribute('aria-valuemax', displayDuration())
  $('undo').disabled = !historyStack.length || busy || usb.recording
  $('redo').disabled = !future.length || busy || usb.recording
  $('draft').textContent = dirty
    ? draftFailed
      ? 'Draft · unsaved'
      : 'Draft · autosaved'
    : scene.savedAt
      ? cloud.account
        ? 'Cloud · ' + cloud.summary()
        : 'Saved in Library'
      : scene.arr
        ? 'Workspace'
        : 'Example copy'
  $('revert').disabled = !dirty
  grid.sync()
}
function describe() {
  if (scene.camera && !scene.arr) cameraCaption()
  else
    $('description').textContent = scene.arr
      ? scene.bars + ' bars · ' + scene.span + '/4'
      : scene.era
        ? scene.era + ' · Chamber'
        : titles[scene.id]
}
function displayDuration() {
  if (scene.arr || scene.camera) return (scene.bars * scene.span * 60) / scene.bpm
  return scene.bars ? (scene.duration * [70, 116][scene.id - 20]) / scene.bpm : scene.duration || 60
}
function changed(replan = true) {
  const now = performance.now(),
    key = document.activeElement?.id
  if (lastSnapshot && (key !== historyKey || now - lastTime > 450 || !key))
    historyStack.push(lastSnapshot)
  if (historyStack.length > 65) historyStack.shift()
  historyKey = key
  lastTime = now
  future = []
  dirty = true
  lastSnapshot = snapshot()
  if (replan) {
    fitRange()
    player.replan()
    if (!scene.arr) grid.draw()
  }
  if (!live) sampler.update(scene)
  state()
  persist()
}
function resetHistory() {
  historyStack = []
  future = []
  lastTime = 0
  lastSnapshot = snapshot()
}
async function undo(reverse = false) {
  const src = reverse ? future : historyStack,
    dst = reverse ? historyStack : future
  if (!src.length || usb.recording) return
  const resume = !!playing
  await stop()
  dst.push(snapshot())
  scene = JSON.parse(src.pop())
  route = scene.route
  dirty = true
  lastSnapshot = snapshot()
  lastTime = 0
  render()
  persist()
  if (resume) await play()
}
$('undo').onclick = () => guard(() => undo())
$('redo').onclick = () => guard(() => undo(true))
$('sceneTitle').onchange = (e) => {
  scene.name = e.target.value.trim() || 'Untitled song'
  e.target.value = scene.name
  changed(false)
}
function render() {
  fitRange()
  $('sceneTitle').value = scene.name
  describe()
  setupParameters()
  mixer()
  effects()
  grid.draw(true)
  state()
}
async function play() {
  stopHear()
  if (live && !hw.ready) return device()
  if (scene.arr && !scene.arr.some((row) => row.some((c) => c?.notes.length)))
    return notice('Add a hook to an empty slot before playing.')
  player.hw = live ? hw : sampler
  if (player.range) $('toast').hidden = true
  const paused = player.paused
  await player.start(scene, live ? route : 2, loop)
  if (!paused && playFrom) {
    player.seek(playFrom)
    playFrom = 0
  }
  playing = live ? 'live' : 'samples'
  keepAwake()
  state()
}
function pause() {
  player.halt(true)
  lock?.release()
  playing = ''
  state()
}
async function stop(restore = true) {
  stopHear()
  playing = ''
  player.halt(false)
  playFrom = 0
  lock?.release()
  if (usb.recording) await finishRecording()
  if (live && restore) await hw.restore()
  state()
}
function jump(beat) {
  if (usb.recording) return notice('Finish the recording before moving the playhead.')
  if (busy) return
  beat = Math.max(0, Math.min((displayDuration() * scene.bpm) / 60 - 0.05, beat))
  const range = player.range
  if (range && (beat < range.start * scene.span || beat >= range.end * scene.span)) {
    player.setRange(null)
    grid.showRange()
    state()
    notice('Bar loop off · playing outside the selection.')
  }
  if (playing) player.seek(beat)
  else {
    if (player.paused) player.halt(false)
    playFrom = beat
    guard(play)
  }
}
async function choose(next) {
  if (usb.recording) return notice('Finish the USB take before changing songs.')
  await stop()
  leave()
  assignment = null
  scene = structuredClone(next)
  route = scene.route ?? (scene.chamber ? chamberRoute : studioRoute)
  dirty = false
  loop = false
  player.setRange(null)
  baseSong = structuredClone(scene)
  resetHistory()
  render()
  persist()
  $('roll').scrollLeft = 0
}
async function setMode(next) {
  if (next === live) return
  if (next && !hw.ready) return device()
  if (usb.recording) return notice('Finish the USB recording first.')
  await stop()
  live = next
  player.hw = live ? hw : sampler
  state()
}
$('previewMode').onclick = () => guard(() => setMode(false))
$('liveMode').onclick = () => guard(() => setMode(true))
$('play').onclick = () => guard(() => (playing ? pause() : play()))
$('stop').onclick = () => guard(() => stop())
function rangeLabel({ start, end }) {
  return 'Loop ' + (start + 1) + (end === start + 1 ? '' : '–' + end)
}
function fitRange() {
  if (player.range && (!scene.arr || player.range.end > scene.bars)) {
    player.setRange(null)
    notice('Bar loop off · the selected bars no longer fit.')
  }
}
function selection() {
  const start = grid.selectedBar()
  return { start, end: start + 2 }
}
function useRange(range) {
  if (usb.recording || busy || !scene.arr) return
  player.continuous = loop = false
  player.setRange(range)
  grid.showRange()
  state()
  if (range && !playing) notice(rangeLabel(range) + ' · Press Play to rehearse.')
}
$('barLoop').onclick = () => {
  const range = player.range || selection()
  const labels = Array.from({ length: scene.bars }, (_, i) => i + 1)
  modal(
    'Loop bars',
    `<p>Repeat a passage on all tracks. Exports keep the full song.</p>
    <form id="rangeForm"><div class="loopFields">
    <label>First bar<select id="rangeFirst">${options(labels, range.start + 1, 1)}</select></label>
    <label>Last bar<select id="rangeLast">${options(labels, range.end, 1)}</select></label>
    </div><div class="loopShortcuts"><button type="button" id="loopClip">Selected clip</button>
    <button type="button" id="loopFull">Whole song</button><output id="rangeLength"></output></div>
    <div class="dialogActions"><button type="submit" id="applyRange" class="primary">Set loop</button>
    ${player.range ? '<button type="button" id="clearRange" class="outline">Turn off loop</button>' : ''}</div></form>
    <p>Press L to loop the selected two bars or turn off a loop. Shift + L opens this panel.</p>`,
  )
  const first = $('rangeFirst'),
    last = $('rangeLast')
  const update = (start, end) => {
    first.value = start
    last.value = end
    const count = end - start + 1
    const seconds = (count * scene.span * 60) / scene.bpm
    $('rangeLength').value =
      count +
      (count === 1 ? ' bar' : ' bars') +
      ' · ' +
      (seconds < 10 ? seconds.toFixed(1) + 's' : time(seconds))
  }
  first.onchange = () => update(+first.value, Math.max(+first.value, +last.value))
  last.onchange = () => update(Math.min(+first.value, +last.value), +last.value)
  $('loopClip').onclick = () => update(selection().start + 1, selection().end)
  $('loopFull').onclick = () => update(1, scene.bars)
  $('rangeForm').onsubmit = (e) => {
    e.preventDefault()
    close()
    useRange({ start: +first.value - 1, end: +last.value })
  }
  if ($('clearRange'))
    $('clearRange').onclick = () => {
      close()
      useRange(null)
    }
  update(range.start + 1, range.end)
}
$('loop').onclick = () => {
  if (player.range) {
    player.setRange(null)
    grid.showRange()
  }
  player.continuous = loop = !loop
  state()
}
$('revert').onclick = () =>
  guard(async () => {
    if (confirm('Revert to the last saved or initial arrangement?')) await choose(baseSong)
  })
player.onend = () => guard(() => stop())
player.onerror = (e) => {
  playing = ''
  state()
  error(e)
  if (!panelSession && live) hw.restore().catch(error)
}
hw.onlost = () => {
  panelSession?.lost()
  if (live && page === 'camera') cameraSession?.lost()
  if (live) {
    player.halt(false)
    playing = ''
    live = false
    player.hw = sampler
  }
  state()
  notice('USB MIDI disconnected. Reconnect your FM-1.')
}
usb.onlost = () => {
  clearTimeout(recordTimer)
  state()
  panelSession?.recordState()
  notice('FM-1 Audio disconnected.')
}
window.addEventListener('pagehide', () => {
  player.halt(false)
  stopHear()
  if (panelSession) panelSession.offline().catch(() => {})
  else if (live) hw.restore().catch(() => {})
})
window.addEventListener('beforeunload', (e) => {
  if (usb.recording || player.running || hw.changed.size || panelSession?.live) {
    e.preventDefault()
    e.returnValue = true
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && player.running) keepAwake()
})
window.onkeydown = (e) => {
  if (page === 'device') return
  if (dialog.open || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return
  if (e.key === 'Escape') {
    if (page !== 'studio') return $('studio').click()
    if ($('palette').classList.contains('expanded')) return $('palette').classList.remove('expanded')
    $('stop').click()
  }
  if (page === 'chicago' && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    $(e.shiftKey ? 'nextStep' : 'backStep')?.click()
  }
  if (page === 'saved' && e.key === '/') {
    e.preventDefault()
    $('filterLibrary').focus()
  }
  if (page !== 'studio') return
  const cmd = e.metaKey || e.ctrlKey
  if (!cmd && !e.altKey && e.key.toLowerCase() === 'l' && scene.arr && !e.repeat) {
    e.preventDefault()
    if (usb.recording) return notice('Finish the USB take before looping bars.')
    if (e.shiftKey) return $('barLoop').click()
    return useRange(player.range ? null : selection())
  }
  if (cmd && ['s', 'z', 'c', 'v', 'd'].includes(e.key.toLowerCase())) {
    e.preventDefault()
    const key = e.key.toLowerCase()
    if (key === 's') $('save').click()
    else if (key === 'z') $(e.shiftKey ? 'redo' : 'undo').click()
    else grid.action({ c: 'copy', v: 'paste', d: 'duplicate' }[key])
  }
  if (['Delete', 'Backspace'].includes(e.key)) {
    e.preventDefault()
    grid.action('remove')
  }
  if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
    e.preventDefault()
    $('play').click()
  }
}

function notice(msg) {
  clearTimeout(toastTimer)
  const status = $('statusMsg')
  if (dialog.open && status) {
    status.textContent = msg
    return
  }
  $('toast').textContent = msg
  $('toast').hidden = false
  toastTimer = setTimeout(() => ($('toast').hidden = true), 5500)
}
function modal(title, html, wide = false) {
  $('toast').hidden = true
  $('modalTitle').textContent = title
  dialog.className = wide ? 'wide' : ''
  body.innerHTML = html + '<div id="statusMsg" role="status"></div>'
  icons(body)
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function close() {
  dialog.close()
}

$('close').onclick = close
dialog.onclick = (e) => {
  if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left) close()
}
function error(e) {
  notice(e.message || String(e))
}
async function guard(f) {
  if (busy) return
  busy = true
  try {
    await f()
  } catch (e) {
    if (!panelSession && live && !playing && hw.ready && hw.changed.size) {
      try {
        await hw.restore()
      } catch {
        notice('Restore failed. Do not press SAVE. Reconnect the FM-1.')
        return
      }
    }
    error(e)
  } finally {
    busy = false
    state()
  }
}
window.addEventListener('unhandledrejection', (e) => error(e.reason))
function channelName(i) {
  const ch = routes[route][i],
    leader = routes[route].indexOf(ch)
  const p = programFor(scene, leader, route)
  return p === -1
    ? scene.voice.name
    : p < 0
      ? 'Voice ' + (ch + 1)
      : 'Preset ' + String(p + 1).padStart(3, '0')
}
function setupParameters() {
  const fixed = scene.bars && !scene.arr
  $('params').innerHTML =
    '<label><span>Tempo</span><div><input id="bpm" aria-label="Tempo in BPM" type="number" min="30" max="160" value="' +
    scene.bpm +
    '"><small>BPM</small></div></label>' +
    '<label><span>Key</span><select id="key">' +
    options(keys, scene.key) +
    '</select></label>' +
    '<label><span>Mood</span><select id="mode" title="Scale · ' +
    modes[scene.mode] +
    '" ' +
    (fixed ? 'disabled' : '') +
    '>' +
    options(mood, scene.mode) +
    '</select></label>' +
    ['complexity', 'intensity', 'variation', 'density']
      .map(
        (k) =>
          '<label><span>' +
          k[0].toUpperCase() +
          k.slice(1) +
          ' <output id="' +
          k +
          'Out">' +
          scene[k] +
          '</output></span><input type="range" id="' +
          k +
          '" aria-label="' +
          k +
          '" min="0" max="100" value="' +
          scene[k] +
          '" ' +
          (fixed && k !== 'intensity' ? 'disabled' : '') +
          '></label>',
      )
      .join('')
  for (const k of ['bpm', 'mode', 'key'])
    $(k).onchange = () => {
      scene[k] = k === 'bpm' ? Math.max(30, Math.min(160, Math.round(+$(k).value || 60))) : +$(k).value
      if (scene.camera || scene.arr) scene.duration = (scene.bars * scene.span * 60) / scene.bpm
      if (!scene.arr && scene.chamber && scene.era)
        scene.duration = (scene.span * scene.roots.length * 60) / scene.bpm + 4
      $(k).value = scene[k]
      $('mode').title = 'Scale · ' + modes[scene.mode]
      changed()
      if (scene.arr) grid.draw()
    }
  for (const k of ['complexity', 'intensity', 'variation', 'density'])
    range($(k), (v) => {
      scene[k] = v
      $(k + 'Out').textContent = v
      changed()
    })
}

const palette = ['#ffa47b', '#ef8f9e', '#c8a0ff', '#a09afc', '#80bafa', '#75dcd2', '#a0d798', '#efcc82']
function mixer() {
  $('channels').innerHTML = scene.tracks
    .map((t, i) => {
      const name = t.role
      const info = !live
        ? timbres[voiceIndex(scene, i)] + ' · Change sample'
        : 'Track ' +
          (i + 1) +
          ' · ' +
          t.role +
          ' · ' +
          channelName(i) +
          ' · Ch ' +
          (routes[route][i] + 1)
      return (
        '<div class="strip" style="--c:' +
        palette[i] +
        '">' +
        '<button class="instrument" id="inst' +
        i +
        '" title="' +
        text(info) +
        '">' +
        icon(['pad', 'bass', 'string', 'flute', 'keyboard', 'bell', 'pulse', 'air'][i]) +
        '<span>' +
        text(name) +
        '</span></button>' +
        '<div class="pan" id="panBox' +
        i +
        '"><b></b><input type="range" aria-label="' +
        name +
        ' pan" id="pan' +
        i +
        '" min="-100" max="100" value="' +
        t.pan +
        '"></div>' +
        '<div class="fader"><input type="range" min="0" max="100" aria-label="' +
        name +
        ' volume" value="' +
        t.vol +
        '" id="vol' +
        i +
        '"><i id="level' +
        i +
        '" class="meter" title="Note velocity"></i></div>' +
        '<div class="value" id="val' +
        i +
        '">' +
        t.vol +
        '</div><div class="ms">' +
        ['mute', 'solo']
          .map(
            (k) =>
              '<button class="' +
              k +
              (t[k] ? ' on' : '') +
              '" id="' +
              k +
              i +
              '" aria-label="' +
              k +
              ' ' +
              name +
              '" aria-pressed="' +
              t[k] +
              '">' +
              k[0].toUpperCase() +
              '</button>',
          )
          .join('') +
        '</div></div>'
      )
    })
    .join('')
  scene.tracks.forEach((t, i) => {
    $('inst' + i).onclick = () => instrument(i)
    const pan = () => {
      $('panBox' + i).style.setProperty('--angle', 135 + 1.35 * t.pan + 'deg')
      $('pan' + i).title =
        'Stem & MIDI pan · ' + (t.pan ? (t.pan < 0 ? 'L' : 'R') + Math.abs(t.pan) : 'Center')
    }
    pan()
    $('pan' + i).oninput = (e) => {
      t.pan = +e.target.value
      pan()
      changed(false)
      $('val' + i).textContent = t.pan === 0 ? 'C' : (t.pan > 0 ? 'R' : 'L') + Math.abs(t.pan)
    }
    $('pan' + i).onchange = () => {
      $('val' + i).textContent = t.vol
      notice(
        'Pan applies to sample playback, MIDI and stem mixes. For live pan use PRESETS → Voice → K3.',
      )
    }
    $('pan' + i).ondblclick = () => {
      t.pan = 0
      $('pan' + i).value = 0
      pan()
      changed(false)
    }
    $('vol' + i).oninput = (e) => {
      t.vol = +e.target.value
      $('val' + i).textContent = t.vol
      changed()
    }
    for (const k of ['mute', 'solo'])
      $(k + i).onclick = () => {
        t[k] = !t[k]
        $(k + i).classList.toggle('on', t[k])
        $(k + i).setAttribute('aria-pressed', t[k])
        changed()
      }
  })
}
const groups = [
  ['Reverb', 4, ['Type', 'Decay', 'Mix'], ['Room', 'Hall', 'Plate']],
  ['Delay', 8, ['Decay', 'Rate', 'Mix']],
  ['Chorus', 16, ['Rate', 'Depth', 'Mix']],
  ['Phaser', 20, ['Rate', 'Depth', 'Mix']],
  ['Filter', 0, ['Type', 'Cutoff', 'Resonance'], ['Low-pass', 'Band-pass', 'High-pass']],
]
function setFX(j, v) {
  scene.fx[j] = v
  changed(false)
  if (live && hw.ready && (playing || player.paused)) hw.fx(j, v)
}
function effects() {
  details()
  $('fx').innerHTML = groups
    .map(([name, k]) => {
      const on = scene.fx[k],
        v = scene.fx[k + (k ? 3 : 2)]
      return (
        '<div class="fxRow"><button id="power' +
        k +
        '" aria-label="Toggle ' +
        name +
        '" aria-pressed="' +
        !!on +
        '" class="power ' +
        (on ? 'on' : '') +
        '">' +
        icon('power') +
        '</button><button class="edit" id="edit' +
        k +
        '">' +
        name +
        icon('more') +
        '</button><output id="fxOut' +
        k +
        '">' +
        v +
        '</output><input type="range" aria-label="' +
        name +
        (k ? ' mix' : ' cutoff') +
        '" id="fx' +
        k +
        '" min="0" max="' +
        (k ? 100 : 107) +
        '" value="' +
        v +
        '" ' +
        (on ? '' : 'disabled') +
        '></div>'
      )
    })
    .join('')
  groups.forEach(([name, k, labels, enums]) => {
    range($('fx' + k), (v) => {
      setFX(k + (k ? 3 : 2), v)
      $('fxOut' + k).textContent = v
      details()
    })
    $('power' + k).onclick = () => {
      setFX(k, +!scene.fx[k])
      effects()
    }
    $('edit' + k).onclick = () => {
      modal(
        name,
        '<p>Shared stereo chain · MIDI CC ' +
          (70 + k) +
          '–' +
          (73 + k) +
          '</p>' +
          labels
            .map((label, i) => {
              const n = scene.fx[k + 1 + i]
              return (
                '<div class="row"><label for="sub' +
                i +
                '">' +
                label +
                '</label>' +
                (i === 0 && enums
                  ? '<select id="sub0">' + options(enums, n) + '</select>'
                  : '<input id="sub' +
                    i +
                    '" type="range" min="0" max="' +
                    (k === 0 ? (i === 1 ? 107 : 10) : 100) +
                    '" value="' +
                    n +
                    '"><output id="out' +
                    i +
                    '">' +
                    n +
                    '</output>') +
                '</div>'
              )
            })
            .join('') +
          '<button id="switchEffect" class="outline filled"></button>',
      )
      const label = () =>
        ($('switchEffect').textContent = scene.fx[k] ? 'Bypass ' + name : 'Enable ' + name)
      label()
      $('switchEffect').onclick = () => {
        setFX(k, +!scene.fx[k])
        label()
        effects()
      }
      labels.forEach((_, i) => {
        const edit = (v) => {
          setFX(k + 1 + i, v)
          if ($('out' + i)) $('out' + i).textContent = v
          effects()
        }
        if (!i && enums) $('sub0').onchange = (e) => edit(+e.target.value)
        else range($('sub' + i), edit)
      })
    }
  })
}
function details() {
  const more = $('effectDetails')
  if (more.hidden) return
  more.innerHTML = groups
    .map(
      ([name, k, labels, enums]) => `<section>
 <div class="rackTop"><b>${name}</b><button aria-label="Toggle ${name}" aria-pressed="${!!scene.fx[k]}" data-on="${k}">${icon('power')}</button></div>
 ${labels
   .map((label, j) => {
     const id = k + 1 + j,
       n = scene.fx[id]
     return `<label>${label}${!j && enums ? '<select id="detail' + id + '">' + options(enums, n) + '</select>' : `<output id="value${id}">${n}</output><input id="detail${id}" type="range" min="0" max="${k ? 100 : j === 1 ? 107 : 10}" value="${n}">`}</label>`
   })
   .join('')}</section>`,
    )
    .join('')
  more
    .querySelectorAll('[data-on]')
    .forEach((b) => (b.onclick = () => $('power' + b.dataset.on).click()))
  groups.forEach(([name, k, labels, enums]) =>
    labels.forEach((_, j) => {
      const id = k + 1 + j,
        el = $('detail' + id)
      const update = (v) => {
        setFX(id, v)
        if ($('value' + id)) $('value' + id).textContent = v
        if (id === k + (k ? 3 : 2)) {
          $('fxOut' + k).textContent = v
          const slider = $('fx' + k)
          slider.value = v
          slider.style.setProperty('--pct', (v / slider.max) * 100 + '%')
        }
      }
      if (!j && enums) el.onchange = () => update(+el.value)
      else range(el, update)
    }),
  )
}
$('fullEffects').onclick = () => {
  const el = $('effectDetails')
  el.hidden = !el.hidden
  $('fullEffects').setAttribute('aria-expanded', !el.hidden)
  $('fullEffects').textContent = el.hidden ? 'Show all' : 'Collapse'
  if (!el.hidden) {
    details()
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
}

async function keepAwake() {
  if (navigator.wakeLock)
    try {
      lock = await navigator.wakeLock.request('screen')
    } catch {}
}
function cameraOutput() {
  const output = live && hw.ready ? hw : sampler
  const onDevice = output === hw
  if (!cameraSession.setOutput(output, onDevice ? (studioRoute === 1 ? 3 : studioRoute) : 2)) return
  $('camLink').textContent = onDevice ? 'Disconnect FM-1' : hw.ready ? 'Use live FM-1' : 'Connect FM-1'
  $('camLink').onclick = onDevice ? disconnect : hw.ready ? () => guard(() => setMode(true)) : device
  $('camSample').hidden = !onDevice
  $('camSample').onclick = () => guard(() => setMode(false))
  $('camCloud').textContent = cloud.account ? 'Cloud · ' + cloud.summary() : 'Sign in for sync'
  $('camCloud').onclick = () => cloudPanel({ modal, notice, close })
  $('camWhere').textContent = cloud.account
    ? 'Saves to your cloud library.'
    : 'Saves in this browser. Sign in before recording to sync across devices.'
}
function disconnect() {
  if (cameraSession?.recording) return notice('Stop and save your camera take before disconnecting.')
  const during = usb.recording ? 'The current recording will finish and download as a WAV. ' : ''
  modal(
    'Disconnect FM-1?',
    '<p>' +
      during +
      'Playback will stop. Studio will restore the selected voice and shared effects, close the USB connection and switch to FM-1 samples. Other part programs may need to be reselected.</p><p>Leave the cable connected until this finishes.</p><div class="dialogActions"><button id="keepLink" class="outline">Cancel</button><button id="confirmUnlink" class="primary">Restore & disconnect</button></div>',
  )
  $('keepLink').onclick = close
  $('confirmUnlink').onclick = () =>
    guard(async () => {
      if (cameraSession?.recording) return notice('Finish your camera take first.')
      $('confirmUnlink').disabled = true
      $('keepLink').disabled = true
      notice('Restoring settings…')
      try {
        if (hw.ready) {
          await stop(false)
          if (panelSession) await panelSession.offline()
          else await hw.restore()
          hw.port.onstatechange = null
          await Promise.all([hw.input.close(), hw.port.close()])
          hw.ready = false
          hw.port = hw.input = null
          panelSession?.lost()
        } else if (usb.recording) await finishRecording()
        if (usb.ready) usb.disconnect()
        live = loop = false
        player.hw = sampler
        close()
        if (page === 'home') renderHome()
        notice('FM-1 disconnected · You can unplug USB now.')
      } finally {
        if ($('confirmUnlink')) $('confirmUnlink').disabled = $('keepLink').disabled = false
      }
    })
}
$('disconnect').onclick = disconnect
function device() {
  if ($('beatRail') && !$('beatRail').hidden) return notice('Finish your camera take first.')
  const connected = hw.ready
  modal(
    'FM-1 connection',
    '<p>' +
      (connected
        ? 'Verified FM-1_016 over USB MIDI. The selected voice and global FX were copied before playback.'
        : !navigator.requestMIDIAccess
          ? 'This browser has no Web MIDI connection. You can edit with FM-1 samples here. On iPhone use the native FM1 Ambient Studio app for direct USB playback.'
          : 'Use Chrome or Edge on your Mac. Connect the FM-1 over USB-C and allow MIDI with SysEx. The studio checks for official V16 before sending edits.') +
      '</p>' +
      '<div class="dialogActions"><button class="primary" id="link">' +
      (connected ? 'Use live FM-1' : 'Connect MIDI') +
      '</button><button class="outline" id="audio">' +
      (usb.ready ? 'Disconnect USB audio' : 'Enable USB audio') +
      '</button></div>' +
      '<p>Audio permission lets the browser identify the FM-1 Audio input. Only that input is used for recording. Listen through the synth or its headphones.</p>' +
      (connected
        ? '<div class="dialogActions"><button id="backup" class="outline">Download snapshot</button><button id="unlink" class="outline">Restore & disconnect</button></div>'
        : '') +
      '<h3>Performance setup</h3><p>In PRESETS, select Voice 1 on channel 1. In GLOBE, enable one Voice per numbered channel. Turn off Omni and leave the hardware sequencer stopped. Use 3 parts for the recorded setup or 8 for independent instruments.</p>' +
      '<p>Live FM design changes the selected edit buffer. Avoid SAVE on the synth. In Compose, press Stop to restore the original buffer and shared effects. In Device, return to Browser FM before unplugging. Program changes on other channels are temporary selections and may need to be reselected manually.</p>' +
      '<button class="outline" id="setup">Routing and standalone guide</button>',
  )
  $('link').disabled = !navigator.requestMIDIAccess
  $('link').onclick = () =>
    guard(async () => {
      if (!hw.ready) await hw.connect()
      if (page !== 'device') await setMode(true)
      close()
      if (panelSession) return panelSession.connected()
      if (page === 'home') renderHome()
      notice('FM-1_016 verified · Ready for live playback')
    })
  $('audio').onclick = () =>
    guard(async () => {
      if (usb.recording) return notice('Finish recording first.')
      if (usb.ready) {
        if (!confirm('Disconnect the FM-1 audio input? USB monitoring will stop.')) return
        usb.disconnect()
      } else await usb.connect()
      device()
      notice(usb.ready ? 'FM-1 Audio connected at 44.1 kHz.' : 'USB audio off.')
    })
  $('setup').onclick = routing
  if (connected) {
    $('backup').onclick = () =>
      download('FM1-live-snapshot.json', JSON.stringify(hw.snapshot, null, 2), 'application/json')
    $('unlink').onclick = disconnect
  }
}
$('connect').onclick = device
$('help').onclick = device
function routing() {
  modal(
    'Voice routing',
    '<div class="row"><label for="route">Live routing</label><select id="route">' +
      options(
        ['One part · Ch 1', 'Three parts · Ch 1–3', 'Eight parts · Ch 1–8', 'Chamber · Ch 1–2'],
        route,
      ) +
      '</select></div>' +
      '<p>One part uses one sound for all eight lines. Chamber uses the custom voice on channel 1 and the current string sound on channel 2. Select a sustained string preset on Voice 2 if needed. Three parts groups the lines on channels 1–3. Eight parts gives each line its own MIDI channel and preset.</p>' +
      '<div id="map"></div><p>Click a mixer instrument to choose its preset. The Volume fader shapes note velocity. In grouped modes, tracks sharing a channel also share a preset. Use the stem export for separate stereo positioning.</p>' +
      '<h3>Standalone playback</h3><p>The evolving scenes require this browser. A voice can be played independently. Back up a bank using GLOBE → Bank Export, select a user location you know is expendable, then load the patch and save it from the panel. No slot is assumed free. The app never sends a store or firmware command.</p>' +
      '<p>For a fixed sketch, record notes manually into a hardware pattern of up to 64 steps. Save with the panel and check the slot after a power cycle. None of the scenes has been verified as a standalone arrangement.</p>' +
      '<div class="dialogActions"><button id="receive" class="outline">Receive bank backup</button><button id="applyRoute" class="primary">Apply routing</button></div>',
  )
  const show = () => {
    const r = +$('route').value
    $('map').innerHTML = Array.from(new Set(routes[r]))
      .map(
        (ch) =>
          '<div class="row"><b>Ch ' +
          (ch + 1) +
          '</b><span class="label">' +
          partNames()
            .filter((_, k) => routes[r][k] === ch)
            .join(' · ') +
          '</span></div>',
      )
      .join('')
  }
  $('route').onchange = show
  show()
  $('applyRoute').onclick = () =>
    guard(async () => {
      await stop()
      route = +$('route').value
      if (scene.chamber) chamberRoute = route
      else studioRoute = route
      close()
      mixer()
      changed(false)
    })
  $('receive').onclick = () => {
    if (!hw.ready) return device()
    const listen = (e) => {
      const a = e.data
      if (a.length !== 4104 || a[0] !== 240 || a[1] !== 67 || a[3] !== 9 || a.at(-1) !== 247) return
      if (a.slice(6, -1).reduce((x, y) => x + y, 0) % 128)
        return notice('Bank checksum failed. Retry Export.')
      download('FM1-bank-' + Date.now() + '.syx', a)
      notice('Received 32 voices. Ready for the next bank.')
    }
    hw.input.addEventListener('midimessage', listen)
    dialog.addEventListener('close', () => hw.input.removeEventListener('midimessage', listen), {
      once: true,
    })
    $('receive').disabled = true
    notice('Listening. Choose GLOBE → Bank Export on the FM-1.')
  }
}
$('routing').onclick = routing
function instrument(i, hardwarePatch = false) {
  const ch = routes[route][i],
    lead = routes[route].indexOf(ch),
    p = programFor(scene, lead, route)
  if (!live && !hardwarePatch) {
    modal(
      partNames()[i] + ' · Sample sound',
      '<p>Recorded on the FM-1. This changes only the sample used for this track. Hardware programs are set separately.</p><div class="row"><label for="samplePick">Sample</label><select id="samplePick">' +
        options(timbres, voiceIndex(scene, i)) +
        '</select></div><div class="dialogActions"><button id="useSample" class="primary">Use sample</button><button id="hardwarePatch" class="outline">FM-1 preset</button></div>',
    )
    $('useSample').onclick = () => {
      scene.tracks[i].sample = +$('samplePick').value
      changed()
      close()
    }
    $('hardwarePatch').onclick = () => instrument(i, true)
    return
  }
  const names = Array.from({ length: 128 }, (_, i) => 'Preset ' + String(i + 1).padStart(3, '0'))
  const a =
    ch === 0
      ? ['FM · ' + scene.voice.name, ...names]
      : ['Current device preset', 'FM editor (channel 1 only)', ...names]
  modal(
    partNames()[i] + ' · Channel ' + (ch + 1),
    '<p>' +
      partNames()
        .filter((_, k) => routes[route][k] === ch)
        .join(', ') +
      ' ' +
      (route === 2 ? 'uses this channel.' : 'share this channel in the current routing.') +
      '</p><div class="row"><label for="preset">FM-1 preset</label><select id="preset">' +
      options(a, p, ch === 0 ? -1 : -2) +
      '</select></div>' +
      '<p>Numbers match the 128 locations on your FM-1. Program changes select a sound without saving it.</p><div class="dialogActions"><button class="primary" id="setPreset">Use preset</button>' +
      (ch === 0 ? '<button class="outline" id="openEditor">Design a voice</button>' : '') +
      '<button class="outline" id="mapBtn">Routing</button></div>',
  )
  if (ch !== 0) $('preset').querySelector('[value="-1"]').disabled = true
  $('setPreset').onclick = () =>
    guard(async () => {
      const v = +$('preset').value
      if (route === 3 && ch > 0) scene.stringProgram = v
      else if (route === 1 && ch > 0) {
        scene.foldPrograms ??= [-2, -2]
        scene.foldPrograms[ch - 1] = v
      } else scene.tracks[lead].program = v
      if (live && (playing || player.paused)) {
        if (v === -1) {
          hw.program(0, hw.originalProgram)
          await delay(130)
          await hw.patch(scene.voice)
        } else hw.program(ch, v)
      }
      close()
      mixer()
      changed()
    })
  if (!ch) $('openEditor').onclick = editor
  $('mapBtn').onclick = routing
}
function editor() {
  let v = structuredClone(scene.voice)
  function paint() {
    modal(
      'FM voice editor',
      '<p>Six operators · Voice 1 edit buffer. Algorithm 5 uses three pairs, each with a modulator feeding a carrier.</p>' +
        '<div class="row"><label>Starting voice</label><select id="color">' +
        options(['Current edit', ...colors.map((a) => a[0])], -1, -1) +
        '</select><input id="voiceName" aria-label="Voice name" value="' +
        text(v.name) +
        '" maxlength="10" type="text"></div>' +
        '<div class="row"><label for="algo">Algorithm</label><input type="number" id="algo" min="1" max="32" value="' +
        v.algorithm +
        '"><label for="feedback">Feedback</label><input type="number" min="0" max="7" value="' +
        v.feedback +
        '" id="feedback"></div>' +
        '<div style="overflow:auto"><div class="opTable">' +
        v.ops
          .map(
            (op, i) =>
              '<section><b>OP ' +
              (6 - i) +
              '</b>' +
              [
                [16, 'Level', 99],
                [18, 'Ratio', 31],
                [19, 'Fine', 99],
                [20, 'Detune', 14],
                [0, 'Attack rate', 99],
                [6, 'Sustain', 99],
                [3, 'Release rate', 99],
                [15, 'Velocity', 7],
              ]
                .map(
                  ([k, name, max]) =>
                    '<label>' +
                    name +
                    '<input type="number" data-op="' +
                    i +
                    '" data-k="' +
                    k +
                    '" min="0" max="' +
                    max +
                    '" value="' +
                    op[k] +
                    '"></label>',
                )
                .join('') +
              '</section>',
          )
          .join('') +
        '</div></div>' +
        '<div class="dialogActions"><button class="primary" id="applyVoice">Apply voice</button><button class="outline" id="testVoice">Test on FM-1</button><button class="outline" id="voiceSave">Export SysEx</button></div>',
      true,
    )
    $('color').onchange = (e) => {
      v = +e.target.value < 0 ? structuredClone(scene.voice) : design(+e.target.value)
      paint()
    }
    function read() {
      for (const input of body.querySelectorAll('input[type=number]')) {
        if (!input.value || !input.checkValidity()) throw Error('Check operator values and ranges.')
        if (input.dataset.op !== undefined) v.ops[input.dataset.op][input.dataset.k] = +input.value
      }
      v.name = $('voiceName').value.trim() || 'Untitled'
      v.algorithm = +$('algo').value
      v.feedback = +$('feedback').value
    }
    $('applyVoice').onclick = () =>
      guard(async () => {
        read()
        scene.voice = v
        scene.tracks[0].program = -1
        if (live && (playing || player.paused)) {
          hw.program(0, hw.originalProgram)
          await delay(140)
          await hw.patch(v)
        }
        close()
        mixer()
        changed()
      })
    $('testVoice').onclick = () =>
      guard(async () => {
        read()
        if (!live || !hw.ready) return notice('Connect MIDI and choose Live FM-1 first.')
        if (playing || player.paused || usb.recording)
          return notice('Stop playback before testing a voice.')
        hw.program(0, hw.originalProgram)
        await delay(145)
        await hw.patch(v)
        try {
          hw.send([144, 60, 67])
          await delay(1450)
        } finally {
          hw.send([128, 60, 0])
          await hw.restore()
        }
        notice('Test complete. Edit buffer restored.')
      })
    $('voiceSave').onclick = () =>
      guard(() => {
        read()
        download(v.name + '.syx', new Uint8Array(sysex(v)))
      })
  }
  paint()
}
$('patch').onclick = editor
let libraryTab = 'mine',
  filter = '',
  ordering = 'recent',
  auditionId,
  review = new Audio(),
  reviewPlayer
let matchTime = true
const favKey = cloud.scoped('fm1.favorites.1')
const favorites = () => JSON.parse(localStorage.getItem(favKey) || '[]')
const storeSongs = (items) => cloud.saveGroup(0, items)
const list = cloud.songs
function sameSong(x, y) {
  return x.syncId && y.syncId ? x.syncId === y.syncId : x.savedAt === y.savedAt
}
function storeCopy(song, name, replace = false) {
  const items = list()
  const data = { ...song, name, savedAt: Math.max(Date.now(), (items[0]?.savedAt || 0) + 1) }
  delete data.syncId
  const i = items.findIndex((x) => sameSong(x, song))
  data.songId = replace && i >= 0 ? song.songId || song.savedAt : crypto.randomUUID()
  if (replace && i >= 0) {
    items.splice(i, 1)
    const stars = favorites().map((id) => (id === 'p' + song.savedAt ? 'p' + data.savedAt : id))
    localStorage.setItem(favKey, JSON.stringify(stars))
  }
  storeSongs([data, ...items])
  return data
}
function archive() {
  if (!dirty) return
  const copy = storeCopy({ ...scene, route }, scene.name + ' · Draft')
  dirty = false
  return copy
}
$('save').onclick = () => {
  const exists = scene.savedAt && list().some((x) => sameSong(x, scene))
  modal(
    'Save song',
    `${assignment ? '<p>Save and assign to update just this cue and return to the project. Saving changes to an existing song updates every use of it.</p>' : ''}<p>Keep the arrangement, hooks, mix, sound settings and routing ${cloud.account ? 'in your cloud library.' : 'on this device. Turn on sync from Home to share across devices.'}</p>
 <input class="filled" type="text" maxlength="55" id="saveName" aria-label="Song name" value="${text(scene.name)}">
 <div class="dialogActions">${assignment ? '<button class="primary" id="saveAssign">' + (exists ? 'Save a copy & assign' : 'Save & assign') + '</button>' : ''}<button class="primary" id="commit">${exists ? 'Save changes' : 'Save to library'}</button>${exists ? '<button class="outline" id="copySong">Save a copy</button>' : ''}</div>`,
  )
  const save = (replace, goBack = false) =>
    guard(() => {
      const name = $('saveName').value.trim()
      if (!name) return notice('Enter a name.')
      const data = storeCopy({ ...scene, route }, name, replace)
      Object.assign(scene, { name, savedAt: data.savedAt, syncId: data.syncId, songId: data.songId })
      $('sceneTitle').value = name
      baseSong = structuredClone(data)
      dirty = false
      lastSnapshot = snapshot()
      persist()
      close()
      if (goBack && assignment) {
        const linked = assignEdit(assignment, data)
        assignment = null
        if (linked) setTimeout(() => $('chicago').click(), 0)
        else notice('Saved to Library. The original cue changed. Reassign it in Projects.')
      } else notice('Saved to Library · My songs')
    })
  if (assignment) $('saveAssign').onclick = () => save(false, true)
  $('commit').onclick = () => save(!!exists, !!assignment && !!exists)
  if (exists) $('copySong').onclick = () => save(false)
  $('saveName').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault()
      e.stopPropagation()
      $(assignment ? 'saveAssign' : 'commit').click()
    }
  }
  $('saveName').select()
}
$('new').onclick = () => {
  modal(
    'New composition',
    `<p>Start with sixteen bars. Any unsaved changes to the current song will go to My songs as a draft.</p>
 <div class="row"><label>Key <select id="newKey">${options(keys, scene.key)}</select></label><label>Mood <select id="newMood">${options(mood, scene.mode)}</select></label><label>Tempo <input id="newTempo" type="number" min="30" max="160" value="${scene.bpm}"></label></div>
 <div class="row"><label for="progression">Chord progression</label><select id="progression">${options(['Open · I – vi – IV – V', 'Rising · I – ii – IV – V', 'Drifting · I – IV – vi – IV', 'Return · I – V – vi – IV'], 0)}</select></div>
 <button id="emptySong" class="outline filled">${icon('plus')} Blank arrangement</button>
 <button id="newIdea" class="primary filled">${icon('spark')} Generate a full song</button>
 <button id="showExamples" class="outline filled">Browse examples</button>`,
  )
  $('showExamples').onclick = () => {
    close()
    libraryTab = 'examples'
    $('saved').click()
  }
  for (const id of ['emptySong', 'newIdea'])
    $(id).onclick = () =>
      guard(async () => {
        if (usb.recording) return notice('Finish recording first.')
        if (!$('newTempo').value || !$('newTempo').checkValidity()) return notice('Choose 30–160 BPM.')
        const s = fresh(
          scenes[2],
          id === 'emptySong',
          Math.floor(Math.random() * 10000) + 11,
          8,
          +$('progression').value,
        )
        s.key = +$('newKey').value
        s.mode = +$('newMood').value
        s.bpm = +$('newTempo').value
        s.duration = (s.bars * 240) / s.bpm
        archive()
        close()
        await choose(s)
        $('sceneTitle').select()
      })
}
async function recordingWav(id) {
  const res = await fetch(src(id))
  if (!res.ok) throw Error('Recording not available.')
  const ctx = new OfflineAudioContext(2, 1, 44100)
  const b = await ctx.decodeAudioData(await res.arrayBuffer())
  const data = new Float32Array(b.length * 2)
  for (let ch = 0; ch < 2; ch++) {
    const s = b.getChannelData(Math.min(ch, b.numberOfChannels - 1))
    for (let i = 0; i < b.length; i++) data[2 * i + ch] = s[i]
  }
  download(scenes[id].name + ' - original recording.wav', wav([data], b.sampleRate))
}
let libraryDisplay
function stopReview() {
  libraryDisplay?.destroy()
  libraryDisplay = null
  review.ontimeupdate = null
  review.pause()
  if (review.src.startsWith('blob:')) {
    URL.revokeObjectURL(review.src)
    review.removeAttribute('src')
  }
  if (reviewPlayer) {
    reviewPlayer.halt(false)
    reviewPlayer.worker.terminate()
    reviewPlayer = null
  }
  auditionId = null
}
function leave() {
  $('toast').hidden = true
  stopReview()
  workspace.dispatchEvent(new Event('close'))
  cameraSession = null
  projectSession = null
  workspace.replaceChildren()
  workspace.hidden = true
  $('desk').hidden = false
  page = 'studio'
  document
    .querySelectorAll('nav button')
    .forEach((b) => b.classList.toggle('current', b.id === 'studio'))
  history.replaceState(null, '', '#studio')
  window.scrollTo(0, 0)
}
function showPage(id, title, intro, html) {
  page = id
  workspace.className = id
  $('desk').hidden = true
  workspace.hidden = false
  workspace.innerHTML = `<div class="workTitle"><div><h1>${text(title)}</h1><p>${intro}</p></div><button class="outline" id="toSong">${icon('sliders')} Back to song</button></div><div id="area">${html}</div><div role="status" id="workStatus"></div>`
  $('toSong').onclick = () => $('studio').click()
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('current', b.id === id))
  icons(workspace)
  history.replaceState(null, '', '#' + (id === 'chicago' ? 'projects' : id))
  window.scrollTo(0, 0)
}
let rowsView = localStorage.getItem('fm1.library.view') === 'list'
function library() {
  showPage(
    'saved',
    'Library',
    (cloud.account ? 'Cloud library · ' + cloud.summary() : 'Device library · Turn on sync from Home') +
      '. Examples open as editable copies.',
    `
 <div id="shelves"><div class="switch"><button data-shelf="mine">My songs · ${list().length}</button><button data-shelf="camera">Camera</button><button data-shelf="stars">Favorites</button><button data-shelf="examples">Examples · ${scenes.length}</button></div>
 <input type="search" id="filterLibrary" aria-label="Search library" placeholder="Search songs, keys, tempo…" value="${text(filter)}"><select id="orderLibrary" aria-label="Sort library"><option value="recent">Recent first</option><option value="name">Name</option><option value="tempo">Tempo</option></select><button class="outline" id="libraryLayout" aria-label="Toggle list view"></button></div>
 <div id="reviewSource"></div><div id="shelf"></div>`,
  )
  const paintLayout = () => {
    $('shelf').classList.toggle('rowsView', rowsView)
    $('libraryLayout').textContent = rowsView ? 'Grid' : 'List'
    $('libraryLayout').setAttribute('aria-pressed', String(rowsView))
  }
  $('libraryLayout').onclick = () => {
    rowsView = !rowsView
    localStorage.setItem('fm1.library.view', rowsView ? 'list' : 'grid')
    paintLayout()
  }
  paintLayout()
  $('orderLibrary').value = ordering
  $('orderLibrary').onchange = (e) => {
    ordering = e.target.value
    cards()
  }
  $('filterLibrary').oninput = (e) => {
    filter = e.target.value
    cards()
  }
  workspace.querySelectorAll('[data-shelf]').forEach(
    (b) =>
      (b.onclick = () => {
        stopReview()
        libraryTab = b.dataset.shelf
        filter = $('filterLibrary').value = ''
        cards()
      }),
  )
  cards()
}
function cards() {
  const mine = list(),
    stars = favorites()
  workspace
    .querySelectorAll('[data-shelf]')
    .forEach((b) => b.classList.toggle('on', b.dataset.shelf === libraryTab))
  const key = (s) => (s.savedAt ? 'p' + s.savedAt : 'e' + s.id)
  const songs = (
    libraryTab === 'examples'
      ? scenes
      : libraryTab === 'camera'
        ? mine.filter((s) => s.camera)
        : libraryTab === 'stars'
          ? [...mine, ...scenes].filter((s) => stars.includes(key(s)))
          : mine
  ).filter((s) =>
    (
      s.name +
      ' ' +
      keys[s.key] +
      ' ' +
      (s.era || '') +
      ' ' +
      s.bpm +
      ' bpm ' +
      (s.camera ? 'camera' : '')
    )
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  )
  if (ordering === 'name') songs.sort((a, b) => a.name.localeCompare(b.name))
  if (ordering === 'tempo') songs.sort((a, b) => a.bpm - b.bpm)
  const label =
    libraryTab === 'examples'
      ? 'Original recordings · Listen here or edit a copy in Compose.'
      : libraryTab === 'stars'
        ? 'Examples play original recordings. Your songs use FM-1 samples.'
        : 'Your saved songs play through FM-1 samples here.'
  $('reviewSource').innerHTML = auditionId
    ? `<button id="stopReview">${icon('stop')} Stop</button> ${auditionId[0] === 'e' ? 'Original recording' : 'Sample playback'} · ${text(review.dataset.title)}`
    : label
  if (auditionId?.startsWith('e')) {
    $('reviewSource').insertAdjacentHTML(
      'beforeend',
      '<span id="elapsedReview"></span><input id="scrubReview" aria-label="Position in recording" type="range" min="0" max="1000" value="0"><label><input type="checkbox" id="matchReview"> Match position</label>',
    )
    $('scrubReview').oninput = (e) => {
      if (review.duration) review.currentTime = (review.duration * +e.target.value) / 1000
    }
    $('matchReview').checked = matchTime
    $('matchReview').onchange = (e) => (matchTime = e.target.checked)
    review.ontimeupdate = () => {
      if (!$('scrubReview') || !review.duration) return
      $('elapsedReview').textContent = time(review.currentTime) + ' / ' + time(review.duration)
      $('scrubReview').value = (review.currentTime / review.duration) * 1000
      $('scrubReview').style.setProperty('--pct', (review.currentTime / review.duration) * 100 + '%')
    }
    review.ontimeupdate()
  }
  if (libraryDisplay && auditionId) {
    if (reviewPlayer) $('reviewSource').insertAdjacentHTML('beforeend', '<span id="sampleTime"></span>')
    libraryDisplay.mount($('reviewSource'))
  }
  if ($('stopReview'))
    $('stopReview').onclick = () => {
      stopReview()
      cards()
    }
  if (!songs.length) {
    $('shelf').innerHTML =
      `<div class="empty">${icon('folder')}<h2>${filter ? 'No matches' : libraryTab === 'mine' ? 'Your songs will appear here' : libraryTab === 'camera' ? 'No camera pieces yet' : 'Star a song to find it here'}</h2><p>${filter ? 'Try a title, tempo or musical key.' : libraryTab === 'mine' ? 'Create a song from a hook or let your camera start one. Save it in Compose and it will appear here.' : libraryTab === 'camera' ? 'Keep the music and leave the video on your device.' : 'Use the star on a song or example.'}</p><div class="row"><button class="primary" id="returnCreate">${filter ? 'Clear search' : libraryTab === 'camera' ? 'Open camera' : 'Continue composing'}</button><button id="jumpExamples">Browse examples</button></div></div>`
    $('returnCreate').onclick = () => $(libraryTab === 'camera' ? 'camera' : 'studio').click()
    if (filter)
      $('returnCreate').onclick = () => {
        filter = $('filterLibrary').value = ''
        cards()
      }
    $('jumpExamples').onclick = () => workspace.querySelector('[data-shelf="examples"]').click()
    return
  }
  $('shelf').innerHTML = songs
    .map(
      (s) => `<article class="songcard">
 <div class="sleeve">${art(s.id)}<button class="star" aria-label="Favorite ${text(s.name)}" aria-pressed="${stars.includes(key(s))}">${icon('star')}</button><button class="listen" aria-label="Listen to ${text(s.name)}">${icon(auditionId === key(s) ? 'stop' : 'play')}</button></div>
 <div class="cardinfo"><small>${s.savedAt ? (s.fromPhone ? 'iPhone · ' : s.camera ? 'Camera · ' : 'Song · ') + new Date(s.savedAt).toLocaleDateString() : 'Example · Recording'}</small><h2>${text(s.name)}</h2><p>${keys[s.key]} · ${s.bpm} BPM · ${s.bars ? s.bars + ' bars' : time(s.duration || 60)}</p>
 <div class="actions"><button class="open outline">${s.savedAt ? 'Open' : 'Edit copy'}</button><button class="toDevice" aria-label="Open voice on FM-1 panel" title="Open voice on FM-1 panel">${icon('keyboard')}</button><button class="addToProject" aria-label="Add to score" title="Add to score">${icon('city')}</button>${s.savedAt ? '<button title="Duplicate" aria-label="Duplicate" class="dup">' + icon('copy') + '</button><button title="Delete" aria-label="Delete" class="del">' + icon('trash') + '</button>' : '<button class="originalWav" title="Download original recording as WAV" aria-label="Download original recording as WAV">' + icon('download') + ' WAV</button>'}</div></div></article>`,
    )
    .join('')
  for (const [i, el] of [...$('shelf').children].entries()) {
    const s = songs[i],
      id = key(s)
    el.querySelector('.open').onclick = () =>
      guard(async () => {
        archive()
        await choose(s)
      })
    el.querySelector('.toDevice').onclick = () => navigate('device', s)
    el.querySelector('.addToProject').onclick = () => addFromLibrary(s, { modal, notice, close })
    el.querySelector('.star').onclick = () => {
      localStorage.setItem(
        favKey,
        JSON.stringify(stars.includes(id) ? stars.filter((x) => x !== id) : [id, ...stars]),
      )
      cards()
    }
    el.querySelector('.listen').onclick = () =>
      guard(async () => {
        const same = auditionId === id,
          at = matchTime && auditionId?.startsWith('e') ? review.currentTime : 0
        stopReview()
        if (!same) {
          if (!s.savedAt) {
            const file = await fetch(src(s.id))
            if (!file.ok) throw Error('Could not load the example recording.')
            review.src = URL.createObjectURL(await file.blob())
            review.volume = 0.72
            await review.play()
            if (at) review.currentTime = Math.min(at, review.duration - 0.3)
          } else {
            reviewPlayer = new Player(sampler)
            reviewPlayer.onend = reviewPlayer.onerror = () => {
              stopReview()
              cards()
            }
            await reviewPlayer.start(s, 2, false)
          }
          libraryDisplay = libraryKeys(s, review, reviewPlayer)
          review.dataset.title = s.name
          auditionId = id
        }
        cards()
      })
    if (!s.savedAt) el.querySelector('.originalWav').onclick = () => guard(() => recordingWav(s.id))
    else {
      el.querySelector('.dup').onclick = () => {
        storeCopy(s, s.name + ' copy')
        library()
      }
      el.querySelector('.del').onclick = () => {
        const links = cloud
          .projects()
          .filter((p) => p.sections.some((section) => section.cues.some((c) => c.id === songRef(s))))
        if (links.length)
          return notice(
            'Replace this song in ' + links.map((p) => p.name).join(', ') + ' before deleting it.',
          )
        if (
          !confirm(
            'Delete “' +
              s.name +
              '” from ' +
              (cloud.account ? 'your synced library on all devices' : 'this browser') +
              '?',
          )
        )
          return
        if (auditionId === id) stopReview()
        storeSongs(list().filter((x) => !sameSong(x, s)))
        if (sameSong(scene, s)) {
          delete scene.syncId
          delete scene.savedAt
          dirty = true
          persist()
        }
        library()
      }
    }
  }
}
review.onended = () => {
  if (page === 'saved') {
    stopReview()
    cards()
  }
}
function navigate(id, source) {
  return guard(async () => {
    if (id === page) return
    if (usb.recording) return notice('Finish the USB take first.')
    if ($('beatRail') && !$('beatRail').hidden) return notice('Finish or cancel your camera take first.')
    if (panelSession) {
      await panelSession.destroy()
      panelSession = null
    }
    if (page === 'studio') await stop()
    stopHear()
    leave()
    if (id === 'studio') {
      state()
      return
    }
    if (id === 'device') {
      showPage(id, 'Play the FM-1', '', '<div id="machine"></div>')
      panelSession = createPanel($('machine'), {
        source, scene, hw, connect: device, modal, close, notice, list, usb,
        capture: (name) => guard(async () => {
          if (usb.recording) return finishRecording(name)
          if (!panelSession?.live) return notice('Choose Live FM-1 before recording over USB.')
          if (!usb.ready) await usb.connect()
          await usb.ctx.resume()
          if (!panelSession?.live) return
          usb.start()
          recordTimer = setTimeout(() => {
            if (usb.recording) guard(() => finishRecording(name))
          }, 600000)
          notice('Recording the FM-1 in stereo. Finish WAV saves the take. Limit 10 minutes.')
        }),
        draftKey: cloud.scoped('fm1.panel.1'),
        signedIn: !!cloud.account,
        save: (song, name) => storeCopy(song, name),
        compose: (song) => guard(async () => {
          archive()
          await panelSession.destroy()
          panelSession = null
          await choose(song)
        }),
      })
      return
    }
    if (id === 'home') return home()
    if (id === 'saved') return library()
    if (id === 'chicago')
      return (projectSession = await chicago(
        (_, html) =>
          showPage(
            id,
            'Score projects',
            'Arrange songs and recordings into sections. Play a single chapter or the whole score.',
            html,
          ),
        async (data, target) => {
          archive()
          if (data.song) {
            await choose(data.song)
            assignment = target
            notice(target ? 'Edit this cue, then choose Save → Save & assign.' : 'Opened in Compose.')
            return
          }
          const s = structuredClone(scenes[data.source - 1])
          s.name = data.title
          s.bpm = data.bpm
          s.cue = data.id
          s.complexity = s.density = s.variation = 50
          s.tracks.forEach((t) => (t.vol = 80))
          const [beats, events, mode] = data.parts
          s.mode = mode
          board(s, rowsFrom(s, beats, events))
          await choose(s)
          assignment = target
          notice(
            target
              ? 'Edit this cue, then choose Save → Save & assign.'
              : 'Opened the Chicago cue as an editable copy.',
          )
        },
        { modal, close, notice, connect: () => cloudPanel({ modal, close, notice }) },
      ))
    const cameraRoute = live ? (studioRoute === 1 ? 3 : studioRoute) : 2
    cameraSession = openCamera(
      (_, html) =>
        showPage(
          id,
          'Camera composer',
          'Record a performance or compose from the colors in view. Only the score is saved.',
          html,
        ),
      async (piece) => {
        archive()
        const saved = storeCopy({ ...piece, route: live ? cameraRoute : studioRoute }, piece.name)
        await choose(saved)
        notice(
          cloud.account
            ? 'Saved to Library · Camera. Play or edit the score here.'
            : 'Saved on this device · Library → Camera. Sign in from Home to sync.',
        )
      },
      live ? hw : sampler,
      cameraRoute,
    )
  })
}
for (const id of ['home', 'studio', 'device', 'saved', 'chicago', 'camera']) $(id).onclick = () => navigate(id)

async function finishRecording(name = panelSession?.name || scene.name) {
  clearTimeout(recordTimer)
  const chunks = await usb.stop()
  if (chunks.some((a) => a.some((v) => Math.abs(v) > 0.00002))) {
    download(name + ' - FM1 USB.wav', wav(chunks, usb.ctx.sampleRate))
    notice('USB recording finished.')
  } else notice('No signal from FM-1 Audio. Check the instrument level and USB connection.')
  state()
}
async function record() {
  if (usb.recording) return finishRecording()
  if (!hw.ready || !live) return device()
  if (!usb.ready) await usb.connect()
  await usb.ctx.resume()
  if (player.range) {
    player.setRange(null)
    grid.showRange()
  }
  usb.start()
  recordTimer = setTimeout(() => {
    if (usb.recording) finishRecording()
  }, 600000)
  try {
    if (!playing) await play()
  } catch (e) {
    await finishRecording()
    throw e
  }
  notice('Recording USB audio. Press the record button again to save WAV. Maximum 10 minutes.')
}
$('record').onclick = () => guard(record)
async function stemMix() {
  if (!hw.ready || !live) return notice('Connect your FM-1 and select Live FM-1 first.')
  if (playing || usb.recording || player.paused) return notice('Stop playback and recording first.')
  if (!usb.ready) await usb.connect()
  const length = +document.getElementById('bars').value
  const mix = new Float32Array(44100 * length * 2)
  const notes = score(scene, 2, length - 3)
  let cancel = false
  modal(
    'Mixing hardware takes',
    '<p id="stemProgress"></p><button class="outline" id="cancel">Cancel</button>',
  )
  const abort = () => (cancel = true)
  $('cancel').onclick = abort
  dialog.addEventListener('close', abort, { once: true })
  const active = new Set()
  keepAwake()
  try {
    await hw.effects(scene.fx)
    for (let i = 0; i < 8; i++) {
      const lane = notes.filter((n) => n.track === i)
      if (!lane.length) continue
      if (cancel) return
      const t = scene.tracks[i],
        p = t.program
      $('stemProgress').textContent =
        'Recording ' +
        (i + 1) +
        ' / 8 · ' +
        partNames()[i] +
        '. Leave the USB cable connected and keep this tab in front.'
      if (p === -1) {
        hw.program(0, hw.originalProgram)
        await delay(150)
        await hw.patch(scene.voice)
      } else {
        hw.program(0, p)
        await delay(220)
      }
      const events = lane
        .flatMap((e) => [
          [e.at, [144, e.note, e.vel]],
          [e.off, [128, e.note, 0]],
        ])
        .sort((a, b) => a[0] - b[0])
      usb.start()
      const start = performance.now() + 120
      while (!cancel && performance.now() < start + 1000 * length) {
        while (events.length && start + (events[0][0] * 60000) / scene.bpm < performance.now() + 180) {
          const [at, msg] = events.shift()
          hw.send(msg, start + (at * 60000) / scene.bpm)
          active.add(msg[1])
        }
        await delay(28)
      }
      if (!hw.port.clear) await delay(190)
      hw.port.clear?.()
      for (const note of active) hw.send([128, note, 0])
      active.clear()
      const chunks = await usb.stop()
      if (cancel) return
      let sample = -Math.round(44100 * 0.12) * 2
      const pan = t.pan / 100
      for (const block of chunks)
        for (let j = 0; j < block.length; j += 2, sample += 2) {
          if (sample < 0 || sample >= mix.length) continue
          const l = block[j],
            r = block[j + 1]
          mix[sample] += pan < 0 ? l + r * -pan : l * (1 - pan)
          mix[sample + 1] += pan > 0 ? r + l * pan : r * (1 + pan)
        }
    }
    let peak = 0
    for (const v of mix) peak = Math.max(peak, Math.abs(v))
    if (peak < 0.00001) throw Error('No signal detected in the stem mix.')
    for (let k = 0; k < mix.length; k++) mix[k] *= (0.85 / peak) * Math.min(1, (mix.length - k) / 88200)
    download(scene.name + ' - FM1 multitrack.wav', wav([mix], 44100))
    close()
  } finally {
    if (usb.recording) await usb.stop()
    if (hw.ready) {
      if (!hw.port.clear) await delay(190)
      hw.port.clear?.()
      for (const note of active) hw.send([128, note, 0])
      await hw.restore()
    }
    lock?.release()
    if (cancel) close()
  }
}
$('export').onclick = () => {
  modal(
    'Export soundscape',
    '<h3>Arrangement</h3><p>MIDI includes the tempo, eight tracks, program changes, shared effects and the active custom voice when selected. SysEx contains the edited voice only.</p>' +
      '<div class="dialogActions"><button class="primary" id="mid">8-track MIDI</button><button class="outline" id="routed">Routed MIDI</button><button class="outline" id="syx">Voice SysEx</button><button id="steps" class="outline">64-step chart</button></div>' +
      '<h3>Portable MIDI</h3><p>A single channel of notes for external players. No patch or effects changes.</p><div class="dialogActions"><button class="outline" id="mobileMidi">Download MIDI</button><button class="outline" id="hookMidi" hidden>Two-bar hook</button><button class="primary" id="shareMidi" hidden>Share MIDI</button></div>' +
      '<h3>Audio</h3><p>Sample WAV renders your notes, mix and effects here. Record USB captures the actual hardware output.</p><div class="dialogActions"><button class="primary" id="mixWav">Sample WAV</button><button class="outline" id="rwav">' +
      (usb.recording ? 'Finish WAV' : 'Record USB') +
      '</button></div>' +
      '<h3>Multitrack WAV</h3><p>Records the unmuted instruments in separate passes through Voice 1, then applies stereo pan. Uses the eight-part preset assignments. Allow up to eight times the duration.</p>' +
      '<div class="row"><select id="bars" aria-label="Render length"><option value="15">15 seconds</option><option value="60">60 seconds</option><option value="120">2 minutes</option></select><button id="stem" class="outline">Record stem mix</button></div>',
  )
  $('steps').onclick = () => download(scene.name + ' - 64 steps.txt', sketch(scene), 'text/plain')
  $('syx').onclick = () => download(scene.voice.name + '.syx', new Uint8Array(sysex(scene.voice)))
  const saveMidi = (r) =>
    download(scene.name + '.mid', midi(scene, r, hw.effectCh ?? 1, displayDuration()), 'audio/midi')
  $('mid').onclick = () => saveMidi(2)
  $('routed').onclick = () => saveMidi(route)
  const portable = new File(
    [portableMidi(scene)],
    scene.name.replace(/[/\\]/g, '-') + ' - portable.mid',
    { type: 'audio/midi' },
  )
  $('mobileMidi').onclick = () => download(portable.name, portable)
  $('hookMidi').hidden = !scene.arr && !scene.camera?.form?.[0]?.hook
  $('hookMidi').onclick = () =>
    download(scene.name + ' - hook.mid', portableMidi(scene, true), 'audio/midi')
  const share = { files: [portable] }
  $('shareMidi').hidden = !(navigator.share && navigator.canShare?.(share))
  $('shareMidi').onclick = async () => {
    try {
      await navigator.share(share)
    } catch (e) {
      if (e.name !== 'AbortError') notice('Sharing unavailable. Choose Download MIDI to save to Files.')
    }
  }
  $('rwav').onclick = () =>
    guard(async () => {
      close()
      await record()
    })
  $('stem').onclick = () => guard(stemMix)
  $('mixWav').onclick = () =>
    guard(async () => {
      if (playing || usb.recording) return notice('Stop playback before rendering the mix.')
      $('mixWav').disabled = true
      try {
        notice('Rendering sample mix…')
        const result = await renderMix(structuredClone(scene), displayDuration(), score)
        download(scene.name + ' - samples.wav', wav([result], 44100))
        notice('WAV ready · FM-1 samples')
      } finally {
        if ($('mixWav')) $('mixWav').disabled = false
      }
    })
}
const canvas = $('wave'),
  ctx = canvas.getContext('2d'),
  signal = new Float32Array(2048)

function seek(f) {
  jump((Math.max(0, Math.min(1, f)) * displayDuration() * scene.bpm) / 60)
}
canvas.onclick = (e) => seek(e.offsetX / canvas.clientWidth)
canvas.onkeydown = (e) => {
  if (['ArrowLeft', 'ArrowRight'].includes(e.key))
    jump(player.position + (e.key === 'ArrowRight' ? scene.span : -scene.span))
}
let captionSource, captionBar
function cameraCaption(k = -1) {
  const el = $('description'),
    c = scene.camera,
    part = c.form?.[k]
  if (captionSource === c && captionBar === k) return
  captionSource = c
  captionBar = k
  el.textContent = part
    ? k + 1 + ' / ' + scene.bars + ' · ' + part.movement + ' · '
    : c.style + ' · ' + scene.bars + ' bars · '
  const names = part ? [part.theme, part.reply].filter(Boolean) : c.labels
  names.forEach((name, i) => {
    if (i) el.append(part ? ' + ' : ', ')
    const span = document.createElement('span')
    span.textContent = name
    span.style.color = c.colors?.find((t) => t.name === name)?.hex || 'inherit'
    el.append(span)
  })
  if (part?.memory) el.append(' · echo')
  else if (part?.returning) el.append(' · variation')
}
let lastFrame = 0
function paint(now) {
  requestAnimationFrame(paint)
  if (now - lastFrame < 40) return
  lastFrame = now
  if (page !== 'studio') return
  const position =
    player.range && !playing && !player.paused ? player.range.start * scene.span : player.position
  grid.tick(position, !!playing)
  const t = player.range ? (position * 60) / scene.bpm : player.elapsed,
    d = displayDuration()
  $('time').textContent = time(t)
  if (scene.camera?.form && !scene.arr)
    cameraCaption(playing || player.paused ? Math.floor(player.beat / scene.span) % scene.bars : -1)
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    scale = window.devicePixelRatio || 1
  if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, w, h)
  canvas.setAttribute('aria-valuenow', Math.min(d, Math.floor(t)))

  const source = live ? usb.analyser : sampler.analyser
  if (source) source.getFloatTimeDomainData(signal)
  const bars = Math.floor(w / 3)
  for (let i = 0; i < bars; i++) {
    const f = i / bars
    let v = 0
    if (source && playing) {
      for (let j = Math.floor(f * 2048); j < Math.floor(((i + 1) * 2048) / bars); j++)
        v = Math.max(v, Math.abs(signal[j]))
    } else if (scene.arr) {
      const col = Math.floor(f * scene.arr[0].length)
      v = scene.arr.reduce(
        (a, row) =>
          a +
          (row[col]?.notes.some((e) => Math.abs(e.at - (f * scene.arr[0].length - col) * 8) < 0.25)
            ? 0.055
            : 0),
        0,
      )
    }
    const height = Math.max(2, h * Math.min(1, Math.sqrt(v * (live && playing ? 18 : 1))))
    ctx.fillStyle = f <= (t % d) / d ? '#ffa57d' : '#858697'
    ctx.fillRect(i * 3, (h - height) / 2, 1.7, height)
  }
  for (let i = 0; i < 8; i++) {
    const v = Math.max(
      0,
      ...player.active.filter((e) => e.track === i && e.at <= player.beat).map((e) => e.vel * 0.83),
    )
    $('level' + i).style.setProperty('--level', v + '%')
  }
}
try {
  const saved = JSON.parse(localStorage.getItem(draftKey))
  if (saved?.scene) {
    scene = saved.scene
    route = saved.route
    dirty = saved.dirty
    baseSong = saved.baseSong
  }
} catch {}
baseSong ??= structuredClone(scene)
resetHistory()
render()
requestAnimationFrame(paint)

function home() {
  showPage('home', 'Home', '', '<div id="landing"></div>')
  renderHome()
}
function renderHome() {
  homePage({
    scene,
    dirty,
    hasDraft: !!localStorage.getItem(draftKey),
    hw: hw.ready,
    open: (s) =>
      guard(async () => {
        archive()
        await choose(s)
      }),
    library: (tab) => {
      libraryTab = tab
      filter = ''
      navigate('saved')
    },
    hook: async (h) => {
      await navigate('studio')
      grid.pick(h)
      notice('Select a slot to place ' + h.name)
    },
    panel: () => cloudPanel({ modal, close, notice }),
  })
}
cloud.watch((changed) => {
  if (page === 'chicago') projectSession?.changed(changed)
  if (page === 'home' && $('landing')) renderHome()
  if (changed) grid.palette()
  if (page === 'studio' || page === 'camera') state()
  if (page === 'saved' && $('shelf')) {
    workspace.querySelector('.workTitle p').textContent =
      (cloud.account ? 'Cloud library · ' + cloud.summary() : 'Device library') +
      '. Examples open as editable copies.'
    if (changed) {
      workspace.querySelector('[data-shelf=mine]').textContent = 'My songs · ' + list().length
      cards()
    }
  }
})
const start = location.hash === '#projects' ? 'chicago' : location.hash.slice(1)
if (start === 'hooks') {
  $('myHooks').click()
  $('palette').classList.add('expanded')
} else if (start !== 'studio') navigate(['chicago', 'device', 'camera', 'saved'].includes(start) ? start : 'home')
