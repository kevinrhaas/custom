import { Player } from './player.mjs?v=chamber1'
import { $, text, options, icon, keys } from './ui.mjs?v=chamber1'
import { scenes } from './engine.mjs?v=chamber1'

const styles = [
  {
    name: 'Weightless',
    base: 7,
    bpm: 60,
    scale: [0, 2, 4, 7, 9],
    changes: [0, 3, 4, 2],
    gates: [0, 1.5, 2.5, 3.5],
    space: 1.15,
  },
  {
    name: 'Nocturne',
    base: 2,
    bpm: 70,
    scale: [0, 2, 3, 5, 7, 8, 10],
    changes: [0, 5, 2, 4],
    gates: [0, 0.75, 2, 3],
    space: 0.77,
  },
  {
    name: 'Glass pulse',
    base: 14,
    bpm: 92,
    scale: [0, 2, 4, 6, 7, 9, 11],
    changes: [0, 1, 4, 2],
    gates: [0, 0.5, 1.5, 2, 3, 3.5],
    space: 0.43,
  },
  {
    name: 'Film score',
    base: 18,
    bpm: 78,
    scale: [0, 2, 3, 5, 7, 9, 10],
    changes: [0, 3, 5, 4],
    gates: [0, 1, 2.5, 3],
    space: 1.28,
  },
]
const hash = (s) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
// A subject keeps one short cell throughout a session. Color summaries are
// used only to disambiguate nearby detections within a category.

