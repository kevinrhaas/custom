import assert from 'node:assert/strict'
import { createSequencer, validatedSequence } from '../site/fm1/panel-seq.mjs'
import { scenes, phrase, allocate } from '../site/fm1/engine.mjs'

// Drive the exact playback clock through note deadlines without a MIDI device.
let now = 0,
  serial = 0
const jobs = new Map()
Object.defineProperty(globalThis, 'performance', { value: { now: () => now } })
globalThis.setTimeout = (fn, ms) => {
  const id = ++serial
  jobs.set(id, { fn, at: now + ms })
  return id
}
globalThis.clearTimeout = (id) => jobs.delete(id)
function advance(ms) {
  const end = now + ms
  for (let i = 0; i < 10000; i++) {
    const next = [...jobs.entries()].sort(([, a], [, b]) => a.at - b.at)[0]
    if (!next || next[1].at > end) {
      now = end
      return
    }
    jobs.delete(next[0])
    now = next[1].at
    next[1].fn()
  }
  assert.fail('Stalled timer')
}
const events = [],
  active = new Set()
const seq = createSequencer({
  noteOn(id, pitch, velocity, voice) {
    assert(!active.has(id))
    active.add(id)
    assert(Number.isFinite(pitch) && velocity > 0)
    events.push({ time: now, pitch, velocity, voice })
  },
  noteOff(id) {
    assert(active.delete(id))
  },
  voiceOn: (row) => row !== 2,
})
const key = (pitch, down) => seq.input('key' + pitch, pitch, 90, down)
const tap = (n) => {
  key(n, true)
  key(n, false)
}
const param = (page, k, value) => seq.params('seq', page)[k].set(value)
function silent() {
  assert.equal(active.size, 0)
  assert.equal(jobs.size, 0)
}
function stop() {
  seq.stop()
  silent()
  events.length = 0
}
tap(61)
assert.equal(events.length, 1)
stop()
seq.setMode('seq')
for (const mode of ['seq', 'arp'])
  for (let page = 0; page < seq.pages(mode); page++) {
    const bank = seq.params(mode, page)
    assert.equal(bank.length, 4)
    for (const p of bank) assert(Number.isInteger(p.get()) && p.get() >= p.min && p.get() <= p.max)
  }
seq.play()
assert(events.length)
stop()
param(0, 0, 2)
param(0, 1, 64)
assert.equal(seq.state.length, 64)
param(0, 1, 4)
param(0, 3, 120)
seq.record()
for (const n of [60, 64, 67, 72]) tap(n)
seq.record()
assert.equal(seq.state.step, 0)
assert.equal(seq.state.filled.filter(Boolean).length, 4)
events.length = 0
param(1, 1, 60)
param(1, 3, 2)
seq.play()
advance(499)
assert.deepEqual(
  events.map((e) => e.time),
  [0, 75, 150, 250, 400],
)
assert.deepEqual(
  events.map((e) => e.pitch),
  [60, 60, 64, 67, 72],
)
stop()
const saved = seq.dump()
assert.deepEqual(saved, validatedSequence(JSON.parse(JSON.stringify(saved))))
assert.throws(() => validatedSequence({ ...saved, bpm: 800 }))
assert.throws(() => validatedSequence({ ...saved, unknown: true }))
seq.load(saved)
assert.deepEqual(saved, seq.dump())
seq.selectStep(2)
seq.play()
assert.equal(events[0].pitch, 67)
param(0, 0, 1)
advance(251)
assert.equal(events.at(-1).pitch, 60)
stop()
param(0, 0, 3)
param(0, 1, 4)
seq.play()
seq.record()
advance(133)
key(69, true)
advance(211)
key(69, false)
seq.record()
assert.equal(seq.dump().patterns[2].steps[1].notes[0].pitch, 69)
stop()
param(2, 0, 1)
param(0, 0, 2)
param(2, 1, 2)
param(0, 0, 2)
param(2, 1, 3)
param(0, 0, 2)
param(2, 3, 2)
seq.play()
advance(499)
assert.deepEqual([...new Set(events.map((e) => e.voice))], [0, 1])
advance(1500)
assert.equal(events.length, 10)
stop()
const base = structuredClone(scenes[2])
const song = seq.arrangement(base)
assert.deepEqual(base, scenes[2])
assert.deepEqual(song.panelSeq, seq.dump())
assert.equal(song.bpm, 120)
assert.equal(song.arr.length, 8)
assert.equal(song.route, 2)
assert.deepEqual([...new Set(allocate(song, 0, song.route, new Map()).map((n) => n.ch))], [0, 1])
assert.equal(phrase(song, 0).length, 10)
param(2, 0, 0)
param(0, 0, 4)
seq.record()
key(57, true)
seq.selectStep(3)
key(57, false)
assert.equal(seq.dump().patterns[3].steps[0].notes[0].hold, 4)
assert.equal(seq.state.selected, 4)
stop()
const muted = structuredClone(base)
muted.tracks[4].solo = true
Object.assign(muted.tracks[0], { mute: true, vol: 0, program: 121 })
const single = seq.arrangement(muted)
assert(muted.tracks[4].solo && muted.tracks[0].mute)
assert(!single.tracks.some((t) => t.solo))
assert(!single.tracks[0].mute)
assert.equal(single.tracks[0].program, -1)
assert.equal(single.route, 0)
assert.equal(single.arr[0][0].name, 'Pattern 04')
assert(single.arr.slice(1).every((row) => row.every((clip) => clip === null)))
const emitted = allocate(single, 0, single.route, new Map())
assert(emitted.length && emitted.every((n) => n.ch === 0 && n.track === 0 && n.note === 57))
seq.setMode('arp')
seq.params('arp', 1)[2].set(1)
key(60, true)
key(64, true)
key(67, true)
key(60, false)
key(64, false)
key(67, false)
advance(999)
assert.deepEqual(
  events.map((e) => e.pitch),
  [60, 64, 67, 60],
)
seq.params('arp', 1)[2].set(0)
silent()
events.length = 0
seq.params('arp', 0)[0].set(3)
key(60, true)
key(64, true)
key(67, true)
advance(1249)
assert.deepEqual(
  events.map((e) => e.pitch),
  [60, 64, 67, 64, 60],
)
seq.setMode('home')
silent()
key(61, true)
seq.destroy()
silent()
console.log(
  'Device sequencer passed step and live recording, swing, ratchets, queued changes, shared patterns, mute, arrangement export, project validation, ARP and note cleanup.',
)
