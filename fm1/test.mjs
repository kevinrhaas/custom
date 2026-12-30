import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { scenes, allocate, sysex, routes, chicagoYears } from '../site/fm1/engine.mjs'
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
assert.equal(routes4d.treks.flatMap((x) => x.stops).length, 82)
assert.equal(new Set(routes4d.treks.map((x) => x.id)).size, 19)
assert.equal(data('score').filter((x) => x.id.startsWith('lake-')).length, 39)
const moods = new Set(data('score').map((r) => r.mood))
assert.equal(moods.size, 16)
for (const s of scenes.filter((x) => x.era)) {
  const local = data('score').filter((r) => r.year === s.era)
  assert.deepEqual(new Set(local.map((r) => r.mood)), moods)
}
for (const route of routes4d.treks) {
  const goals = route.stops.map(([, , , goal]) => goal)
  assert.equal(new Set(goals).size, route.stops.length, route.id)
  assert(route.stops.length >= (route.id === 'a-nickel-for-the-train' ? 2 : 3))
  assert(new Set(route.stops.map((z) => z[1])).size >= Math.min(3, goals.length))
  assert(
    route.stops.every(
      ([title, , seconds, goal]) => title && seconds > 0 && typeof goal === 'string' && goal.length,
    ),
  )
}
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
assert.equal(parts.length, 147)
assert.equal(new Set(parts.map((p) => JSON.stringify([p.bpm, p.notes]))).size, 147)
for (const [i, p] of parts.entries()) {
  assert.ok(p.source >= 23 && p.source <= 29)
  assert.equal(chapters[i].source, p.source)
  assert.equal(chapters[i].arrangement, 'Chamber')
  assert.equal(chapters[i].bpm, p.bpm)
  assert.ok(Math.abs(chapters[i].seconds - ((p.beats * 60) / p.bpm + (p.loop ? 0 : 2))) < 0.01)
  assert.ok(p.notes.every((e) => e.note >= 45 && e.note <= 88 && e.ch < 2))
  assert.ok(p.notes.filter((e) => e.track === 1).every((e) => e.off - e.at > 1.9))
}
console.log('All 147 historical scores use the chamber parts and match cue timing.')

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

import {
  board,
  fresh,
  rowsFrom,
  notes as revoice,
  hooks,
  makeClip,
  generate,
} from '../site/fm1/clips.mjs'
import { phrase } from '../site/fm1/engine.mjs'
const cueNotes = data('parts')
for (const p of parts) {
  const [beats, events, mode] = cueNotes[p.id]
  const s = structuredClone(scenes[p.source - 1])
  assert.equal(mode, p.mode)
  s.mode = mode
  s.bpm = p.bpm
  s.density = s.complexity = s.variation = 50
  board(s, rowsFrom(s, beats, events))
  assert.equal(s.bars * s.span, p.beats)
  const norm = (a) => a.sort(([i, t, n], [j, u, m]) => i - j || n - m || t - u)
  const created = Array.from({ length: s.bars }, (_, k) =>
    phrase(s, k).map((e) => [e.track, k * s.span + e.at, e.note]),
  ).flat()
  // The web library stores onset times to four decimal places in beats.
  const expected = norm(p.notes.map((e) => [e.track, e.at, e.note]))
  assert.equal(created.length, expected.length, p.id)
  norm(created).forEach(([track, t, n], i) => {
    const [lane, at, pitch] = expected[i]
    assert.ok(track === lane && pitch === n && Math.abs(t - at) <= 0.00005001, p.id + ' note ' + i)
  })
}
for (let i = 0; i < 10; i++) {
  for (const n of i === 1 ? [36, 48] : i === 9 ? [57, 69, 81] : [48, 60, 72]) {
    assert.ok(existsSync(root + 'samples/' + i + '-' + n + '.mp3'))
  }
}
for (let seed = 0; seed < 40; seed++) {
  const s = fresh(scenes[2], false, seed, 8, seed % 4)
  assert.equal(s.bars, 16)
  const copy = JSON.parse(JSON.stringify(s))
  const transpose = seed % 10
  copy.key += transpose
  for (let k = 0; k < 16; k++) {
    const bar = phrase(s, k)
    assert(
      bar.length &&
        bar.every((e) => e.at >= 0 && e.at < 4 && e.note >= 12 && e.note <= 112 && e.beats > 0),
    )
    assert.deepEqual(
      phrase(copy, k).map((e) => e.note),
      bar.map((e) => e.note + transpose),
    )
    assert.deepEqual(phrase(s, k + 16), bar)
  }
  assert.ok(midi(s, 2, 1, s.duration).length > 600)
  for (const h of [...hooks, generate(seed % 5)]) {
    const clip = makeClip(s, h)
    assert.deepEqual(revoice(s, clip), clip.notes)
    assert.ok(clip.notes.every((e) => e.at >= 0 && e.at + e.beats <= 8))
  }
}
console.log(
  'Editable arrangements, generated hooks, transposition, samples and all 147 Chicago note grids passed.',
)

