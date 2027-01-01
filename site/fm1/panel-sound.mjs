// Browser audition only. Six sine operators modulate frequency in Hz. It does
// not emulate the chip's phase arithmetic, level tables or feedback delays.
import { Samples } from './sample.mjs?v=canvas1'

// OP1 through OP6. Zero sends to the mixer, other digits name destinations.
// Topologies follow the Yamaha DX7 service manual, algorithm chart p. 16.
// The last column marks the operator whose harmonics approximate feedback.
const routing = [
  [0, 1, 0, 3, 4, 5, 6], // 1
  [0, 1, 0, 3, 4, 5, 2], // 2
  [0, 1, 2, 0, 4, 5, 6], // 3
  [0, 1, 2, 0, 4, 5, 4], // 4
  [0, 1, 0, 3, 0, 5, 6], // 5
  [0, 1, 0, 3, 0, 5, 5], // 6
  [0, 1, 0, 3, 3, 5, 6], // 7
  [0, 1, 0, 3, 3, 5, 4], // 8
  [0, 1, 0, 3, 3, 5, 2], // 9
  [0, 1, 2, 0, 4, 4, 3], // 10
  [0, 1, 2, 0, 4, 4, 6], // 11
  [0, 1, 0, 3, 3, 3, 2], // 12
  [0, 1, 0, 3, 3, 3, 6], // 13
  [0, 1, 0, 3, 4, 4, 6], // 14
  [0, 1, 0, 3, 4, 4, 2], // 15
  [0, 1, 1, 3, 1, 5, 6], // 16
  [0, 1, 1, 3, 1, 5, 2], // 17
  [0, 1, 1, 1, 4, 5, 3], // 18
  [0, 1, 2, 0, 0, 45, 6], // 19
  [0, 0, 12, 0, 4, 4, 3], // 20
  [0, 0, 12, 0, 0, 45, 3], // 21
  [0, 1, 0, 0, 0, 345, 6], // 22
  [0, 0, 2, 0, 0, 45, 6], // 23
  [0, 0, 0, 0, 0, 345, 6], // 24
  [0, 0, 0, 0, 0, 45, 6], // 25
  [0, 0, 2, 0, 4, 4, 6], // 26
  [0, 0, 2, 0, 4, 4, 3], // 27
  [0, 1, 0, 3, 4, 0, 5], // 28
  [0, 0, 0, 3, 0, 5, 6], // 29
  [0, 0, 0, 3, 4, 0, 5], // 30
  [0, 0, 0, 0, 0, 5, 6], // 31
  [0, 0, 0, 0, 0, 0, 6], // 32
].map((row) => ({ targets: row.slice(0, 6).map(String), feedback: row[6] }))
const gain = (c, value = 1) => {
  const node = c.createGain()
  node.gain.value = value
  return node
}
const limit = (v, min, max) => Math.min(max, Math.max(min, v))
const level = (n) => (n <= 0 ? 0 : 2 ** ((n - 99) / 11))
const duration = (rate) => 0.004 + 5.6 * 2 ** (-rate / 10.5)
const pitchEnv = (n) => Math.sign(n - 50) * ((n - 50) / 50) ** 2 * 4800
const smooth = (p, v, t) => p.setTargetAtTime(v, t, 0.013)

function holdAt(p, t) {
  if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t)
  else {
    const v = p.value
    p.cancelScheduledValues(t)
    p.setValueAtTime(v, t)
  }
}

// Interpolate three successive envelope stages, with the fourth as release.
function contour(param, values, scale, convert, t) {
  param.setValueAtTime(convert(values[7]), t)
  for (let i = 0; i < 3; i++) {
    t += duration(values[i] + scale)
    param.linearRampToValueAtTime(convert(values[i + 4]), t)
  }
}

