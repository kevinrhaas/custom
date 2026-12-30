import { allocate } from './engine.mjs?v=walk1'
import { delay } from './hardware.mjs?v=canvas1'
export class Player {
  constructor(hw) {
    this.hw = hw
    this.worker = new Worker('clock.js')
    this.worker.onmessage = () => this.tick()
    this.active = []
    this.held = new Map()
    this.queue = []
    this.beat = 0
    this.elapsed = 0
    this.next = 0
  }
  // Half-open, zero-based bar indices. The virtual beat keeps increasing so
  // the 140 ms scheduler looks straight through each return to the first bar.
  range = null
  get position() {
    if (!this.range || !this.s) return this.beat
    const { start, end } = this.range,
      span = this.s.span
    const offset = Math.max(0, this.beat - start * span)
    return start * span + (offset % ((end - start) * span))
  }
  setRange(range) {
    const position = this.position
    this.range = range
    if (this.paused) this.halt(false)
    if (this.running) this.seek(range ? range.start * this.s.span : position)
  }
  planBar(from = -1) {
    const k = this.next++
    if (!this.range) return allocate(this.s, k, this.route, this.held, from)
    const { start, end } = this.range
    const source = start + ((k - start) % (end - start))
    const cutoff = (k + end - source) * this.s.span
    return allocate(this.s, k, this.route, this.held, from, source, cutoff, source === start)
  }
  async start(s, route, continuous) {
    this.s = s
    this.route = route
    this.continuous = continuous
    if (!this.paused) {
      if (this.range) {
        this.next = this.range.start
        this.beat = this.next * s.span
      }
      await this.hw.setup(s, route)
    } else {
      for (const e of this.suspended || [])
        if (e.off > this.beat && this.enabled(e.track)) {
          this.hw.send([144 + e.ch, e.note, e.vel])
          this.active.push(e)
        }
      this.suspended = []
      this.replan()
    }
    this.last = performance.now() + 80
    this.running = true
    this.paused = false
    this.worker.postMessage(true)
    this.tick()
  }
  tick() {
    if (!this.running) return
    const now = performance.now(),
      step = this.s.bpm / 60000
    if (now < this.last) return
    this.elapsed += (now - this.last) * 0.001
    this.beat += (now - this.last) * step
    this.last = now
    const horizon = this.beat + step * 140,
      limit =
        this.s.camera || this.s.arr
          ? this.s.duration
          : this.s.bars
            ? (this.s.duration * [70, 116][this.s.id - 20]) / this.s.bpm
            : this.s.duration || 60
    if (this.s.arr || this.s.camera) this.elapsed = (this.beat * 60) / this.s.bpm
    if (!this.range && !this.continuous && this.elapsed >= limit) {
      this.onend?.()
      return
    }
    try {
      while (this.next * this.s.span <= horizon) {
        if (
          !this.s.arr &&
          this.s.chamber &&
          this.s.era &&
          !this.continuous &&
          this.next >= this.s.roots.length
        )
          break
        if ((this.s.arr || this.s.camera) && !this.range && !this.continuous && this.next >= this.s.bars)
          break
        this.beforeBar?.(this.next)
        this.queue.push(...this.planBar())
      }
      this.active = this.active.filter((e) => {
        if (e.off > horizon) return true
        this.hw.send([128 + e.ch, e.note, 0], now + Math.max(0, (e.off - this.beat) / step))
        this.tails.push(e)
        return false
      })
      this.tails = this.tails.filter((e) => e.off > this.beat)
      while (this.queue.length && this.queue[0].at <= horizon) {
        const e = this.queue.shift()
        if (e.off <= this.beat || !this.enabled(e.track)) continue
        e.sentAt = now + Math.max(0, (e.at - this.beat) / step)
        this.hw.send([144 + e.ch, e.note, e.vel], e.sentAt)
        this.active.push(e)
      }
    } catch (err) {
      this.halt(false)
      this.onerror?.(err)
    }
  }
  tails = []
  enabled(i) {
    const t = this.s.tracks[i]
    return t.vol && !t.mute && (!this.s.tracks.some((x) => x.solo) || t.solo)
  }
  seek(beat) {
    this.silence()
    this.suspended = []
    this.beat = beat
    this.elapsed = (beat * 60) / this.s.bpm
    this.last = performance.now() + 30
    this.held.clear()
    this.next = Math.floor(beat / this.s.span)
    this.queue = this.planBar(beat - 0.0001)
  }
  replan() {
    if (!this.running && !this.paused) return
    // Keep already-started notes and rebuild the unheard portion of the phrase.
    this.silence(false)
    this.held.clear()
    for (const e of this.active)
      this.held.set(e.ch * 128 + e.note, { until: e.off + (this.range ? 0 : 0.25) })
    this.next = Math.floor(this.beat / this.s.span)
    this.queue = this.planBar(this.beat)
  }
  silence(all = true) {
    if (this.hw.ready) {
      this.hw.port.clear?.()
      this.active = [...this.active, ...this.tails].filter((e) => {
        if (!all && e.at <= this.beat && e.off > this.beat && this.enabled(e.track)) return true
        this.hw.send(
          [128 + e.ch, e.note, 0],
          !this.hw.port.clear && e.sentAt > performance.now() ? e.sentAt + 1 : undefined,
        )
        return false
      })
    } else this.active = []
    this.tails = []
  }
  halt(pause) {
    this.running = false
    this.worker.postMessage(false)
    this.suspended = pause ? this.active.filter((e) => e.at <= this.beat) : []
    this.silence()
    this.paused = pause
    if (!pause) {
      this.elapsed = this.beat = this.next = 0
      this.held.clear()
      this.queue = []
    }
  }
  async fade() {
    if (this.hw.sampled || !this.running || !this.hw.ready) return this.halt(false)
    const channels = [1, 3, 8, 2][this.route]
    this.running = false
    this.worker.postMessage(false)
    for (let i = 24; i >= 0; i--) {
      for (let j = 0; j < channels; j++) this.hw.send([176 + j, 11, Math.round((127 * i) / 24)])
      await delay(60)
    }
    this.halt(false)
    await delay(350)
    for (let j = 0; j < channels; j++) this.hw.send([176 + j, 11, 127])
  }
}
