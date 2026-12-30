// Clips store two bars in absolute semitones, with their original tonic and scale.
// Moving a clip between projects preserves its rhythm and revoices it for the new key.
export const scales = [
  [0, 2, 3, 5, 7, 8, 10],
  [0, 2, 4, 5, 7, 9, 11],
  [0, 2, 3, 5, 7, 9, 10],
  [0, 1, 3, 5, 7, 8, 10],
  [0, 2, 4, 6, 7, 9, 11],
]
export const lanes = ['Cloud pad', 'Bass', 'Strings', 'Counter', 'Keys', 'Bells', 'Pulse', 'Air']
export const ink = [
  '#60d3c4',
  '#9f9bff',
  '#79b8fa',
  '#ee92af',
  '#ffa57d',
  '#f1d278',
  '#99d883',
  '#c59bf9',
]
export const clipTypes = ['Melody', 'Chords', 'Bass', 'Pulse', 'Accent']
export const defaultLane = [4, 0, 1, 6, 5]
const clamp = (a, b, v) => Math.min(b, Math.max(a, v))
const pitch = (s, n) => 60 + s.key + scales[s.mode][((n % 7) + 7) % 7] + 12 * Math.floor(n / 7)
export function notes(s, c) {
  if (!c) return []
  const from = scales[c.mode],
    to = scales[s.mode]
  return c.notes.map((e) => {
    const i = from.indexOf((((e.note - c.key) % 12) + 12) % 12)
    return { ...e, note: clamp(12, 112, e.note + s.key - c.key + (i < 0 ? 0 : to[i] - from[i])) }
  })
}
export const meter = (s) => (s.chamber && s.span === 3 ? 3 : 4)
export function barOf(s, k) {
  const b = k % s.bars
  const out = []
  s.arr.forEach((row, track) => {
    const clip = row[Math.floor(b / 2)]
    const start = (b % 2) * 4
    for (const e of notes(s, clip)) {
      if (e.at < start || e.at >= start + 4) continue
      // Leave the lead recognizable. Density, detail and variation shape the accompaniment.
      const hash = (e.note * 463 + track * 533 + b * 13 + Math.floor(100 * e.at)) % 101
      if (
        track !== 4 &&
        ((s.density < 50 && hash >= s.density * 2) ||
          (e.at % 1 !== 0 && s.complexity < 50 && (hash + 31) % 100 > s.complexity * 2))
      )
        continue
      const lift = (s.variation - 50) / 50
      const accent = track === 4 ? 1 : 1 + Math.max(0, s.density - 50) * 0.004
      const vel = clamp(1, 120, Math.round(e.vel * accent * (1 + lift * 0.22 * Math.sin(4 * e.at + b))))
      const scale = s.span / 4
      out.push({ ...e, at: (e.at - start) * scale, beats: e.beats * scale, track, vel })
      if (
        track !== 4 &&
        e.at % 1 === 0 &&
        e.beats > 0.65 &&
        s.complexity > 50 &&
        hash < s.complexity - 50 &&
        e.note < 85
      )
        out.push({
          ...e,
          at: (e.at - start + 0.5) * scale,
          beats: 0.32 * scale,
          note: e.note + 12,
          track,
          vel: Math.round(vel * 0.48),
        })
    }
  })
  return out.sort((a, b) => a.at - b.at)
}
export const figureNames = [
  'Daybreak',
  'Over water',
  'Half light',
  'Paper kites',
  'Golden hour',
  'Low tide',
  'Open sky',
  'Slow orbit',
  'Raindrops',
  'Afterglow',
  'River walk',
  'North star',
  'Driftwood',
  'Signal',
  'Blue glass',
  'Embers',
]
const base = [
  [0, 0, 2, 4, 3, 2, 1, 2, 0],
  [4, 5, 4, 2, 1, 2, 4, 3, 2],
  [2, 2, 1, 0, -2, 0, 2, 1, 0],
  [0, 4, 5, 4, 2, 4, 3, 1, 2],
  [2, 3, 4, 4, 5, 4, 2, 1, 0],
  [4, 2, 0, 1, 2, 0, -1, 1, 0],
]
const rhythms = [
  [0, 0.5, 1.5, 2, 3, 4, 5, 5.5, 6.5],
  [0, 1, 1.5, 2.5, 3, 4, 4.5, 5.5, 7],
  [0, 0.5, 1, 2.5, 3.5, 4, 5, 6, 6.5],
  [0, 1, 2, 2.5, 3.5, 4.5, 5, 6, 7],
]
export function shape(name, type, seed, root = 0) {
  return { name, type, seed, root }
}
export const hooks = figureNames.map((n, i) =>
  shape(n, [0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 0][i], i),
)
export function generate(type) {
  const seed = 10 + Math.floor(Math.random() * 99990)
  return shape(
    ['Silver', 'Quiet', 'Summer', 'Amber', 'Night', 'Glass', 'Willow', 'Shore'][seed % 8] +
      ' ' +
      ['bloom', 'rain', 'flight', 'song', 'echo', 'walk', 'lake', 'light'][Math.floor(seed / 8) % 8] +
      ' ' +
      String(seed).slice(-2),
    type,
    seed,
  )
}
export function makeClip(s, h, lane = defaultLane[h.type], column = 0) {
  if (h.notes) return structuredClone(h)
  const { name, type, seed } = h
  const root = h.root || 0,
    notes = []
  const add = (at, d, beats, vel = 74) =>
    notes.push({ at, note: pitch(s, d), beats: Math.min(beats, 7.98 - at), vel })
  const bass = lane === 1 ? -7 : 0,
    high = lane === 5 || lane === 7 ? 7 : 0
  const offset = lane === 1 ? -14 : lane === 0 || lane === 2 || lane === 6 ? -7 : high
  const order = [0, 4, 2, 6, 4, 2, 0, 2]
  if (type === 0) {
    const a = base[seed % base.length].slice(),
      t = rhythms[Math.floor(seed / 3) % 4]
    if (seed >= 10) {
      const dir = seed % 2 ? 1 : -1
      a[0] = a[1] = [0, 2, 4][seed % 3]
      a[2] = a[0] + dir
      a[3] = a[0] + dir * (2 + (Math.floor(seed / 23) % 2))
      a[4] = a[3] - dir
      a[5] = a[0]
      a[6] = a[2]
      a[7] = [1, 3, -1, 2][Math.floor(seed / 7) % 4]
      a[8] = a[7] === 3 ? 2 : 0
    }
    a.forEach((d, i) =>
      add(t[i], offset + d + root, ((t[i + 1] ?? 8) - t[i]) * 0.86, i === 0 || i === 5 ? 99 : 82),
    )
  } else
    for (let m = 0; m < 2; m++) {
      const r = root + (m === 1 && !h.lockRoot ? [0, 3, -2, 1, 0, 2, -1][seed % 7] : 0)
      const at = 4 * m
      if (type === 1) {
        for (const [j, d] of (seed % 3 === 0
          ? [0, 4, 8]
          : seed % 3 === 1
            ? [0, 2, 4]
            : [0, 4, 6]
        ).entries())
          add(at + j * 0.06, offset + r + d, 3.8 - j * 0.06, 68 - j * 6)
      } else if (type === 2) {
        add(at, -7 + bass + r, seed % 2 ? 2.78 : 3.72, 78)
        if (seed % 2) add(at + 3, -7 + bass + r + 4, 0.84, 62)
      } else if (type === 3) {
        for (let j = 0; j < 4; j++)
          add(at + j, offset + r + order[(j + seed + m) % 8], 0.64, j ? 60 : 74)
      } else {
        add(at + 0.5, offset + r + 2, 0.76, 70)
        add(at + (seed % 2 ? 2 : 2.5), offset + r + (m ? 4 : 6), 1.3, 55)
      }
    }
  return { name, type, notes, key: s.key, mode: s.mode }
}
export function board(s, arr) {
  s.arr = arr
  s.bars = arr[0].length * 2
  s.span = meter(s)
  s.duration = (s.bars * s.span * 60) / s.bpm
  return s
}
export function fresh(source, blank = false, seed = 0, count = 8, progression = 0) {
  const s = structuredClone(source)
  Object.assign(s, {
    name: blank ? 'Untitled song' : seed ? 'New composition' : 'First light',
    key: 2,
    mode: 1,
    bpm: 88,
    complexity: 50,
    density: 50,
    variation: 50,
    intensity: 65,
  })
  s.tracks.forEach((t, i) => {
    t.role = lanes[i]
    t.vol = [65, 71, 53, 58, 94, 64, 61, 52][i]
  })
  const parts = [
    [1, 1, 6, 6, 11, 6, 1, 1],
    [2, 2, 7, 2, 7, 12, 2, 2],
    [-1, 6, 1, 1, 6, 6, 11, 1],
    [-1, -1, 5, -1, 10, 5, -1, 5],
    [0, 0, 5, 0, 10, 5, 0, 0],
    [4, -1, -1, 9, 14, -1, 4, -1],
    [-1, 3, 3, 8, 13, 8, 3, -1],
    [-1, -1, 9, -1, -1, 4, -1, 9],
  ]
  const cycle = [
    [0, -2, 3, -3],
    [0, 1, 3, -3],
    [0, 3, -2, 3],
    [0, -3, -2, 3],
  ][progression]
  const roots = [...cycle, cycle[2], cycle[1], cycle[3], 0]
  return board(
    s,
    parts.map((line, i) =>
      Array.from({ length: count }, (_, k) => {
        let id = line[k % 8]
        if (blank || id < 0) return null
        const h = hooks[id]
        const n = seed ? seed + id : id
        const r = roots[k % 8]
        const figure = shape(seed ? figureNames[n % 16] : h.name, h.type, n, r)
        figure.lockRoot = true
        return makeClip(s, figure, i, k)
      }),
    ),
  )
}
export function materialize(s, phrase) {
  if (s.arr) return s.arr
  const beats =
    s.camera || s.bars
      ? s.bars * s.span
      : s.era
        ? s.roots.length * s.span
        : Math.round(((s.duration || 60) * s.bpm) / 60)
  const events = []
  for (let k = 0; k * s.span < beats; k++)
    for (const e of phrase(s, k))
      events.push([e.track, k * s.span + e.at, e.note, e.beats, e.vel, s.camera?.form[k]?.theme])
  return rowsFrom(s, beats, events)
}
export function rowsFrom(s, beats, events) {
  const size = 2 * meter(s),
    count = Math.ceil(beats / size)
  const rows = Array.from({ length: 8 }, () => Array(count).fill(null))
  for (const [track, t, note, duration, vel, theme] of events) {
    const col = Math.floor(t / size)
    if (t >= beats || col >= count) continue
    const cell = (rows[track][col] ??= {
      name: theme && track === 4 ? theme : s.tracks[track].role,
      notes: [],
      key: s.key,
      mode: s.mode,
      type: [1, 2, 1, 0, 0, 4, 3, 4][track],
    })
    cell.notes.push({
      at: ((t % size) * 8) / size,
      note,
      beats: (Math.min(duration, beats - t) * 8) / size,
      vel,
    })
  }
  return rows
}
