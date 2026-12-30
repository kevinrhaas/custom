import { allocate, routes, sysex } from './engine.mjs?v=canvas1'
import { programFor } from './hardware.mjs?v=canvas1'
export function download(name, content, type = 'application/octet-stream') {
  const blob = content instanceof Blob ? content : new Blob([content], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export function wav(chunks, sr) {
  const len = chunks.reduce((n, a) => n + a.length * 2, 0)
  const data = new DataView(new ArrayBuffer(44))
  function put(i, s) {
    for (let k = 0; k < s.length; k++) data.setUint8(i + k, s.charCodeAt(k))
  }
  const u = (i, n) => data.setUint32(i, n, true)
  put(0, 'RIFF')
  u(4, 36 + len)
  put(8, 'WAVEfmt ')
  u(16, 16)
  data.setUint16(20, 1, true)
  data.setUint16(22, 2, true)
  u(24, sr)
  u(28, sr * 4)
  data.setUint16(32, 4, true)
  data.setUint16(34, 16, true)
  put(36, 'data')
  u(40, len)
  return new Blob(
    [
      data,
      ...chunks.map((c) =>
        Int16Array.from(c, (x) => Math.min(32767, Math.max(-32768, Math.round(x * 32767)))),
      ),
    ],
    { type: 'audio/wav' },
  )
}
export class USB {
  async connect() {
    if (!navigator.mediaDevices) throw Error('Audio access requires HTTPS.')
    let scan = async () =>
      (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === 'audioinput' && /^FM-?1 Audio\b/i.test(d.label),
      )
    let list = await scan()
    if (!list.length) {
      const unlock = await navigator.mediaDevices.getUserMedia({ audio: true })
      unlock.getTracks().forEach((t) => t.stop())
      list = await scan()
    }
    if (list.length !== 1) throw Error('No unique FM-1 Audio input found. No microphone fallback.')
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: { exact: list[0].deviceId },
        channelCount: { ideal: 2 },
        sampleRate: { ideal: 44100 },
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    })
    this.stream = stream
    try {
      const track = stream.getAudioTracks()[0]
      if (!/^FM-?1 Audio\b/i.test(track.label)) throw Error('Input did not match FM-1 Audio.')
      const ctx = (this.ctx = new AudioContext({ sampleRate: 44100 }))
      await ctx.resume()
      await ctx.audioWorklet.addModule('input-worklet.js')
      const source = ctx.createMediaStreamSource(stream)
      this.analyser = ctx.createAnalyser()
      this.analyser.fftSize = 2048
      source.connect(this.analyser)
      const node = (this.node = new AudioWorkletNode(ctx, 'fm1-capture', {
        numberOfInputs: 1,
        numberOfOutputs: 0,
      }))
      source.connect(node)
      node.port.onmessage = ({ data }) => {
        if (data === 'done') {
          this.finish?.(this.chunks)
          this.finish = null
        } else this.chunks.push(data)
      }
      track.onended = () => {
        this.disconnect()
        this.onlost?.()
      }
      this.ready = true
    } catch (e) {
      this.disconnect()
      throw e
    }
  }
  disconnect() {
    this.stream?.getTracks().forEach((t) => t.stop())
    this.ctx?.close()
    this.ready = false
    this.analyser = null
    this.recording = false
  }
  start() {
    if (!this.ready || this.recording || this.finish) throw Error('USB capture unavailable.')
    this.chunks = []
    this.recording = true
    this.node.port.postMessage('start')
  }
  stop() {
    this.recording = false
    return new Promise((resolve) => {
      this.finish = resolve
      this.node.port.postMessage('stop')
    })
  }
}
export function score(s, route, seconds = 60) {
  const held = new Map(),
    notes = [],
    limit = (seconds * s.bpm) / 60
  for (
    let bar = 0;
    bar * s.span < limit && (s.arr || !s.chamber || !s.era || bar < s.roots.length);
    bar++
  )
    for (const e of allocate(s, bar, route, held)) {
      if (e.at >= limit) continue
      notes.push({ ...e, off: Math.min(e.off, limit) })
    }
  return notes
}
const be = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
function variable(n) {
  const a = [n & 127]
  while ((n >>>= 7)) a.unshift(128 | (n & 127))
  return a
}
function track(label, events, endBeat = 0) {
  const name = [...new TextEncoder().encode(label)]
  let last = 0,
    d = [0, 255, 3, ...variable(name.length), ...name]
  for (const [time, ...msg] of events.sort((a, b) => a[0] - b[0])) {
    const tick = Math.round(time * 480)
    d.push(...variable(tick - last), ...msg)
    last = tick
  }
  d.push(...variable(Math.max(0, Math.round(endBeat * 480) - last)), 255, 47, 0)
  return [77, 84, 114, 107, ...be(d.length), ...d]
}
export function midi(s, route = 2, fxCh = 1, seconds = 60) {
  const tempo = Math.round(60000000 / s.bpm),
    meta = [[0, 255, 81, 3, ...be(tempo).slice(1)]]
  if (s.chamber && s.span === 3) meta.push([0, 255, 88, 4, 3, 2, 24, 8])
  const list = score(s, route, seconds)
  // Movement cues appear on the conductor track in MIDI editors.
  s.camera?.form?.forEach((part, i, form) => {
    if (!part || part.movement === form[i - 1]?.movement) return
    const marker = [...new TextEncoder().encode(part.movement)]
    meta.push([i * s.span + 1, 255, 6, ...variable(marker.length), ...marker])
  })
  // Insert setup before beat 1 to allow time for hardware processing.
  if (s.tracks[0].program < 0) {
    const patch = sysex(s.voice).slice(1)
    meta.push([0, 240, ...variable(patch.length), ...patch])
  }
  s.fx.forEach((val, i) => meta.push([((0.18 + i * 0.011) * s.bpm) / 60, 176 + fxCh, 70 + i, val]))
  const bytes = [77, 84, 104, 100, ...be(6), 0, 1, 0, 9, 1, 224, ...track(s.name, meta)]
  for (let i = 0; i < 8; i++) {
    const t = s.tracks[i],
      ch = routes[route][i],
      events = []
    if (routes[route].indexOf(ch) === i) {
      const p = programFor(s, i, route)
      if (p >= 0) events.push([0, 192 + ch, p])
    }
    if (route === 2) events.push([0, 176 + ch, 10, Math.round(64 + t.pan * 0.63)])
    for (const e of list)
      if (e.track === i)
        events.push([e.at + 1, 144 + ch, e.note, e.vel], [e.off + 1, 128 + ch, e.note, 0])
    bytes.push(...track(t.role, events))
  }
  return new Uint8Array(bytes)
}

