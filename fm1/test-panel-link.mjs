import assert from 'node:assert/strict'
import { PanelLink } from '../site/fm1/panel-link.mjs'
import { Hardware, controls, delay } from '../site/fm1/hardware.mjs?v=orange1'
import { scenes, sysex } from '../site/fm1/engine.mjs?v=orange1'

// A transport fixture for deterministic error paths. Any outbound frame other
// than a single VCED edit, a voice-1 program change or an FX CC fails the test.
class TestPort extends Hardware {
  ready = true
  effectCh = 1
  settings = Object.assign(Array(176).fill(0), { 5: 1, 6: 1 })
  voice = [...sysex(scenes[0].voice).slice(6, 161), 63]
  effectsData = Array(54).fill(0)
  sent = []
  async read(field) {
    return [...{ voice: this.voice, fx: this.effectsData, settings: this.settings }[field]]
  }
  send(bytes) {
    this.sent.push(bytes)
    if (bytes[0] === 192) {
      this.settings[2] = bytes[1]
      this.voice = [...sysex(scenes[bytes[1]].voice).slice(6, 161), 63]
    } else if (bytes[0] === 177) {
      const i = bytes[1] - 70
      assert(i >= 0 && i < 24)
      const index = controls(Array.from({ length: 54 }, (_, j) => j))[i]
      this.effectsData[index] = bytes[2]
    } else {
      assert.deepEqual(bytes.slice(0, 6), [240, 67, 0, 0, 1, 27])
      assert.equal(bytes.length, 163)
      this.voice = [...bytes.slice(6, 161), 63]
    }
  }
}
const hw = new TestPort()
const failures = []
const link = new PanelLink(
  hw,
  () => {},
  (e) => failures.push(e.message),
)
// An unsaved edit must survive even a switch back from a different program.
hw.voice[16]--
const initial = [...hw.voice]
await link.read()
assert.equal(hw.sent.length, 0)
hw.settings[5] = 2
await assert.rejects(link.write(scenes[1]), /Selection changed/)
await assert.rejects(hw.patch(scenes[1].voice, 0), /selection changed/)
assert.equal(hw.sent.length, 0)
hw.settings[5] = 1
link.queue(scenes[3])
link.queue(scenes[2])
await delay(200)
await link.tail
assert.deepEqual(failures, [])
assert.equal(hw.sent.filter((m) => m[0] === 240).length, 1)
assert.deepEqual(controls(hw.effectsData), scenes[2].fx)
await link.select(1)
await link.write(scenes[4])
link.queue(scenes[7])
await link.restore()
assert.deepEqual(hw.voice, initial)
assert.equal(hw.settings[2], 0)
assert.equal(hw.changed.size, 0)
assert.equal(hw.programs.size, 0)
assert(!controls(hw.effectsData).some(Boolean))
assert(!link.live)
assert(!hw.sent.some((m) => String(m) === String(sysex(scenes[7].voice))))
hw.voice[155] = 0
await assert.rejects(link.read(), /six operators/)
console.log(
  'Panel link passed selection guards, coalesced writes, canceled edits and multi-slot restoration.',
)
