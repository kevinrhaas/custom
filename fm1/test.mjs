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

const cast = new Subjects()
const frame = (positions) =>
  cast.observe(
    positions.map((x) => ({
      categories: [{ categoryName: 'person' }],
      boundingBox: { originX: x, originY: 80, width: 105, height: 260 },
    })),
    640,
    480,
    0.45,
  )
for (let i = 0; i < 8; i++) frame([15, 380])
const firstThemes = cast.snapshot().map((o) => [o.id, ...o.cell])
assert.notDeepEqual(firstThemes[0].slice(1), firstThemes[1].slice(1))
for (let i = 0; i < 12; i++) frame([15])
assert.equal(cast.targets().length, 1)
for (let i = 0; i < 8; i++) frame([15, 499])
assert.deepEqual(
  cast.snapshot().map((o) => [o.id, ...o.cell]),
  firstThemes,
)
assert.equal(cast.snapshot()[1].visits, 2)
assert.equal(cast.history.length, 3)
for (const bars of [8, 16, 32])
  for (const style of [0, 1, 2, 3]) {
    const s = compose(cast, style, 7, bars, 70, 'Development')
    const { form, rows } = s.camera
    assert.deepEqual(
      [...new Set(form.map((f) => f.movement))],
      ['Exposition', 'Development', 'Contrast', 'Return'],
    )
    assert.equal(form[0].theme, form[bars * 0.75].theme)
    assert.ok(form.some((f) => f.reply && f.reply !== f.theme))
    assert.ok(form.some((f) => f.subjects.length === 1))
    assert.equal(new Set(rows.flat().map((e) => e.track)).size, 8)
    const bytes = Buffer.from(midi(s, 2, 1, s.duration))
    for (const m of new Set(form.map((f) => f.movement))) assert.ok(bytes.includes(m))
    for (const row of rows) {
      assert.ok(row.some((e) => e.track === 1))
      assert.ok(row.some((e) => e.track === 4))
      assert.ok(row.every((e) => e.note >= 32 && e.note <= 90 && e.at + e.beats <= 4))
    }
    assert.equal(rows.at(-1).find((e) => e.track === 4).note % 12, 7)
  }
const { arranger } = await import('../site/fm1/camera.mjs')
const live = arranger(cast, 3, 4, 16, 78, 'Memory')
for (let i = 0; i < 16; i++) live.bar(i, i >= 4 && i < 10 ? [] : cast.snapshot())
assert.ok(live.scene.camera.form[6].memory)
assert.ok(live.scene.camera.rows.every((r) => r.length >= 6))
console.log(
  'Camera identity, phrase memory, ensemble, four-section form, cadence and MIDI markers passed.',
)

import { chapter } from './score.mjs'
import { programFor } from '../site/fm1/hardware.mjs'
const chapters = data('score')
const chamberScenes = scenes.filter((s) => s.chamber)
assert.equal(chamberScenes.length, 8)
for (const s of chamberScenes) {
  assert.deepEqual(
    [8, 12, 16, 20].map((i) => s.fx[i]),
    [0, 0, 0, 0],
  )
  assert.equal(programFor(s, 0, 3), -1)
  assert.equal(programFor(s, 1, 3), -2)
  assert.ok(s.tracks.every((t) => [-1, 65, 66, 69, 70, 74, 78, 82].includes(t.program)))
  assert.ok(!s.tracks.some((t) => /keys|bass|pulse|drone/i.test(t.role)))
}
const parts = chapters.map(chapter)
assert.equal(parts.length, 108)
assert.equal(new Set(parts.map((p) => JSON.stringify([p.bpm, p.notes]))).size, 108)
for (const [i, p] of parts.entries()) {
  assert.ok(p.source >= 23 && p.source <= 29)
  assert.equal(chapters[i].source, p.source)
  assert.equal(chapters[i].arrangement, 'Chamber')
  assert.equal(chapters[i].bpm, p.bpm)
  assert.ok(Math.abs(chapters[i].seconds - ((p.beats * 60) / p.bpm + (p.loop ? 0 : 2))) < 0.01)
  assert.ok(p.notes.every((e) => e.note >= 45 && e.note <= 88 && e.ch < 2))
  assert.ok(p.notes.filter((e) => e.track === 1).every((e) => e.off - e.at > 1.9))
}
console.log('All 108 historical scores use the chamber parts and match cue timing.')

