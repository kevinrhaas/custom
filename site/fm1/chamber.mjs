// Chicago has its own orchestration. Slow, slightly staggered bow attacks,
// a quieter second harmonic and no struck transient, LFO, echo or modulation FX.
const instruments = [
  // Voice, bow speed, release, upper partial, modulation, reed ratio, room, brightness
  ['Lake Choir', 52, 52, 72, 68, 1, 27, 78],
  ['Shore Reed', 45, 48, 66, 63, 2, 34, 70],
  ['River Bow', 49, 50, 69, 69, 1, 26, 76],
  ['Veil Bow', 46, 47, 69, 68, 1, 31, 68],
  ['Fair Winds', 48, 50, 68, 65, 2, 32, 74],
  ['Elm Viola', 51, 54, 73, 69, 1, 23, 75],
  ['Silk Bow', 46, 48, 67, 66, 1, 31, 71],
  ['Lake Reed', 51, 53, 64, 67, 2, 24, 72],
]
export function chamber(s, index) {
  const [name, speed, release, shine, depth, ratio, room, cut] = instruments[index]
  const ops = []
  for (let pair = 0; pair < 3; pair++) {
    for (const mod of [true, false]) {
      ops.push([
        speed + [0, -3, 3][pair] - (mod ? 3 : 0),
        29,
        21,
        release + (mod ? 2 : 0),
        mod ? 94 : 99,
        mod ? 96 : 94,
        mod ? 87 : 89,
        0,
        42,
        0,
        mod ? 19 : 5,
        0,
        0,
        1,
        0,
        mod ? 1 : 3,
        mod ? depth + [-5, 0, -2][pair] : [shine, 87, 94][pair],
        0,
        mod ? [2, ratio, 1][pair] : [2, 1, 1][pair],
        0,
        [9, 4, 8][pair],
      ])
    }
  }
  s.chamber = true
  s.voice = { name, ops, feedback: 1, algorithm: 5 }
  s.fx = [1, 0, cut, 1, 1, 1, room + 36, room, 0, 0, 30, 0, 0, 0, 0, 0, 0, 10, 20, 0, 0, 10, 20, 0]
  s.foldPrograms = [66, 65]
  s.tracks.forEach((t, i) => {
    t.role = ['Violin I', 'Cello', 'Viola', 'Violin II', 'Reed', 'Divisi', 'Tenor', 'Flute'][i]
    t.vol = [85, 47, 66, 69, 78, 52, 58, 49][i]
    t.program = [-1, 70, 66, 74, 65, 78, 82, 69][i]
  })
  return s
}

