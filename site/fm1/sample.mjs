// Pitched, dry one-shots captured over USB from the physical V16. No oscillator voices.
export const timbres = [
  'Cloud Silk',
  'Basalt',
  'Cine Bow',
  'Reed Mist',
  'Felt Keys',
  'Star Drop',
  'Wet Glass',
  'Prism',
  'Chamber bow',
  'Elm reed',
]
const banks = [48, 60, 72]
export const voiceIndex = (s, lane) =>
  s.tracks[lane].sample ?? (s.chamber ? ([4, 7].includes(lane) ? 9 : 8) : lane)
const roots = (i) => (i === 1 ? [36, 48] : i === 9 ? [57, 69, 81] : banks)
export class Samples {
  constructor(context) {
    this.output = context
  }
  ready = true
  sampled = true
  active = new Map()
  buffers = new Map()
  port = { clear: () => this.clear(true) }
  async setup(s) {
    if (!this.ctx) this.init()
    if (!this.output) await this.ctx.resume()
    this.s = s
    this.update(s)
    this.loading ??= Promise.all(
      timbres.flatMap((_, i) =>
        roots(i).map(async (note) => {
          const key = i + '-' + note
          if (this.buffers.has(key)) return
          const r = await fetch('samples/' + key + '.mp3')
          if (!r.ok) throw Error('Unable to load FM-1 samples. Check your connection.')
          this.buffers.set(key, await this.ctx.decodeAudioData(await r.arrayBuffer()))
        }),
      ),
    ).catch((e) => {
      this.loading = null
      throw e
    })
    await this.loading
  }
  init() {
    const c = (this.ctx = this.output || new AudioContext())
    const gain = (v = 1) => {
      const g = c.createGain()
      g.gain.value = v
      return g
    }
    const master = c.createDynamicsCompressor()
    master.threshold.value = -14
    master.ratio.value = 5
    this.analyser = c.createAnalyser()
    master.connect(this.analyser).connect(c.destination)
    this.bus = gain(0.64)
    this.strips = timbres.map(() => {
      const pan = c.createStereoPanner()
      pan.connect(this.bus)
      return pan
    })
    this.filter = c.createBiquadFilter()
    this.bus.connect(this.filter)
    const dry = gain()
    this.filter.connect(dry).connect(master)
    const parallel = (node) => {
      const g = gain(0)
      this.filter.connect(node).connect(g).connect(master)
      return g.gain
    }
    this.reverb = c.createConvolver()
    this.wet = parallel(this.reverb)
    this.delay = c.createDelay(1.6)
    this.echo = parallel(this.delay)
    this.feedback = gain(0.25)
    this.delay.connect(this.feedback).connect(this.delay)
    this.chorus = c.createDelay(0.1)
    this.chorus.delayTime.value = 0.017
    this.chMix = parallel(this.chorus)
    this.phase = c.createBiquadFilter()
    this.phase.type = 'allpass'
    this.phase.frequency.value = 1200
    this.phMix = parallel(this.phase)
    const mod = (param) => {
      const l = c.createOscillator(),
        depth = gain(0)
      l.connect(depth).connect(param)
      l.start()
      return [l.frequency, depth.gain]
    }
    this.chMod = mod(this.chorus.delayTime)
    this.phMod = mod(this.phase.frequency)
  }
  update(s) {
    if (!this.ctx) return
    this.s = s
    const c = this.ctx,
      f = s.fx
    const set = (p, v) => p.setTargetAtTime(v, c.currentTime, 0.03)
    s.tracks.forEach((t, i) => set(this.strips[i].pan, t.pan / 100))
    this.filter.type = ['lowpass', 'bandpass', 'highpass'][f[1]]
    set(this.filter.frequency, f[0] ? 100 * 2 ** (f[2] / 14) : 20000)
    if (!f[0]) this.filter.type = 'lowpass'
    set(this.filter.Q, f[0] ? f[3] * 0.36 : 0.01)
    const seed = f[5] + ':' + Math.round(f[6] / 5)
    if (seed !== this.room) {
      this.room = seed
      const size = Math.round(c.sampleRate * (0.18 + f[6] * [0.019, 0.041, 0.03][f[5]]))
      const impulse = c.createBuffer(2, size, c.sampleRate)
      for (let j = 0; j < 2; j++) {
        const a = impulse.getChannelData(j)
        for (let i = 0; i < size; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / size) ** 2
      }
      this.reverb.buffer = impulse
    }
    set(this.wet, f[4] ? f[7] * 0.008 : 0)
    set(this.echo, f[8] ? f[11] * 0.006 : 0)
    set(this.delay.delayTime, 0.07 + 0.007 * f[10])
    set(this.feedback.gain, f[9] * 0.007)
    set(this.chMix, f[16] ? f[19] * 0.006 : 0)
    set(this.chMod[0], 0.1 + f[17] * 0.04)
    set(this.chMod[1], f[18] * 0.000052)
    set(this.phMix, f[20] ? f[23] * 0.008 : 0)
    set(this.phMod[0], 0.06 + f[21] * 0.04)
    set(this.phMod[1], f[22] * 11)
  }
  send([cmd, n, v], at) {
    const lane = cmd & 15,
      id = lane * 128 + n,
      c = this.ctx
    if (!c) return
    const t = this.output
      ? at
      : c.currentTime + Math.max(0, ((at ?? performance.now()) - performance.now()) / 1000)
    const before = this.active.get(id)
    if (before) this.release(id, t)
    if (cmd < 144 || !v) return
    const i = voiceIndex(this.s, lane)
    const ref = roots(i).reduce((a, b) => (Math.abs(a - n) < Math.abs(b - n) ? a : b))
    const a = c.createBufferSource(),
      g = c.createGain()
    a.buffer = this.buffers.get(i + '-' + ref)
    if (!a.buffer) return
    a.playbackRate.value = 2 ** ((n - ref) / 12)
    if ([0, 1, 2, 3, 7, 8, 9].includes(i)) {
      a.loopStart = 1.0
      a.loopEnd = Math.min(a.buffer.duration - 0.12, 3.75)
      a.loop = true
    }
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(v / 110, t + 0.008)
    a.connect(g).connect(this.strips[lane])
    a.start(t)
    const data = { a, g, t }
    this.active.set(id, data)
    a.onended = () => {
      if (this.active.get(id) === data) this.active.delete(id)
      a.disconnect()
      g.disconnect()
    }
  }
  release(id, t) {
    const o = this.active.get(id)
    if (!o) return
    const { a, g } = o
    g.gain.cancelScheduledValues(t)
    g.gain.setTargetAtTime(0, t, 0.042)
    a.stop(t + 0.22)
    this.active.delete(id)
  }
  clear(future = false) {
    if (!this.ctx) return
    for (const [id, o] of this.active)
      if (!future || o.t > this.ctx.currentTime) this.release(id, this.ctx.currentTime)
  }
  restore() {
    this.clear()
  }
}

export async function renderMix(scene, duration, score) {
  const length = Math.ceil((duration + 2) * 44100)
  if (length > 44100 * 320) throw Error('Limit sample renders to 5 minutes or raise the tempo.')
  const ctx = new OfflineAudioContext(2, length, 44100)
  const renderer = new Samples(ctx)
  await renderer.setup(scene)
  const events = score(scene, 2, duration)
  if (!events.length) throw Error('Add notes or unmute a track to render audio.')
  for (const e of events) {
    renderer.send([144 + e.track, e.note, e.vel], (e.at * 60) / scene.bpm)
    renderer.send([128 + e.track, e.note, 0], (e.off * 60) / scene.bpm)
  }
  const audio = await ctx.startRendering()
  const interleaved = new Float32Array(length * 2)
  for (let ch = 0; ch < 2; ch++) {
    const a = audio.getChannelData(ch)
    for (let i = 0; i < length; i++) interleaved[i * 2 + ch] = a[i] * Math.min(1, (length - i) / 11025)
  }
  return interleaved
}
