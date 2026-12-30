import { Player } from './player.mjs?v=walk1'
import { $, options, icon, keys } from './ui.mjs?v=canvas1'
import { scenes } from './engine.mjs?v=canvas1'

import { styles, tint, motif, voiceFor, writeMusic } from './melody.mjs'
const hash = (s) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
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
        const gap = this.frames - o.seen
        const dist = Math.hypot(o.x - b.x, o.y - b.y)
        const colorDiff = o.color && b.color ? Math.hypot(...o.color.map((c, i) => c - b.color[i])) : 0
        if ((gap <= 4 && dist > 0.45) || (gap > 4 && colorDiff > 0.66)) continue
        // A classifier can change its guess while a box stays in place.
        // Track continuity by position and appearance before category.
        const mismatch = o.label !== b.label
        if (mismatch && (gap > 4 || dist > 0.18 || colorDiff > 0.42 || Math.abs(o.size - b.size) > 0.17))
          continue
        const cost = gap > 4 ? 0.31 + dist * 0.08 + colorDiff * 0.8 : dist + colorDiff * 0.25
        edges.push({ o, b, cost: cost + (mismatch ? 0.06 : 0) + Math.abs(o.size - b.size) * 0.18 })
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
          cell: motif(seed, this.items),
          seed,
          count: 0,
          motion: 0,
          visits: 1,
          entered: this.frames,
        }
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
    return this.targets().map(({ id, visits, cell, x, y, size, motion, seen }) => ({
      id,
      visits,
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

function pitchNames(cell, key, spec) {
  const n = spec.scale.length
  return cell.map((d) => keys[(key + spec.scale[((d % n) + n) % n]) % 12]).join(' ')
}

export function arranger(group, style, key, bars, bpm, name) {
  const spec = styles[style],
    scene = structuredClone(scenes[spec.base])
  Object.assign(scene, {
    mode: spec.mode,
    name: name.trim() || 'Camera study',
    key,
    bpm,
    bars,
    span: 4,
    duration: (bars * 240) / bpm,
    camera: {
      style: spec.name,
      labels: [],
      key,
      rows: Array.from({ length: bars }, () => []),
      themes: [],
      form: [],
      colors: [],
    },
  })
  voiceFor(scene, spec)
  return { scene, bar: writeMusic(scene, spec) }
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
      '<strong>Camera off</strong><button class="primary" id="startLens">Turn on camera</button></div></div><div id="subjects"></div><p id="camStatus">Each color carries a melody. New colors join every two bars.</p><div id="cameraDemo"><a href="coral-and-aqua.mid" download>Download MIDI</a><b>Coral and Aqua</b> · Example recording<audio id="cameraAudio" controls preload="none" aria-label="Coral and Aqua recorded on FM-1" src="coral-and-aqua.mp3"></audio></div></div>' +
      '<div class="cameraPanel"><h2>Record a song</h2><p class="outputBadge" id="camOutput">' +
      (hardware.sampled ? 'FM-1 samples · Device untouched' : 'Live FM-1 · USB MIDI') +
      '</p><div class="camLinks"><button id="camLink" class="outline">Connect FM-1</button><button id="camSample" class="outline" hidden>Use samples</button></div><label class="label" for="camName">Title</label><input type="text" id="camName" maxlength="48" value="Camera study ' +
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
      '"><label class="label" for="camStyle">Style</label><select id="camStyle">' +
      options(
        styles.map((s) => s.name),
        0,
      ) +
      '</select>' +
      '<div class="row"><label>Key <select id="camKey">' +
      options(keys, 2) +
      '</select></label><label>BPM <input type="number" id="camBpm" value="84" min="38" max="140"></label></div>' +
      '<label class="label" for="camBars">Form</label><select id="camBars"><option value="8">8 bars · Sketch</option><option selected value="16">16 bars · Four sections</option><option value="32">32 bars · Extended</option></select>' +
      (navigator.maxTouchPoints > 0
        ? '<div class="row"><label>Camera <select id="lensSide"><option value="user">Front</option><option value="environment">Rear</option></select></label></div>'
        : '') +
      '<div class="camStorage"><button id="camCloud" class="outline">Sign in for sync</button><small id="camWhere"></small></div><div id="camButtons"><button class="outline filled" hidden id="enableCamera">Turn on camera</button><button class="primary filled" id="compose" disabled>Compose from scene</button><button class="outline filled" id="perform" disabled>Record live & save</button><button class="outline filled" hidden id="endTake">Stop & save now</button><button id="cancelTake" hidden class="filled">Discard take</button><div id="beatRail" hidden><div id="phraseBars"></div><div id="beatLine"><span id="beatInfo"></span><div id="beats"><i></i><i></i><i></i><i></i></div></div></div><div id="barStatus"></div></div></div></div>' +
      '<p>Record live to follow movement as it happens, or compose a whole song from the scene so far. Both save editable notes to Library → Camera. Video stays in this tab.</p>',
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
  const demo = $('cameraAudio'),
    side = $('lensSide')
  const perform = $('perform')
  const actions = $('camButtons'),
    owner = actions.parentElement,
    narrow = matchMedia('(max-width:720px)')
  function placeActions() {
    if (started && narrow.matches) lens.parentElement.after(actions)
    else owner.append(actions)
  }
  narrow.addEventListener('change', placeActions)
  if (!hardware.ready)
    $('barStatus').textContent = navigator.requestMIDIAccess
      ? 'Connect MIDI before opening Camera to perform live.'
      : 'Save a piece, then choose Export → Portable MIDI to play it in a MIDI app.'
  let take
  const rail = $('beatRail'),
    meter = $('beats'),
    timeline = $('phraseBars'),
    info = $('beatInfo')
  let animation, playingPart, lastStrips
  function paintBeat(performer, scene) {
    if (!take || disposed) return
    const i = Math.min(scene.bars - 1, Math.floor(performer.beat / 4))
    const part = scene.camera.form[i]
    if (part) {
      playingPart = part
      const beat = Math.floor(performer.beat) % 4
      for (const [k, dot] of [...meter.children].entries()) dot.classList.toggle('on', k === beat)
      timeline.children[i].classList.add('sounded')
      info.textContent = (part.hook ? 'Hook' : part.movement) + ' · ' + (i + 1) + ' / ' + scene.bars
      const el = $('barStatus')
      if (el)
        el.textContent =
          part.theme +
          (part.reply ? ' + ' + part.reply : '') +
          (part.returning ? ' · variation' : part.memory ? ' · echo' : '')
    }
    animation = requestAnimationFrame(() => paintBeat(performer, scene))
  }
  const sample = document.createElement('canvas')
  sample.width = 24
  sample.height = 16
  const sensor = sample.getContext('2d', { willReadFrequently: true })
  function end() {
    started = false
    demo.pause()
    cancelAnimationFrame(animation)
    rail.hidden = true
    if (take) take.finish(false)
    perform.disabled = true
    clearTimeout(timer)
    stream?.getTracks().forEach((t) => t.stop())
    lens.srcObject = null
    detector?.close()
    detector = null
    if (disposed) return
    placeActions()
    $('startLens').disabled = false
    $('startLens').textContent = 'Turn on camera'
    $('shade').hidden = false
    boxes.width = 1
    if (side) side.disabled = false
    if (!disposed) $('cameraDemo').hidden = false
    enable.hidden = true
    enable.textContent = 'Turn on camera'
    enable.disabled = false
    apply.disabled = true
    $('subjects').textContent = ''
    playingPart = lastStrips = null
  }
  $('workspace').addEventListener(
    'close',
    () => {
      disposed = true
      narrow.removeEventListener('change', placeActions)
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
      const targets = group.targets()
      const remembered = group.items.filter((o) => o.count >= 2 && group.frames - o.seen > 3).slice(-3)
      const items = [...targets, ...remembered]
      const current = new Set(targets)
      for (const o of visible) {
        if (!current.has(o)) continue
        const { name, hex } = tint(o.id)
        const b = o.box
        ctx.strokeStyle = '#0b091589'
        ctx.lineWidth = w / 125
        ctx.strokeRect(b.originX, b.originY, b.width, b.height)
        ctx.strokeStyle = hex
        ctx.lineWidth = w / (playingPart?.theme === name ? 180 : 260)
        ctx.strokeRect(b.originX, b.originY, b.width, b.height)
      }
      apply.disabled = !!take || !group.history.length
      perform.disabled = !!take || !hardware.ready || !targets.length
      const strips = items
        .map((o) => {
          const { name, hex } = tint(o.id)
          const role =
            playingPart?.theme === name
              ? 'Lead'
              : playingPart?.reply === name
                ? 'Answer'
                : !current.has(o)
                  ? 'Echo'
                  : playingPart
                    ? 'Waiting'
                    : ''
          const notes = pitchNames(o.cell, +$('camKey').value, styles[+$('camStyle').value])
          const contour = o.cell
            .map((d) => '<i style="bottom:' + (2 + (d + 1) * 2) + 'px"></i>')
            .join('')
          return (
            '<div class="themeChip' +
            (!current.has(o) ? ' away' : '') +
            '" style="--tint:' +
            hex +
            '"><span class="miniNotes" aria-hidden="true">' +
            contour +
            '</span><b>' +
            name +
            '</b><span>' +
            notes +
            '</span><small>' +
            role +
            '</small></div>'
          )
        })
        .join('')
      if (strips !== lastStrips) {
        $('subjects').innerHTML = strips
        lastStrips = strips
      }
      status.textContent = targets.length
        ? '4/4 · Two-bar phrases · ' + $('camBpm').value + ' BPM'
        : group.history.length
          ? 'The melody continues from memory.'
          : 'Waiting for a steady view…'
      timer = setTimeout(frame, 235)
    } catch (e) {
      end()
      status.textContent = 'Detection stopped. ' + e.message
    }
  }
  $('camStyle').onchange = (e) => ($('camBpm').value = styles[+e.target.value].bpm)
  $('startLens').onclick = () => enable.click()
  enable.onclick = async () => {
    if (started) {
      end()
      status.textContent = 'Camera stopped.'
      return
    }
    demo.pause()
    $('cameraDemo').hidden = true
    enable.disabled = true
    $('startLens').disabled = true
    $('startLens').textContent = 'Starting…'
    if (side) side.disabled = true
    status.textContent = 'Waiting for camera permission…'
    try {
      group = new Subjects()
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: { ideal: side?.value || 'user' },
        },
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
      placeActions()
      enable.disabled = false
      enable.hidden = false
      enable.textContent = 'Turn off camera'
      stream.getVideoTracks()[0].onended = () => {
        if (!disposed) {
          if (take) take.finish(true)
          end()
        }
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
      $('camLink'),
      $('camCloud'),
      $('camSample'),
      apply,
      perform,
      ...document.querySelectorAll('.cameraGrid input,.cameraGrid select:not(#lensSide)'),
    ]
    actions.dataset.route = '● REC · ' + $('camOutput').textContent
    actions.classList.add('inTake')
    if (narrow.matches) lens.parentElement.scrollIntoView({ block: 'start' })
    selectors.forEach((el) => (el.disabled = true))
    const readout = $('barStatus')
    readout.textContent = hardware.sampled ? 'Loading samples…' : 'Preparing the FM-1…'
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
      cancelAnimationFrame(animation)
      playingPart = null
      $('endTake').hidden = $('cancelTake').hidden = true
      performer.halt(false)
      performer.worker.terminate()
      try {
        await hardware.restore()
        rail.hidden = true
        take = null
        if (keep && !disposed) {
          const bars = scene.camera.form.filter(Boolean).length
          if (!bars) {
            readout.textContent = 'No bars captured.'
            return
          }
          scene.bars = bars
          scene.duration = (bars * 240) / scene.bpm
          scene.camera.rows.length = bars
          await save(scene)
        }
      } catch (e) {
        readout.textContent = e.message
      } finally {
        rail.hidden = true
        take = null
        if (!disposed) $('camButtons').classList.remove('inTake')
        selectors.forEach((el) => (el.disabled = false))
      }
    }
    take = { finish }
    $('endTake').onclick = () => finish(true)
    $('cancelTake').onclick = () => {
      if (confirm('Discard this camera take?')) finish(false)
    }
    performer.beforeBar = (i) => {
      if (i >= scene.bars) return
      bar(i, i === 0 ? first : group.snapshot())
      const f = scene.camera.form[i]
      const color = scene.camera.colors.find((c) => c.name === f.theme)
      timeline.children[i].style.background = color?.hex || '#888'
    }
    timeline.innerHTML = '<i></i>'.repeat(scene.bars)
    rail.hidden = false
    paintBeat(performer, scene)
    performer.onend = () => finish(true)
    performer.onerror = (e) => {
      readout.textContent = e.message
      finish(false)
    }
    try {
      await performer.start(scene, route, false)
      loading = false
      if (!disposed) $('endTake').hidden = $('cancelTake').hidden = false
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
  return {
    get recording() {
      return !!take
    },
    lost() {
      if (take) take.finish(true)
    },
    setOutput(next, nextRoute) {
      if (take || disposed) return false
      hardware = next
      route = nextRoute
      $('camOutput').textContent = next.sampled
        ? 'FM-1 samples · No hardware needed'
        : 'Live FM-1 · USB MIDI'
      return true
    },
  }
}
