import { createControls } from './panel-controls.mjs'
import { MidiKeys, monitor, padNotes, locateChange, keyboardOffsets } from './panel-monitor.mjs'
import { selectFinish } from './panel-finish.mjs'
import { songTransport } from './panel-player.mjs'
import { $, text, icon, keys } from './ui.mjs?v=home1'
import { scenes, colors, design, sysex } from './engine.mjs?v=orange1'
import { download } from './files.mjs?v=orange1'
import { createFace } from './panel-face.mjs?v=follow1'
import { paintLCD } from './panel-lcd.mjs'
import { createSequencer } from './panel-seq.mjs'
import { PanelSound } from './panel-sound.mjs'
import { PanelLink } from './panel-link.mjs?v=follow1'
import { decodeVoice, encodeVoice, parseVoices, parameterPages } from './panel-voice.mjs'

const letters = [..."AWSEDRFGYHUJKILO;P'Z[X]CVNB"]
const codes = letters.map(
  (k) => ({ ';': 'Semicolon', "'": 'Quote', '[': 'BracketLeft', ']': 'BracketRight' })[k] || 'Key' + k,
)
const selectors = [1, 3, 5, 8, 10, 13, 15, 17, 20, 22]
const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
const wrap = (n, len) => ((n % len) + len) % len
const note = (n) => keys[n % 12] + (Math.floor(n / 12) - 1)
const num = (i) => String(i).padStart(3, '0')
const knobs = ['k1', 'k2', 'k3', 'k4']
const modes = {
  home: 'Play',
  fx: 'Effects',
  env: 'Envelope',
  lfo: 'LFO',
  edit: 'Operators',
  glo: 'Global',
  arp: 'Arpeggiator',
  seq: 'Sequencer',
}
const chords = ['Single note', 'Fifth', 'Major', 'Minor', 'Major 7', 'Minor 7']
const intervals = [[0], [0, 7], [0, 4, 7], [0, 3, 7], [0, 4, 7, 11], [0, 3, 7, 10]]
const onOff = (v) => (v ? 'On' : 'Off')
const defaults = { master: 74, octave: 0, shift: 0, velocity: 91, chord: 0, mono: 0 }
const mainHelp = {
  master:
    'Browser volume or live key strength. On USB, use the physical MASTER knob to set output volume.',
  select:
    'Turn to change pages. In FX, choose an effect. In Edit, select an operator with the upper keys.',
  presets: 'Browse studio voices in the browser, or the 128 presets on the live instrument.',
  algorithm: 'Route the six operators. Hold OCT and turn to transpose. In SEQ, turn to select a step.',
  sel: 'Open the page picker. Hardware FX order and group storage stay on the instrument.',
  'oct-': 'Lower one octave. Press both octave buttons together to reset octave and transpose.',
  'oct+': 'Raise one octave. Hold this button and turn Algorithm to transpose.',
  rec: 'Press REC to enter notes one step at a time, or record on top of a playing loop.',
  play: 'Play the selected pattern. Press again to stop. In ARP hold a chord to begin.',
  save: 'Save a copy of the voice, effects and patterns to your library. The physical SAVE button is separate.',
}
const shell = `
<div class="pTop">
  <div class="pTitle"><span class="pEyebrow">M-VAVE &nbsp;/&nbsp; FM-1</span><h1 id="pName"></h1></div>
  <div class="pRoute"><div><button id="pBrowser">${icon('phones')} Browser FM</button><button id="pLive">${icon('usb')} Live FM-1</button></div><small id="pStatus" role="status"></small></div>
  <div class="pActions"><button class="outline" id="pLoad">${icon('folder')} Load</button><button class="outline" id="pSave">${icon('save')} Save</button><button class="primary" id="pSend">${icon('usb')} Send to FM-1</button></div>
</div>
<div class="pBench">
 <div class="pDesk">
  <div class="pTools">
   <button id="pLabels">${icon('keyboard')} Key labels</button>
   <button id="pDials">${icon('sliders')} Easy dials</button>
   <button id="pFinish"></button>
   <button id="pHold">Sustain</button>
   <button id="pChord">Chords</button>
   <button id="pZoom">Enlarge</button>
   <button id="pWav" hidden title="Record stereo audio from the physical FM-1"></button>
   <button id="pPanic" title="Stop all notes and patterns (Esc)">${icon('stop')} Silence</button>
  </div>
  <div class="pStage"><div id="pCase"></div></div>
  <div id="pNow"></div><div id="pHardware" hidden></div>
  <div class="pReadout"><span id="pRange"></span><strong id="pNotes"></strong><button id="pGuide">Playing guide &nbsp;?</button></div>
 </div>
 <section class="pInspector" aria-label="Panel controls">
  <div class="pRow"><span class="pEyebrow">Panel assist</span><button id="pHints">Tips</button></div>
  <div class="pRow pPages"><button id="pPrev" aria-label="Previous page">‹</button><button id="pPage"></button><button id="pNext" aria-label="Next page">›</button></div>
  <div id="pModes"></div>
  <div id="pControls"></div>
  <div id="pDetail"></div>
  <div id="pAssist" hidden><button id="pDismiss" aria-label="Close tip">${icon('close')}</button><b id="pTopic"></b><p id="pTip"></p></div>
  <div class="pBottom"><button id="pRead">${icon('usb')} Read FM-1</button><button id="pCompose">Compose ${icon('arrow')}</button></div>
 </section>
</div>
<div id="pMusic"></div>`

