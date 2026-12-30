import { $, text, options, icon, keys } from './ui.mjs'
import { scenes } from './engine.mjs'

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
export class Subjects {
  items = []
  frames = 0
  next = 1
  brightness = 0.5
  observe(detections, width, height, brightness) {
    this.frames++
    this.brightness += 0.16 * (brightness - this.brightness)
    const used = new Set()
    for (const { categories, boundingBox: b } of detections) {
      const label = categories[0].categoryName
      const x = (b.originX + b.width / 2) / width,
        y = (b.originY + b.height / 2) / height,
        size = Math.sqrt((b.width * b.height) / width / height)
      const distance = (t) => Math.hypot(t.x - x, t.y - y)
      let obj = this.items
        .filter((t) => !used.has(t) && t.label === label && distance(t) < 0.34)
        .sort((a, b) => distance(a) - distance(b))[0]
      if (!obj) {
        const id = this.next++
        obj = {
          label,
          id,
          x,
          y,
          size,
          count: 0,
          motion: 0,
          trail: [],
          seed: hash([label, id, Math.floor(x * 6), Math.floor(y * 4)].join('-')),
        }
        this.items.push(obj)
      }
      const speed = distance(obj)
      obj.motion = 0.75 * obj.motion + 0.25 * speed
      Object.assign(obj, { x, y, size, box: b, seen: this.frames, count: obj.count + 1 })
      obj.trail.push([x, y, size, obj.motion])
      if (obj.trail.length > 100) obj.trail.shift()
      used.add(obj)
    }
    this.items = this.items.filter((t) => this.frames - t.seen < 35)
    return [...used]
  }
  targets() {
    return this.items
      .filter((o) => o.count >= 2 && this.frames - o.seen <= 12)
      .sort(
        (a, b) =>
          Number(b.label === 'person') - Number(a.label === 'person') ||
          b.count - a.count ||
          b.size - a.size,
      )
      .slice(0, 6)
  }
}
function contour(seed, count) {
  let pitch = seed % 3
  return Array.from({ length: count }, (_, j) => {
    pitch = Math.max(-3, Math.min(5, pitch + [-2, -1, 1, 2, 0][(seed >>> (j * 4)) % 5]))
    return pitch
  })
}
// Fold the recent path of each subject into a repeated musical cell.
// No images, biometric features or coordinates go into the saved score.
export function compose(group, style, key, bars, bpm, name) {
  const spec = styles[style],
    scene = structuredClone(scenes[spec.base]),
    scale = spec.scale
  const degree = (n) =>
    12 * Math.floor(n / scale.length) + scale[((n % scale.length) + scale.length) % scale.length]
  const parts = group.targets()
  if (!parts.length) throw Error('Hold a person or object in view for a few frames.')
  const rows = Array.from({ length: bars }, () => [])
  const labels = [],
    channels = [4, 2, 5, 3, 6, 7]
  const put = (i, track, at, note, beats, vel) =>
    rows[i].push({ track, at, note, beats, vel: Math.round(vel) })
  const rootAt = (i) =>
    i === bars - 1 ? 0 : spec.changes[(i + (i >= bars / 2 && i < bars * 0.75 ? 2 : 0)) % 4]
  for (let i = 0; i < bars; i++) {
    const root = rootAt(i),
      base = 48 + key + degree(root)
    put(i, 0, 0, base, 3.79, 68 + group.brightness * 12)
    put(i, 0, 0.15, base + 7, 3.36, 62)
    if (i > 0) put(i, 1, 0.08, base - 12, 3.57, 68)
  }
  parts.forEach((obj, j) => {
    const track = channels[j],
      cell = contour(obj.seed, spec.gates.length)
    const title = obj.label + ' ' + (j + 1)
    scene.tracks[track].role = title
    scene.tracks[track].pan = Math.round((obj.x - 0.5) * 130)
    labels.push(title)
    for (let i = 0; i < bars; i++) {
      const [x, y, size, motion] = obj.trail[Math.floor((i / bars) * obj.trail.length)]
      const offset = (j % 3) * 0.125
      if (i < Math.min(j, Math.floor(bars / 3)) || (i === bars - 1 && j > 1)) continue
      if (i === bars - 1) {
        put(i, track, offset, 60 + key + (j ? 7 : 0), 2.75, 73)
        continue
      }
      const variation = i >= bars / 2 && i < bars * 0.75
      let root = rootAt(i)
      // A repeated figure returns after the contrasting middle section.
      for (const [n, gate] of spec.gates.entries()) {
        if (j > 1 && n % 2 !== j % 2) continue
        if (j === 1 && n === 1 && motion < 0.025) continue
        const d = variation ? cell[(n + 1) % cell.length] : cell[n]
        const register = (y < 0.39 ? 12 : 0) - (j % 2 ? 12 : 0)
        let pitch = 60 + key + degree(root + d) + register
        while (pitch > 87) pitch -= 12
        const t = gate + offset + (x - 0.5) * 0.15
        const length = Math.min(spec.space * (0.75 + size * 0.64), 4 - Math.max(0, t) - 0.04)
        put(
          i,
          track,
          Math.max(0, t),
          pitch,
          length,
          Math.min(101, 58 + size * 28 + motion * 105 + group.brightness * 7),
        )
        if (n === 0 && motion > 0.042 && j < 2)
          put(i, track, Math.max(0, t) + 0.36, Math.min(93, pitch + 7), 0.23, 57)
      }
    }
  })
  Object.assign(scene, {
    name: name.trim() || 'Camera study',
    key,
    bpm,
    bars,
    span: 4,
    duration: (bars * 240) / bpm,
    camera: { style: spec.name, labels, key, rows: rows.map((row) => row.sort((a, b) => a.at - b.at)) },
  })
  return scene
}
export function openCamera(modal, save) {
  modal(
    'Camera composer',
    '<div class="cameraGrid"><div><div class="lens"><video id="lens" muted playsinline></video><canvas id="boxes"></canvas><div id="shade">' +
      icon('camera') +
      '<strong>Camera off</strong></div></div><div id="subjects" class="segments"></div><p id="camStatus">Turn on the camera, then let people and objects move through the frame. Up to six subjects get recurring phrases.</p></div>' +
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
      '<label class="label">Form</label><select id="camBars"><option value="8">8 bars · Sketch</option><option selected value="16">16 bars · AABA</option><option value="32">32 bars · Extended</option></select>' +
      '<div id="camButtons"><button class="outline filled" id="enableCamera">Turn on camera</button><button class="primary filled" id="compose" disabled>Compose & save</button></div></div></div>' +
      '<p>Video stays in this tab. Recognition uses general labels such as “person” or “chair” and temporary position matching. No face recognition. The saved piece contains notes, instrument settings and labels only. Play it on the FM-1 or export MIDI.</p>',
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
  const sample = document.createElement('canvas')
  sample.width = 24
  sample.height = 16
  const sensor = sample.getContext('2d', { willReadFrequently: true })
  function end() {
    started = false
    clearTimeout(timer)
    stream?.getTracks().forEach((t) => t.stop())
    lens.srcObject = null
    detector?.close()
    detector = null
    $('shade').hidden = false
    boxes.width = 1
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
      const visible = group.observe(detected, w, h, sum / (255 * 24 * 16))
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
      apply.disabled = !targets.length
      $('subjects').innerHTML = targets
        .map(
          (o) =>
            '<span class="segment">' +
            text(o.label) +
            ' ' +
            o.id +
            ' · ' +
            (o.motion > 0.042 ? 'moving' : 'still') +
            '</span>',
        )
        .join('')
      status.textContent = targets.length
        ? 'Height sets the register. Motion adds accents. Compose to turn the recent movement into a piece.'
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
      const { FilesetResolver, ObjectDetector } = await import('./vision/vision_bundle.mjs')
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
