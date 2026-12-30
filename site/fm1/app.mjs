import { sketch } from './patterns.mjs?v=chamber1'
import { scenes, colors, design, sysex, modes, routes } from './engine.mjs?v=chamber1'
import { Hardware, delay, programFor } from './hardware.mjs?v=chamber1'
import { Player } from './player.mjs?v=chamber1'
import { wav, midi, download, USB, score, portableMidi } from './files.mjs?v=phrases1'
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
} from './ui.mjs?v=chamber1'
icons()
const hw = new Hardware(),
  usb = new USB(),
  player = new Player(hw)
const dialog = $('dialog'),
  body = $('content')
const savedKey = 'fm1.studio.collections.1'
let scene = structuredClone(scenes[0]),
  live = false,
  route = 1,
  loop = false,
  dirty = false,
  busy = false,
  toastTimer,
  playing = '',
  preview = new Audio(),
  monitor,
  analyser,
  source,
  recordTimer,
  compare = false,
  peaks = [],
  lock
const src = (id) => 'previews/' + pad(id + 1) + (scenes[id].chamber ? '.mp3?v=chamber1' : '.mp3')
preview.preload = 'metadata'
preview.src = src(0)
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
dialog.addEventListener('close', () => {
  compare = false
})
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
    if (live && !playing && hw.ready && hw.changed.size) {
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
let studioRoute = 1,
  chamberRoute = 3
const routeNames = ['1 part', '3 parts', '8 parts', 'Chamber']
const partNames = () => (scene.chamber || scene.camera ? scene.tracks.map((t) => t.role) : roles)
function displayDuration() {
  return (live || scene.camera ? scene.duration : scenes[scene.id].duration) || 60
}
function state() {
  $('play').innerHTML = icon(playing ? 'pause' : 'play')
  $('liveMode').classList.toggle('on', live)
  $('previewMode').classList.toggle('on', !live)
  $('previewMode').disabled = !!scene.camera
  $('record').hidden = !live
  $('record').innerHTML = icon(usb.recording ? 'stop' : 'record')
  $('record').title = usb.recording ? 'Finish WAV' : 'Record FM-1 USB audio'
  $('connect').classList.toggle('ready', !!hw.ready)
  $('connect').innerHTML = icon('usb') + (hw.ready ? 'FM-1 · V16' : 'Connect FM-1')
  $('loop').setAttribute('aria-pressed', loop)
  $('routing').innerHTML = icon('route') + routeNames[route]
  $('hint').textContent = live
    ? 'Live MIDI · ' +
      (usb.ready ? 'USB audio on' : 'Audio off') +
      ' · Pan applies to stem mixes and MIDI.'
    : dirty
      ? 'Preview plays the original recording. Choose Live FM-1 to hear your edits.'
      : (scene.chamber ? 'FM-1 chamber mix · ' : 'Recorded on FM-1 · ') +
        time(scenes[scene.id].duration || 60) +
        ' stereo preview'
  if (scene.camera && !live)
    $('hint').textContent = 'Camera piece · Connect the FM-1 for playback or export the score as MIDI.'
  $('play').disabled = busy
  $('end').textContent = live && loop ? '∞' : time(displayDuration())
  $('wave').setAttribute('aria-valuemax', displayDuration())
}
function changed(replan = true) {
  dirty = true
  if (replan) player.replan()
  state()
}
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
function library() {
  const q = $('query').value.trim().toLowerCase()
  $('library').innerHTML =
    scenes
      .map((s) => {
        if (q && !s.name.toLowerCase().includes(q) && !titles[s.id].toLowerCase().includes(q)) return ''
        return (
          (s.id === 20
            ? '<div class="category">Bonus tracks</div>'
            : s.id === 22
              ? '<div class="category">Chicago 4D</div>'
              : '') +
          '<button class="libraryItem ' +
          (!scene.camera && s.id === scene.id ? 'active' : '') +
          '" data-id="' +
          s.id +
          '">' +
          art(s.id, true) +
          '<span><strong>' +
          text(s.name) +
          '</strong><small>' +
          s.bpm +
          ' BPM &nbsp;·&nbsp; ' +
          keys[s.key] +
          ' ' +
          ['minor', 'major', 'Dorian', 'Phrygian', 'Lydian'][s.mode] +
          '</small></span>' +
          (!scene.camera && s.id === scene.id ? icon('eq') : '') +
          '</button>'
        )
      })
      .join('') || '<p class="category">No matches</p>'
  $('library')
    .querySelectorAll('button')
    .forEach((b) => (b.onclick = () => guard(() => choose(+b.dataset.id))))
}
$('search').onclick = () => {
  const q = $('query')
  q.hidden = !q.hidden
  if (q.hidden) {
    q.value = ''
    library()
  } else q.focus()
}
$('query').oninput = library
function setupParameters() {
  const fixed = scene.bars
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
      if (scene.camera) scene.duration = (scene.bars * 240) / scene.bpm
      if (scene.chamber && scene.era)
        scene.duration = (scene.span * scene.roots.length * 60) / scene.bpm + 4
      $(k).value = scene[k]
      $('mode').title = 'Scale · ' + modes[scene.mode]
      changed()
    }
  for (const k of ['complexity', 'intensity', 'variation', 'density'])
    range($(k), (v) => {
      scene[k] = v
      $(k + 'Out').textContent = v
      changed()
    })
}
let previewNotes = []
const roles = ['Pad', 'Drone', 'Strings', 'Choir', 'Keys', 'Bells', 'Pulse', 'Air']
const palette = ['#ffa47b', '#ef8f9e', '#c8a0ff', '#a09afc', '#80bafa', '#75dcd2', '#a0d798', '#efcc82']
function mixer() {
  $('channels').innerHTML = scene.tracks
    .map((t, i) => {
      const name =
        scene.chamber || scene.camera || (scene.bars && i === 0) ? scene.tracks[i].role : roles[i]
      const info =
        'Track ' + (i + 1) + ' · ' + t.role + ' · ' + channelName(i) + ' · Ch ' + (routes[route][i] + 1)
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
      notice('Pan applies to MIDI and USB stem mixes. For live pan, use PRESETS → Voice → K3.')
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
  if (live && hw.ready) hw.fx(j, v)
}
function effects() {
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
function render() {
  previewNotes = score(scenes[scene.id], scene.chamber ? 3 : 1, scene.duration || 60)
  $('cover').innerHTML = art(scene.id)
  $('sceneTitle').textContent = scene.name
  $('sceneTitle').classList.toggle('long', scene.name.length > 21)
  if (scene.camera) cameraCaption()
  else $('description').textContent = titles[scene.id]
  library()
  setupParameters()
  mixer()
  effects()
  state()
}
async function keepAwake() {
  if (navigator.wakeLock)
    try {
      lock = await navigator.wakeLock.request('screen')
    } catch {}
}
function usePreview() {
  if (!monitor) {
    monitor = new AudioContext()
    source = monitor.createMediaElementSource(preview)
    analyser = monitor.createAnalyser()
    analyser.fftSize = 2048
    const gain = monitor.createGain()
    gain.gain.value = 0.75
    source.connect(analyser)
    analyser.connect(gain)
    gain.connect(monitor.destination)
  }
  monitor.resume()
}
async function play() {
  if (scene.camera && !live) {
    if (!hw.ready) return device()
    live = true
    loop = false
  }
  if (live) {
    if (!hw.ready) return device()
    await player.start(scene, route, loop)
    playing = 'live'
    keepAwake()
  } else {
    usePreview()
    preview.loop = loop
    try {
      await preview.play()
    } catch (e) {
      throw Error('Preview unavailable. Check your connection and reload.')
    }
    playing = 'preview'
  }
  state()
}
function pause() {
  if (playing === 'live') {
    player.halt(true)
    lock?.release()
  }
  preview.pause()
  playing = ''
  state()
}
async function stop(restore = true) {
  preview.pause()
  preview.currentTime = 0
  playing = ''
  player.halt(false)
  lock?.release()
  if (usb.recording) await finishRecording()
  if (restore && live) await hw.restore()
  state()
}
async function choose(id, resume = !!playing, saved) {
  const isLive = playing === 'live'
  if (usb.recording) return notice('Finish the USB take before changing scenes.')
  if (isLive) await player.fade()
  if (playing === 'preview' && resume && !compare) {
    for (let j = 10; j >= 0; j--) {
      preview.volume = j / 10
      await delay(30)
    }
  }
  const pos = compare && playing === 'preview' ? preview.currentTime : 0
  await stop(false)
  scene = structuredClone(saved || scenes[id])
  route = saved?.route ?? (scene.chamber ? chamberRoute : studioRoute)
  if (scene.camera) {
    live = !!hw.ready
    loop = false
  }
  dirty = !!saved
  if (scene.camera) preview.removeAttribute('src')
  else preview.src = src(id)
  preview.volume = 1
  if (pos) preview.currentTime = Math.min(pos, (scene.duration || 60) - 0.3)
  render()
  $('library').querySelector('.active')?.scrollIntoView({ block: 'nearest' })
  if (resume) await play()
}
async function setMode(next) {
  if (next === live) return
  if (next && !hw.ready) return device()
  await stop()
  live = next
  loop = next && !scene.camera
  state()
}
$('previewMode').onclick = () => guard(() => setMode(false))
$('liveMode').onclick = () => guard(() => setMode(true))
$('play').onclick = () => guard(() => (playing ? pause() : play()))
$('stop').onclick = () => guard(() => stop())
$('back').onclick = () => guard(() => choose((scene.id + scenes.length - 1) % scenes.length))
$('forward').onclick = () => guard(() => choose((scene.id + 1) % scenes.length))
$('loop').onclick = () => {
  loop = !loop
  player.continuous = preview.loop = loop
  state()
}
$('revert').onclick = () => guard(() => choose(scene.id, false))
$('studio').onclick = () => {
  close()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
preview.onended = () => {
  playing = ''
  state()
  updateCards()
}
player.onend = () => guard(() => stop())
player.onerror = error
hw.onlost = () => {
  player.halt(false)
  playing = ''
  live = false
  state()
  notice('USB MIDI disconnected. Reconnect your FM-1.')
}
usb.onlost = () => {
  clearTimeout(recordTimer)
  state()
  notice('FM-1 Audio disconnected.')
}
window.addEventListener('pagehide', () => {
  if (hw.ready) {
    player.halt(false)
    if (live) hw.restore().catch(() => {})
  }
})
window.addEventListener('beforeunload', (e) => {
  if (usb.recording || player.running || hw.changed.size) {
    e.preventDefault()
    e.returnValue = true
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && player.running) keepAwake()
})
window.onkeydown = (e) => {
  if (dialog.open || ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(e.target.tagName)) return
  if (e.code === 'Space') {
    e.preventDefault()
    $('play').click()
  }
  if (e.key === 'Escape') $('stop').click()
}
function device() {
  const connected = hw.ready
  modal(
    'FM-1 connection',
    '<p>' +
      (connected
        ? 'Verified FM-1_016 over USB MIDI. The selected voice and global FX were copied before playback.'
        : !navigator.requestMIDIAccess
          ? 'This browser has no Web MIDI connection. To use an iPhone, compose and save here, then choose Export → Portable MIDI. Open the file in a player with Core MIDI output and select the USB-connected FM-1 on channel 1.'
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
      '<p>Live FM design changes the selected edit buffer. Avoid SAVE on the synth. Press Stop to restore the original buffer and shared effects. Program changes on other channels are temporary selections and may need to be reselected manually.</p>' +
      '<button class="outline" id="setup">Routing and standalone guide</button>',
  )
  $('link').disabled = !navigator.requestMIDIAccess
  $('link').onclick = () =>
    guard(async () => {
      if (!hw.ready) await hw.connect()
      await setMode(true)
      close()
      notice('FM-1_016 verified · Ready for live playback')
    })
  $('audio').onclick = () =>
    guard(async () => {
      if (usb.recording) return notice('Finish recording first.')
      if (usb.ready) usb.disconnect()
      else await usb.connect()
      device()
      notice(usb.ready ? 'FM-1 Audio connected at 44.1 kHz.' : 'USB audio off.')
    })
  $('setup').onclick = routing
  if (connected) {
    $('backup').onclick = () =>
      download('FM1-live-snapshot.json', JSON.stringify(hw.snapshot, null, 2), 'application/json')
    $('unlink').onclick = () =>
      guard(async () => {
        await stop()
        hw.ready = false
        hw.port.onstatechange = null
        await hw.input.close()
        await hw.port.close()
        if (usb.ready) usb.disconnect()
        live = loop = false
        close()
      })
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
      state()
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
function instrument(i) {
  const ch = routes[route][i],
    lead = routes[route].indexOf(ch),
    p = programFor(scene, lead, route)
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
      if (live) {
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
        if (live) {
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
function list() {
  try {
    return JSON.parse(localStorage.getItem(savedKey) || '[]').map(coloredSave)
  } catch {
    return []
  }
}
$('save').onclick = () => {
  modal(
    'Save soundscape',
    '<p>Save the complete arrangement, algorithm, mix, effects and routing in this browser.</p><input class="filled" type="text" maxlength="55" id="saveName" aria-label="Soundscape name" value="' +
      text(scene.name) +
      '"><button class="primary filled" id="commit">Save a copy</button>',
  )
  $('commit').onclick = () =>
    guard(() => {
      const name = $('saveName').value.trim()
      if (!name) return notice('Enter a name.')
      const data = { ...scene, name, route, savedAt: Date.now() }
      localStorage.setItem(savedKey, JSON.stringify([data, ...list()]))
      scene.name = name
      close()
      render()
      notice('Saved in this browser.')
    })
}
function saved() {
  const data = list()
  modal(
    'Saved soundscapes',
    (data.length
      ? ''
      : '<p>Use Save in the studio to keep a copy here. Your soundscapes stay in this browser.</p>') +
      data
        .map(
          (s, k) =>
            '<div class="audRow">' +
            art(s.id, true) +
            '<div class="itemLabel"><strong>' +
            text(s.name) +
            '</strong><small>' +
            s.bpm +
            ' BPM · ' +
            new Date(s.savedAt).toLocaleDateString() +
            '</small></div><button id="recall' +
            k +
            '">Open</button><button id="delete' +
            k +
            '" aria-label="Delete ' +
            text(s.name) +
            '">' +
            icon('close') +
            '</button></div>',
        )
        .join(''),
  )
  data.forEach((s, k) => {
    $('recall' + k).onclick = () =>
      guard(async () => {
        close()
        await choose(s.id, false, s)
      })
    $('delete' + k).onclick = (e) => {
      if (e.currentTarget.textContent !== 'Delete?') {
        e.currentTarget.textContent = 'Delete?'
        return
      }
      data.splice(k, 1)
      localStorage.setItem(savedKey, JSON.stringify(data))
      saved()
    }
  })
}
$('saved').onclick = saved
function updateCards() {
  if (!$('audGrid')) return
  document.querySelectorAll('[data-aud]').forEach((el) => {
    const active = !scene.camera && scene.id === +el.dataset.aud
    el.classList.toggle('on', active)
    el.querySelector('button').innerHTML = icon(active && playing === 'preview' ? 'pause' : 'play')
  })
}
function audition() {
  modal(
    'Audition recordings',
    '<div id="compare"><div class="row"><label><input type="checkbox" id="sync" ' +
      (compare ? 'checked' : '') +
      '> Match position</label><input type="range" min="0" max="60" id="scrub" value="0" aria-label="Preview position"><output id="position">0:00</output><button id="endCompare" aria-label="Stop" data-icon="stop"></button></div></div>' +
      '<div class="audGrid" id="audGrid">' +
      scenes
        .map(
          (s) =>
            '<div class="audRow" data-aud="' +
            s.id +
            '">' +
            art(s.id, true) +
            '<div class="itemLabel"><strong>' +
            text(s.name) +
            '</strong><small>' +
            time(s.duration || 60) +
            ' · ' +
            s.bpm +
            ' BPM · ' +
            keys[s.key] +
            '</small></div><button aria-label="Play ' +
            text(s.name) +
            '" id="aud' +
            s.id +
            '"></button></div>',
        )
        .join('') +
      '</div>',
    true,
  )
  $('sync').onchange = (e) => (compare = e.target.checked)
  $('endCompare').onclick = () =>
    guard(async () => {
      await stop()
      updateCards()
    })
  $('scrub').oninput = (e) => {
    if (!live) preview.currentTime = +e.target.value
  }
  scenes.forEach(
    (s) =>
      ($('aud' + s.id).onclick = () =>
        guard(async () => {
          if (live) await setMode(false)
          if (!scene.camera && s.id === scene.id) {
            if (playing) pause()
            else await play()
          } else await choose(s.id, true)
          updateCards()
        })),
  )
  updateCards()
}
$('audition').onclick = audition
$('browse').onclick = () => {
  modal(
    'Soundscapes',
    '<div class="audGrid">' +
      scenes
        .map(
          (s) =>
            '<button class="libraryItem" id="pick' +
            s.id +
            '">' +
            art(s.id, true) +
            text(s.name) +
            '</button>',
        )
        .join('') +
      '</div>',
    true,
  )
  scenes.forEach(
    (s) =>
      ($('pick' + s.id).onclick = () =>
        guard(async () => {
          close()
          await choose(s.id)
        })),
  )
}
async function finishRecording() {
  clearTimeout(recordTimer)
  const chunks = await usb.stop()
  if (chunks.some((a) => a.some((v) => Math.abs(v) > 0.00002)))
    download(scene.name + ' - FM1 USB.wav', wav(chunks, usb.ctx.sampleRate))
  else notice('No signal from FM-1 Audio. Check the instrument level and USB connection.')
  state()
}
async function record() {
  if (usb.recording) return finishRecording()
  if (!hw.ready || !live) return device()
  if (!usb.ready) await usb.connect()
  await usb.ctx.resume()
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
async function previewWav() {
  const res = await fetch(src(scene.id))
  if (!res.ok) throw Error('Recording not available.')
  const ctx = new OfflineAudioContext(2, 1, 44100)
  const b = await ctx.decodeAudioData(await res.arrayBuffer())
  const data = new Float32Array(b.length * 2)
  for (let ch = 0; ch < 2; ch++) {
    const s = b.getChannelData(ch)
    for (let i = 0; i < b.length; i++) data[2 * i + ch] = s[i]
  }
  download(scenes[scene.id].name + ' - preview.wav', wav([data], b.sampleRate))
}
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
      '<h3>Portable MIDI</h3><p>Open in an iPhone MIDI player with Core MIDI output. Choose FM-1 and use channel 1. The file keeps the current synth sound and effects.</p><div class="dialogActions"><button class="outline" id="mobileMidi">Download MIDI</button><button class="outline" id="hookMidi" hidden>Two-bar hook</button><button class="primary" id="shareMidi" hidden>Share MIDI</button></div>' +
      '<h3>Audio</h3><p>Preview WAV decodes the original audition copy. Use USB recording to capture your current edits directly from the FM-1.</p><div class="dialogActions"><button class="outline" id="pwav">Preview WAV</button><button class="outline" id="rwav">' +
      (usb.recording ? 'Finish WAV' : 'Record USB') +
      '</button></div>' +
      '<h3>Multitrack WAV</h3><p>Records the unmuted instruments in separate passes through Voice 1, then applies stereo pan. Uses the eight-part preset assignments. Allow up to eight times the duration.</p>' +
      '<div class="row"><select id="bars" aria-label="Render length"><option value="15">15 seconds</option><option value="60">60 seconds</option><option value="120">2 minutes</option></select><button id="stem" class="outline">Record stem mix</button></div>',
  )
  $('steps').onclick = () => download(scene.name + ' - 64 steps.txt', sketch(scene), 'text/plain')
  $('syx').onclick = () => download(scene.voice.name + '.syx', new Uint8Array(sysex(scene.voice)))
  const saveMidi = (r) =>
    download(scene.name + '.mid', midi(scene, r, hw.effectCh ?? 1, scene.duration || 60), 'audio/midi')
  $('mid').onclick = () => saveMidi(2)
  $('routed').onclick = () => saveMidi(route)
  const portable = new File(
    [portableMidi(scene)],
    scene.name.replace(/[/\\]/g, '-') + ' - portable.mid',
    { type: 'audio/midi' },
  )
  $('mobileMidi').onclick = () => download(portable.name, portable)
  $('hookMidi').hidden = !scene.camera?.form?.[0]?.hook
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
  $('pwav').hidden = !!scene.camera
  $('pwav').onclick = () => guard(previewWav)
  $('rwav').onclick = () =>
    guard(async () => {
      close()
      await record()
    })
  $('stem').onclick = () => guard(stemMix)
}
const canvas = $('wave'),
  ctx = canvas.getContext('2d'),
  signal = new Float32Array(2048)
function seek(f) {
  if (!live && !scene.camera) preview.currentTime = Math.max(0, Math.min(1, f)) * displayDuration()
}
canvas.onclick = (e) => seek(e.offsetX / canvas.clientWidth)
canvas.onkeydown = (e) => {
  if (['ArrowLeft', 'ArrowRight'].includes(e.key))
    seek((preview.currentTime + (e.key === 'ArrowRight' ? 3 : -3)) / displayDuration())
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
  const t = live ? player.elapsed : preview.currentTime,
    d = displayDuration()
  $('time').textContent = time(t)
  if (scene.camera?.form)
    cameraCaption(playing || player.paused ? Math.floor(player.beat / scene.span) % scene.bars : -1)
  if ($('scrub') && dialog.open) {
    $('position').textContent = time(t)
    const el = $('scrub')
    el.max = d
    el.value = t
    el.style.setProperty('--pct', Math.min(t / d, 1) * 100 + '%')
  }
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
  const source = live ? usb.analyser : playing ? analyser : null
  if (source) source.getFloatTimeDomainData(signal)
  const bars = Math.floor(w / 4),
    shape = scene.camera
      ? scene.camera.rows.flatMap((row) => row.map((e) => e.vel / 128))
      : peaks[scene.id] || []
  for (let j = 0; j < bars; j++) {
    const norm = j / bars
    let v = live ? 0 : shape[Math.floor(norm * shape.length)] || 0
    if (source) {
      let amp = 0
      for (let i = Math.floor(norm * 2048); i < Math.floor(((j + 1) * 2048) / bars); i++)
        amp = Math.max(amp, Math.abs(signal[i]))
      v = Math.min(1, Math.sqrt(amp * (live ? 21 : 3)))
    }
    ctx.fillStyle = norm <= t / d ? '#ff9a71' : '#eee6edb8'
    const height = Math.min(h, Math.max(2, h * v))
    ctx.fillRect(j * 4 + 1, (h - height) / 2, 2, height)
  }
  for (let i = 0; i < 8; i++) {
    const beat = (t * scenes[scene.id].bpm) / 60
    const notes = live
      ? player.active.filter((e) => e.track === i && e.at <= player.beat)
      : playing
        ? previewNotes.filter(
            (e) =>
              e.track === i &&
              e.at <= beat &&
              e.off > beat &&
              (scene.duration || (t < 56.6 && (e.at * 60) / scenes[scene.id].bpm < 54.8)),
          )
        : []
    const v = Math.max(0, ...notes.map((e) => e.vel * 0.88))
    $('level' + i).style.setProperty('--level', v + '%')
  }
}
render()
requestAnimationFrame(paint)
fetch('peaks.json?v=chamber1')
  .then((r) => r.json())
  .then((p) => (peaks = p))
  .catch(() => {})

import { chicago } from './chicago.mjs?v=chamber1'
$('chicago').onclick = () =>
  guard(async () => {
    if (usb.recording) return notice('Finish recording first.')
    await stop()
    await chicago(modal)
  })
if (location.hash === '#chicago') $('chicago').click()

import { openCamera } from './camera.mjs?v=phrases1'
import { coloredSave } from './melody.mjs'
$('camera').onclick = () =>
  guard(async () => {
    if (usb.recording) return notice('Finish the USB recording first.')
    await stop()
    const cameraRoute = studioRoute === 1 ? 3 : studioRoute
    openCamera(
      modal,
      async (piece) => {
        const saved = { ...piece, route: cameraRoute, savedAt: Date.now() }
        localStorage.setItem(savedKey, JSON.stringify([saved, ...list()]))
        close()
        await choose(piece.id, false, saved)
        notice(
          'Camera piece saved. ' +
            (live
              ? 'Press Play to hear it on the FM-1.'
              : 'Connect the FM-1 for playback or export MIDI.'),
        )
      },
      hw,
      cameraRoute,
    )
  })