import { coloredSave, styles } from '../site/fm1/melody.mjs'
// Recognition is approximate. The same box must survive a change of guess.
const guesses = new Subjects()
for (const categoryName of ['donut', 'donut', 'clock', 'bowl', 'frisbee']) {
  guesses.observe(
    [
      {
        categories: [{ categoryName }],
        boundingBox: { originX: 170, originY: 50, width: 130, height: 124 },
      },
    ],
    640,
    480,
    0.5,
  )
}
assert.equal(guesses.items.length, 1)
const old = coloredSave({
  camera: {
    labels: ['donut 1', 'bowl 2'],
    themes: [{ label: 'donut 1' }],
    form: [{ theme: 'donut 1', reply: 'bowl 2', subjects: ['bowl 2'] }],
  },
})
assert.ok(!/donut|bowl/.test(JSON.stringify(old)))
assert.equal(old.camera.form[0].reply, old.camera.labels[1])
const castA = cast.snapshot()
const castB = guesses.snapshot().map((o) => ({ ...o, id: 3 }))
let gridBars = 0
for (const bars of [8, 16, 32])
  for (let style = 0; style < 4; style++)
    for (let key = 0; key < 12; key++) {
      const { scene, bar } = arranger(cast, style, key, bars, 84, 'Counterpoint')
      const held = new Map()
      let lastNote
      for (let i = 0; i < bars; i++) {
        const current = i === 0 ? castA.slice(0, 1) : i < 5 ? [...castA, ...castB] : i < 9 ? [] : castB
        bar(i, current)
        const f = scene.camera.form[i]
        if (i % 2 === 1) {
          const prior = scene.camera.form[i - 1]
          assert.equal(f.theme, prior.theme)
          assert.equal(f.reply, prior.reply)
        }
        const events = allocate(scene, i, 3, held)
        const rhythm = events.filter((e) => e.track === 0).map((e) => e.at - i * 4)
        assert.deepEqual(rhythm, i === bars - 1 ? [0] : [0, 1, 2, 3])
        const line = events.filter((e) => e.track === 4)
        const spec = styles[style]
        const pattern = line.map((e) => e.at - i * 4)
        if (i === bars - 1) assert.deepEqual(pattern, [0])
        else if (i % 2) assert.deepEqual(pattern, spec.answer)
        else if (line.length === 5)
          assert.deepEqual(
            pattern,
            scene.camera.rows[0].filter((e) => e.track === 4).map((e) => e.at),
          )
        else assert.deepEqual(pattern, spec.call)
        for (const e of line) {
          if (lastNote !== undefined) assert.ok(Math.abs(e.note - lastNote) <= 7)
          lastNote = e.note
        }
        assert.ok(events.every((e) => Number.isInteger(2 * e.at) && e.off > e.at))
        gridBars++
      }
      assert.ok(!/person|clock|donut|frisbee|bowl|boundingBox/.test(JSON.stringify(scene.camera)))
      assert.equal(lastNote % 12, key)
      assert.equal(scene.bpm, 84)
      assert.equal(scene.duration, (240 * bars) / 84)
      const tune = (k) =>
        scene.camera.rows[k].filter((e) => e.track === 4).map((e) => [e.at, e.note, e.beats])
      for (const i of [0, 1]) {
        assert.deepEqual(tune(i), tune(i + 2))
        if (bars >= 16) assert.deepEqual(tune(i), tune(bars * 0.75 + i))
      }
    }
console.log(gridBars, 'camera bars passed grid, phrasing, pitch, color and privacy checks.')