import { phoneSong } from '../site/fm1/phone.mjs'
const phonePerformance = {
  date: 804000000,
  style: 'Weightless',
  bpm: 93,
  key: 5,
  bars: Array.from({ length: 5 }, (_, i) => ({
    section: 'Exposition',
    theme: 'Gold',
    hook: true,
    answer: i % 2 ? 'Coral' : null,
    notes: [{ at: 0.5, length: 1.6, track: 4, velocity: 87, pitch: 65 + i }],
  })),
}
const linked = phoneSong(phonePerformance)
assert.deepEqual(linked.camera.labels, ['Gold', 'Coral'])
assert.equal(linked.key, 5)
assert.equal(linked.bars, 5)
assert.equal(linked.savedAt, 1782307200000)
for (let i = 0; i < linked.bars; i++)
  assert.deepEqual(phrase(linked, i), [{ at: 0.5, beats: 1.6, track: 4, vel: 87, note: 65 + i }])
assert.ok(midi(linked, 2, 1, linked.duration).length > 250)
assert.throws(() => phoneSong({ ...phonePerformance, style: 'other' }))
assert.throws(() => phoneSong({ ...phonePerformance, bars: [{ notes: [{ pitch: 200 }] }] }))
console.log('Phone import, partial takes, color themes, pitch, velocity, timing and MIDI passed.')

// Exercise the exact JSON passed between the editor and the Chicago walk.
// Neither the signed-in library nor a running browser is needed.
import { compile, tripKey } from '../site/fm1/map-plan.mjs'
import { selectScene } from '../site/fm1/studio-score.js'

const catalog = {
  score: chapters,
  byId: Object.fromEntries(chapters.map((c) => [c.id, c])),
  routes: routes4d,
}
const sections = chicagoYears.map((year, era) => ({
  era,
  title: 'Private chapter ' + year,
  cues: Array.from(moods, (role) => ({
    key: 'Private slot ' + role,
    id: chapters.find((c) => c.year === year && c.mood === role).id,
    role,
  })),
}))
const release = compile({ sections }, catalog)
assert.deepEqual(release.issues, [])
const plan = JSON.parse(JSON.stringify(release.plan))
assert.equal(plan.v, 1)
assert.equal(Object.keys(plan.maps).length, 7)
assert.deepEqual(plan.songs, {})
assert.equal(selectScene(plan, { year: 'unknown' }), null)
const fxIds = new Set(data('effects').map((f) => f.id))
const mapRoutes = Object.values(plan.maps).flatMap((m) => Object.values(m.routes))
assert.equal(mapRoutes.length, 320)
for (const map of [...Object.values(plan.maps), ...mapRoutes]) {
  for (const [id] of Object.values(map.fx).flat()) assert(fxIds.has(id), id)
}
for (const kind of ['jaunt', 'trek']) {
  for (const r of routes4d[kind + 's']) {
    const pick = (state) => selectScene(plan, { year: r.year, [kind]: { id: r.id, ...state } })
    assert.equal(pick({ phase: 'opening' }).cue, r.opening, r.id)
    assert.equal(pick({ phase: 'closing' }).cue, r.closing, r.id)
    assert.equal(pick({ stop: 'unknown' }).cue, r.bed, r.id)
    for (const [index, [name, id, , goal]] of r.stops.entries()) {
      const point = goal || name
      const scene = pick(goal ? { goal: { id: goal } } : { stop: name })
      assert.equal(scene.point, r.id + '/' + point)
      assert.equal(scene.cue, id, scene.point)
      // Two goals can share a display name, including a return visit to the same gate.
      if (kind === 'trek') assert.equal(pick({ index }).point, scene.point)
    }
  }
}
for (const [place, inputs] of [
  ['idle', {}],
  ['walk', { moving: true }],
  ['crowd', { crowd: 6, night: true }],
  ['river', { water: 'river', distance: 37, crowd: 8 }],
  ['lake', { water: 'lake', distance: 2 }],
  ['night', { night: true, water: 'lake', distance: 38 }],
  ['rain', { rain: 0.5, water: 'lake', distance: 2 }],
  ['fire', { roam: { kind: 'fire' }, rain: 0.6 }],
  ['ruins', { roam: { kind: 'ruins' } }],
  ['inside', { room: true, rain: 0.6 }],
]) {
  const selected = selectScene(plan, { year: '1871', ...inputs })
  assert.equal(selected.place, place)
  assert.equal(selected.cue, plan.maps['1871'].zones[place])
  assert(ids.has(selected.cue))
}

