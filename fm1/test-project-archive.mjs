import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { backup, recover } from '../site/fm1/project-archive.mjs'
import { scenes } from '../site/fm1/engine.mjs'
import { fresh } from '../site/fm1/clips.mjs'
import { phoneSong } from '../site/fm1/phone.mjs'
import { Subjects, compose } from '../site/fm1/camera.mjs'

const data = (n) =>
  JSON.parse(readFileSync(new URL('../site/fm1/chicago/' + n + '.json', import.meta.url)))
const score = data('score'),
  fx = data('effects'),
  routes = data('routes'),
  examples = scenes.map((s) => ({ id: 'example-' + s.id, song: s }))
const own = fresh(scenes[2])
Object.assign(own, { syncId: 'secret-cloud', songId: 'secret-song', savedAt: 42 })
const phone = phoneSong({
  date: 700000000,
  style: 'Weightless',
  key: 5,
  bpm: 93,
  bars: [
    {
      section: 'Exposition',
      theme: 'Gold',
      notes: [{ at: 0.5, length: 1.6, track: 4, velocity: 87, pitch: 65 }],
    },
  ],
})
const group = new Subjects()
for (let i = 0; i < 8; i++)
  group.observe(
    [
      {
        categories: [{ categoryName: 'person' }],
        boundingBox: { originX: 10, originY: 10, width: 120, height: 130 },
      },
    ],
    600,
    480,
    0.48,
  )
const camera = compose(group, 0, 2, 16, 78, 'Room')
camera.camera.frames = ['secret-image']
const privateSongs = [own, phone, camera, ...scenes].map((song, i) => ({ id: 'song-secret-' + i, song }))
const catalog = {
  score,
  fx,
  routes,
  examples,
  byId: Object.fromEntries([...score, ...examples, ...privateSongs].map((d) => [d.id, d])),
}
const cue = (id, key) => ({ id, key, role: 'Music', seconds: 0 })
const project = {
  name: 'Lake',
  projectId: 'secret-project',
  sections: [
    {
      key: 'orig',
      year: '1835',
      era: 0,
      title: 'Opening',
      cues: [
        ...privateSongs.map((x, i) => cue(x.id, 'src' + i)),
        { ...cue(score[0].id, 'turn'), trip: routes.jaunts[0].id + '/opening', effect: 'none' },
        cue(examples[0].id, 'example'),
      ],
      mix: { volume: 0.7, rate: 1.1, layers: [['river', 0.3, true]] },
      guide: { night: null, river: { cue: 'src0', fx: 'wind', level: 0.4 } },
      routeFx: false,
    },
    { title: 'Ending', year: '', key: 'other', cues: [cue(privateSongs[0].id, 'again')] },
  ],
}
const json = backup(project, catalog)
assert(!json.includes('secret'))
assert.equal(project.sections[0].cues[0].id, 'song-secret-0')
const restore = () => recover(json, catalog, [own], [project])
const { project: copy, songs } = restore()
const [first, last] = copy.sections
assert.equal(songs.length, privateSongs.length)
assert.notEqual(copy.name, project.name)
assert.notEqual(songs[0].name, own.name)
assert.notEqual(copy.projectId, project.projectId)
assert.notEqual(copy.projectId, restore().project.projectId)
assert.notEqual(songs[0].songId, restore().songs[0].songId)
assert.equal(songs[0].syncId, undefined)
assert.deepEqual(songs[0].arr, own.arr)
assert.deepEqual(songs[1].camera, phone.camera)
assert.deepEqual(songs[2].camera.rows, camera.camera.rows)
assert.deepEqual(songs[2].camera.themes, camera.camera.themes)
assert.equal(first.cues[0].id, 'song-' + songs[0].songId)
assert.equal(last.cues[0].id, first.cues[0].id)
assert.equal(first.cues.at(-1).id, examples[0].id)
assert.equal(first.cues.at(-2).trip, project.sections[0].cues.at(-2).trip)
assert.equal(first.cues.at(-2).effect, 'none')
assert.deepEqual(first.mix, project.sections[0].mix)
assert.equal(first.routeFx, false)
assert.deepEqual(first.guide.river, { cue: first.cues[0].key, fx: 'wind', level: 0.4 })
assert.notEqual(first.cues[0].key, 'src0')
assert.throws(() => backup(project, { byId: {} }))
assert.throws(() => recover('{"sections":[]}', catalog, [], []))
for (const change of [
  (d) => d.version++,
  (d) => d.songs.pop(),
  (d) => d.songs.push(d.songs[0]),
  (d) => (d.songs[0].arr[0][0].notes[0].note = 128),
  (d) => (d.songs[0].voice.ops[0][0] = 255),
  (d) => (d.songs[0].tracks[0].role = 'invalid"role'),
  (d) => (d.songs[1].camera.rows[0][0].track = -1),
  (d) => (d.sections[0].guide.river.fx = 'malformed'),
  (d) => (d.sections[0].mix.volume = 2),
  (d) => (d.sections[0].cues[0].id = 'song-secret-1'),
  (d) => (d.sections[0].cues[0].trip = 'invalid'),
  (d) => (d.sections[0].cues[0].key = 'src1'),
]) {
  const payload = JSON.parse(json)
  change(payload)
  assert.throws(() => recover(JSON.stringify(payload), catalog, [], []))
}
console.log(
  'Project backups passed for personal compositions, camera scores, catalog references, map assignments and rejected imports.',
)