// A separate tune and metre for each map. Digits are diatonic steps from the
// tonic. One string per measure, with A and B extending above the ninth.
export const mapTunes = [
  ['1812', 'Fort at the Bend', 2, 2, 60, 4, '05320640', '427 54 235 42 024 321 1241 0'],
  ['1835', 'Wolf Point', 7, 1, 68, 3, '035410340540', '024 54 210 12 354 23 57 642 024 532 12 0'],
  ['1871', 'The Last Sunday', 9, 0, 68, 3, '052314650340', '42 012 465 3 13 421 64 210 42 35 421 0'],
  ['1893', 'Court of Honor', 5, 1, 90, 4, '024530120340', '247 698 864 57 987 42 356 42 247 98 864 7'],
  [
    '1893_downtown',
    'Five Cents to the Fair',
    0,
    1,
    92,
    3,
    '0514032403512540',
    '204 54 312 4 247 65 42 13 204 57 98 68 654 32 12 0',
  ],
  ['1904', 'Prairie Avenue', 3, 1, 68, 3, '035410250340', '427 65 24 31 354 2 465 32 427 53 421 0'],
  [
    '1933',
    'Sky Ride',
    2,
    1,
    92,
    3,
    '0514032415042540',
    '247 97 86 41 024 53 46 8 35 79 76 42 246 54 18 7',
  ],
]
export function ensemble(s, k, scale) {
  const n = s.span,
    bar = k % s.roots.length,
    verse = Math.floor(k / s.roots.length)
  const root = +s.roots[bar],
    last = bar === s.roots.length - 1
  const melody = Array.from(s.tune[bar], (c) => parseInt(c, 12))
  const pitch = (d) => 48 + s.key + scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7)
  function near(d, target) {
    const value = pitch(d)
    return value + 12 * Math.round((target - value) / 12)
  }
  const arch = Math.sin((Math.PI * bar) / (s.roots.length - 1))
  const energy = (last ? 0.79 : 0.9 + 0.14 * arch) * (1 + 0.045 * Math.sin(1.2 * k))
  const notes = []
  function add(track, at, note, beats, vel) {
    const dur = Math.min(n - at - 0.018, beats)
    if (dur > 0.12) notes.push({ track, at, note, beats: dur, vel: Math.round(vel * energy) })
  }
  // A sustained middle register, never a sequenced or octave bass part.
  const lower = near(root, 52),
    middle = near(root + 2, 59),
    upper = near(root + 4, 63)
  add(1, 0.09 + 0.05 * Math.sin(k), lower, n - 0.19, 64)
  add(2, 0.18 + 0.07 * Math.sin(k * 0.8), middle, n - 0.36, 66)
  if (bar % 3 !== 1 || last) add(3, 0.36, upper, n - 0.48, 63)
  if (bar % 3 === 1 || bar % 4 === 2) {
    add(6, 0.31, near(root + 4, 56), n * 0.47, 60)
    add(3, n * 0.53, upper, n * 0.42, 62)
  }
  // Vary the bow length, breath, and who carries the tune. Keep the
  // characteristic opening and resolving interval across later verses.
  const count = melody.length
  const onsets =
    count === 1
      ? [0]
      : count === 2
        ? bar % 2
          ? [0, 0.65]
          : [0, 0.38]
        : count === 4
          ? [0, 0.32, 0.48, 0.73]
          : s.era === '1933'
            ? [0, 0.44, 0.665]
            : bar % 3 === 0
              ? [0, 0.24, 0.46]
              : bar % 3 === 1
                ? [0, 0.49, 0.74]
                : [0, 0.34, 0.65]
  const sing = bar > 0 && (bar + verse) % 6 >= 3 && !last ? 4 : 0
  const center = 7
  for (let i = 0; i < count; i++) {
    const t = onsets[i] * n + 0.026 + 0.019 * Math.sin(i * 1.35 + k * 2.1)
    const stop = (onsets[i + 1] ?? 1) * n
    const turn =
      verse && bar > 1 && !last && i === 1 && Math.sin(verse * 2 + bar) < s.variation / 100 - 0.72
    const step = melody[i] + (turn ? (verse % 2 ? 1 : -1) : 0)
    const note = pitch(center + step)
    add(sing, t, note, stop - t - (i === count - 1 ? 0.1 : 0.007), i === count - 1 ? 78 : 84)
  }
  if (!last && bar > 0 && s.density > 23) {
    // Late entries answer the tune, with longer rests at the phrase ends.
    if (bar % 4 === 1 || bar % 4 === 3) {
      add(5, 0.49 * n, near(root + 2, 70), 0.43 * n, 57)
      if (s.complexity > 38) add(6, 0.16, near(root, 63), 0.36 * n, 52)
    }
    if ((bar % 4 === 2 || bar === s.roots.length - 2) && s.complexity > 30) {
      add(7, 0.22 * n, near(root + 4, 76), 0.42 * n, 56)
      if (s.density > 50) add(7, 0.65 * n, near(root + 2, 73), 0.29 * n, 52)
    }
  }
  // Leave the exact pitch clear for the soloist on the single-voice mix.
  const line = notes.filter((e) => e.track === sing)
  for (const e of notes) {
    if (e.track === sing) continue
    for (const solo of line) {
      if (e.note !== solo.note || solo.at >= e.at + e.beats || e.at >= solo.at + solo.beats) continue
      if (solo.at > e.at + 0.4) e.beats = solo.at - e.at - 0.045
      else {
        const end = e.at + e.beats
        e.at = solo.at + solo.beats + 0.035
        e.beats = end - e.at
      }
    }
  }
  return notes.filter((e) => e.beats > 0.23).sort((a, b) => a.at - b.at)
}