// A phone take appears twice in this section, but is released only once.
// Private labels are needed for the editor's preview and must stay out of the wire format.
const personal = {
  id: 'song-Private123',
  title: 'Private title',
  seconds: linked.duration,
  song: { ...linked, syncId: 'Private document', songId: 'Private ID', name: 'Private title' },
}
catalog.byId[personal.id] = personal
catalog.byId['song-PrivateDraft'] = { ...personal, id: 'song-PrivateDraft', seconds: 181 }
const jaunt = routes4d.jaunts.find((r) => r.id === 'battle-of-fort-dearborn')
const custom = {
  ...sections.find((s) => chicagoYears[s.era] === jaunt.year),
  mix: { volume: 0.48, rate: 1.1, layers: [['wind', 0.1, true]] },
  guide: { river: { cue: 'Private music', fx: 'wind', level: 0.3 } },
}
const atRiver = tripKey(jaunt.id, 'river-mouth')
custom.cues = [
  ...custom.cues,
  { key: 'Private music', id: personal.id },
  { key: 'Private stop', trip: atRiver, id: personal.id, effect: 'lake' },
  { key: 'Private linear', id: 'song-PrivateDraft' },
]
const report = compile(
  { name: 'Private project', sections: [custom, { title: 'Private draft', cues: [] }] },
  catalog,
)
assert.deepEqual(report.issues, [])
assert.deepEqual(report.omitted, ['Private draft'])
assert(report.unbound.some((c) => c.key === 'Private linear'))
assert.doesNotMatch(JSON.stringify(report.plan), /Private|Gold|Coral|syncId|songId|camera|1782307200000/)
const [alias] = Object.keys(report.plan.songs)
assert.match(alias, /^piece-\d+$/)
assert.equal(Object.keys(report.plan.songs).length, 1)
assert.equal(report.labels.get(alias), personal.title)
const compact = report.plan.songs[alias]
assert.deepEqual(Object.keys(compact).sort(), ['duration', 'events', 'parts'])
assert.equal(compact.parts.length, 8)
assert(compact.parts.every((part) => part.length === 2 && part.every(Number.isFinite)))
const ms = (beat) => Math.round((beat * 60000) / linked.bpm)
assert.deepEqual(
  compact.events,
  phonePerformance.bars.map((_, i) => [ms(i * 4 + 0.5), ms(i * 4 + 2.1), 65 + i, 4, 87]),
)
const walk = { year: jaunt.year, water: 'river', distance: 2 }
assert.equal(selectScene(report.plan, walk).cue, alias)
const bound = selectScene(report.plan, { ...walk, jaunt: { id: jaunt.id, stop: 'river-mouth' } })
assert.equal(bound.cue, alias)
assert.equal(bound.gain, 0.48)
assert.equal(bound.rate, 1.1)
assert.deepEqual(bound.fx, [
  { id: 'wind', level: 0.3, loop: true },
  { id: 'lake', level: 0.22, loop: false },
])
assert.equal(
  selectScene(report.plan, {
    ...walk,
    jaunt: { id: 'new-edition', version_of: jaunt.id, phase: 'outcome' },
  }).cue,
  jaunt.closing,
)
assert.equal(selectScene(report.plan, { year: '1933' }), null)
for (const invalid of [
  [custom, custom],
  [{ title: 'Unlinked' }],
  [{ ...custom, cues: [] }],
  [{ ...custom, cues: [{ id: 'missing', key: 'gone' }] }],
  [{ ...custom, mix: { layers: Array(7).fill(['wind', 1, true]) } }],
])
  assert(compile({ sections: invalid }, catalog).issues.length > 0)
// A long take is allowed on the timeline until a map actually references it.
const longTake = { ...custom, guide: { river: { cue: 'Private linear' } } }
assert(compile({ sections: [longTake] }, catalog).issues.length > 0)
console.log(
  'Map release passed for seven maps, every jaunt and trek stop, scene overrides and private take redaction.',
)

import { compareReleases } from '../site/fm1/map-plan.mjs'
assert(compareReleases(null, plan).every((m) => m.status === 'new'))
const alternate = structuredClone(plan)
delete alternate.maps['1871']
const firstRoute = Object.keys(alternate.maps['1835'].routes)[0]
const stops = alternate.maps['1835'].routes[firstRoute].stops
const firstStop = Object.keys(stops)[0]
stops[firstStop] = 'new-tune'
const delta = compareReleases(plan, alternate)
assert.equal(delta.filter((m) => m.status === 'same').length, 5)
assert.equal(delta.find((m) => m.year === '1871').status, 'original')
assert.deepEqual(delta.find((m) => m.year === '1835').changes, [{ route: firstRoute, point: firstStop }])
const piece = (id, note) => ({
  songs: { [id]: { events: [[0, 400, note, 1, 70]] } },
  maps: { 1835: { zones: { river: id } } },
})
assert.equal(compareReleases(piece('piece-1', 63), piece('piece-2', 63))[0].status, 'same')
assert.deepEqual(compareReleases(piece('piece-1', 63), piece('piece-1', 65))[0].changes, [
  { zone: 'river' },
])
console.log('Release review identifies changed maps, stops and personal notes')
