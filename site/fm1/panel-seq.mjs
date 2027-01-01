// The studio owns this clock and the patterns. Output is routed through the
// panel's note handlers, never by sending undocumented sequencer commands.
import { board, rowsFrom } from './clips.mjs?v=canvas1'

const rates = ['1/4', '1/8', '1/8T', '1/16', '1/16T', '1/32']
const beats = [1, 0.5, 1 / 3, 0.25, 1 / 6, 0.125]
const motions = ['Up', 'Down', 'Inclusive', 'Exclusive', 'Random', 'Order', 'Repeat']
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const clamp = (n, min, max, fallback = min) =>
  Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback
const label = (n) =>
  ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][n % 12] + (Math.floor(n / 12) - 1)
const pct = (n) => n + '%'
const toggle = (n) => (n ? 'On' : 'Off')
const pad = (i) => String(i + 1).padStart(2, '0')
const rest = () => ({ notes: [], ratchet: 1, rate: -1 })
const blank = () => ({ length: 16, rate: 3, steps: times(64, rest) })
function initial() {
  const data = {
    bpm: 92,
    swing: 50,
    gate: 78,
    transpose: 0,
    index: 0,
    patterns: times(16, blank),
    arranged: false,
    columns: 1,
    grid: times(8, (i) => times(8, (j) => (!i && !j ? 1 : 0))),
    motion: 0,
    octaves: 1,
    arpRate: 1,
    latch: 0,
    arpGate: 69,
    arpSwing: 50,
  }
  // A short broken chord so PLAY has something to audition on first use.
  ;[60, 67, 74, null, 64, null, 67, null, 57, 64, 72, null, 67, null, 64, null].forEach((pitch, i) => {
    if (pitch) data.patterns[0].steps[i].notes.push({ pitch, velocity: i % 4 ? 69 : 87, hold: 1 })
  })
  return data
}

// The same step times drive playback, live quantization and Compose export.
// Swing redistributes each pair of steps without stretching the bar.
function timing(pattern, swing) {
  const widths = pattern.steps
    .slice(0, pattern.length)
    .map((t) => beats[t.rate === -1 ? pattern.rate : t.rate])
  for (let i = 0; i + 1 < widths.length; i += 2) {
    const offset = (swing / 50 - 1) * Math.min(widths[i], widths[i + 1])
    widths[i] += offset
    widths[i + 1] -= offset
  }
  let at = 0
  return widths.map((width, i) => {
    const result = { i, at, width }
    at += width
    return result
  })
}