export function createPanel(
  root,
  {
    source,
    scene,
    hw,
    usb,
    capture,
    connect,
    modal,
    close,
    notice,
    list,
    draftKey,
    signedIn,
    save,
    compose,
  },
) {
  root.innerHTML = shell
  let song,
    perf,
    bank,
    preset,
    mode = 'home',
    page = 0,
    op = 1,
    flash,
    hint = true,
    legends = true,
    hold = false
  let mixerRow = 0,
    busy = false,
    error = false,
    stopped = false,
    pending,
    frame,
    timer,
    persistTimer,
    layout = '',
    dials = {},
    heldOct,
    octUsed
  const ac = new AbortController()
  const listen = (node, type, f) => node.addEventListener(type, f, { signal: ac.signal })
  const sound = new PanelSound()
  const active = new Map(),
    held = new Map(),
    latched = new Map(),
    external = new MidiKeys()
  const status = (s) => {
    if (!stopped) $('pStatus').textContent = s
  }
  const fail = (e) => {
    error = true
    status('Check connection · edits paused')
    notice(e.message || String(e))
    panic()
  }
  const link = new PanelLink(hw, status, fail)
  const seq = createSequencer({
    noteOn,
    noteOff,
    changed: () => {
      schedule()
      if (!seq.state.playing || seq.state.recording) persistSoon()
    },
    notify: notice,
    voiceOn: (i) => !song.tracks[i].mute,
  })
  const face = createFace($('pCase'), {
    onDial: dial,
    onOpen: (id) => {
      if (!busy) large.open(id)
    },
    onButton: button,
    onKey: (i, down, id, v) => key(i, down, 'ptr' + id, v),
    onFocus: focus,
  })
  const large = createControls(root, {
    adjust: dial,
    selectPreset: (n) => dial('presets', n - (link.live ? link.slot + 1 : preset + 1)),
    selectPage: (n) => turn(n - page),
  })
  $('pDials').onclick = () => large.open('presets')
  selectFinish(root, { modal, close })
  const transport = songTransport($('pNow'), {
    on: noteOn,
    off: noteOff,
    notify: notice,
    ready: () => !busy && !error && !stopped,
    changed: schedule,
    prepare: () => {
      panic()
      if (sequence()) setMode('home')
      if (!link.live) sound.resume()
    },
  })
  let lastInput,
    issue = false,
    mask = 63
  function attach() {
    if (hw.input === lastInput) return
    lastInput?.removeEventListener('midimessage', incoming)
    external.clear()
    lastInput = hw.input
    lastInput?.addEventListener('midimessage', incoming)
  }
  attach()
  const stopMonitor = monitor(link, {
    enabled: () => !busy && !stopped && !error && !document.hidden,
    unavailable: (e) => {
      if (!issue) notice(e.message)
      issue = true
      status('Waiting for FM-1 · edits paused')
    },
    changed: observePanel,
  })
  function observePanel({ voice, fx, delta, settings }) {
    // V16 stores the sequencer preset independently of the selected Voice.
    // Do not assume that a Program Change selected the audible pattern voice.
    if (delta.settings.length) {
      const offsets = keyboardOffsets(settings)
      if (delta.settings.includes(3) && offsets.octave != null) {
        perf.octave = offsets.octave
        popup('Octave', perf.octave)
      }
      if (delta.settings.includes(4) && offsets.shift != null) {
        perf.shift = offsets.shift
        popup('Transpose', perf.shift)
      }
      if (delta.settings.includes(9) && settings[9] >= 1 && settings[9] <= 127) {
        perf.velocity = settings[9]
        popup('Velocity', perf.velocity)
      }
      if (delta.settings.includes(1) && mode === 'fx' && settings[1] < 6) {
        const fxPage = settings[146 + settings[1] * 3]
        if (fxPage < 6) {
          page = fxPage
          layout = ''
        }
      }
      persistSoon()
      schedule()
    }
    const changed = locateChange(delta)
    if (issue) {
      status('Following FM-1 · Temporary edits')
      issue = false
    }
    if (!changed && voice.operatorEnable === mask) return
    mask = voice.operatorEnable
    song.voice = voice
    song.fx = fx
    if (changed) {
      if (
        changed.mode &&
        !sequence() &&
        !root.querySelector('dialog[open]') &&
        !root.querySelector('.ff-dial .ff-down')
      ) {
        mode = changed.mode
        page = changed.page
        if (changed.op) op = changed.op
        layout = ''
      }
      if (changed.id === 'presets') popup('Edit buffer', voice.name)
      else if (changed.id === 'algorithm') popup('Algorithm', voice.algorithm)
      else {
        const target = parameterPages(changed.mode, voice, fx, changed.op || op)[changed.page].controls[
          knobs.indexOf(changed.id)
        ]
        if (target) popup(target.name, target.format?.(target.get()) ?? target.get())
      }
      const el = root.querySelector('[data-dial="' + changed.id + '"]')?.parentElement
      if (el && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        el.animate([{ filter: 'drop-shadow(0 0 7px #b1ffe8)' }, { filter: 'none' }], { duration: 520 })
    }
    status(mask === 63 ? 'Following FM-1 · Temporary edits' : 'Operators muted · read only')
    persistSoon()
    schedule()
  }
  function recordState() {
    const b = $('pWav')
    if (!b) return
    b.hidden = !link.live && !usb.recording
    if (b.dataset.taking !== String(usb.recording)) {
      b.dataset.taking = String(usb.recording)
      b.innerHTML = usb.recording ? icon('stop') + ' Finish WAV' : icon('record') + ' Record USB'
    }
  }
  const sequence = () => mode === 'seq' || mode === 'arp'
  const offset = () => 53 + perf.octave * 12 + perf.shift
  function persist() {
    clearTimeout(persistTimer)
    persistTimer = null
    try {
      localStorage.setItem(draftKey, JSON.stringify(snapshot()))
    } catch {
      notice('Could not store the panel draft. Save a copy in Library.')
    }
  }
  function persistSoon() {
    if (!persistTimer)
      persistTimer = setTimeout(() => {
        persistTimer = null
        persist()
      }, 1100)
  }
  function snapshot(pattern = false) {
    const s = structuredClone(song)
    s.tracks[0].program = -1
    s.performance = { ...perf }
    s.panelSeq = seq.dump()
    delete s.savedAt
    delete s.syncId
    delete s.songId
    return pattern ? seq.arrangement(s) : s
  }
  function load(data) {
    const s = structuredClone(data)
    s.voice = decodeVoice(encodeVoice(s.voice))
    for (const p of parameterPages('fx', s.voice, s.fx, 1)) for (const d of p.controls) d.set(d.get())
    if (s.fx.length !== 24 || s.tracks.length !== 8) throw Error('Invalid panel song.')
    panic()
    song = s
    perf = { ...defaults, ...s.performance }
    bank = colors.map((_, i) => design(i))
    preset = Math.max(
      0,
      bank.findIndex((v) => v.name === song.voice.name),
    )
    seq.load(s.panelSeq)
    setMode('home')
    update()
  }
  function update(send = false) {
    if (!link.live) sound.update(song, perf.master)
    else if (send && !error && !issue && mask === 63) link.queue(song)
    persistSoon()
    schedule()
  }
  function noteOn(id, pitch, velocity, row) {
    if (busy || pitch < 0 || pitch > 127 || !perf.master || stopped || (link.live && error)) return
    const channel = row ?? 0
    if (link.live && channel === hw.effectCh && pitch < 27) return
    if (perf.mono) for (const k of [...active.keys()]) noteOff(k)
    while (active.size >= (link.live ? 20 : 12)) noteOff(active.keys().next().value)
    const old = [...active.entries()].find(([, a]) => a.pitch === pitch && a.channel === channel)
    if (old) noteOff(old[0])
    if (link.live) {
      const gain = ((row == null ? 1 : song.tracks[channel].vol / 100) * perf.master) / 100
      if (!gain) return
      hw.send([144 + channel, pitch, clamp(Math.round(velocity * gain), 1, 127)])
    } else {
      if (row != null && song.tracks[row].vol === 0) return
      sound.noteOn(
        id,
        pitch,
        row == null ? velocity : clamp(Math.round((velocity * song.tracks[row].vol) / 100), 1, 127),
      )
    }
    active.set(id, { pitch, channel, live: link.live })
    schedule()
  }
  function noteOff(id) {
    const a = active.get(id)
    if (!a) return
    active.delete(id)
    if (a.live) {
      if (hw.ready) hw.send([128 + a.channel, a.pitch, 0])
    } else sound.noteOff(id)
    schedule()
  }
  function release(notes) {
    for (const [key, pitch] of notes) seq.input(key, pitch, 0, false)
  }
  function key(index, down, id, v) {
    if (!down) {
      const notes = held.get(id)
      if (!notes) return
      held.delete(id)
      if (hold) latched.set(id, notes)
      else release(notes)
      return schedule()
    }
    if (busy || held.has(id) || stopped) return
    if (mode === 'edit' && selectors.includes(index)) {
      const k = selectors.indexOf(index)
      if (k < 8) {
        op = k + 1
        page = 0
        layout = ''
      } else {
        perf.mono = +(k === 8)
        popup('Mono', onOff(perf.mono))
      }
      update()
      return
    }
    if (!link.live) sound.resume()
    if (latched.has(id)) {
      release(latched.get(id))
      latched.delete(id)
    }
    const base = offset() + index
    const notes = (perf.mono ? [0] : intervals[perf.chord])
      .map((n) => [id + '-' + n, base + n])
      .filter(([, p]) => p <= 127)
    held.set(id, notes)
    for (const [key, pitch] of notes)
      seq.input(key, pitch, clamp(Math.round(((v || 100) * perf.velocity) / 100), 1, 127), true)
    schedule()
  }
  function sustain(on) {
    hold = on
    if (!on) {
      for (const notes of latched.values()) release(notes)
      latched.clear()
    }
    schedule()
  }
  function panic() {
    transport.stop()
    heldOct = null
    octUsed = true
    held.clear()
    latched.clear()
    external.clear()
    hold = false
    seq.stop()
    for (const id of active.keys()) noteOff(id)
    sound.clear()
    schedule()
  }
  function incoming(e) {
    if (!hw.ready || !external.receive(e.data)) return
    schedule()
  }
  function setMode(next) {
    if (mode !== next) {
      if (!transport.running || ['arp', 'seq'].includes(next)) panic()
      seq.setMode(next)
    }
    mode = next
    page = 0
    layout = ''
    flash = null
    if (sequence()) seq.render($('pMusic'), mode)
    else $('pMusic').replaceChildren()
    schedule()
  }
  function pages() {
    const control = (key, name, min, max, help, format) => ({
      name,
      help,
      min,
      max,
      get: () => perf[key],
      set: (n) => {
        perf[key] = n
      },
      format,
    })
    const play = {
      name: 'Performance',
      help: 'Play the pads or type the letters. Tap a dial for a larger slider and direct entry. Drag or scroll for small changes.',
      controls: [
        control(
          'velocity',
          'Velocity',
          1,
          127,
          'Set how firmly the letter keys strike. On the pads, press lower for a stronger note.',
        ),
        control(
          'shift',
          'Transpose',
          -12,
          12,
          'Move the keyboard in semitones. Press both OCT buttons to reset.',
          (n) => n + ' st',
        ),
        control(
          'chord',
          'Chord',
          0,
          5,
          'Play a chord with one finger. Choose Poly to hear the full harmony.',
          (n) => chords[n],
        ),
        control(
          'mono',
          'Voices',
          0,
          1,
          'Choose single-note priority or play up to 12 notes in Browser FM or 20 on V16.',
          (n) => (n ? 'Mono' : 'Poly'),
        ),
      ],
    }
    const global = parameterPages('edit', song.voice, song.fx, 8)
    if (mode === 'home') return [play, global[0]]
    if (mode === 'glo') {
      const track = song.tracks[mixerRow]
      return [
        global[0],
        play,
        {
          name: 'Voice mixer',
          help: 'Choose a row for the eight-part arrangement. Live uses channels 1–8 and their existing sounds. These settings stay with the song.',
          controls: [
            {
              name: 'Voice',
              help: 'Select an arrangement row. V16 voices should be assigned to channels 1–8 on the synth.',
              min: 1,
              max: 8,
              get: () => mixerRow + 1,
              set: (v) => {
                mixerRow = v - 1
              },
            },
            {
              name: 'Level',
              help: 'Adjust note strength for this row in the arrangement.',
              min: 0,
              max: 127,
              get: () => track.vol,
              set: (v) => {
                track.vol = v
              },
            },
            {
              name: 'Pan',
              help: 'The song stores pan for mixing in Compose. Set live pan with PRESETS and K3 on the instrument.',
              min: -100,
              max: 100,
              get: () => track.pan,
              set: (v) => {
                track.pan = v
              },
              format: (n) => (n === 0 ? 'Center' : Math.abs(n) + (n < 0 ? ' L' : ' R')),
            },
            {
              name: 'Enabled',
              help: 'Include this row in arrangement playback. Use the physical GLOBE menu for device settings.',
              min: 0,
              max: 1,
              get: () => +!track.mute,
              set: (v) => {
                track.mute = !v
              },
              format: onOff,
            },
          ],
        },
        global[1],
      ]
    }
    if (sequence())
      return Array.from({ length: seq.pages(mode) }, (_, i) => ({
        name: (mode === 'arp' ? ['Arpeggio', 'Feel'] : ['Pattern', 'Timing', 'Arrangement'])[i],
        help:
          mode === 'arp'
            ? 'Hold a chord to play. Use Latch to keep it going. More controls below.'
            : 'Play a loop or press REC to enter notes. Edit steps and arrange eight parts below.',
        controls: seq.params(mode, i),
      }))
    return parameterPages(mode, song.voice, song.fx, op)
  }
  function focus(id) {
    if (!song || !hint) return
    const d = dials[id]
    const body = d?.help || mainHelp[id]
    if (!body) return
    assist(d?.name || id.toUpperCase(), body)
  }
  function assist(title, help) {
    const box = $('pAssist')
    box.hidden = !hint
    if (!hint || ($('pTopic').textContent === title && $('pTip').textContent === help)) return
    $('pTopic').textContent = title
    $('pTip').textContent = help
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      box.animate([{ transform: 'translateY(6px) scale(.98)' }, { transform: 'none' }], {
        duration: 180,
      })
  }
  function popup(name, value) {
    clearTimeout(timer)
    flash = { name, display: String(value) }
    timer = setTimeout(() => {
      flash = null
      schedule()
    }, 1150)
    schedule()
  }
  function turn(delta) {
    page = wrap(page + delta, pages().length)
    layout = ''
    flash = null
    schedule()
  }
  function dial(id, delta) {
    if (busy || !delta) return
    if (link.live && (issue || mask !== 63) && !['select', 'master'].includes(id))
      return notice('Check the FM-1 and enable all operators before editing.')
    if (id === 'select') return turn(delta)
    if (id === 'presets') {
      if (link.live)
        return transact(async () => {
          const before = link.current.voice
          const prev = link.slot
          const copy = await link.select(wrap(link.slot + delta, 128))
          Object.assign(song, copy)
          error = false
          if (
            prev !== link.slot &&
            before.length === 155 &&
            before.every((v, i) => link.current.voice[i] === v)
          ) {
            status('Voice number changed · same sound')
            notice(
              'The FM-1 still reports “' +
                copy.voice.name +
                '”. If the hardware is in SEQ, press HOME on the synth and choose Read FM-1.',
            )
          } else status('Read preset ' + num(link.slot + 1))
        })
      preset = wrap(preset + delta, bank.length)
      song.voice = decodeVoice(encodeVoice(bank[preset]))
      layout = ''
      popup(num(preset + 1), song.voice.name)
      return update()
    }
    if (id === 'algorithm') {
      if (heldOct) {
        octUsed = true
        perf.shift = clamp(perf.shift + delta, -12, 12)
        popup('Transpose', perf.shift)
      } else if (mode === 'seq') {
        seq.selectStep(delta)
        return
      } else if (mode === 'fx') return pickFX(delta)
      else {
        song.voice.algorithm = wrap(song.voice.algorithm - 1 + delta, 32) + 1
        popup('Algorithm', song.voice.algorithm)
      }
      return update(!heldOct)
    }
    if (id === 'master') {
      perf.master = clamp(perf.master + delta, 0, 100)
      if (!perf.master) panic()
      popup('Master', perf.master + '%')
      focus(id)
      return update()
    }
    const def = pages()[page].controls[knobs.indexOf(id)]
    if (!def) return
    def.set(clamp(def.get() + delta, def.min, def.max))
    popup(def.name, def.format?.(def.get()) ?? def.get())
    focus(id)
    update(!sequence() && !['Performance', 'Voice mixer'].includes(pages()[page].name))
  }
  function button(id, down = true) {
    if (busy || stopped) return
    if (id.startsWith('oct')) {
      if (down) {
        if (heldOct) {
          octUsed = true
          perf.shift = perf.octave = 0
          popup('Pitch', 'Reset')
          update()
        } else {
          heldOct = id
          octUsed = false
        }
      } else {
        if (!octUsed) {
          perf.octave = clamp(perf.octave + (id === 'oct-' ? -1 : 1), -3, 3)
          popup('Octave', perf.octave)
          update()
        }
        heldOct = null
      }
      return
    }
    if (!down) return
    if (id in modes) return setMode(mode === id ? 'home' : id)
    if (id === 'sel') return pickPage()
    if (id === 'save') return saveDialog()
    if (!link.live) sound.resume()
    if (id === 'play') {
      if (transport.running) return transport.stop()
      if (seq.state.playing) return seq.stop()
      if (!sequence()) setMode('seq')
      seq.play()
    }
    if (id === 'rec') {
      if (mode !== 'seq') setMode('seq')
      seq.record()
    }
  }

  function schedule() {
    if (!frame && !stopped)
      frame = requestAnimationFrame(() => {
        frame = null
        paint()
      })
  }
  function paint() {
    recordState()
    transport.update(song, link.live)
    const hardwareLine = $('pHardware')
    hardwareLine.hidden = !link.live
    if (link.live) {
      const settings = link.settings
      const pattern = settings[114],
        program = settings[118 + pattern]
      const line =
        'Voice 1 · ' +
        num(link.slot + 1) +
        '   /   Edit buffer · ' +
        song.voice.name +
        (pattern < 16 && program < 128
          ? '   /   SEQ pattern ' + (pattern + 1) + ' · ' + num(program + 1)
          : '')
      if (hardwareLine.textContent !== line) hardwareLine.textContent = line
    }
    const ps = pages(),
      p = ps[page],
      state = seq.state
    const current = [...new Set([...active.values()].map((a) => a.pitch).concat(external.pitches))].sort(
      (a, b) => a - b,
    )
    const patch = link.live ? link.slot + 1 : preset + 1
    const fxIndex = fxGroups.findIndex((s) => String(s.fx) === String(song.fx))
    dials = {
      master: { name: 'Master', value: perf.master, min: 0, max: 100, display: perf.master + '%' },
      presets: {
        name: 'Presets',
        value: patch,
        min: 1,
        max: link.live ? 128 : bank.length,
        display: link.live
          ? 'Voice ' + num(patch) + ' · Buffer ' + song.voice.name
          : num(patch) + ' ' + song.voice.name,
      },
      select: { name: 'Page', value: page, min: 0, max: Math.max(1, ps.length - 1), display: p.name },
      algorithm:
        mode === 'seq'
          ? { name: 'Step', value: state.selected + 1, min: 1, max: state.length || 1 }
          : mode === 'fx'
            ? {
                name: 'Studio FX',
                value: fxIndex + 1,
                min: 1,
                choices: fxGroups.map((g) => g.name),
                max: fxGroups.length,
                display: fxGroups[fxIndex]?.name || 'Custom',
                help: 'Turn to load shared effects from Studio examples. Hardware FX banks stay unchanged.',
              }
            : { name: 'Algorithm', value: song.voice.algorithm, min: 1, max: 32 },
    }
    p.controls.forEach((d, i) => {
      if (d) dials[knobs[i]] = { ...d, value: d.get(), display: String(d.format?.(d.get()) ?? d.get()) }
    })
    large.refresh({
      dials,
      pages: ps.map((x) => x.name),
      presets: link.live ? null : bank.map((x) => x.name),
      live: link.live,
      busy,
    })
    const lit = [mode]
    if (state.playing || transport.running) lit.push('play')
    if (state.recording) lit.push('rec')
    const mapped = padNotes(current, offset())
    face.refresh({
      dials,
      lit,
      active: [...mapped.keys(), ...(mode === 'edit' ? [perf.mono ? 20 : 22] : [])],
      soundingNotes: new Map([...mapped].map(([i, pitches]) => [i, pitches.map(note)])),
      letters,
      legends,
      notes: letters.map((_, i) => note(offset() + i)),
      octave: perf.octave,
      labels: legends ? p.controls.map((d) => d?.name?.slice(0, 9)) : [],
      selected: mode === 'edit' ? selectors[op - 1] : null,
    })
    paintLCD(face.screen, {
      voice: song.voice,
      fx: song.fx,
      preset: patch,
      live: link.live,
      mode,
      page,
      total: ps.length,
      title: p.name,
      dials,
      active: current,
      operator: op,
      sequence: state,
      flash,
    })
    $('pName').textContent = song.voice.name || 'Untitled voice'
    $('pRange').textContent = note(offset()) + ' – ' + note(offset() + 26)
    $('pNotes').textContent = current.length
      ? current.map(note).join(' · ')
      : state.recording
        ? 'Recording · Step ' + (state.step + 1)
        : 'Play a key or type A S D F'
    for (const [id, yes] of Object.entries({
      pBrowser: !link.live,
      pLive: link.live,
      pLabels: legends,
      pHold: hold,
      pChord: !!perf.chord,
      pHints: hint,
      pZoom: root.classList.contains('zoom'),
    }))
      $(id).setAttribute('aria-pressed', yes)
    $('pChord').textContent = perf.chord ? chords[perf.chord] : 'Chords'
    $('pSend').disabled = busy
    $('pRead').disabled = busy
    $('pPrev').disabled = $('pNext').disabled = ps.length < 2
    $('pCompose').title =
      mode === 'seq'
        ? 'Open pattern or arrangement in Compose'
        : 'Use this sound with the loaded song in Compose'
    $('pPage').textContent =
      (mode === 'edit' && op < 7 ? 'OP' + op + ' · ' : '') +
      p.name +
      (ps.length > 1 ? '  ' + (page + 1) + '/' + ps.length : '') +
      '  ▾'
    const token = [mode, op, page].join('/')
    if (layout !== token) {
      layout = token
      $('pModes').innerHTML = Object.keys(modes)
        .map(
          (k) =>
            `<button data-mode="${k}" aria-pressed="${mode === k}">${{ home: 'Play', lfo: 'LFO', env: 'Env', glo: 'Global', fx: 'FX', seq: 'Seq', arp: 'Arp', edit: 'Edit' }[k]}</button>`,
        )
        .join('')
      $('pControls').innerHTML = p.controls
        .map((d, i) =>
          d
            ? `<div class="pParam"><label for="pK${i}"><span>K${i + 1}</span>${text(d.name)}<output id="pV${i}"></output></label><input type="range" id="pK${i}" aria-label="${text(d.name)}"></div>`
            : '',
        )
        .join('')
      p.controls.forEach((d, i) => {
        if (!d) return
        const input = $('pK' + i)
        input.onfocus = () => focus(knobs[i])
        input.oninput = () => dial(knobs[i], +input.value - pages()[page].controls[i].get())
      })
      $('pDetail').innerHTML =
        p.name === 'Voice tools'
          ? '<button id="pInit">Init voice</button><button id="pRename">Rename</button><button id="pCopy">Save copy</button>'
          : mode === 'edit'
            ? Array.from(
                { length: 8 },
                (_, i) =>
                  `<button data-op="${i + 1}" aria-pressed="${op === i + 1}">${i < 6 ? 'OP' + (i + 1) : i === 6 ? 'PIT' : 'GLO'}</button>`,
              ).join('')
            : sequence()
              ? '<button id="pSteps">Open ' +
                (mode === 'seq' ? 'step editor' : 'chord controls') +
                ' ↓</button>'
              : ''
      assist(modes[mode], p.help)
    }
    p.controls.forEach((d, i) => {
      if (!d) return
      const input = $('pK' + i)
      input.min = d.min
      input.max = d.max
      input.value = d.get()
      input.style.setProperty('--pct', (100 * (d.get() - d.min)) / (d.max - d.min || 1) + '%')
      $('pV' + i).textContent = dials[knobs[i]].display
      input.setAttribute('aria-valuetext', dials[knobs[i]].display)
    })
  }
  const fxGroups = scenes.slice(0, colors.length)
  function pickFX(delta) {
    const i = fxGroups.findIndex((s) => String(s.fx) === String(song.fx))
    const group = fxGroups[wrap((i === -1 && delta < 0 ? 0 : i) + delta, fxGroups.length)]
    song.fx = [...group.fx]
    popup('Studio FX', group.name)
    update(true)
  }
  function pickPage() {
    const pagesList = pages()
    modal(
      'Panel pages',
      `<div class="pChoices">${pagesList.map((p, i) => `<button data-page="${i}" aria-pressed="${page === i}">${text(p.name)}</button>`).join('')}</div><h3>Switch mode</h3><div class="pChoices">${Object.entries(
        modes,
      )
        .map(([k, v]) => `<button data-mode="${k}">${v}</button>`)
        .join('')}</div>`,
    )
    $('content')
      .querySelectorAll('[data-page]')
      .forEach(
        (b) =>
          (b.onclick = () => {
            close()
            turn(+b.dataset.page - page)
          }),
      )
    $('content')
      .querySelectorAll('[data-mode]')
      .forEach(
        (b) =>
          (b.onclick = () => {
            close()
            setMode(b.dataset.mode)
          }),
      )
  }
  function message(title, body, action, run) {
    modal(
      title,
      `<p>${body}</p><div class="dialogActions"><button id="pCancel" class="outline">Cancel</button><button id="pOK" class="primary">${action}</button></div>`,
    )
    $('pCancel').onclick = close
    $('pOK').onclick = () => {
      close()
      run()
    }
  }
  function voiceTitle() {
    modal(
      'Rename voice',
      `<p>Use up to ten characters on the FM-1 display.</p><input id="pVoiceName" maxlength="10" aria-label="Voice name" value="${text(song.voice.name)}"><button class="primary" id="pRenameOK">Rename</button>`,
    )
    $('pRenameOK').onclick = () => {
      const name = $('pVoiceName').value.trim()
      if (!/^[ -~]{1,10}$/.test(name)) return notice('Use English letters, numbers or punctuation.')
      song.voice.name = name
      close()
      update(true)
    }
  }
  let flight
  function transact(fn) {
    if (busy) return flight
    busy = true
    panic()
    schedule()
    flight = (async () => {
      try {
        await link.drain()
        await fn()
        if (!stopped) {
          layout = ''
          update()
        }
      } catch (e) {
        fail(e)
      } finally {
        busy = false
        schedule()
      }
    })()
    return flight
  }
  let restoration
  function offline() {
    if (!restoration)
      restoration = restore().finally(() => {
        restoration = null
      })
    return restoration
  }
  async function restore() {
    if (flight) await flight
    busy = true
    panic()
    try {
      await link.restore()
      issue = false
      mask = 63
      error = false
      status('Browser approximation · USB idle')
      update()
    } finally {
      busy = false
      schedule()
    }
  }
  function lost() {
    lastInput?.removeEventListener('midimessage', incoming)
    lastInput = null
    issue = false
    mask = 63
    link.forget()
    panic()
    error = false
    status('Browser approximation · USB offline')
    update()
  }
  function hardware(action) {
    if (busy) return
    if (!hw.ready) {
      pending = action
      connect()
      return
    }
    if (action === 'live') return modalRoute()
    const send = action === 'send'
    message(
      send ? 'Send to FM-1?' : 'Read from FM-1?',
      send
        ? `Load <b>${text(song.voice.name)}</b> and its shared effects into the temporary V16 edit buffer. The keys and edits will go live. Returning to Browser FM or leaving Device restores your previous sound. Keep USB connected and leave SAVE untouched.`
        : 'Replace the current panel sound and effects with the selected FM-1 voice. Subsequent edits go to the temporary buffer. Save your panel sound first if you want to keep it.',
      send ? 'Send & play live' : 'Read & play live',
      () =>
        transact(async () => {
          status('Checking Voice 1…')
          const copy = await link.read()
          attach()
          issue = false
          mask = copy.voice.operatorEnable
          if (!send) Object.assign(perf, keyboardOffsets(link.settings))
          if (send) await link.write(song)
          else Object.assign(song, copy)
          error = false
          status('Verified on FM-1 · Following dials')
        }),
    )
  }
  function modalRoute() {
    if (link.live && !error) return
    modal(
      'Play through the FM-1',
      `<p>Listen on your FM-1. Choose which sound to start with. Studio restores the original edit buffer when you leave Device.</p><div class="dialogActions"><button class="outline" id="pPull">Read FM-1</button><button class="primary" id="pPush">Send ${text(song.voice.name)}</button></div>`,
    )
    $('pPull').onclick = () => hardware('read')
    $('pPush').onclick = () => hardware('send')
  }
  function openLibrary() {
    if (usb.recording) return notice('Finish the USB take before loading a sound.')
    panic()
    const songs = [{ ...scene, name: scene.name + ' · Compose' }, ...list(), ...scenes]
    modal(
      'Load a sound',
      `<p>Bring a voice and shared effects to the panel. Saved patterns travel with it. ${link.live ? 'Loading returns you to Browser FM first.' : 'Use Send to FM-1 when you’re ready.'}</p>
   <div class="pChoices"><button id="pGet">Read FM-1</button><button id="pSyx">Import .syx</button><input type="file" hidden id="pFile" accept=".syx,application/octet-stream"></div>
   <input class="pSearch" id="pFind" type="search" placeholder="Search library and examples…" aria-label="Search library and examples"><div id="pCatalog"></div>`,
    )
    function choose(s) {
      const apply = () => {
        try {
          load(s)
          close()
          status('Browser approximation · USB idle')
        } catch (e) {
          notice(e.message)
        }
      }
      if (link.live) offline().then(apply).catch(fail)
      else apply()
    }
    function results() {
      const filter = $('pFind').value.toLowerCase()
      $('pCatalog').innerHTML =
        songs
          .map((s, i) =>
            !s.voice || !(s.name + ' ' + s.voice.name).toLowerCase().includes(filter)
              ? ''
              : `<button data-song="${i}"><span>${text(s.name)}<small>${i === 0 ? 'Current song' : s.savedAt ? 'My library' : 'Example'}</small></span><b>${text(s.voice.name)}</b>${icon('arrow')}</button>`,
          )
          .join('') || '<p>No matches</p>'
    }
    $('pFind').oninput = results
    results()
    $('pCatalog').onclick = (e) => {
      const b = e.target.closest('button[data-song]')
      if (b) choose(songs[b.dataset.song])
    }
    $('pGet').onclick = () => {
      close()
      hardware('read')
    }
    $('pSyx').onclick = () => $('pFile').click()
    $('pFile').onchange = async (e) => {
      const file = e.target.files[0]
      if (!file) return
      try {
        if (![163, 4104].includes(file.size)) throw Error('Choose a single DX7 voice or 32-voice bank.')
        const voices = parseVoices(await file.arrayBuffer())
        if (!$('pCatalog')) return
        if (link.live) await offline()
        bank = voices
        preset = 0
        song.voice = structuredClone(voices[0])
        close()
        update()
        notice(voices.length === 1 ? 'Voice imported' : 'Bank imported · Turn PRESETS to browse')
      } catch (err) {
        notice(err.message)
      }
    }
  }
  function saveDialog() {
    panic()
    modal(
      'Save to Library',
      `<p>Save the voice, effects, performance settings and all patterns ${signedIn ? 'to your synced account' : 'in this browser'}. Every save makes a new copy.</p>
   <label class="pField">Title<input id="pTitle" maxlength="80" value="${text(song.voice.name)}"></label>
   <label class="pField">When opened in Compose<select id="pKind"><option value="pattern">Play the current pattern / arrangement</option><option value="song">Keep the score from ${text(song.name)}</option></select></label>
   <div class="dialogActions"><button class="primary" id="pStore">Save copy</button><button class="outline" id="pExport">Export voice .syx</button></div>
   <h3>On the instrument</h3><p>Send to FM-1 auditions the sound in temporary memory. Permanent writes require SAVE on the physical synth. Avoid overwriting presets. Patterns and Studio performance tools stay in the web app.</p>`,
    )
    if (mode !== 'seq') $('pKind').value = 'song'
    $('pStore').onclick = () => {
      try {
        const name = $('pTitle').value.trim()
        if (!name) return notice('Enter a title for this copy.')
        const copy = snapshot($('pKind').value === 'pattern')
        save(copy, name)
        close()
        notice('Saved “' + name + '” to Library.')
      } catch (e) {
        notice(e.message)
      }
    }
    $('pExport').onclick = () => download(song.voice.name + '.syx', new Uint8Array(sysex(song.voice)))
  }

  function guide() {
    modal(
      'Play the orange FM-1',
      `<div class="pHelp"><h3>Start playing</h3><p>Click and slide across the pads or type the letters. G plays middle C at the default octave. Toggle Key labels for a clean panel. Use Sustain to hold notes and Esc to silence everything.</p>
    <h3>Shape the sound</h3><p>Tap a knob or choose Easy dials to use a slider, number field or preset list. You can still drag or scroll a knob. Shift gives finer control. Use SELECT to change pages or tap SEL to jump. EDIT turns the marked upper pads into operator, pitch, global and mono/poly selectors. Use GLO for tuning and voice tools. In FX, ALGORITHM browses Studio effect sets.</p>
    <h3>Follow a song</h3><p>Play song uses the current voice for every part. In Library, listen to the full mix with its original timing. The 27 pads repeat by octave for notes outside the visible range. Choose All octaves in Library to see them separately. The labels show the actual pitches.</p><h3>Make a loop</h3><p>Hold a chord in ARP or press SEQ and play the starter loop. Pick an empty pattern, press REC and enter notes. Press PLAY then REC for live overdubs. Use Compose to arrange your pattern on the timeline.</p>
    <h3>What goes over USB</h3><p>Browser FM approximates six-operator synthesis, envelopes and effects. The arrangement plays one timbre here. Record USB captures the physical instrument as a stereo WAV. REC enters pattern notes. Live FM-1 sends notes, Voice 1 edits and shared FX to V16. For arrangements set up Voices 1–8 on channels 1–8. Listen through the device. MASTER scales note velocity on USB. Key lights follow incoming USB notes on every channel. Live mode also follows changes to the selected voice, preset and shared effects. Some controls, including menu navigation and the physical volume knob, may leave no readable change.</p>
    <p>Studio supplies the keyboard helpers, envelope shortcuts, patterns and clock. Use the physical controls for FX group storage and order, voice routing, glide, display, Bluetooth and permanent saves. Leave USB connected until Browser FM is selected again.</p></div>`,
    )
  }
  $('pLabels').onclick = () => {
    legends = !legends
    schedule()
  }
  $('pZoom').onclick = () => {
    root.classList.toggle('zoom')
    schedule()
  }
  $('pPanic').onclick = panic
  $('pChord').onclick = () => {
    modal(
      'One-finger chords',
      `<p>Play a full harmony from each key.</p><div class="pChoices">${chords.map((c, i) => `<button aria-pressed="${perf.chord === i}">${c}</button>`).join('')}</div>`,
    )
    $('content')
      .querySelectorAll('button')
      .forEach(
        (b, i) =>
          (b.onclick = () => {
            perf.chord = i
            if (i) perf.mono = 0
            close()
            update()
          }),
      )
  }
  $('pHold').onclick = () => sustain(!hold)
  $('pHints').onclick = $('pDismiss').onclick = () => {
    hint = !hint
    layout = ''
    $('pAssist').hidden = !hint
    schedule()
  }
  $('pGuide').onclick = guide
  $('pWav').onclick = () => capture(song.voice.name)
  $('pSave').onclick = saveDialog
  $('pLoad').onclick = openLibrary
  $('pCompose').onclick = () => {
    if (usb.recording) return notice('Finish the USB take first.')
    try {
      compose(snapshot(mode === 'seq'))
    } catch (e) {
      notice(e.message)
    }
  }
  $('pNext').onclick = () => turn(1)
  $('pPrev').onclick = () => turn(-1)
  $('pPage').onclick = pickPage
  $('pSend').onclick = () => hardware('send')
  $('pRead').onclick = () => hardware('read')
  $('pBrowser').onclick = () => {
    if (usb.recording) return notice('Finish the USB take first.')
    if (!busy) offline().catch(fail)
  }
  $('pLive').onclick = () => hardware('live')
  $('pModes').onclick = (e) => {
    if (e.target.dataset.mode) setMode(e.target.dataset.mode)
  }
  $('pDetail').onclick = (e) => {
    const b = e.target
    if (b.dataset.op) {
      op = +b.dataset.op
      page = 0
      layout = ''
      schedule()
    }
    if (b.id === 'pSteps') $('pMusic').scrollIntoView({ block: 'nearest' })
    if (b.id === 'pRename') voiceTitle()
    if (b.id === 'pCopy') saveDialog()
    if (b.id === 'pInit')
      message(
        'Initialize voice?',
        'Replace this voice with a clean single carrier. Save a copy first to keep your edits.',
        'Initialize',
        () => {
          const v = decodeVoice(encodeVoice(design(2)))
          v.algorithm = 32
          v.feedback = 0
          v.name = 'Init'
          v.ops.forEach((o, i) => {
            o[16] = i === 5 ? 90 : 0
            o[18] = 1
            o[19] = 0
            o[20] = 7
          })
          song.voice = v
          update(true)
        },
      )
  }
  listen(window, 'keydown', (e) => {
    if (
      e.defaultPrevented ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      $('dialog').open ||
      root.querySelector('dialog[open]') ||
      e.target.isContentEditable ||
      e.target.matches('textarea,select,input:not([type=range])')
    )
      return
    if (e.code === 'Escape') {
      panic()
      return
    }
    const i = codes.indexOf(e.code)
    if (i < 0) return
    e.preventDefault()
    if (!e.repeat) key(i, true, e.code, 100)
  })
  listen(window, 'keyup', (e) => {
    if (held.has(e.code)) key(0, false, e.code)
  })
  listen(window, 'blur', panic)
  listen(window, 'pagehide', persist)
  listen(document, 'visibilitychange', () => {
    if (document.hidden) panic()
  })
  listen($('dialog'), 'close', () => {
    if (!$('dialog').open) pending = null
  })
  let draft
  try {
    draft = JSON.parse(localStorage.getItem(draftKey))
  } catch {}
  try {
    load(source || draft || scene)
  } catch (e) {
    load(scenes[2])
    notice(e.message)
  }
  status('Browser approximation · USB idle')
  paint()
  return {
    get name() {
      return song.voice.name
    },
    get live() {
      return link.live
    },
    recordState,
    lost,
    offline,
    connected() {
      attach()
      const action = pending || 'live'
      pending = null
      hardware(action)
    },
    async destroy() {
      await offline()
      persist()
      stopped = true
      stopMonitor()
      lastInput?.removeEventListener('midimessage', incoming)
      large.destroy()
      transport.destroy()
      ac.abort()
      face.destroy()
      seq.destroy()
      sound.destroy()
      clearTimeout(timer)
      clearTimeout(persistTimer)
      cancelAnimationFrame(frame)
    },
  }
}
