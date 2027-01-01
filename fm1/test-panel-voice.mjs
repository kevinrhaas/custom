import assert from 'node:assert/strict'
import { backup, recover } from '../site/fm1/project-archive.mjs'
import { scenes, sysex } from '../site/fm1/engine.mjs'
import { decodeVoice, encodeVoice, parseVoices, parameterPages } from '../site/fm1/panel-voice.mjs'

const ascii = (s) => Array.from(s, (c) => c.charCodeAt(0))
const frame = (payload, bank = false) =>
  Uint8Array.from([
    0xf0,
    0x43,
    0x0f,
    ...(bank ? [9, 32, 0] : [0, 1, 27]),
    ...payload,
    -payload.reduce((a, b) => a + b, 0) & 127,
    0xf7,
  ])
// The original Studio design() payloads must survive without any new fields.
for (const { voice } of scenes) {
  const expected = [
    ...voice.ops.flat(),
    85,
    63,
    63,
    63,
    50,
    50,
    50,
    50,
    voice.algorithm - 1,
    voice.feedback,
    0,
    24,
    36,
    2,
    0,
    0,
    4,
    1,
    24,
    ...ascii(voice.name.slice(0, 10).padEnd(10)),
  ]
  assert.deepEqual(encodeVoice(voice), expected)
  assert.deepEqual(sysex(voice).slice(6, -2), expected)
  const roundtrip = parseVoices(sysex(voice))
  assert.equal(roundtrip.length, 1)
  assert.deepEqual(encodeVoice(roundtrip[0]), expected)
}

// Independent, fully populated 17-byte packed and 21-byte unpacked vectors.
// Every packed group has nonzero data at both ends so swapped fields fail.
const vmemOp = [19, 71, 90, 94, 88, 69, 23, 3, 28, 13, 9, 13, 109, 26, 78, 59, 91]
const vcedOp = [19, 71, 90, 94, 88, 69, 23, 3, 28, 13, 9, 1, 3, 5, 2, 6, 78, 1, 29, 91, 13]
const packed = [],
  voices = []
for (let i = 0; i < 32; i++) {
  const name = ascii(('TEST ' + i).padEnd(10))
  const pitch = [29, 42, 91, 39, 25, 52, 44, 41]
  const op = (v, j) => [j + 1, ...v.slice(1)]
  packed.push(
    ...Array.from({ length: 6 }, (_, j) => op(vmemOp, j)).flat(),
    ...pitch,
    i,
    14,
    49,
    27,
    51,
    11,
    107,
    43,
    ...name,
  )
  voices.push([
    ...Array.from({ length: 6 }, (_, j) => op(vcedOp, j)).flat(),
    ...pitch,
    i,
    6,
    1,
    49,
    27,
    51,
    11,
    1,
    5,
    6,
    43,
    ...name,
  ])
}
const dump = frame(packed, true)
const result = parseVoices(dump.buffer)
assert.equal(result.length, 32)
for (const [i, v] of result.entries()) {
  assert.equal(v.name, 'TEST ' + i)
  assert.equal(v.algorithm, i + 1)
  assert.equal(v.operatorEnable, 63)
  assert.deepEqual(encodeVoice(v), voices[i])
  assert.deepEqual(encodeVoice(parseVoices(frame(voices[i]))[0]), voices[i])
}
result[0].ops[0][0] = 22
assert.equal(result[1].ops[0][0], 1)
const live = Uint8Array.from([...voices[5], 36])
live.set([0, 127, 7], 152)
const edit = decodeVoice(live)
assert.equal(edit.operatorEnable, 36)
assert.equal(edit.name, 'TEST 5')
assert.deepEqual(encodeVoice(structuredClone(edit)), Array.from(live.slice(0, 155)))
edit.name = 'Winter'
assert.deepEqual(encodeVoice(edit).slice(145), ascii('Winter    '))
assert.deepEqual(Array.from(live.slice(152, 155)), [0, 127, 7])

// Keep the extended operators and common values in personal project backups.
// The temporary mute mask belongs in the project but never in a Yamaha dump.
const catalog = {
  byId: { 'song-home': { song: { ...scenes[0], voice: edit } } },
  score: [],
  examples: [],
  fx: [],
  routes: { jaunts: [], treks: [] },
}
const project = {
  name: 'Panel',
  sections: [
    { title: 'Home', year: '', cues: [{ key: 'one', id: 'song-home', role: 'Music', seconds: 0 }] },
  ],
}
const archive = backup(project, catalog)
const restored = recover(archive, catalog, [], []).songs[0].voice
assert.deepEqual(restored, edit)
assert.deepEqual(parseVoices(sysex(restored))[0].operatorEnable, 63)
assert.deepEqual(sysex(restored).slice(6, -2), encodeVoice(edit))
for (const bad of [
  { transpose: null },
  { pitch: [] },
  { nameBytes: [255] },
  { lfo: [0, 0, 0, 0, 0, 6, 0] },
  { operatorEnable: 66 },
]) {
  const archiveData = JSON.parse(archive)
  Object.assign(archiveData.songs[0].voice, bad)
  assert.throws(() => recover(JSON.stringify(archiveData), catalog, [], []))
}