export function createSequencer({
  noteOn,
  noteOff,
  changed = () => {},
  notify = () => {},
  voiceOn = () => true,
}) {
  let data = initial(),
    mode = '',
    root,
    view,
    playing = false,
    recording = false
  let cursor = 0,
    row = 0,
    col = 0,
    current = 0,
    activeColumn = 0,
    head = 0,
    armed = false
  let tickTimer,
    deadline = 0,
    queue = [],
    arpIndex = 0,
    arpNote = -1,
    serial = 0
  const manual = new Map(),
    held = new Map(),
    ringing = new Map(),
    undo = []
  let chord = []
  const index = () => (data.arranged ? data.grid[row][col] - 1 : data.index)
  const pattern = () => data.patterns[index()]
  const refresh = (clockOnly = false) => {
    paint(clockOnly)
    changed()
  }
  const ms = () => 60000 / data.bpm
  const remember = () => {
    undo.push({ data: structuredClone(data), row, col, cursor })
    if (undo.length > 16) undo.shift()
  }
  function silence(id) {
    if (!ringing.has(id)) return
    clearTimeout(ringing.get(id))
    ringing.delete(id)
    noteOff(id)
  }
  function trigger(pitch, velocity, duration, lane) {
    if (pitch < 0 || pitch > 127) return
    if (ringing.size >= 20) silence(ringing.keys().next().value)
    const id = 'panel-seq-' + ++serial
    ringing.set(
      id,
      setTimeout(() => silence(id), Math.max(1, duration)),
    )
    noteOn(id, pitch, velocity, lane)
  }
  function reset() {
    clearTimeout(tickTimer)
    for (const id of ringing.keys()) silence(id)
    for (const id of manual.keys()) noteOff(id)
    manual.clear()
    held.clear()
    chord = []
    queue = []
    playing = recording = armed = false
    arpNote = -1
    arpIndex = 0
    head = cursor
    activeColumn = col
    current = index()
  }
  function stop() {
    reset()
    refresh()
  }
  function setMode(next) {
    if (next === mode) return
    reset()
    mode = next
    if (root && next !== view) {
      root.replaceChildren()
      root = null
    }
  }
  function cycle(column, start = 0, solo = data.index) {
    const entries = []
    let duration = 0
    function lane(id, voice) {
      const p = data.patterns[id]
      if (!p) return
      const timeline = timing(p, data.swing)
      const shift = timeline[start]?.at || 0
      for (const t of timeline.slice(start)) {
        const s = p.steps[t.i]
        const at = t.at - shift
        duration = Math.max(duration, at + t.width)
        entries.push({
          at,
          width: t.width,
          id,
          voice,
          i: t.i,
          notes: s.notes.map((n) => {
            const end = timeline[Math.min(t.i + n.hold, timeline.length) - 1]
            return {
              ...n,
              pitch: n.pitch + data.transpose,
              duration: end.at + end.width - t.at,
              ratchet: s.ratchet,
            }
          }),
        })
      }
    }
    if (data.arranged) data.grid.forEach((line, v) => lane(line[column] - 1, v))
    else lane(solo)
    entries.sort((a, b) => a.at - b.at)
    return { entries, duration: duration || 4 }
  }
  function strikes(t, callback) {
    if (t.voice != null && !voiceOn(t.voice)) return
    for (const n of t.notes) {
      const beats = t.width / n.ratchet
      for (let j = 0; j < n.ratchet; j++) {
        const length = (j === n.ratchet - 1 ? n.duration - t.width : 0) + (beats * data.gate) / 100
        callback(n.pitch, n.velocity, t.at + j * beats, length, t.voice)
      }
    }
  }
  // Deadlines are relative to the previous scheduled time, never callback completion.
  function schedule(fn) {
    const now = performance.now()
    if (deadline < now - 70) deadline = now
    tickTimer = setTimeout(fn, Math.max(0, deadline - now))
  }
  function nextCycle(start = 0) {
    current = data.arranged ? data.grid[row][activeColumn] - 1 : data.index
    head = start
    const plan = cycle(activeColumn, start)
    queue = []
    for (const e of plan.entries) {
      queue.push({ at: e.at, step: e })
      strikes(e, (pitch, velocity, at, duration, voice) =>
        queue.push({ at, pitch, velocity, duration, voice }),
      )
    }
    if (!queue.length) queue.push({ at: 0, step: { i: 0, id: -1, voice: row } })
    queue.sort((a, b) => a.at - b.at)
    queue.push({ at: plan.duration, end: true })
  }
  function advance() {
    if (!playing) return
    if (queue[0].end) {
      activeColumn = data.arranged ? (activeColumn + 1) % data.columns : 0
      nextCycle()
    }
    const at = queue[0].at
    let repaint = false
    while (queue.length && queue[0].at <= at + 1e-7) {
      const e = queue.shift()
      if (e.step) {
        if (e.step.voice == null || e.step.voice === row) {
          head = e.step.i
          current = e.step.id
          repaint = true
        }
      } else trigger(e.pitch, e.velocity, e.duration * ms(), e.voice)
    }
    deadline += (queue[0].at - at) * ms()
    schedule(advance)
    if (repaint || !at) refresh(true)
  }
  function arpTick() {
    if (!playing || !chord.length) return
    let list = data.motion === 5 ? [...chord] : [...chord].sort((a, b) => a.pitch - b.pitch)
    list = times(data.octaves, (i) => list.map((n) => ({ ...n, pitch: n.pitch + i * 12 })))
      .flat()
      .filter((n) => n.pitch <= 127)
    if (data.motion === 1) list.reverse()
    if (data.motion === 2) list.push(...[...list].reverse())
    if (data.motion === 3) list.push(...list.slice(1, -1).reverse())
    if (data.motion === 6) list = list.flatMap((n) => [n, n])
    const n = list[data.motion === 4 ? Math.floor(Math.random() * list.length) : arpIndex % list.length]
    const duration =
      ms() * beats[data.arpRate] * (arpIndex % 2 ? 2 - data.arpSwing / 50 : data.arpSwing / 50)
    arpNote = n.pitch
    head = arpIndex++ % 16
    trigger(n.pitch, n.velocity, (duration * data.arpGate) / 100)
    deadline += duration
    schedule(arpTick)
    refresh()
  }
  function play() {
    if (playing) return
    if (mode === 'arp') {
      if (!chord.length) return notify('Hold a chord to start the arpeggiator.')
      playing = true
      deadline = performance.now()
      arpTick()
      return
    }
    if (mode !== 'seq') return notify('Choose SEQ to play a pattern.')
    playing = true
    activeColumn = 0
    deadline = performance.now()
    nextCycle(data.arranged ? 0 : cursor)
    advance()
  }
  function record() {
    if (mode !== 'seq') return notify('Choose SEQ before recording.')
    if (!pattern()) return notify('Assign a pattern to this cell first.')
    if (recording) {
      recording = false
      armed = false
      refresh()
      return
    }
    if (playing && index() !== current) return notify('Select the playing pattern before recording.')
    remember()
    recording = true
    armed = false
    if (!playing) cursor = 0
    refresh()
  }
  function arpInput(id, pitch, velocity, down) {
    if (down) {
      if (!held.size) chord = []
      held.set(id, { pitch, velocity })
      chord = chord.filter((n) => n.pitch !== pitch)
      chord.push({ pitch, velocity })
    } else held.delete(id)
    if (!data.latch) chord = [...held.values()]
    if (!chord.length) return stop()
    if (!playing) play()
    else refresh()
  }
  function input(id, pitch, velocity, down) {
    if (mode === 'arp')
      return arpInput(id, clamp(pitch, 0, 127), clamp(velocity, 1, 127), down && velocity > 0)
    if (!down || !velocity) {
      const key = manual.get(id)
      if (!key) return
      manual.delete(id)
      noteOff(id)
      if (key.stretched && key.pattern === pattern()) {
        cursor = (cursor + 1) % key.pattern.length
        refresh()
      }
      if (key.note && key.live) {
        const slots = timing(key.pattern, data.swing).slice(key.step)
        const elapsed = (performance.now() - key.start) / ms()
        let hold = 1
        for (const t of slots.slice(1)) if (t.at - slots[0].at + t.width / 2 < elapsed) hold++
        key.note.hold = hold
        refresh()
      }
      return
    }
    if (manual.has(id)) return
    const key = { start: performance.now() }
    manual.set(id, key)
    noteOn(id, pitch, velocity, mode === 'seq' && data.arranged ? row : undefined)
    const p = pattern()
    if (mode !== 'seq' || !p || !(recording || armed)) return
    if (playing && index() !== current) return
    if (!recording) remember()
    const live = playing && recording
    let step = cursor
    if (live) {
      const position = timing(p, data.swing)[head]
      if (!position) return
      // The next onset is already on the clock, even when a ratchet intervenes.
      const next = queue.find((q) => q.step?.id === current || q.end)
      const remaining = deadline - performance.now() + (next.at - queue[0].at) * ms()
      step = remaining < (position.width * ms()) / 2 ? (head + 1) % p.length : head
    }
    const target = p.steps[step]
    const note = { pitch: clamp(pitch, 0, 127), velocity: clamp(velocity, 1, 127), hold: 1 }
    if (live) {
      target.notes = target.notes.filter((n) => n.pitch !== pitch)
      if (target.notes.length >= 8) target.notes.shift()
      target.notes.push(note)
    } else target.notes = [note]
    Object.assign(key, { note, live, step, pattern: p })
    cursor = (step + 1) % p.length
    armed = false
    refresh()
  }
  function selectStep(delta) {
    const p = pattern()
    if (!p || (playing && !recording)) return
    const active = [...manual.values()].findLast((k) => k.note && !k.live && k.pattern === p)
    if (active) {
      if (!active.stretched) cursor = active.step
      cursor = clamp(cursor + delta, active.step, p.length - 1)
      active.note.hold = cursor - active.step + 1
      active.stretched = true
    } else cursor = (((cursor + delta) % p.length) + p.length) % p.length
    armed = !active && !playing && !recording
    refresh()
  }
  function choosePattern(i) {
    if (data.arranged) data.grid[row][col] = i + 1
    else data.index = i
    recording = armed = false
    cursor = 0
    refresh()
  }
  function descriptor(name, help, min, max, get, write, format) {
    return {
      name,
      help,
      min,
      max,
      get,
      set: (n) => {
        write(clamp(n, min, max))
        refresh()
      },
      format,
    }
  }
  function params(pageMode, page) {
    const param = (k, name, help, min, max, format) =>
      descriptor(
        name,
        help,
        min,
        max,
        () => data[k],
        (n) => (data[k] = n),
        format,
      )
    const tempo = param('bpm', 'Tempo', 'Studio tempo in beats per minute.', 30, 160, (n) => n + ' BPM')
    const gate = (k) => param(k, 'Gate', 'How much of a step each note sounds.', 20, 100, pct)
    const swing = (k) =>
      param(k, 'Swing', 'Delay the second note of each pair. 50% plays straight.', 50, 75, pct)
    if (pageMode === 'arp') {
      if (!page)
        return [
          param('motion', 'Mode', 'Order of the notes in your chord.', 0, 6, (n) => motions[n]),
          param('octaves', 'Octave', 'Repeat the chord in higher octaves.', 1, 4),
          param('arpRate', 'Rate', 'Note spacing. T means triplets.', 0, 5, (n) => rates[n]),
          tempo,
        ]
      return [
        gate('arpGate'),
        swing('arpSwing'),
        descriptor(
          'Latch',
          'Continue after releasing all keys.',
          0,
          1,
          () => data.latch,
          (n) => {
            data.latch = n
            if (!n) {
              chord = [...held.values()]
              if (!chord.length) reset()
            }
          },
          toggle,
        ),
        tempo,
      ]
    }
    const pat = (name, help, min, max, key, format) =>
      descriptor(
        name,
        help,
        min,
        max,
        () => pattern()?.[key] ?? min,
        (n) => {
          if (!pattern()) return notify('Assign a pattern first.')
          pattern()[key] = n
          cursor = Math.min(cursor, pattern().length - 1)
        },
        format,
      )
    if (!page)
      return [
        descriptor(
          'Pattern',
          'Select a pattern. During play the next one starts on the loop.',
          data.arranged ? 0 : 1,
          16,
          () => index() + 1,
          (n) => choosePattern(n - 1),
          (n) => (n ? 'P' + pad(n - 1) : 'Empty'),
        ),
        pat('Steps', 'Loop length. Shortening keeps later notes.', 1, 64, 'length'),
        pat('Rate', 'Spacing for all steps without a rate override.', 0, 5, 'rate', (n) => rates[n]),
        tempo,
      ]
    if (page === 1)
      return [
        gate('gate'),
        swing('swing'),
        param('transpose', 'Transpose', 'Shift playback by semitones.', -24, 24, (n) =>
          n > 0 ? '+' + n : String(n),
        ),
        descriptor(
          'Ratchet',
          'Retrigger a note within its step.',
          1,
          4,
          () => pattern()?.steps[cursor]?.ratchet || 1,
          (n) => {
            if (pattern()) pattern().steps[cursor].ratchet = n
          },
          (n) => '×' + n,
        ),
      ]
    return [
      descriptor(
        'Arrange',
        'Switch between one pattern and eight voices.',
        0,
        1,
        () => +data.arranged,
        (n) => arrange(!!n),
        toggle,
      ),
      descriptor(
        'Voice',
        'Select a row of the arrangement.',
        1,
        8,
        () => row + 1,
        (n) => selectCell(n - 1, col),
      ),
      descriptor(
        'Column',
        'Select a column of the arrangement.',
        1,
        8,
        () => col + 1,
        (n) => selectCell(row, n - 1),
      ),
      param('columns', 'Length', 'Number of arrangement columns to play.', 1, 8),
    ]
  }
  function arrange(on) {
    if (on !== data.arranged) {
      reset()
      data.arranged = on
      cursor = 0
      refresh()
    }
  }
  function selectCell(r, c) {
    row = r
    col = c
    cursor = 0
    recording = armed = false
    refresh()
  }
  function load(saved) {
    reset()
    data = initial()
    cursor = row = col = 0
    undo.length = 0
    if (saved?.version === 1) {
      for (const [k, low, high] of [
        ['index', 0, 15],
        ['bpm', 30, 160],
        ['gate', 20, 100],
        ['swing', 50, 75],
        ['transpose', -24, 24],
        ['columns', 1, 8],
        ['motion', 0, 6],
        ['octaves', 1, 4],
        ['arpRate', 0, 5],
        ['arpGate', 20, 100],
        ['arpSwing', 50, 75],
        ['latch', 0, 1],
      ])
        data[k] = clamp(saved[k], low, high, data[k])
      data.arranged = saved.arranged === true
      data.grid = times(8, (i) => times(8, (j) => clamp(saved.grid?.[i]?.[j], 0, 16)))
      data.patterns = times(16, (i) => {
        const src = saved.patterns?.[i]
        const p = blank()
        p.length = clamp(src?.length, 1, 64, 16)
        p.rate = clamp(src?.rate, 0, 5, 3)
        for (const [n, t] of Object.entries(src?.steps || {})) {
          const step = p.steps[n]
          if (!/^([0-9]|[1-5][0-9]|6[0-3])$/.test(n) || !step || !Array.isArray(t?.notes)) continue
          step.rate = clamp(t.rate, -1, 5)
          step.ratchet = clamp(t.ratchet, 1, 4)
          step.notes = t.notes
            .slice(0, 8)
            .filter((x) => Number.isFinite(x?.pitch))
            .map((x) => ({
              pitch: clamp(x.pitch, 0, 127),
              velocity: clamp(x.velocity, 1, 127),
              hold: clamp(x.hold, 1, 64),
            }))
        }
        return p
      })
    }
    paint()
  }
  function dump() {
    // Sparse storage keeps songs lightweight even with sixteen 64-step patterns.
    const patterns = data.patterns.map((p) => ({
      ...p,
      steps: Object.fromEntries(
        Object.entries(p.steps).filter(([, t]) => t.notes.length || t.rate !== -1 || t.ratchet !== 1),
      ),
    }))
    return structuredClone({ ...data, patterns, version: 1 })
  }
  function arrangement(base) {
    const song = structuredClone(base)
    delete song.camera
    delete song.fromPhone
    Object.assign(song, {
      span: 4,
      bpm: data.bpm,
      density: 50,
      variation: 50,
      complexity: 50,
      panelSeq: dump(),
      route: data.arranged ? 2 : 0,
    })
    // A pattern plays the panel voice directly, independent of whichever
    // tracks happened to be soloed or muted in the source arrangement.
    if (!data.arranged) {
      for (const track of song.tracks) track.solo = false
      const lead = song.tracks[0]
      lead.program = -1
      lead.mute = false
      if (!lead.vol) lead.vol = 80
      if (!song.intensity) song.intensity = 65
    }
    const events = []
    let length = 0
    for (let c = 0; c < (data.arranged ? data.columns : 1); c++) {
      const plan = cycle(c)
      for (const t of plan.entries)
        strikes(t, (pitch, velocity, at, duration, voice) => {
          if (pitch >= 0 && pitch <= 127)
            events.push([voice ?? 0, length + at, pitch, duration, velocity, 'Pattern ' + pad(t.id)])
        })
      length += plan.duration
    }
    if (!events.length) throw Error('Play a note into the pattern before opening Compose.')
    // Fill one complete two-bar clip when the loop divides it exactly.
    if (length < 8 && Math.abs(Math.round(8 / length) - 8 / length) < 0.00001) {
      const loop = [...events]
      for (let i = 1; i < Math.round(8 / length); i++)
        for (const [v, t, ...rest] of loop) events.push([v, t + i * length, ...rest])
      length = 8
    }
    const arr = rowsFrom(song, Math.round(length * 1e7) / 1e7, events)
    if (!data.arranged)
      for (const clip of arr[0])
        if (clip) Object.assign(clip, { name: 'Pattern ' + pad(data.index), type: 0 })
    return board(song, arr)
  }

  const options = (items, start = 0) =>
    items.map((x, i) => '<option value="' + (i + start) + '">' + x + '</option>').join('')
  const field = (name, id, items, start) =>
    '<label>' + name + '<select data-field="' + id + '">' + options(items, start) + '</select></label>'
  const number = (name, id, min, max) =>
    '<label>' +
    name +
    '<input type="number" min="' +
    min +
    '" max="' +
    max +
    '" data-field="' +
    id +
    '"></label>'
  const button = (action, text) =>
    '<button type="button" data-action="' + action + '">' + text + '</button>'
  const list = times(16, (i) => 'P' + pad(i))
  function markup() {
    if (view === 'arp')
      return `<div class="sqHead"><strong>Arpeggiator</strong>
     <span class="sqRead"></span>${button('latch', 'Latch')}${button('release', 'Release')}</div>
     <div class="sqMotions">${motions.map((name, i) => button('m' + i, name)).join('')}</div>
     <div class="sqEdit">${field('Octaves', 'octaves', [1, 2, 3, 4], 1)}${field('Note rate', 'arpRate', rates)}${number('Tempo', 'bpm', 30, 160)}${number('Gate %', 'arpGate', 20, 100)}${number('Swing %', 'arpSwing', 50, 75)}</div>
     <p class="sqTip">Hold two or more keys. Latch keeps the chord going until you play a new one or press Release.</p>`
    return `<div class="sqHead"><div class="sqSwitch">${button('pattern', 'Pattern')}${button('arrange', 'Arrange')}</div>
    <span class="sqRead"></span>${button('copy', 'Duplicate')}${button('clear', 'Clear')}${button('undo', 'Undo')}</div>
    <div class="sqMatrix"></div>
    <div class="sqEdit sqGlobal">${field('Pattern', 'pattern', ['Empty', ...list])}${number('Steps', 'length', 1, 64)}${field('Rate', 'rate', rates)}${number('Tempo', 'bpm', 30, 160)}${number('Columns', 'columns', 1, 8)}</div>
    <div class="sqSteps" role="group" aria-label="Sequence steps">${times(64, (i) => '<button type="button" data-step="' + i + '"><i>' + pad(i) + '</i> <b></b> <small></small></button>').join('')}</div>
    <div class="sqEdit sqDetail"><strong></strong>${field('Pitch', 'pitch', ['Rest', ...times(128, label)], -1)}${number('Velocity', 'velocity', 1, 127)}${number('Hold', 'hold', 1, 64)}${field('Rate', 'stepRate', ['Auto', ...rates], -1)}${field('Ratchet', 'ratchet', ['×1', '×2', '×3', '×4'], 1)}${button('rest', 'Rest →')}</div>
    <p class="sqTip"></p>`
  }
  let panel
  const el = (q) => panel.querySelector(q)
  function set(id, value, disabled = false) {
    const field = el('[data-field="' + id + '"]')
    if (field !== field.ownerDocument.activeElement || field.tagName === 'SELECT') field.value = value
    field.disabled = disabled
  }
  function action(id, pressed, disabled = false) {
    const b = el('[data-action="' + id + '"]')
    if (pressed != null) b.setAttribute('aria-pressed', pressed)
    b.disabled = disabled
  }
  function matrix() {
    const m = el('.sqMatrix')
    m.hidden = !data.arranged
    if (!data.arranged) return
    if (!m.childElementCount)
      m.innerHTML =
        '<i></i>' +
        times(8, (i) => '<i>' + pad(i) + '</i>').join('') +
        data.grid
          .map(
            (line, i) =>
              '<span>V' + (i + 1) + '</span>' + line.map((_, j) => button('c' + i + j, '')).join(''),
          )
          .join('')
    m.querySelectorAll('button').forEach((b, i) => {
      const r = Math.floor(i / 8),
        c = i % 8,
        id = data.grid[r][c]
      b.classList.toggle('sqDim', !voiceOn(r) || c >= data.columns)
      b.classList.toggle('sqNow', playing && activeColumn === c && voiceOn(r))
      b.setAttribute('aria-pressed', r === row && c === col)
      b.setAttribute(
        'aria-label',
        'Voice ' + (r + 1) + ', column ' + (c + 1) + (id ? ', pattern ' + pad(id - 1) : ', empty'),
      )
      b.textContent = id ? pad(id - 1) : '·'
    })
  }
  function paint(clockOnly = false) {
    if (!root || !panel || !root.contains(panel)) return
    const read = el('.sqRead')
    set('bpm', data.bpm)
    if (view === 'arp') {
      read.textContent = playing
        ? chord.map((n) => label(n.pitch)).join(' · ') + '  →  ' + label(arpNote)
        : 'Waiting for keys'
      action('latch', !!data.latch)
      action('release', null, !playing)
      motions.forEach((_, i) => action('m' + i, i === data.motion))
      for (const k of ['octaves', 'arpRate', 'arpGate', 'arpSwing']) set(k, data[k])
      return
    }
    const p = pattern(),
      selected = p?.steps[cursor],
      n = selected?.notes.at(-1)
    read.classList.toggle('sqRecording', recording)
    read.textContent =
      (recording ? '● ' + (playing ? 'Live' : 'Step') + ' REC · ' : playing ? 'Playing · ' : '') +
      (playing
        ? (data.arranged ? 'Column ' + (activeColumn + 1) : 'P' + pad(current)) + ' · ' + pad(head)
        : data.arranged
          ? 'Voice ' + (row + 1) + ' · Column ' + (col + 1)
          : p.steps.slice(0, p.length).filter((t) => t.notes.length).length +
            ' / ' +
            p.length +
            ' steps')
    if (clockOnly) {
      for (const b of panel.querySelectorAll('.sqSteps .sqNow,.sqMatrix .sqNow'))
        b.classList.remove('sqNow')
      if (current === index()) el('[data-step="' + head + '"]')?.classList.add('sqNow')
      if (data.arranged)
        for (let v = 0; v < 8; v++)
          if (voiceOn(v)) el('[data-action="c' + v + activeColumn + '"]')?.classList.add('sqNow')
      return
    }
    action('pattern', !data.arranged)
    action('arrange', data.arranged)
    action('undo', null, !undo.length)
    action('clear', null, !p)
    action('copy', null, !p || data.arranged)
    matrix()
    el('[data-field=columns]').parentElement.hidden = !data.arranged
    el('[data-field=pattern] option').disabled = !data.arranged
    set('columns', data.columns)
    set('pattern', index() + 1)
    set('length', p?.length || 16, !p)
    set('rate', p?.rate ?? 3, !p)
    const detail = el('.sqDetail')
    detail.hidden = !p
    el('.sqSteps').hidden = !p
    el('.sqTip').textContent = !p
      ? 'Assign a pattern to this cell. Reusing it links every edit. Dimmed columns are outside the loop.'
      : recording
        ? playing
          ? 'Play over the loop. Notes snap to the nearest step. Press REC to finish.'
          : 'Each key writes a step. Use Rest to skip a beat or hold a key and turn ALGORITHM to extend it.'
        : armed
          ? 'Play a key to replace the highlighted step, or edit its pitch below.'
          : data.arranged
            ? 'Select a cell and assign a pattern. Linked cells share edits. Each column lasts as long as its longest pattern.'
            : 'Select a step and play a key. REC enters notes in order. Press PLAY before REC to overdub live.'
    if (!p) return
    el('.sqDetail strong').textContent = 'Step ' + pad(cursor)
    set('pitch', n?.pitch ?? -1)
    set('hold', n?.hold ?? 1, !n)
    set('velocity', n?.velocity ?? 80, !n)
    set('stepRate', selected.rate)
    set('ratchet', selected.ratchet, !n)
    el('.sqSteps')
      .querySelectorAll('button')
      .forEach((b, i) => {
        b.hidden = i >= p.length
        if (b.hidden) return
        const t = p.steps[i],
          note = t.notes.at(-1)
        const name = note ? label(note.pitch) + (t.notes.length > 1 ? ' +' : '') : '–'
        b.setAttribute('aria-pressed', cursor === i)
        b.classList.toggle('sqNow', playing && current === index() && head === i)
        b.classList.toggle('sqHas', !!note)
        b.querySelector('b').textContent = name
        b.querySelector('small').textContent = note
          ? t.ratchet > 1
            ? '×' + t.ratchet
            : note.hold > 1
              ? '↝' + note.hold
              : ''
          : ''
        const chord = t.notes.length > 1 ? ', ' + t.notes.map((x) => label(x.pitch)).join(', ') : ''
        b.setAttribute('aria-label', 'Step ' + b.textContent.trim() + (note ? chord : ' rest'))
      })
  }
  function edit(e) {
    const field = e.target.dataset.field
    if (!field) return
    const n = clamp(+e.target.value, Number(e.target.min || -1), Number(e.target.max || 160))
    e.target.value = n
    const p = pattern(),
      step = p?.steps[cursor],
      note = step?.notes.at(-1)
    if (view !== 'arp') remember()
    if (field === 'pattern') choosePattern(n - 1)
    else if (field === 'length') {
      p.length = n
      cursor = Math.min(cursor, n - 1)
    } else if (field === 'rate') p.rate = n
    else if (field === 'pitch') {
      if (n < 0) step.notes = []
      else if (note) note.pitch = n
      else step.notes.push({ pitch: n, velocity: 80, hold: 1 })
    } else if (field === 'hold' || field === 'velocity') note[field] = n
    else if (field === 'ratchet') step.ratchet = n
    else if (field === 'stepRate') step.rate = n
    else if (['columns', 'bpm', 'octaves', 'arpRate', 'arpGate', 'arpSwing'].includes(field))
      data[field] = n
    refresh()
  }
  function press(e) {
    const b = e.target.closest('button')
    if (!b) return
    const a = b.dataset.action
    if (b.dataset.step !== undefined) {
      cursor = +b.dataset.step
      armed = !playing && !recording
    } else if (a === 'arrange' || a === 'pattern') return arrange(a === 'arrange')
    else if (a === 'latch') return params('arp', 1)[2].set(1 - data.latch)
    else if (a === 'release') return stop()
    else if (a === 'undo') {
      reset()
      const previous = undo.pop()
      if (previous) ({ data, row, col, cursor } = previous)
    } else if (a === 'copy') {
      const free = data.patterns.findIndex(
        (p, i) =>
          i !== index() &&
          !p.steps.some((x) => x.notes.length) &&
          !data.grid.some((line) => line.includes(i + 1)),
      )
      if (free < 0) return notify('All patterns are in use.')
      remember()
      data.patterns[free] = structuredClone(pattern())
      choosePattern(free)
    } else if (a === 'clear') {
      remember()
      reset()
      pattern().steps = times(64, rest)
      cursor = 0
    } else if (a === 'rest') {
      remember()
      pattern().steps[cursor] = rest()
      cursor = (cursor + 1) % pattern().length
    } else if (a.startsWith('c')) return selectCell(+a[1], +a[2])
    else if (a.startsWith('m')) data.motion = +a[1]
    refresh()
  }
  function render(target, next) {
    setMode(next)
    if (next !== 'seq' && next !== 'arp') return
    if (root !== target || view !== next || !target.contains(panel)) {
      root = target
      view = next
      panel = root.ownerDocument.createElement('div')
      panel.className = 'sqBox'
      panel.innerHTML = markup()
      root.replaceChildren(panel)
      panel.addEventListener('change', edit)
      panel.addEventListener('click', press)
      panel.addEventListener('keydown', (e) => {
        if (e.target.dataset.step === undefined) return
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          e.stopPropagation()
          selectStep(e.key === 'ArrowLeft' ? -1 : 1)
          el('[data-step="' + cursor + '"]').focus()
        }
      })
    }
    paint()
  }
  return {
    params,
    pages: (m) => (m === 'arp' ? 2 : 3),
    play,
    stop,
    record,
    input,
    setMode,
    selectStep,
    render,
    load,
    dump,
    arrangement,
    get state() {
      const p = pattern()
      return {
        playing,
        recording,
        step: playing ? head : cursor,
        selected: cursor,
        bpm: data.bpm,
        arp: mode === 'arp',
        latched: !!data.latch,
        pattern: index() + 1,
        length: p?.length ?? 0,
        filled: times(64, (i) => !!p?.steps[i].notes.length),
        arranged: data.arranged,
        row,
        column: col,
        gate: mode === 'arp' ? data.arpGate : data.gate,
        swing: mode === 'arp' ? data.arpSwing : data.swing,
      }
    },
    destroy() {
      reset()
      panel?.remove()
      root = panel = null
    },
  }
}

// Project backups may come from another computer. Rebuild from the whitelist
// and reject records that would lose or alter any field during normalization.
export function validatedSequence(data) {
  const seq = createSequencer({})
  seq.load(data)
  const clean = seq.dump()
  function same(a, b) {
    if (a === b) return true
    if (
      !a ||
      !b ||
      typeof a !== 'object' ||
      typeof b !== 'object' ||
      Array.isArray(a) !== Array.isArray(b)
    )
      return false
    const keys = Object.keys(a)
    return (
      keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]))
    )
  }
  if (!same(clean, data)) throw Error('Invalid Device sequence in the project backup.')
  return clean
}
