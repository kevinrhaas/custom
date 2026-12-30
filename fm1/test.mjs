import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { scenes, allocate, sysex, routes } from '../site/fm1/engine.mjs'
import { midi } from '../site/fm1/files.mjs'
import { sketch } from '../site/fm1/patterns.mjs'

const root = fileURLToPath(new URL('../site/fm1/', import.meta.url))
assert.equal(scenes.length, 29)
const peaks = JSON.parse(readFileSync(root + 'peaks.json'))
assert.equal(peaks.length, scenes.length)
const patches = new Set()
let notes = 0,
  peak = 0
for (const s of scenes) {
  const mp3 = root + 'previews/' + String(s.id + 1).padStart(2, '0') + '.mp3'
  assert.ok(existsSync(mp3))
  assert.equal(peaks[s.id].length, 240)
  const voice = sysex(s.voice)
  assert.equal(voice.length, 163)
  assert.equal(voice.slice(6, -1).reduce((a, b) => a + b, 0) % 128, 0)
  if (s.id < 20) patches.add(voice.slice(6, 151).join(','))
  assert.equal(s.fx.length, 24)
  assert.ok(sketch(s).includes('Voice 8'))
  assert.equal(s.tracks.length, 8)
  for (let r = 0; r < routes.length; r++) {
    const held = new Map(),
      tracks = new Set()
    const mid = midi(s, r, 1, s.duration || 60)
    assert.equal(Buffer.from(mid.slice(0, 4)).toString(), 'MThd')
    assert.equal(mid[11], 9)
    for (let k = 0; k * s.span < s.bpm * 240; k++) {
      for (const e of allocate(s, k, r, held)) {
        assert.ok(e.note >= 27 && e.note < 128 && e.vel > 0 && e.vel < 128)
        assert.equal(e.ch, routes[r][e.track])
        assert.ok(e.off > e.at)
        notes++
        tracks.add(e.track)
      }
      peak = Math.max(peak, held.size)
      assert.ok(held.size <= 18)
    }
    if (r === 2) assert.equal(tracks.size, 8)
  }
}
assert.equal(patches.size, 20)
console.log(
  'Verified 29 arrangements for 4 scheduled hours in each routing mode.',
  notes,
  'notes with up to',
  peak,
  'reserved voices.',
)
const data = (name) => JSON.parse(readFileSync(root + 'chicago/' + name + '.json'))
const routes4d = data('routes')
const ids = new Set(data('score').map((r) => r.id))
assert.equal(routes4d.jaunts.length, 301)
assert.equal(routes4d.treks.length, 19)
for (const route of [...routes4d.jaunts, ...routes4d.treks]) {
  for (const id of [
    route.opening,
    route.bed,
    route.closing,
    ...(route.stops || []).map((row) => row[1]),
  ])
    assert.ok(ids.has(id), id)
}
for (const key of ids) assert.ok(existsSync(root + 'chicago/music/' + key + '.mp3'))
for (const f of data('effects')) assert.ok(existsSync(root + 'chicago/fx/' + f.id + '.mp3'))
console.log('Chicago 4D assignments and media passed.')
const { Subjects, compose } = await import('../site/fm1/camera.mjs')
const group = new Subjects()
for (let i = 0; i < 14; i++)
  group.observe(
    ['person', 'person', 'cup'].map((categoryName, j) => ({
      categories: [{ categoryName }],
      boundingBox: { originX: 38 + j * 155 + i, originY: 55 + j * 65, width: 99, height: 134 },
    })),
    640,
    480,
    0.63,
  )
for (let style = 0; style < 4; style++) {
  const cam = compose(group, style, 2, 16, 78, 'Camera test')
  assert.equal(cam.camera.labels.length, 3)
  assert.equal(cam.camera.rows.length, 16)
  assert.ok(!JSON.stringify(cam).includes('originX'))
  assert.ok(midi(cam, 2, 1, cam.duration).length > 400)
}
