import { sysex, routes } from './engine.mjs?v=orange1'
export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const identity = [240, 0, 50, 69, 0, 0, 0, 64, 127, 247]
function bits(arr, width, out) {
  let temp = 0,
    count = 0,
    result = []
  for (const x of arr) {
    temp |= x << count
    count += width
    while (count >= out) {
      result.push(temp & ((1 << out) - 1))
      temp >>>= out
      count -= out
    }
  }
  if (out === 7 && count) result.push(temp)
  return result
}
const checksum = (p) => ~p.reduce((a, b) => a + b, 0) & 255
const fields = { settings: [4, 0, 176], voice: [5, 0, 156], fx: [5, 156, 54] }
function request(field) {
  const [obj, off, len] = fields[field],
    p = [obj, off, 0, 0, 0, len, 0, 0]
  return [240, ...bits([0, 89, 35, 8, 0, 0, ...p, checksum(p)], 8, 7), 247]
}
export function parseReply(data, field) {
  if (data[0] !== 240 || data.at(-1) !== 247) return
  const b = bits(data.slice(1, -1), 7, 8)
  if (b[0] !== 0 || b[1] !== 89 || b[4] || b[5] || b.length !== 7 + b[3]) return
  const p = b.slice(6, -1)
  if (checksum(p) !== b.at(-1)) return
  if (!field) return b[2] === 17 ? String.fromCharCode(...p).split('\0')[0] : undefined
  const [obj, off, len] = fields[field]
  if (b[2] === 35 && p.length === len + 8 && [obj, off, 0, 0, 0, len, 0, 0].every((v, i) => p[i] === v))
    return p.slice(8)
}
export function controls(d) {
  const a = []
  for (let i = 0; i < 6; i++) {
    a.push(d[28 + i * 3])
    if (i < 2) a.push(d[29 + i * 3])
    a.push(...d.slice(i * 3, i * 3 + (i < 2 ? 2 : 3)))
  }
  return a
}
export function original(v) {
  const bytes = v.slice(0, 155)
  return [240, 67, 0, 0, 1, 27, ...bytes, -bytes.reduce((a, b) => a + b, 0) & 127, 247]
}
export class Hardware {
  port = null
  backups = new Map()
  changed = new Set()
  programs = new Map()
  send(bytes, at) {
    if (this.port?.state !== 'connected') throw Error('FM-1 disconnected')
    this.port.send(bytes, at)
  }
  async read(field) {
    const bytes = field ? request(field) : identity
    for (let tries = 0; tries < 3; tries++) {
      const result = await new Promise((resolve, reject) => {
        const done = (x) => {
          this.input.removeEventListener('midimessage', handler)
          clearTimeout(timeout)
          resolve(x)
        }
        const handler = (e) => {
          const value = parseReply(e.data, field)
          if (value) done(value)
        }
        const timeout = setTimeout(() => done(null), 520)
        this.input.addEventListener('midimessage', handler)
        try {
          this.send(bytes)
        } catch (e) {
          done(null)
        }
      })
      if (result) return result
    }
    throw Error('No valid FM-1 reply. Check USB and SysEx permission.')
  }
  async connect() {
    if (!navigator.requestMIDIAccess)
      throw Error('Open this page in desktop Chrome or Edge to use Web MIDI.')
    const access = await navigator.requestMIDIAccess({ sysex: true })
    const match = (items) =>
      [...items.values()].filter((p) => p.state === 'connected' && /^FM-?1( MIDI)?$/i.test(p.name))
    const outs = match(access.outputs),
      ins = match(access.inputs)
    if (outs.length !== 1 || ins.length !== 1) throw Error('Connect one FM-1 over USB, then retry.')
    this.access = access
    this.port = outs[0]
    this.input = ins[0]
    await Promise.all([this.input.open(), this.port.open()])
    const fw = await this.read()
    if (fw !== 'FM-1_016') throw Error('Expected FM-1_016. Detected ' + fw + '. No edits sent.')
    const settings = await this.read('settings'),
      voice = await this.read('voice'),
      fx = await this.read('fx')
    if (settings[0] !== 14 || settings[6] > 15 || settings[2] > 127)
      throw Error('Unexpected settings format.')
    this.snapshot = { fw, settings, voice, fx, date: new Date().toISOString() }
    this.effectCh = settings[6]
    this.backups.clear()
    this.changed.clear()
    this.programs.clear()
    this.backups.set(settings[2], voice)
    this.originalProgram = settings[2]
    this.selectedCh = Math.max(0, settings[5] - 1)
    this.port.onstatechange = () => {
      if (this.port?.state === 'disconnected') {
        this.ready = false
        this.onlost?.()
      }
    }
    this.ready = true
    return this.snapshot
  }
  fx(index, value, at) {
    this.send([176 + this.effectCh, 70 + index, value], at)
  }
  async effects(values) {
    for (let i = 0; i < 24; i++) {
      this.fx(i, values[i])
      await delay(9)
    }
  }
  async patch(v, expectedSlot) {
    const settings = await this.read('settings')
    const slot = settings[2]
    if (expectedSlot !== undefined && (slot !== expectedSlot || settings[5] !== 1))
      throw Error('FM-1 selection changed. Read the voice again.')
    if (!this.backups.has(slot)) this.backups.set(slot, await this.read('voice'))
    const msg = sysex(v)
    if (this.backups.get(slot)[155] !== 63)
      throw Error(
        'Enable all operators on the panel before live editing. The dump cannot restore mute flags.',
      )
    this.changed.add(slot)
    this.send(msg)
    await delay(120)
    const check = await this.read('voice')
    if (!msg.slice(6, 161).every((x, i) => check[i] === x))
      throw Error('Patch readback failed. Check the selected Voice.')
  }
  program(ch, p) {
    if (p >= 0) {
      this.send([192 + ch, p])
      this.programs.set(ch, p)
    }
  }
  async setup(s, route) {
    if (this.selectedCh !== 0) throw Error('Select Voice 1 on MIDI channel 1 in PRESETS and reconnect.')
    if (s.tracks[0].program < 0) {
      if (this.programs.has(0)) {
        this.program(0, this.originalProgram)
        await delay(120)
      }
      await this.patch(s.voice)
    }
    for (const [i, ch] of routes[route].entries()) {
      if (routes[route].indexOf(ch) !== i) continue
      const p = programFor(s, i, route)
      this.program(ch, p)
      await delay(22)
    }
    await this.effects(s.fx)
  }
  async restore() {
    if (!this.ready) return
    this.port.clear?.()
    for (const slot of this.changed) {
      this.program(this.selectedCh, slot)
      await delay(100)
      this.send(original(this.backups.get(slot)))
      await delay(125)
      const check = await this.read('voice')
      if (!check.slice(0, 155).every((x, i) => x === this.backups.get(slot)[i]))
        throw Error('Could not verify restoration. Leave SAVE untouched.')
    }
    this.changed.clear()
    if (this.programs.has(this.selectedCh)) this.program(this.selectedCh, this.originalProgram)
    const values = controls(this.snapshot.fx)
    await this.effects(values)
    // The last FX controller also selects a page and parameter on the panel.
    const prefs = this.snapshot.settings
    const effect = prefs[146 + 3 * prefs[1]]
    if (effect < 6 && prefs[173] < 3) {
      const index = 4 * effect + 1 + prefs[173]
      this.fx(index, values[index])
    }
    this.programs.clear()
  }
}
export function programFor(s, i, route) {
  if (route === 3 && i > 0) return s.stringProgram ?? -2
  if (route === 1 && i > 0) return s.foldPrograms?.[routes[1][i] - 1] ?? -2
  return s.tracks[i].program
}