function tuning(op, note, c) {
  const [mode, coarse, fine, detune] = op.slice(17)
  const ratio = (coarse || 0.5) * (1 + fine / 100)
  const hz = mode ? 10 ** ((coarse % 4) + fine / 100) : 440 * 2 ** ((note - 69) / 12) * ratio
  return limit(hz * 2 ** ((detune - 7) / 900), 1, c.sampleRate * 0.43)
}

function strength(op, note, velocity) {
  const diff = note - (op[8] + 21)
  const side = diff > 0 ? 1 : 0
  const curve = op[11 + side]
  const distance = Math.min(1, Math.abs(diff) / 48)
  const scale = (curve < 2 ? -1 : 1) * op[9 + side] * distance ** (curve === 1 || curve === 2 ? 2 : 1)
  const sensitivity = 1 - (op[15] / 7) * (1 - velocity / 127)
  return op[16] ? level(limit(op[16] + scale, 0, 99)) * sensitivity : 0
}

// A short harmonic series colors the feedback operator. Avoid actual circular
// Web Audio connections, whose block delays would make pitch unreliable.
function waveform(c, osc, feedback, phase) {
  if (!feedback && !phase) return
  const re = new Float32Array(10)
  const im = new Float32Array(10)
  for (let n = 1; n < 10; n++) {
    const amplitude = (feedback / 9) ** (n - 1)
    re[n] = amplitude * Math.sin(n * phase)
    im[n] = amplitude * Math.cos(n * phase)
  }
  osc.setPeriodicWave(c.createPeriodicWave(re, im))
}
function lfo(c, settings, t) {
  const [speed, delay, pmd, amd, sync, wave, sens] = settings
  const hz = 0.08 * 2 ** (speed / 10.8)
  let src
  if (wave === 5) {
    src = c.createBufferSource()
    const samples = c.createBuffer(1, 64 * 1024, c.sampleRate)
    const data = samples.getChannelData(0)
    for (let i = 0; i < data.length; i += 1024) data.fill(Math.random() * 2 - 1, i, i + 1024)
    src.buffer = samples
    src.loop = true
    src.playbackRate.value = (hz * 1024) / c.sampleRate
    src.start(t, sync ? 0 : t % samples.duration)
  } else {
    src = c.createOscillator()
    src.type = ['triangle', 'sawtooth', 'sawtooth', 'square', 'sine'][wave]
    src.frequency.value = hz
    if (!sync && wave === 4) waveform(c, src, 0, t * hz * 2 * Math.PI)
    src.start(t)
  }
  const gate = gain(c, 0)
  const pitch = gain(c, pmd * (sens / 7) ** 2 * 3.5)
  const depth = gain(c, amd / 100)
  src.connect(gate)
  gate.gain.setTargetAtTime(wave === 1 ? -1 : 1, t + delay ** 2 * 0.00026, 0.025)
  gate.connect(pitch)
  gate.connect(depth)
  function update(values) {
    const [rate, wait, pm, am] = values
    const now = c.currentTime
    const freq = 0.08 * 2 ** (rate / 10.8)
    if (wave === 5) smooth(src.playbackRate, (freq * 1024) / c.sampleRate, now)
    else smooth(src.frequency, freq, now)
    smooth(pitch.gain, pm * (values[6] / 7) ** 2 * 3.5, now)
    smooth(depth.gain, am / 100, now)
    if (wait !== lastDelay) {
      holdAt(gate.gain, now)
      const start = t + wait ** 2 * 0.00026
      if (start > now) smooth(gate.gain, 0, now)
      gate.gain.setTargetAtTime(wave === 1 ? -1 : 1, Math.max(start, now), 0.025)
      lastDelay = wait
    }
  }
  let lastDelay = delay
  return { src, pitch, depth, update }
}
function startVoice(c, output, voice, note, velocity) {
  const t = c.currentTime
  const { targets, feedback } = routing[voice.algorithm - 1]
  const carriers = targets.filter((a) => a === '0').length
  const volume = gain(c, 0)
  volume.connect(output)
  volume.gain.linearRampToValueAtTime((0.67 * (velocity / 127) ** 0.6) / Math.sqrt(carriers), t + 0.006)
  const defaults = [24, 36, 2, 0, 0, 4, 1]
  const l = lfo(c, voice.lfo ?? defaults, t)
  let lastFeedback, lastPitch
  const operators = Array.from({ length: 6 }, (_, i) => {
    const osc = c.createOscillator()
    const env = gain(c)
    const levelNode = gain(c, 0)
    const am = gain(c)
    const sensitivity = gain(c, 0)
    osc.connect(env).connect(am).connect(levelNode)
    l.depth.connect(sensitivity).connect(am.gain)
    l.pitch.connect(osc.detune)
    return { osc, env, levelNode, sensitivity, opIndex: 5 - i, carrier: targets[i] === '0' }
  })
  function update(v, initial = false) {
    const now = c.currentTime
    const n = note + (v.transpose ?? 24) - 24
    if (!initial) l.update(v.lfo ?? defaults)
    for (const [i, a] of operators.entries()) {
      const op = v.ops[a.opIndex]
      const hz = tuning(op, n, c)
      const enabled = (v.operatorEnable ?? 63) & (1 << a.opIndex)
      const depth = a.carrier ? 1 : Math.min(c.sampleRate * 0.14, hz * 3.8)
      const amount = enabled ? strength(op, n, velocity) * depth : 0
      a.fixed = !!op[17]
      const scale = (op[13] * Math.max(0, n - 36)) / 24
      if (initial) {
        contour(a.env.gain, op, scale, level, now)
        if (v.pitch && !op[17]) contour(a.osc.detune, v.pitch, 0, pitchEnv, now)
        a.levelNode.gain.value = amount
        a.osc.frequency.value = hz
        a.phase = v.oscSync === 0 ? ((t * hz) % 1) * Math.PI * 2 : 0
      } else {
        if (!op[17] && v.pitch && lastPitch?.[6] !== v.pitch[6]) {
          holdAt(a.osc.detune, now)
          smooth(a.osc.detune, pitchEnv(v.pitch[6]), now)
        }
        smooth(a.osc.frequency, hz, now)
        smooth(a.levelNode.gain, amount, now)
        if (a.sustain !== op[6]) {
          holdAt(a.env.gain, now)
          smooth(a.env.gain, level(op[6]), now)
        }
      }
      if (initial || (i === feedback - 1 && lastFeedback !== v.feedback)) {
        a.osc.type = 'sine'
        waveform(c, a.osc, i === feedback - 1 ? v.feedback : 0, a.phase)
      }
      a.sensitivity.gain.value = op[14] * 0.23
      a.release = duration(op[3] + scale)
      a.sustain = op[6]
    }
    lastFeedback = v.feedback
    lastPitch = v.pitch?.slice()
  }
  for (const [i, a] of operators.entries()) {
    if (a.carrier) a.levelNode.connect(volume)
    else for (const to of targets[i]) a.levelNode.connect(operators[+to - 1].osc.frequency)
  }
  update(voice, true)
  for (const { osc } of operators) osc.start(t)
  function release(fast) {
    const now = c.currentTime
    let end = now + 0.018
    for (const a of operators) {
      const dur = fast ? 0.015 : Math.max(0.023, a.release)
      if (a.carrier) end = Math.max(end, now + dur)
      holdAt(a.env.gain, now)
      a.env.gain.linearRampToValueAtTime(0, now + dur)
    }
    if (lastPitch) {
      for (const { osc, fixed } of operators) {
        if (fixed) continue
        holdAt(osc.detune, now)
        osc.detune.linearRampToValueAtTime(pitchEnv(lastPitch[7]), now + duration(lastPitch[3]))
      }
    }
    l.src.stop(end)
    for (const { osc } of operators) osc.stop(end)
  }
  return { note, velocity, update, release, last: operators[0].osc }
}

