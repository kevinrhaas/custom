import { controls, delay, original } from './hardware.mjs?v=orange1'
import { decodeVoice, encodeVoice } from './panel-voice.mjs'

// One request at a time. V16 replies identify the field, not the caller.
// A panel session owns Voice 1 and shared FX from the moment Live is chosen.
export class PanelLink {
  constructor(hw, changed, fail) {
    this.hw = hw
    this.changed = changed
    this.fail = fail
    this.tail = Promise.resolve()
    this.slots = new Map()
  }
  get live() {
    return !!this.start && this.hw.ready
  }
  async check(expected) {
    const prefs = await this.hw.read('settings')
    if (prefs[5] !== 1 || prefs[6] !== this.hw.effectCh || (expected != null && prefs[2] !== expected))
      throw Error(
        'Selection changed on the FM-1. Select Voice 1 on channel 1, check Effect Ch and read again.',
      )
    return prefs
  }
  async read() {
    const settings = await this.check()
    const raw = await this.hw.read('voice'),
      fx = controls(await this.hw.read('fx'))
    const voice = decodeVoice(raw)
    if (raw[155] !== 63) throw Error('Enable all six operators on the synth before editing.')
    this.settings = settings
    this.slot = settings[2]
    this.start ??= { settings, fx, raw, slot: this.slot }
    this.current = { voice: encodeVoice(voice), fx }
    return { voice, fx }
  }
  async select(slot) {
    await this.check(this.slot)
    if (slot !== this.slot) {
      this.hw.program(0, slot)
      this.moved = true
      await delay(145)
      await this.check(slot)
    }
    return this.read()
  }
  async write({ voice, fx }) {
    const hw = this.hw
    const bytes = encodeVoice(voice)
    if (voice.operatorEnable != null && voice.operatorEnable !== 63)
      throw Error('Enable all operators on the FM-1 before sending edits.')
    if (!this.live) throw Error('Connect the FM-1 first.')
    await this.check(this.slot)
    if (bytes.some((x, i) => x !== this.current.voice[i])) {
      if (!this.slots.has(this.slot)) {
        const raw = await hw.read('voice')
        if (raw[155] !== 63) throw Error('Enable all six operators before editing.')
        this.slots.set(this.slot, raw)
      }
      this.current.voice = []
      await hw.patch(voice, this.slot)
      this.current.voice = bytes
    }
    const delta = fx.map((x, i) => (x !== this.current.fx[i] ? i : -1)).filter((i) => i >= 0)
    if (delta.length) {
      this.fxTouched = true
      for (const i of delta) {
        hw.fx(i, fx[i])
        await delay(10)
      }
      this.current.fx = controls(await hw.read('fx'))
      if (fx.some((v, i) => v !== this.current.fx[i]))
        throw Error('FX readback differs. Check the effect channel and read the FM-1 again.')
    }
  }
  // A SysEx reply carries no request ID. Never overlap reads, never apply a
  // pre-edit reply after a dial moved, and never enqueue writes from a read.
  observe() {
    const serial = this.serial
    const current = () => this.live && !this.pending && this.serial === serial
    const work = this.tail.then(async () => {
      if (!current()) return
      const settings = await this.check()
      if (!current()) return
      const raw = await this.hw.read('voice')
      if (!current()) return
      const fx = controls(await this.hw.read('fx'))
      if (!current()) return
      const slot = settings[2]
      const slotChanged = slot !== this.slot
      const diff = (a, b) => a.flatMap((v, i) => (v === b[i] ? [] : [i]))
      const voice = decodeVoice(raw)
      const bytes = encodeVoice(voice)
      const delta = {
        slotChanged,
        settings: diff(settings, this.settings),
        voice: diff(bytes, this.current.voice),
        fx: diff(fx, this.current.fx),
      }
      if (slotChanged || delta.voice.length) {
        const confirm = await this.check()
        if (!current() || slot !== confirm[2]) return
      }
      this.settings = settings
      this.slot = slot
      this.current = { voice: bytes, fx }
      return { voice, fx, settings, delta }
    })
    this.tail = work.catch(() => {})
    return work
  }
  pending = false
  queue(song) {
    this.pending = true
    clearTimeout(this.timer)
    const request = ++this.serial
    this.changed('Sending edits…')
    this.timer = setTimeout(() => {
      const copy = { voice: structuredClone(song.voice), fx: [...song.fx] }
      this.tail = this.tail
        .then(async () => {
          if (!this.live || request !== this.serial) return
          await this.write(copy)
          if (request === this.serial) this.changed('Verified on FM-1')
        })
        .catch(this.fail)
        .finally(() => {
          if (request === this.serial) this.pending = false
        })
    }, 145)
  }
  serial = 0
  async drain() {
    clearTimeout(this.timer)
    ++this.serial
    this.pending = false
    await this.tail
  }
  forget() {
    ++this.serial
    this.pending = false
    clearTimeout(this.timer)
    this.settings = this.start = this.current = null
    this.slots.clear()
    this.fxTouched = this.moved = false
  }
  async restore() {
    await this.drain()
    if (!this.live) return
    const hw = this.hw,
      { slot, fx, raw, settings } = this.start
    if (this.slots.size || this.moved) {
      await this.check()
      // Return to the original preset *before* restoring the original edit
      // buffer, since program change can reload its stored voice.
      const revert = async (index, data) => {
        const s = await this.check()
        if (s[2] !== index) {
          hw.program(0, index)
          await delay(145)
          await this.check(index)
        }
        const now = await hw.read('voice')
        if (data.slice(0, 155).some((x, i) => now[i] !== x)) {
          hw.send(original(data))
          await delay(140)
          const after = await hw.read('voice')
          if (data.slice(0, 155).some((x, i) => after[i] !== x))
            throw Error('Voice restore did not verify. Leave SAVE untouched and retry.')
        }
        hw.changed.delete(index)
      }
      for (const [index, data] of this.slots) if (index !== slot) await revert(index, data)
      await revert(slot, raw)
      hw.programs.delete(0)
    }
    if (this.fxTouched) {
      await hw.effects(fx)
      const item = settings[146 + 3 * settings[1]]
      if (item < 6 && settings[173] < 3) {
        const i = item * 4 + 1 + settings[173]
        hw.fx(i, fx[i])
        await delay(20)
      }
      const check = controls(await hw.read('fx'))
      if (fx.some((x, i) => x !== check[i]))
        throw Error('Effect restoration needs attention. Keep USB connected and retry.')
    }
    this.forget()
  }
}
