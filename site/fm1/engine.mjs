// Voice pairs, listed in wire order (6→5, 4→3, 2→1) for algorithm 5.
// Name, attack rate, release rate, sustain, modulation level, ratios, detune, upper partial, feedback
export const colors = [
  ['Dark Halo', 36, 39, 87, 57, [3, 1, 2], 4, 68, 1],
  ['Prism', 46, 43, 79, 62, [5, 3, 1], 5, 79, 2],
  ['Felt Keys', 81, 48, 55, 69, [7, 3, 1], 2, 73, 1],
  ['Undertow', 38, 40, 89, 59, [2, 1, 1], 6, 70, 3],
  ['Tape Sun', 48, 46, 83, 66, [1, 2, 1], 6, 76, 4],
  ['Obsidian', 54, 41, 70, 62, [5, 4, 2], 3, 67, 2],
  ['Wet Glass', 72, 47, 60, 61, [6, 2, 3], 2, 76, 2],
  ['Cloud Silk', 41, 39, 87, 53, [4, 1, 1], 5, 74, 1],
  ['Ice Bloom', 58, 43, 68, 60, [9, 4, 2], 1, 78, 1],
  ['Ochre', 49, 44, 79, 64, [3, 2, 1], 3, 71, 3],
  ['Reed Mist', 45, 45, 84, 63, [2, 3, 2], 4, 68, 2],
  ['Vault', 37, 39, 91, 55, [1, 2, 3], 2, 82, 1],
  ['VHS Dawn', 56, 47, 74, 68, [3, 1, 1], 5, 76, 4],
  ['Soft Ash', 60, 44, 63, 51, [2, 1, 2], 1, 62, 0],
  ['Star Drop', 85, 42, 46, 65, [11, 5, 3], 2, 80, 1],
  ['Basalt', 39, 40, 89, 66, [5, 2, 1], 4, 62, 3],
  ['Saffron', 66, 48, 67, 65, [4, 3, 1], 3, 75, 2],
  ['Mirage', 43, 40, 81, 61, [5, 1, 3], 6, 72, 2],
  ['Cine Bow', 41, 42, 88, 68, [2, 2, 1], 5, 74, 3],
  ['Blue Hour', 35, 38, 85, 56, [3, 2, 1], 3, 69, 1],
  ['River Horn', 53, 45, 86, 68, [1, 1, 1], 3, 72, 2],
]
export function design(index) {
  const [name, attack, release, sustain, depth, ratios, d, shine, feedback] = colors[index]
  let ops = []
  for (let p = 0; p < 3; p++)
    for (const mod of [true, false]) {
      const percussive = sustain < 70
      ops.push([
        Math.min(99, attack + (p - 1) * 4 + (mod ? 5 : 0)),
        percussive ? 43 : 28,
        24,
        release + (mod ? 3 : 0),
        99,
        mod ? 78 : 91,
        Math.max(20, sustain - (mod ? 16 : 0)),
        0,
        42,
        0,
        mod ? 12 : 4,
        0,
        0,
        2,
        0,
        mod ? 3 : 4,
        mod ? depth - (2 - p) * 3 : [shine, 83, 93][p],
        0,
        mod ? ratios[p] : [2, 1, 1][p],
        0,
        [7 + d, 7 - d, 7][p],
      ])
    }
  return { name, ops, feedback, algorithm: 5 }
}
export function sysex(v) {
  const a = [
    ...v.ops.flat(),
    85,
    63,
    63,
    63,
    50,
    50,
    50,
    50,
    v.algorithm - 1,
    v.feedback,
    0,
    24,
    36,
    2,
    0,
    0,
    4,
    1,
    24,
    ...Array.from(
      v.name
        .replace(/[^ -~]/g, ' ')
        .slice(0, 10)
        .padEnd(10),
      (l) => l.charCodeAt(0),
    ),
  ]
  if (a.length !== 155 || a.some((x) => !Number.isInteger(x) || x < 0 || x > 127))
    throw Error('Invalid voice')
  return [240, 67, 0, 0, 1, 27, ...a, -a.reduce((s, x) => s + x, 0) & 127, 247]
}
// title, tonic, mode, bpm, scale-degree roots, melody contour, harmonic rhythm,
// cutoff, hall, echo, chorus, phaser, density, variation
const scores = [
  ['Deep Space', 2, 0, 52, '053215', '047952', 8, 63, 58, 24, 29, 9, 51, 42],
  ['Northern Lights', 6, 2, 76, '031452', '4297658', 6, 86, 52, 32, 38, 5, 71, 68],
  ['Midnight Piano', 9, 0, 64, '035412', '7423152', 4, 79, 39, 16, 18, 0, 51, 37],
  ['Ocean Dream', 5, 1, 56, '034502', '245749', 8, 67, 49, 25, 27, 13, 64, 58],
  ['Analog Dreams', 0, 2, 78, '051304', '4202475', 4, 71, 36, 31, 42, 19, 68, 53],
  ['Lost Civilization', 4, 3, 54, '010353', '7401231', 7, 65, 56, 30, 16, 11, 44, 55],
  ['Rainy Tokyo', 11, 0, 72, '350214', '975427', 5, 76, 43, 33, 23, 5, 55, 64],
  ['Floating Islands', 9, 4, 62, '021453', '274965', 6, 80, 54, 20, 35, 0, 57, 45],
  ['Arctic Silence', 1, 0, 48, '052310', '794720', 9, 90, 61, 26, 15, 7, 35, 39],
  ['Desert Twilight', 2, 3, 68, '013105', '2410451', 6, 69, 42, 36, 19, 14, 61, 52],
  ['Forest Awakening', 7, 1, 66, '031504', '5246794', 5, 74, 41, 22, 23, 3, 65, 69],
  ['Cathedral', 3, 1, 50, '051340', '427648', 8, 78, 63, 13, 20, 0, 58, 40],
  ['Time Machine', 7, 2, 86, '045203', '0427542', 4, 77, 35, 35, 36, 21, 76, 61],
  ['Solitude', 5, 0, 46, '032504', '742102', 7, 63, 43, 12, 9, 0, 32, 28],
  ['Celestial Bells', 8, 4, 71, '024153', '9476257', 6, 89, 56, 38, 21, 6, 54, 73],
  ['Subterranean', 0, 3, 49, '050131', '420421', 9, 54, 48, 29, 30, 18, 50, 41],
  ['Mediterranean Sunset', 2, 1, 74, '035142', '4675242', 4, 82, 40, 28, 25, 4, 65, 59],
  ['Dream Sequence', 10, 2, 59, '032513', '572946', 7, 75, 54, 35, 39, 21, 63, 74],
  ['Cinematic Horizon', 0, 0, 63, '053241', '2479657', 6, 78, 51, 22, 30, 7, 79, 45],
  ['Endless Night', 8, 0, 47, '025031', '752420', 9, 62, 55, 26, 24, 12, 46, 56],
]
export const modes = ['Aeolian', 'Major', 'Dorian', 'Phrygian', 'Lydian']
const scales = [
  [0, 2, 3, 5, 7, 8, 10],
  [0, 2, 4, 5, 7, 9, 11],
  [0, 2, 3, 5, 7, 9, 10],
  [0, 1, 3, 5, 7, 8, 10],
  [0, 2, 4, 6, 7, 9, 11],
]
export const roles = [
  'Foundation',
  'Low drone',
  'Harmony',
  'Counterline',
  'Melody',
  'Overtones',
  'Pulse',
  'High air',
]
export const scenes = scores.map(
  (
    [name, key, mode, bpm, roots, motif, span, cut, hall, delay, chorus, phaser, density, variation],
    id,
  ) => ({
    name,
    id,
    key,
    mode,
    bpm,
    roots,
    motif,
    span,
    density,
    variation,
    intensity: 64,
    complexity: 55,
    seed: 3271 + id * 561,
    fx: [
      1,
      0,
      cut,
      2,
      1,
      1,
      Math.min(hall + 35, 96),
      hall,
      1,
      Math.round(delay * 0.83),
      38 + (id % 7) * 4,
      delay,
      0,
      0,
      0,
      0,
      1,
      11 + (id % 6),
      32,
      chorus,
      +(phaser > 0),
      8 + (id % 4),
      24,
      phaser,
    ],
    voice: design(id),
    tracks: roles.map((role, i) => ({
      role,
      program: [-1, 3, 66, 67, 0, 120, 4, 7][i],
      vol: [87, 62, 76, 65, 80, 56, 55, 53][i],
      pan: [0, 0, -18, 22, 8, -36, 30, -10][i],
      mute: false,
      solo: false,
    })),
  }),
)
import { extras } from './bonus.mjs'
for (const [j, name] of ['Portage · Chicago 4D', 'Für Elise · Neon Keys'].entries()) {
  const s = structuredClone(scenes[j ? 12 : 18])
  Object.assign(s, {
    id: 20 + j,
    name,
    voice: design(j ? 2 : 20),
    bpm: j ? 116 : 70,
    key: j ? 9 : 2,
    mode: j ? 0 : 1,
    span: 4,
    bars: j ? 30 : 23,
    duration: j ? 64 : 78,
  })
  s.fx[7] = j ? 25 : 36
  s.fx[11] = j ? 14 : 11
  s.tracks[0].role = j ? 'Keys' : 'Fanfare'
  scenes.push(s)
}
export function phrase(s, k) {
  if (s.camera)
    return s.camera.rows[k % s.bars].map((e) => ({ ...e, note: e.note + s.key - s.camera.key }))
  if (s.bars) {
    const bar = k % s.bars
    return extras[s.id - 20]
      .filter((e) => Math.floor(e.at / 4) === bar)
      .map((e) => ({ ...e, at: e.at - 4 * bar, note: e.note + s.key - (s.id === 20 ? 2 : 9) }))
      .sort((a, b) => a.at - b.at)
  }
  let r = (s.seed + Math.imul(k + 1, 2654435761)) >>> 0
  function rand() {
    r = (Math.imul(r, 1664525) + 1013904223) >>> 0
    return r / 4294967296
  }
  const chance = (p) => rand() < p,
    scale = scales[s.mode],
    pitch = (d) => 48 + s.key + scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7)
  // After the opening minute, let lines drift in cycles of different lengths.
  const drift = (Math.min(1, Math.max(0, (k * s.span - s.bpm) / 24)) * s.variation) / 100
  const section = Math.floor(k / 6)
  const moving = k >= 6 && chance(s.variation / 250)
  const root =
      +s.roots[(k + (moving ? 2 : 0) + (drift > 0.15 && section % 5 === 3 ? 1 : 0)) % s.roots.length],
    n = s.span,
    events = []
  function put(track, t, d, length, loud, prob = 1) {
    let i = k * n + t,
      entry = [0, 0, 1, 6, 2, 9, 5, 12][track]
    if (i < entry || !chance(prob)) return
    const swell = 0.84 + 0.16 * Math.sin(k * 0.87 + track * 3.5)
    const ebb =
      track === 0
        ? 1
        : 1 -
          drift * Math.pow(0.5 + 0.5 * Math.cos((0.32 * k) / (1 + 0.18 * track) + track * 2.8), 2) * 1.38
    if (ebb < 0.24) return
    // Rotate the contour in the high parts without leaving the chosen scale.
    if (track >= 4 && drift > 0.18 && section % 3 === 1) d += track === 6 ? -2 : 2
    let note = pitch(root + d)
    if (track === 1 && note > 45) note -= 12
    if (track !== 1 && note > 86) note -= 12
    events.push({
      track,
      at: t + rand() * 0.042,
      note,
      beats: length,
      vel: Math.round((loud + rand() * 7) * swell * ebb),
    })
  }
  let den = s.density / 100,
    varn = s.variation / 100,
    c = s.complexity / 100
  put(0, 0, 0, n * 0.97, 83)
  put(0, 0.19, 4, n * 0.94, 73, 0.65 + c * 0.35)
  put(0, 0.43, 8, n * 0.86, 70, c * 0.94)
  put(1, 0.08, -7, n * 0.96, 74, 0.67 + den * 0.4)
  put(2, 0.6, 2, n * 0.83, 71, 0.55 + den * 0.5)
  put(2, n * 0.45, 6, n * 0.52, 65, c * den)
  put(3, n * 0.47, chance(0.52) ? 4 : 6, n * 0.44, 67, den)
  let steps = 2 + Math.floor(c * 3),
    phase = k % 3
  for (let j = 0; j < steps; j++) {
    const step = +s.motif[(k * 2 + j) % s.motif.length],
      offset = chance(varn * 0.3) ? (chance(0.5) ? 2 : -2) : 0
    const t = ((j + (phase === 1 ? 0.5 : 0.25)) * n) / steps
    put(4, t, step + offset + (step < 4 ? 7 : 0), (n / steps) * (0.52 + rand() * 0.37), 71, den + 0.06)
  }
  put(5, n * 0.72, chance(0.5) ? 11 : 14, 1.4, 61, den * 0.87)
  for (let j = 0.5; j < n; j += 1.5) put(6, j, [0, 4, 7, 9][Math.floor(j / 1.5) % 4], 0.84, 62, den * c)
  put(7, n * 0.2, 9, n * 0.73, 63, den * 0.84)
  return events.sort((a, b) => a.at - b.at)
}
export const routes = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 1, 1, 2, 0, 2, 1],
  [0, 1, 2, 3, 4, 5, 6, 7],
]
export function allocate(s, k, route, held, from = -1) {
  const output = [],
    solo = s.tracks.some((t) => t.solo)
  for (const a of phrase(s, k)) {
    const t = s.tracks[a.track],
      ch = routes[route][a.track]
    if (t.mute || (solo && !t.solo) || !t.vol || !s.intensity) continue
    const at = k * s.span + a.at
    if (at <= from) continue
    for (const [key, x] of held) if (x.until <= at) held.delete(key)
    const key = ch * 128 + a.note
    if (held.size >= 18 || held.has(key)) continue
    let vel = Math.round(a.vel * (t.vol / 80) ** 0.64 * (s.intensity / 65) ** 0.65)
    const off = at + a.beats
    held.set(key, { until: off + (s.bars ? 0 : (1.55 * s.bpm) / 60) })
    output.push({ ...a, at, off, ch, vel: Math.min(118, Math.max(1, vel)) })
  }
  return output
}
// Chicago 4D. Two distinct musical settings for the two 1893 maps.
const eraScores = [
  ['1812', 'Fort at the Bend', 10, 2, 2, 60, '043502', '402745', 6, 45, 60, 3, 59, 42, 57],
  ['1835', 'Wolf Point', 16, 7, 1, 76, '031540', '0246254', 4, 63, 44, 2, 65, 64, 70],
  ['1871', 'The Last Sunday', 5, 9, 0, 68, '053124', '4273152', 5, 49, 43, 4, 63, 50, 58],
  ['1893', 'Court of Honor', 14, 5, 4, 84, '024351', '4679425', 6, 73, 48, 3, 61, 66, 73],
  [
    '1893_downtown',
    'Five Cents to the Fair',
    2,
    0,
    1,
    96,
    '051324',
    '2047246',
    4,
    79,
    51,
    5,
    66,
    71,
    78,
  ],
  ['1904', 'Prairie Avenue', 11, 3, 1, 72, '035142', '4275642', 6, 56, 40, 1, 58, 59, 58],
  ['1933', 'Sky Ride', 12, 2, 1, 102, '031425', '2479654', 4, 69, 52, 3, 68, 72, 82],
]
export const chicagoYears = eraScores.map((r) => r[0])
for (const [
  j,
  [
    era,
    name,
    base,
    key,
    mode,
    bpm,
    roots,
    motif,
    span,
    attack,
    release,
    ratio,
    depth,
    density,
    complexity,
  ],
] of eraScores.entries()) {
  const s = structuredClone(scenes[base])
  const voice = design(base)
  voice.name = [
    'River Reed',
    'Wolf Point',
    'Smoke Bell',
    'Fair Glass',
    'Rail Keys',
    'Prairie',
    'Sky Ride',
  ][j]
  voice.ops.forEach((o, i) => {
    o[0] = attack + (i % 2 ? 0 : 4)
    o[3] = release
    if (!(i % 2)) o[16] = depth - 4 + i
  })
  voice.ops[0][18] = ratio
  Object.assign(s, {
    id: 22 + j,
    key,
    mode,
    bpm,
    roots,
    motif,
    span,
    voice,
    density,
    complexity,
    name,
    era,
    seed: 193374 + j * 1037,
    duration: 36,
  })
  s.fx[7] = [39, 30, 43, 42, 24, 38, 25][j]
  s.fx[11] = [13, 19, 16, 21, 18, 11, 24][j]
  s.tracks[4].vol = 66
  scenes.push(s)
}