export class PanelSound {
  active = new Map()
  releasing = new Set()
  constructor(context) {
    this.output = context
  }
  resume() {
    if (this.closed) return
    if (!this.ctx) {
      const chain = (this.chain = new Samples(this.output))
      chain.init()
      const c = (this.ctx = chain.ctx)
      // Reuse the Studio mixer and its filter, space and modulation sends.
      this.input = gain(c)
      this.clean = gain(c)
      this.drive = gain(c)
      this.tone = c.createBiquadFilter()
      this.distorted = gain(c, 0)
      const shaper = c.createWaveShaper()
      shaper.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i - 1024) / 430))
      shaper.oversample = '2x'
      this.input.connect(this.clean).connect(chain.strips[0])
      this.input
        .connect(this.drive)
        .connect(shaper)
        .connect(this.tone)
        .connect(this.distorted)
        .connect(chain.strips[0])
      this.outputLevel = gain(c, 0)
      chain.analyser.disconnect()
      // The mix compressor can pass short peaks when several operators are
      // in phase. Keep the normal range linear and round off just the peaks.
      const ceiling = c.createWaveShaper()
      ceiling.curve = Float32Array.from({ length: 2049 }, (_, i) => {
        const x = (i - 1024) / 1024
        const excess = Math.abs(x) - 0.65
        return excess <= 0 ? x : Math.sign(x) * (0.65 + 0.25 * Math.tanh(excess / 0.25))
      })
      chain.analyser.connect(ceiling).connect(this.outputLevel).connect(c.destination)
      if (this.song) this.update(this.song, this.master)
    }
    if (!this.output && this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }
  update(song, master = 75) {
    if (this.closed) return
    this.song = song
    this.master = master
    if (!this.ctx) return
    const { voice, fx } = song
    const t = this.ctx.currentTime
    smooth(this.outputLevel.gain, limit(master, 0, 100) / 100, t)
    const mixer = fx.join(',') + ':' + song.tracks[0]?.pan
    if (mixer !== this.mixer) {
      this.mixer = mixer
      this.chain.update(song)
      smooth(this.drive.gain, 1 + fx[13] * 0.105, t)
      smooth(this.tone.frequency, 380 * 2 ** (fx[14] / 18), t)
      smooth(this.clean.gain, fx[12] ? 0 : 1, t)
      smooth(this.distorted.gain, fx[12] ? fx[15] * 0.0055 : 0, t)
    }
    const patch = JSON.stringify(voice)
    if (this.patch === patch) return
    this.patch = patch
    const shape = JSON.stringify([voice.algorithm, voice.lfo?.slice(4, 6), voice.oscSync])
    for (const [id, a] of [...this.active]) {
      if (this.shape !== shape) this.noteOn(id, a.note, a.velocity)
      else a.update(voice)
    }
    this.shape = shape
  }
  noteOn(id, pitch, velocity = 100) {
    if (this.closed || !this.song) return
    if (!velocity) return this.noteOff(id)
    this.resume()
    if (this.active.has(id)) this.noteOff(id, true)
    if (this.active.size === 12) this.noteOff(this.active.keys().next().value, true)
    const a = startVoice(this.ctx, this.input, this.song.voice, pitch, limit(velocity, 1, 127))
    this.active.set(id, a)
    a.last.onended = () => this.releasing.delete(a)
  }
  noteOff(id, fast = false) {
    const a = this.active.get(id)
    if (!a) return
    this.active.delete(id)
    a.release(fast)
    if (fast) return
    this.releasing.add(a)
    if (this.releasing.size > 12) {
      const oldest = this.releasing.values().next().value
      this.releasing.delete(oldest)
      oldest.release(true)
    }
  }
  clear() {
    for (const id of this.active.keys()) this.noteOff(id, true)
    for (const a of this.releasing) a.release(true)
    this.releasing.clear()
  }
  destroy() {
    if (this.closed) return
    this.closed = true
    this.clear()
    this.outputLevel?.disconnect()
    if (this.ctx && !this.output) this.ctx.close().catch(() => {})
  }
}
