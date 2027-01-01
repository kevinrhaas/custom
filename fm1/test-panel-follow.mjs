import assert from 'node:assert/strict'
import { allocate, scenes } from '../site/fm1/engine.mjs'
import { board, fresh } from '../site/fm1/clips.mjs'
import { Player } from '../site/fm1/player.mjs'
import { createFollower } from '../site/fm1/panel-follow.mjs'

// Event counts from the original USB performance logs and chamber mix scores.
// Only these counts live in the test. The music comes from the Studio engine.
const counts = [
  46, 105, 117, 64, 148, 58, 113, 76, 35, 86, 97, 45, 171, 33, 79, 37, 139, 72, 91, 39, 199, 372, 58, 86,
  78, 85, 106, 80, 107,
]
assert.equal(scenes.length, counts.length)
let checked = 0
for (const s of scenes) {
  const follower = createFollower(s, { recording: true })
  const duration = s.id < 20 ? 60 : s.id === 20 ? 78 : s.id === 21 ? 64 : 36
  assert.equal(follower.duration, duration)
  const held = new Map(),
    keys = []
  const route = s.id === 21 || s.id < 20 ? 1 : 3
  const last = s.id < 20 ? 54.8 : s.id === 21 ? 62 : duration
  const cap = s.id < 20 ? 56.6 : s.id === 21 ? 63 : duration
  for (let bar = 0; bar * s.span < (duration * s.bpm) / 60; bar++) {
    if (s.era && bar >= s.roots.length) break
    for (const e of allocate(s, bar, route, held)) {
      const on = (e.at * 60) / s.bpm,
        off = Math.min(cap, (e.off * 60) / s.bpm)
      if (on <= last && off > on) keys.push({ pitch: e.note, on, off })
    }
  }
  assert.equal(keys.length, counts[s.id])
  // Deliberately jump backwards and forwards across every note boundary.
  for (const e of keys.reverse()) {
    for (const t of [e.off, e.on, (e.on + e.off) / 2]) {
      const active = keys.filter((n) => t >= n.on && t < n.off).map((n) => n.pitch)
      assert.deepEqual(
        follower.at(t),
        [...new Set(active)].sort((a, b) => a - b),
      )
      checked++
    }
  }
  for (const t of [-1, cap, duration, duration + 10, NaN, Infinity]) assert.deepEqual(follower.at(t), [])
}

const s = structuredClone(scenes[2])
Object.assign(s, { bpm: 120, density: 50, complexity: 50, variation: 50, route: 0 })
const arr = Array.from({ length: 8 }, () => [null])
const note = (pitch, at, beats) => ({ note: pitch, at, beats, vel: 80 })
const clip = (...notes) => ({ notes, key: s.key, mode: s.mode, type: 0, name: 'Test' })
arr[0][0] = clip(note(60, 0, 2))
arr[1][0] = clip(note(60, 1, 3), note(52, 1, 1))
arr[2][0] = clip(note(67, 0, 8))
board(s, arr)
s.tracks[2].mute = true
const saved = createFollower(s, { recording: false })
assert.equal(saved.duration, 4)
assert.deepEqual(saved.at(0), [60])
assert.deepEqual(saved.at(0.5), [52, 60])
assert.deepEqual(saved.at(1), [60])
assert.deepEqual(saved.at(1.99), [60])
assert.deepEqual(saved.at(2), [])
saved.at(0.5).pop()
assert.deepEqual(saved.at(0.5), [52, 60])
s.tracks[1].solo = true
assert.deepEqual(createFollower(s).at(0), [])
s.tracks[1].vol = 0
assert.deepEqual(createFollower(s).at(1), [])

// Changed sample tempo must not alter the original recording timeline.
const edited = { ...scenes[20], bpm: 140 }
assert.equal(createFollower(edited).duration, 39)
assert.equal(createFollower(edited, { recording: true }).duration, 78)

const camera = structuredClone(scenes[0])
Object.assign(camera, {
  bpm: 60,
  key: 3,
  span: 4,
  bars: 1,
  duration: 4,
  camera: {
    key: 1,
    rows: [
      [
        { ...note(63, 1, 1), track: 1 },
        { ...note(57, 0, 1.5), track: 0 },
      ],
    ],
  },
})
const take = createFollower(camera)
assert.equal(take.duration, 4)
assert.deepEqual(take.at(0), [59])
assert.deepEqual(take.at(1), [59, 65])
assert.deepEqual(take.at(1.5), [65])
assert.deepEqual(take.at(2), [])
// Cross-check the real scheduler, which queues both attacks and releases
// 140 ms in advance. No MIDI ports, samples or physical devices are needed.
let now = 0,
  frames = 0
globalThis.Worker = class {
  postMessage() {}
}
Object.defineProperty(globalThis, 'performance', { value: { now: () => now } })
for (const song of [...scenes, fresh(scenes[2]), edited]) {
  const player = new Player({ ready: true, port: { clear() {} }, setup() {}, send() {} })
  const follower = createFollower(song, { recording: false })
  await player.start(song, 2, false)
  const start = player.last
  for (now = start; now < start + follower.duration * 1000; now += 17) {
    player.tick()
    const playing = [...player.active, ...player.tails]
      .filter((e) => e.at <= player.beat && player.beat < e.off)
      .map((e) => e.note)
    assert.deepEqual(
      follower.at((player.beat * 60) / song.bpm),
      [...new Set(playing)].sort((a, b) => a - b),
    )
    frames++
  }
  player.halt(false)
}
console.log(frames, 'saved-song playback frames matched the sample scheduler.')
console.log(
  'Library key follower passed',
  checked,
  'gate checks for all 29 recordings, scrubbing, overlapping voices, mute, solo, tempo and camera takes.',
)