// Check the strict bounds of each VCED field, including seven-bit name bytes.
const max = [
  ...Array(6)
    .fill([99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 3, 3, 7, 3, 7, 99, 1, 31, 99, 14])
    .flat(),
  99,
  99,
  99,
  99,
  99,
  99,
  99,
  99,
  31,
  7,
  1,
  99,
  99,
  99,
  99,
  1,
  5,
  7,
  48,
  ...Array(10).fill(127),
  63,
]
for (const bytes of [max, max.map(() => 0)])
  assert.deepEqual(encodeVoice(decodeVoice(bytes)), bytes.slice(0, 155))
for (let i = 0; i < max.length; i++) {
  const bad = max.slice()
  bad[i]++
  assert.throws(() => decodeVoice(bad), /Voice byte/)
}
for (const v of [[], Array(155), [...max, 0], max.slice(2), null]) assert.throws(() => decodeVoice(v))
for (const patch of [
  { algorithm: 0 },
  { feedback: 8 },
  { oscSync: 2 },
  { transpose: -1 },
  { lfo: [] },
  { operatorEnable: 64 },
  { pitch: Array(8).fill(0.5) },
  { ops: edit.ops.slice(1) },
])
  assert.throws(() => encodeVoice({ ...edit, ...patch }))
for (const d of [dump, frame(voices[1])]) {
  for (const i of [0, 1, 2, 3, 4, 5, 7, d.length - 2, d.length - 1]) {
    const bad = d.slice()
    bad[i] ^= i === 2 ? 16 : 1
    assert.throws(() => parseVoices(bad))
  }
  assert.throws(() => parseVoices(d.slice(1)))
  assert.throws(() => parseVoices([...d, 0]))
  assert.throws(() => parseVoices([...d, ...d]))
}
// Correctly checksummed but impossible final bank voice, no partial import.
for (const [pos, n] of [
  [0, 100],
  [11, 16],
  [12, 120],
  [13, 32],
  [15, 64],
  [110, 32],
  [111, 16],
  [116, 12],
  [117, 49],
]) {
  const bad = packed.slice()
  bad[31 * 128 + pos] = n
  assert.throws(() => parseVoices(frame(bad, true)), /bank voice 32/)
}
const hi = packed.slice()
hi[118] = 128
assert.throws(() => parseVoices(frame(hi, true)), /seven-bit/)

// Every panel page has exactly four physical knob positions, with unused slots null.
const v = structuredClone(scenes[0].voice),
  fx = scenes[0].fx.slice()
const pages = (mode, op) => parameterPages(mode, v, fx, op)
const read = (mode, op) => pages(mode, op).map((p) => p.controls.map((c) => c?.get()))
const start = structuredClone(v)
for (const op of [1, 2, 3, 4, 5, 6, 7, 8]) read('edit', op)
read('env')
read('lfo')
assert.deepEqual(v, start, 'Rendering a page must not change a legacy voice.')
assert.deepEqual(read('lfo'), [
  [4, 24, 2, 0],
  [36, 1, 0, 0],
])
assert.deepEqual(read('edit', 7), [
  [85, 63, 63, 63],
  [50, 50, 50, 50],
])
assert.deepEqual(
  read('fx'),
  [0, 4, 8, 12, 16, 20].map((i) => [fx[i + 1], fx[i + 2], fx[i + 3], fx[i]]),
)
const [filter] = pages('fx')
assert.equal(filter.controls[1].format(53), '1602 Hz')
assert.equal(filter.controls[2].format(5), '50')
pages('edit', 1)[0].controls[0].set(-7)
assert.equal(v.ops[5][20], 0)
assert.deepEqual(v.ops[0], start.ops[0])
pages('edit', 6)[0].controls[0].set(7)
assert.equal(v.ops[0][20], 14)
pages('edit', 7)[1].controls[3].set(38)
assert.equal(encodeVoice(v)[133], 38)
pages('edit', 8)[0].controls[0].set(32)
assert.equal(encodeVoice(v)[134], 31)
pages('lfo')[1].controls[3].set(1)
assert.equal(pages('edit', 8)[0].controls[2].get(), 1)
assert.equal(encodeVoice(v)[136], 1)
for (const dial of pages('env')[0].controls) {
  for (let n = 0; n <= 100; n++) {
    dial.set(n)
    assert.equal(dial.get(), n, dial.name)
  }
}
assert(v.ops.every((o) => o[0] === 0))
assert.equal(encodeVoice(v)[133], 38)

for (const [mode, op, count] of [
  ['edit', 1, 6],
  ['edit', 7, 2],
  ['edit', 8, 2],
  ['env', 1, 1],
  ['lfo', 1, 2],
  ['fx', 1, 6],
]) {
  const list = pages(mode, op)
  assert.equal(list.length, count)
  for (const page of list) {
    assert(page.name && page.help)
    assert.equal(page.controls.length, 4)
    for (const c of page.controls) {
      if (!c) continue
      assert(c.name && c.help)
      assert.throws(() => c.set(c.min - 1))
      assert.throws(() => c.set(c.max + 1))
      assert.throws(() => c.set(NaN))
      for (const n of [c.min, c.max]) {
        c.set(n)
        assert.equal(c.get(), n, c.name)
        if (c.format) assert.equal(typeof c.format(n), 'string')
        encodeVoice(v)
      }
    }
  }
}
console.log(
  'Panel voices passed legacy, VCED, V16 readback, single and bank SysEx, validation and parameter checks.',
)
