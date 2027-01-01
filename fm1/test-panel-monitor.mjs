import assert from 'node:assert/strict'
import { MidiKeys, locateChange, padNotes, keyboardOffsets } from '../site/fm1/panel-monitor.mjs'
import { PanelLink } from '../site/fm1/panel-link.mjs'
import { encodeVoice, decodeVoice, parameterPages } from '../site/fm1/panel-voice.mjs'
import { scenes } from '../site/fm1/engine.mjs'
assert.deepEqual(keyboardOffsets([0, 0, 0, 253, 244]), { octave: -3, shift: -12 })
assert.deepEqual(keyboardOffsets([0, 0, 0, 3, 12]), { octave: 3, shift: 12 })
assert.deepEqual(keyboardOffsets([0, 0, 0, 4, 15]), {})
const input = new MidiKeys()
assert(!input.receive([240, 1, 2, 247]))
for (let ch = 0; ch < 16; ch++) input.receive([144 + ch, 60, 72])
for (let ch = 0; ch < 15; ch++) input.receive([128 + ch, 60, 82])
assert.deepEqual(input.pitches, [60])
input.receive([191, 64, 127])
input.receive([159, 60, 0])
assert.deepEqual(input.pitches, [60])
input.receive([191, 64, 0])
assert.deepEqual(input.pitches, [])
input.receive([144, 63, 91])
input.receive([176, 123, 0])
assert.deepEqual(input.pitches, [])
for (let base = 5; base <= 101; base++) {
  const pitches = Array.from({ length: 128 }, (_, i) => i)
  const pads = padNotes(pitches, base)
  assert.equal(pads.size, 27)
  for (const [key, sounding] of pads) {
    assert(key >= 0 && key < 27)
    assert(sounding.includes(key + base))
    for (const pitch of sounding) assert.equal(pitch % 12, (key + base) % 12)
  }
}
const raw = [...encodeVoice(scenes[2].voice), 63]
const voice = decodeVoice(raw)
const fx = scenes[2].fx
// Every VCED parameter should resolve to the correct knob and page.
for (let i = 0; i < 145; i++) {
  const hit = locateChange({ voice: [i], fx: [] })
  if (i === 134) {
    assert.equal(hit.id, 'algorithm')
    continue
  }
  const d = parameterPages(hit.mode, voice, fx, hit.op)[hit.page].controls[+hit.id[1] - 1]
  const old = d.get()
  d.set(old === d.min ? old + 1 : old - 1)
  assert.notEqual(encodeVoice(voice)[i], raw[i])
  d.set(old)
}
for (let i = 0; i < 24; i++) {
  const hit = locateChange({ voice: [], fx: [i] })
  const d = parameterPages(hit.mode, voice, fx, hit.op)[hit.page].controls[+hit.id[1] - 1]
  assert(d.help.includes('CC ' + (70 + i)))
}
const state = {
  fx: Array(54).fill(0),
  voice: raw,
  settings: Object.assign(Array(176).fill(0), { 5: 1, 6: 1 }),
}
const hw = {
  ready: true,
  effectCh: 1,
  async read(k) {
    return [...state[k]]
  },
}
const link = new PanelLink(
  hw,
  () => {},
  (e) => {
    throw e
  },
)
await link.read()
assert(!locateChange((await link.observe()).delta))
state.voice[134] = 8
assert.deepEqual((await link.observe()).delta.voice, [134])
state.fx[0] = 32
assert.deepEqual((await link.observe()).delta.fx, [2])
state.settings[2] = 6
assert((await link.observe()).delta.slotChanged)
assert.equal(link.slot, 6)
state.voice[134] = 11
const reading = link.observe()
await Promise.resolve()
link.queue(scenes[2])
assert.equal(await reading, undefined)
assert.equal(link.current.voice[134], 8)
assert.equal(await link.observe(), undefined)
await link.drain()
assert.equal((await link.observe()).voice.algorithm, 12)
state.settings[5] = 3
await assert.rejects(link.observe(), /Selection changed/)
await link.restore()
assert.equal(link.live, false)
console.log(
  'Panel input passed 16 channels, sustain, octave folding, dial mapping, stale read cancellation and read-only monitoring.',
)