// For an external Core MIDI player. Keep the FM-1's current sound and
// effects, and send only channel-one notes with a tempo and 4/4 metre.
export function portableMidi(scene, hookOnly = false) {
  const events = [
    [0, 255, 81, 3, ...be(Math.round(60000000 / scene.bpm)).slice(1)],
    [0, 255, 88, 4, scene.chamber && scene.span === 3 ? 3 : 4, 2, 24, 8],
  ]
  const phraseLength = scene.chamber && scene.span === 3 ? 6 : 8
  const beats = hookOnly ? phraseLength : scene.camera || scene.arr ? scene.bars * scene.span : 0
  const source = hookOnly
    ? {
        ...scene,
        tracks: scene.tracks.map((t, i) => ({ ...t, solo: i === 4, mute: false, vol: t.vol || 80 })),
        intensity: scene.intensity || 64,
      }
    : scene
  for (const e of score(source, 0, hookOnly ? (phraseLength * 60) / scene.bpm : scene.duration || 60)) {
    events.push([e.at, 144, e.note, e.vel], [e.off, 128, e.note, 0])
  }
  return new Uint8Array([
    77,
    84,
    104,
    100,
    ...be(6),
    0,
    0,
    0,
    1,
    1,
    224,
    ...track(scene.name, events, beats),
  ])
}
