// Run with node fm1/test-loops.mjs. The worker and MIDI sink use a deterministic clock.
import assert from 'node:assert/strict'
import { Player } from '../site/fm1/player.mjs'
import { scenes, allocate } from '../site/fm1/engine.mjs'
import { board } from '../site/fm1/clips.mjs'

let now = 0
globalThis.Worker = class {
  postMessage() {}
}
Object.defineProperty(globalThis, 'performance', { value: { now: () => now } })
const note = (note, at, beats) => ({ note, at, beats, vel: 80 })
for (const span of [3, 4]) {
  const s = structuredClone(scenes[22])
  Object.assign(s, { span, bpm: 120, density: 50, complexity: 50, variation: 50 })
  const clip = (...notes) => ({ notes, key: s.key, mode: s.mode })
  const row = [clip(note(60, 0, 6), note(61, 4, 1)), clip(note(62, 0, 7), note(63, 4, 1))]
  board(
    s,
    s.tracks.map((_, i) => (i === 4 ? row : [null, null])),
  )
  const midi = []
  const p = new Player({
    ready: true,
    port: { clear() {} },
    setup: async () => {},
    send: (msg, at = now) => midi.push({ msg, at }),
  })
  p.onend = () => assert.fail('Bar playback must not stop at the arrangement end.')
  p.onerror = (e) => {
    throw e
  }
  p.setRange({ start: 1, end: 3 })
  await p.start(s, 2, false)
  const t0 = p.last,
    period = 1000 * span
  assert.equal(p.position, span)
  const advance = (to) => {
    for (; now < to; now += 10) p.tick()
  }
  advance(t0 + 4 * period + 100)
  const on = midi.filter(({ msg }) => msg[0] === 148)
  assert.deepEqual(
    on.map(({ msg }) => msg[1]),
    [61, 60, 62, 61, 60, 62, 61, 60, 62, 61, 60, 62, 61, 60],
  )
  // The first note carries into bar 2. Bar 3's last note cannot ring into the repeat.
  for (let i = 0; i < 4; i++) {
    const start = t0 + i * period
    assert(Math.abs(on[i * 3].at - start) < 0.1)
    const clipped = midi.filter(
      ({ msg, at }) => msg[0] === 132 && msg[1] === 62 && Math.abs(at - start - period) < 0.1,
    )
    assert.equal(clipped.length, 1)
  }
  assert(p.beat > 4 * span && p.position >= span && p.position < 2 * span)
  p.halt(true)
  const paused = p.position
  await p.start(s, 2, false)
  assert.equal(p.position, paused)
  p.seek(2 * span)
  assert.deepEqual(
    p.queue.map((e) => e.note),
    [62],
  )
  p.setRange({ start: 2, end: 3 })
  s.arr[4][1].notes[0].note = 67
  advance(now + 3 * period)
  assert(midi.some(({ msg }) => msg[0] === 148 && msg[1] === 67))
  assert(p.position >= 2 * span && p.position < 3 * span)
  p.setRange(null)
  assert(p.beat >= 2 * span && p.beat < 3 * span)
  p.halt(false)
  assert.equal(p.beat, 0)
  assert.deepEqual(
    allocate(s, 0, 2, new Map()).map((e) => e.note),
    [60],
  )
  assert.deepEqual(
    allocate(s, 3, 2, new Map()).map((e) => e.note),
    [63],
  )
  console.log(span + '/4 passed timing, held notes, release, pause, edits, seek and exit')
}