function cellFor(seed, id) {
  const steps = [1, 2, -1, -2, 3, -3]
  const a = seed % 3,
    b = steps[(id + seed) % 6],
    c = steps[(seed >>> 8) % 6]
  return [a, a + b, a + b + c, a + ((seed >>> 5) % 4) - 1]
}
function appearance(samples, x, y, w, h) {
  if (!samples) return null
  const rgb = [0, 0, 0]
  // Use a central band (for people this is usually clothing).
  for (const dx of [-0.18, 0, 0.18])
    for (const dy of [0, 0.12, 0.22]) {
      const col = Math.min(23, Math.max(0, Math.floor(24 * (x + dx * w))))
      const row = Math.min(15, Math.max(0, Math.floor(16 * (y + dy * h))))
      for (let c = 0; c < 3; c++) rgb[c] += samples[4 * (row * 24 + col) + c] / 2295
    }
  return rgb
}
export class Subjects {
  items = []
  frames = 0
  next = 1
  brightness = 0.5
  history = []
  observe(detections, width, height, brightness, samples) {
    this.frames++
    this.brightness += 0.16 * (brightness - this.brightness)
    const used = new Set()
    const boxes = detections.map(({ categories, boundingBox: b }) => {
      const label = categories[0].categoryName
      const x = (b.originX + b.width / 2) / width,
        y = (b.originY + b.height / 2) / height,
        size = Math.sqrt((b.width * b.height) / width / height)
      const color = appearance(samples, x, y, b.width / width, b.height / height)
      return { label, x, y, size, color, box: b }
    })
    // Global competition for each match prevents a new detection from
    // taking a second, already visible subject's identity.
    const edges = []
    for (const b of boxes)
      for (const o of this.items) {
        if (o.label !== b.label) continue
        const gap = this.frames - o.seen
        const dist = Math.hypot(o.x - b.x, o.y - b.y)
        const colorDiff = o.color && b.color ? Math.hypot(...o.color.map((c, i) => c - b.color[i])) : 0
        if ((gap <= 4 && dist > 0.45) || (gap > 4 && colorDiff > 0.66)) continue
        const cost = gap > 4 ? 0.31 + dist * 0.08 + colorDiff * 0.8 : dist + colorDiff * 0.25
        edges.push({ o, b, cost: cost + Math.abs(o.size - b.size) * 0.18 })
      }
    for (const { o, b } of edges.sort((a, b) => a.cost - b.cost))
      if (!used.has(o) && !b.match) {
        b.match = o
        used.add(o)
      }
    used.clear()
    for (const { match, ...b } of boxes) {
      let obj = match
      if (!obj) {
        const id = this.next++,
          seed = hash([b.label, id, Math.floor(b.x * 6), Math.floor(b.y * 4)].join('-'))
        obj = {
          ...b,
          id,
          cell: cellFor(seed, id),
          seed,
          count: 0,
          motion: 0,
          visits: 1,
          entered: this.frames,
        }
        // Avoid identical motifs even if two of the same object arrive together.
        while (this.items.some((o) => o.cell.join(',') === obj.cell.join(','))) obj.cell[3]++
        this.items.push(obj)
      }
      const returning = obj.count >= 2 && this.frames - obj.seen > 4
      if (returning) {
        obj.visits++
        obj.entered = this.frames
      }
      obj.motion = returning ? 0 : 0.75 * obj.motion + 0.25 * Math.hypot(obj.x - b.x, obj.y - b.y)
      Object.assign(obj, b, { seen: this.frames, count: obj.count + 1 })
      used.add(obj)
    }
    const snapshot = this.snapshot()
    // Run-length encode presence changes so even a short exit is audible.
    const sig = snapshot.map((o) => o.id + '-' + o.visits).join(',')
    const last = this.history.at(-1)
    if (!last && sig === '') return [...used]
    if (last?.sig === sig) {
      last.length++
      last.objects = snapshot
    } else this.history.push({ sig, length: 1, objects: snapshot })
    if (this.history.length > 256) this.history.shift()
    return [...used]
  }
  targets() {
    return this.items
      .filter((o) => o.count >= 2 && this.frames - o.seen <= 3)
      .sort((a, b) => b.entered - a.entered || a.id - b.id)
      .slice(0, 6)
      .sort((a, b) => a.id - b.id)
  }
  snapshot() {
    return this.targets().map(({ id, visits, label, cell, x, y, size, motion, seen }) => ({
      id,
      visits,
      label,
      cell,
      x,
      y,
      size,
      motion,
      decay: 1 - (this.frames - seen) * 0.16,
    }))
  }
  form(bars) {
    let runs = this.history.slice(-bars)
    if (!runs.length) throw Error('Hold a person or object in view for a few frames.')
    let counts = runs.map(() => 1)
    while (counts.reduce((a, b) => a + b, 0) < bars) {
      const weights = runs.map((r, i) => Math.sqrt(r.length) / counts[i])
      counts[weights.indexOf(Math.max(...weights))]++
    }
    return runs.flatMap((r, i) => Array.from({ length: counts[i] }, () => r.objects))
  }
}
const titleOf = (o) => o.label + ' ' + o.id
function pitchNames(cell, key, spec) {
  const n = spec.scale.length
  return cell.map((d) => keys[(key + spec.scale[((d % n) + n) % n]) % 12]).join(' ')
}
// Themes have a persistent contour, not a permanent claim to the foreground.
// Harmony, pulse and two-bar exchanges keep moving when the camera is empty.
export function arranger(group, style, key, bars, bpm, name) {
  const spec = styles[style],
    scene = structuredClone(scenes[spec.base]),
    scale = spec.scale
  const degree = (n) =>
    12 * Math.floor(n / scale.length) + scale[((n % scale.length) + scale.length) % scale.length]
  const rows = Array.from({ length: bars }, () => []),
    labels = [],
    themes = [],
    form = []
  const memory = new Map()
  let lead, opening, partner, previousBass, previousTop, previousReply, previousInner
  const near = (n, ref, lo, hi) => {
    const set = [n - 36, n - 24, n - 12, n, n + 12, n + 24, n + 36].filter((p) => p >= lo && p <= hi)
    return set.sort((a, b) => Math.abs(a - ref) - Math.abs(b - ref))[0] ?? n
  }
  Object.assign(scene, {
    mode: [1, 0, 4, 2][style],
    name: name.trim() || 'Camera study',
    key,
    bpm,
    bars,
    span: 4,
    duration: (bars * 240) / bpm,
    camera: { style: spec.name, labels, key, rows, themes, form },
  })
  const names = ['Exposition', 'Development', 'Contrast', 'Return']
  const notes = ['Harmony', 'Bass', 'Response', 'Inner line', 'Theme', 'Echo', 'Pulse', 'Air']
  notes.forEach((role, j) => (scene.tracks[j].role = role))
  function bar(i, parts) {
    const row = (rows[i] = []),
      last = i === bars - 1,
      phase = Math.floor((4 * i) / bars),
      beatInPhrase = i % 4
    const rise = Math.sin((Math.PI * i) / (bars - 1))
    // Each section has a harmonic destination. Exchange the inner chords
    // on the second pass through a long section and resolve the final two bars.
    const cycle = [
      [0, 1, 2, 3],
      [1, 3, 0, 2],
      [2, 0, 3, 1],
      [0, 1, 3, 2],
    ][phase]
    const offset = i % (bars / 4)
    const degreeIndex = offset >= 4 ? [0, 2, 1, 3][beatInPhrase] : beatInPhrase
    const root = last ? 0 : i === bars - 2 ? (style === 0 ? 3 : 4) : spec.changes[cycle[degreeIndex]]
    const base = 48 + key + degree(root),
      third = 48 + key + degree(root + 2)
    const put = (track, at, note, beats, vel) => {
      const length = Math.min(beats, 3.96 - at)
      if (length > 0.09)
        row.push({ track, at, note, beats: length, vel: Math.max(31, Math.min(100, Math.round(vel))) })
    }
    const visible = new Set(parts.map((o) => o.id))
    for (const o of parts) {
      let entry = memory.get(o.id)
      if (!entry) {
        entry = { plays: 0, seenBars: 0, lastLead: -16, heard: 0 }
        memory.set(o.id, entry)
        labels.push(titleOf(o))
        themes.push({ label: titleOf(o), cell: [...o.cell] })
      }
      if (entry.visits !== undefined && entry.visits !== o.visits) entry.returnAt = i
      Object.assign(entry, o, { last: i, seenBars: entry.seenBars + 1 })
    }
    const pool = [...memory.values()]
    const rank = (o) =>
      (visible.has(o.id) ? 6 : 0) +
      Math.min(3, o.seenBars) +
      o.size * 3 +
      (i - o.returnAt < 3 ? 2 : 0) -
      o.plays * 1.25 -
      (o === lead ? 2 : 0)
    const candidates = pool
      .filter((o) => i - o.last < 4 || !parts.length)
      .sort((a, b) => rank(b) - rank(a) || a.id - b.id)
    opening ??= candidates[0]
    if (i % 2 === 0 || !lead) {
      // Complete the current thought before choosing the next soloist.
      const reprise = i === Math.floor(bars * 0.75)
      lead = reprise && opening ? opening : candidates[0] || opening
      if (lead) {
        lead.plays++
        lead.lastLead = i
      }
    }
    if (!lead) {
      put(0, 0, base, 3.8, 67)
      put(0, 0.18, base + 7, 3.5, 60)
      return
    }
    const absent = pool
      .filter((o) => o !== lead && i - o.last >= 1 && i - o.last <= 4)
      .sort((a, b) => b.last - a.last)
    const others = candidates.filter((o) => o !== lead)
    const echo = absent.length && i % 3 === 2 ? absent[0] : null
    partner = echo || others.sort((a, b) => a.heard - b.heard)[0]
    if (partner) partner.heard++
    const reply = partner || lead
    const back = i - lead.returnAt < 2
    const movement = names[phase]
    const shape = last ? 0.68 : [0.83, 1, 0.89, 0.96][phase] + rise * 0.07
    const cell = lead.cell,
      answer = reply.cell
    const interval = answer[1] - answer[0]
    const modeShift = phase === 2 ? -1 : 1
    const fifth = style === 0 ? base + 7 : 48 + key + degree(root + 4)
    const chord = [base, third, fifth, 48 + key + degree(root + 6)]
    const bass = near(base, previousBass ?? 40, 34, 49)
    previousBass = bass
    // Sustained open voicings and suspensions beneath the melodic parts.
    put(0, 0, near(base, 54, 47, 61), 3.86, 76 * shape)
    put(0, 0.12, near(fifth, 60, 53, 65), 3.7, 69 * shape)
    previousInner = near(third, previousInner ?? 60, 52, 66)
    put(3, 0.24, previousInner, last ? 3.36 : 2.78, 63 * shape)
    put(1, 0.04, bass, last ? 3.51 : 3.68, 76 * shape)
    if (last) {
      put(4, 0.07, near(60 + key, previousTop ?? 71, 63, 77), 3.25, 76)
      put(2, 0.34, near(base + 7, previousReply ?? 61, 54, 68), 2.85, 58)
      put(7, 0.57, near(base, 79, 73, 86), 2.45, 47)
    } else {
      if (phase === 1 || phase === 3 || beatInPhrase === 3) {
        put(7, 0.55, near(chord[phase === 1 ? 3 : 2], 75, 68, 81), 2.8, 52 * shape)
      }
      // Each subject has a two-note signature. Its tail answers a different
      // motif, or recalls an earlier subject, inside the shared scale.
      const line = [...cell]
      if (phase === 1 || back) {
        line[2] = cell[1] + interval
        line[3] = line[2] + cell[3] - cell[2]
      }
      if (phase === 2) line[3] = cell[0] - interval
      if (phase === 3 && offset === 0) line.splice(0, 4, ...cell)
      if (i % 2) line[3] = 0
      const gates = phase === 2 ? [0, 1.5, 2, 2.9] : spec.gates.slice(0, 4)
      if (style === 2 && phase !== 2) gates[3] = 2.75
      const motion = lead.motion > 0.04,
        register = lead.y < 0.4 ? 74 : 68
      const dynamics = (visible.has(lead.id) ? 1 : 0.82) * (back ? 0.9 : 1)
      for (let n = 0; n < 4; n++) {
        if ((phase === 0 && i === 0 && n > 1) || (phase === 2 && n === 2) || (i === bars - 2 && n === 3))
          continue
        const step = line[n]
        let note = near(60 + key + degree(root + step), previousTop ?? register, 61, 82)
        if (n === 0) note = near(note, register, 61, 82)
        previousTop = note
        const dur = (phase === 2 && n === 1 ? gates[3] : (gates[n + 1] ?? 4)) - gates[n]
        put(
          4,
          gates[n] + 0.018,
          note,
          Math.min(dur * 0.92, phase === 2 ? 1.35 : spec.space * 1.3),
          dynamics * (n === 0 ? 84 : 72 + rise * 6),
        )
      }
      // Countermelody enters between attacks, occasionally from memory.
      if (i > 0) {
        for (const [n, at] of (phase === 1
          ? [0.42, 1.65, 2.45, 3.38]
          : phase === 2
            ? [0.52, 1.9, 2.92]
            : [1.15, 2.8]
        ).entries()) {
          const d = answer[n] * modeShift
          previousReply = near(48 + key + degree(root + d), previousReply ?? 59, 52, 67)
          put(2, at, previousReply, echo ? 0.75 : 1.02, (echo ? 48 : 65) * shape)
        }
      }
      const pattern = phase === 1 ? [0.24, 1.22, 2.18, 3.18] : phase === 2 ? [0.75, 2.75] : [0.62, 2.5]
      if (i > 0 || style === 2)
        pattern.forEach((at, j) => {
          const note = near(chord[[0, 2, 1, 2][(j + i) % 4]], 56, 48, 63)
          put(6, at, note, style === 2 ? 0.32 : 0.52, (motion ? 63 : 54) * shape)
        })
      if ((i % 2 || phase === 1 || motion) && i < bars - 2) {
        put(5, 2.23, near(60 + key + degree(root + answer[0]), 77, 72, 84), 0.87, 55 * shape)
        if (phase === 1)
          put(5, 3.08, near(60 + key + degree(root + answer[1]), 77, 72, 84), 0.7, 51 * shape)
      }
    }
    form[i] = {
      movement,
      theme: titleOf(lead),
      reply: partner ? titleOf(partner) : null,
      memory: !!echo || !visible.has(lead.id),
      returning: back,
      subjects: parts.map(titleOf),
    }
    row.sort((a, b) => a.at - b.at)
  }
  return { scene, bar }
}
export function compose(group, style, key, bars, bpm, name) {
  const { scene, bar } = arranger(group, style, key, bars, bpm, name)
  group.form(bars).forEach((parts, i) => bar(i, parts))
  return scene
}
export function openCamera(modal, save, hardware, route) {
  modal(
    'Camera composer',
    '<div class="cameraGrid"><div><div class="lens"><video id="lens" muted playsinline></video><canvas id="boxes"></canvas><div id="shade">' +
      icon('camera') +
      '<strong>Camera off</strong></div></div><div id="subjects" class="segments"></div><p id="camStatus">Turn on the camera, then let people and objects move through the frame. Up to six subjects get recurring phrases.</p><div id="cameraDemo"><a href="theme-and-return.mid" download>Download MIDI</a><b>Theme and return</b> · FM-1<audio id="cameraAudio" controls preload="none" aria-label="Theme and return recorded on FM-1" src="theme-and-return.mp3"></audio></div></div>' +
      '<div><label class="label">Title</label><input type="text" id="camName" maxlength="48" value="Camera study ' +
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
      '"><label class="label">Style</label><select id="camStyle">' +
      options(
        styles.map((s) => s.name),
        0,
      ) +
      '</select>' +
      '<div class="row"><label>Key <select id="camKey">' +
      options(keys, 2) +
      '</select></label><label>BPM <input type="number" id="camBpm" value="60" min="38" max="140"></label></div>' +
      '<label class="label">Form</label><select id="camBars"><option value="8">8 bars · Sketch</option><option selected value="16">16 bars · Four sections</option><option value="32">32 bars · Extended</option></select>' +
      '<div id="camButtons"><button class="outline filled" id="enableCamera">Turn on camera</button><button class="primary filled" id="compose" disabled>Compose & save</button><button class="outline filled" id="perform" disabled>Perform live & save</button><div id="barStatus"></div></div></div></div>' +
      '<p>Video stays in this tab. Labels, position and clothing or object colors help match returns. Similar subjects can be confused. No face recognition. The saved piece contains notes, instrument settings and labels only. Play it on the FM-1 or export MIDI.</p>',
    true,
  )
  let stream,
    detector,
    timer,
    disposed = false,
    group = new Subjects(),
    started = false
  const lens = $('lens'),
    boxes = $('boxes'),
    status = $('camStatus'),
    enable = $('enableCamera'),
    apply = $('compose')
  const demo = $('cameraAudio')
  const perform = $('perform')
  if (!hardware.ready) $('barStatus').textContent = 'Connect MIDI before opening Camera to perform live.'
  let take
  const sample = document.createElement('canvas')
  sample.width = 24
  sample.height = 16
  const sensor = sample.getContext('2d', { willReadFrequently: true })
  function end() {
    started = false
    demo.pause()
    if (take) take.finish(false)
    perform.disabled = true
    clearTimeout(timer)
    stream?.getTracks().forEach((t) => t.stop())
    lens.srcObject = null
    detector?.close()
    detector = null
    $('shade').hidden = false
    boxes.width = 1
    if (!disposed) $('cameraDemo').hidden = false
    enable.textContent = 'Turn on camera'
    enable.disabled = false
    apply.disabled = true
    $('subjects').textContent = ''
  }
  $('dialog').addEventListener(
    'close',
    () => {
      disposed = true
      end()
    },
    { once: true },
  )
  function frame() {
    if (disposed || !started) return
    try {
      if (lens.readyState < 2) {
        timer = setTimeout(frame, 180)
        return
      }
      const w = (boxes.width = lens.videoWidth),
        h = (boxes.height = lens.videoHeight)
      sensor.drawImage(lens, 0, 0, 24, 16)
      const samples = sensor.getImageData(0, 0, 24, 16).data
      let sum = 0
      for (let i = 1; i < samples.length; i += 4) sum += samples[i]
      const detected = detector.detectForVideo(lens, performance.now()).detections
      const visible = group.observe(detected, w, h, sum / (255 * 24 * 16), samples)
      const ctx = boxes.getContext('2d')
      ctx.lineWidth = w / 290
      ctx.font = 'bold ' + Math.round(w / 34) + 'px sans-serif'
      for (const o of visible) {
        const b = o.box
        ctx.strokeStyle = ctx.fillStyle = o.label === 'person' ? '#ff9a71' : '#90efde'
        ctx.strokeRect(b.originX, b.originY, b.width, b.height)
        ctx.fillText(o.label + ' ' + o.id, b.originX + 6, Math.max(w / 30, b.originY + w / 30))
      }
      const targets = group.targets()
      apply.disabled = !!take || !group.history.length
      perform.disabled = !!take || !hardware.ready || !targets.length
      $('subjects').innerHTML = [
        ...targets,
        ...group.items.filter((o) => o.count >= 2 && group.frames - o.seen > 3).slice(-4),
      ]
        .map(
          (o) =>
            '<span class="segment">' +
            text(o.label) +
            ' ' +
            o.id +
            ' · ' +
            (group.frames - o.seen > 3
              ? 'remembered'
              : o.visits > 1
                ? 'returned'
                : o.motion > 0.042
                  ? 'moving'
                  : 'still') +
            ' · ' +
            pitchNames(o.cell, +$('camKey').value, styles[+$('camStyle').value]) +
            '</span>',
        )
        .join('')
      status.textContent = targets.length
        ? 'The lead and its answer rotate between phrases. Departed subjects can return as echoes.'
        : 'Looking for people and familiar objects. Try a cup, book or chair in even light.'
      timer = setTimeout(frame, 235)
    } catch (e) {
      end()
      status.textContent = 'Detection stopped. ' + e.message
    }
  }
  $('camStyle').onchange = (e) => ($('camBpm').value = styles[+e.target.value].bpm)
  enable.onclick = async () => {
    if (started) {
      end()
      status.textContent = 'Camera stopped.'
      return
    }
    demo.pause()
    $('cameraDemo').hidden = true
    enable.disabled = true
    status.textContent = 'Waiting for camera permission…'
    try {
      group = new Subjects()
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      })
      if (disposed) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      lens.srcObject = stream
      await lens.play()
      if (disposed) return
      $('shade').hidden = true
      status.textContent = 'Loading the on-device detector…'
      const { FilesetResolver, ObjectDetector } = await import('./vision/vision_bundle.mjs?v=chamber1')
      const runtime = await FilesetResolver.forVisionTasks(new URL('vision/wasm', document.baseURI).href)
      if (disposed) return
      detector = await ObjectDetector.createFromOptions(runtime, {
        baseOptions: { modelAssetPath: 'vision/detector.tflite' },
        runningMode: 'VIDEO',
        scoreThreshold: 0.37,
        maxResults: 12,
      })
      if (disposed) {
        detector.close()
        return
      }
      started = true
      enable.disabled = false
      enable.textContent = 'Turn off camera'
      stream.getVideoTracks()[0].onended = () => {
        if (!disposed) end()
      }
      frame()
    } catch (e) {
      if (!disposed) {
        end()
        status.textContent = 'Camera unavailable. ' + e.message
      }
    }
  }
  perform.onclick = async () => {
    if (take || !started || !hardware.ready) return
    const bpm = +$('camBpm').value
    if (!Number.isInteger(bpm) || bpm < 38 || bpm > 140) {
      status.textContent = 'Choose 38–140 BPM.'
      return
    }
    const { scene, bar } = arranger(
      group,
      +$('camStyle').value,
      +$('camKey').value,
      +$('camBars').value,
      bpm,
      $('camName').value,
    )
    const performer = new Player(hardware)
    const selectors = [
      enable,
      apply,
      perform,
      ...document.querySelectorAll('.cameraGrid input,.cameraGrid select'),
    ]
    selectors.forEach((el) => (el.disabled = true))
    const readout = $('barStatus')
    readout.textContent = 'Preparing the FM-1…'
    let loading = true,
      aborted = false,
      ending = false
    const first = group.snapshot()
    const finish = async (keep) => {
      if (loading) {
        aborted = true
        return
      }
      if (ending) return
      ending = true
      performer.halt(false)
      performer.worker.terminate()
      try {
        await hardware.restore()
        take = null
        if (keep && !disposed) await save(scene)
      } catch (e) {
        readout.textContent = e.message
      } finally {
        take = null
        selectors.forEach((el) => (el.disabled = false))
      }
    }
    take = { finish }
    performer.beforeBar = (i) => {
      if (i >= scene.bars) return
      bar(i, i === 0 ? first : group.snapshot())
      const f = scene.camera.form[i]
      readout.textContent =
        i +
        1 +
        ' / ' +
        scene.bars +
        ' · ' +
        (f
          ? f.movement +
            ' · ' +
            f.theme +
            (f.reply ? ' + ' + f.reply : '') +
            (f.returning ? ' · variation' : f.memory ? ' · echo' : '')
          : 'Prelude')
    }
    performer.onend = () => finish(true)
    performer.onerror = (e) => {
      readout.textContent = e.message
      finish(false)
    }
    try {
      await performer.start(scene, route, false)
      loading = false
      if (disposed || aborted) await finish(false)
    } catch (e) {
      loading = false
      readout.textContent = e.message
      await finish(false)
    }
  }
  apply.onclick = async () => {
    try {
      const bpm = +$('camBpm').value
      if (!Number.isInteger(bpm) || bpm < 38 || bpm > 140)
        throw Error('Choose a tempo from 38 to 140 BPM.')
      const piece = compose(
        group,
        +$('camStyle').value,
        +$('camKey').value,
        +$('camBars').value,
        bpm,
        $('camName').value,
      )
      await save(piece)
    } catch (e) {
      status.textContent = e.message
    }
  }
}
