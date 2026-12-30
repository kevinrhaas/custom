// Portage. A reduction by ear of the project's supplied, locked main-title recording.
// Timing follows the two fanfares, the quieter response, then the final statement.
function portage() {
  const rows = []
  const add = (track, t, n, d, v) =>
    rows.push({ track, at: (t * 70) / 60, note: n, beats: (d * 70) / 60, vel: v })
  const figures = [
    [
      [0, 62, 0.27],
      [0.28, 66, 0.2],
      [0.49, 69, 2.07],
      [2.61, 66, 0.38],
      [3.02, 74, 0.37],
    ],
    [
      [0, 73, 1.17],
      [1.24, 66, 0.3],
      [1.57, 69, 1.78],
    ],
    [
      [0, 67, 0.42],
      [0.49, 66, 0.38],
      [0.93, 62, 1.75],
      [2.74, 69, 0.35],
      [3.1, 74, 0.31],
    ],
    [[0, 64, 3.21]],
    [
      [0, 62, 0.24],
      [0.27, 66, 0.22],
      [0.5, 69, 2.02],
      [2.63, 66, 0.32],
      [3, 74, 0.33],
    ],
    [
      [0, 73, 1.17],
      [1.26, 66, 0.28],
      [1.59, 69, 1.72],
    ],
    [
      [0, 67, 0.38],
      [0.45, 66, 0.38],
      [0.94, 62, 2.35],
    ],
    [
      [0, 69, 1.89],
      [1.95, 64, 1.34],
    ],
  ]
  const harmony = [
    [38, 50, 57, 66],
    [35, 47, 54, 64],
    [43, 50, 59, 66],
    [45, 52, 55, 61],
  ]
  for (const [pass, base] of [3.43, 44.42].entries()) {
    add(1, base - 1.47, 50, 1.4, 53)
    add(6, base - 0.83, 57, 0.75, 48)
    figures.forEach((fig, k) => {
      const t = base + 3.425 * k
      const [b, h1, h2, inner] = harmony[k % 4]
      add(1, t + 0.085, b < 45 ? b + 12 : b, 3.18, 62)
      if (b >= 45) add(2, t + 0.078, h1, 3.17, 58)
      add(2, t + 0.15, h2, 3.08, 65)
      add(3, t + 0.46, inner, 2.6, 68)
      for (const [dt, n, d] of fig) {
        add(0, t + dt, n, d, 91)
        if (pass || d > 1) add(7, t + dt + 0.19, n + 12, d * 0.74, 47)
        if (d > 1) add(4, t + dt + 0.25, n - 12, d * 0.73, 49)
      }
      if (k % 2 === 0) add(5, t + 0.5, h2 + 12, 1.45, 47)
      if (k === 3 || k === 7) add(6, t + 2.41, 57, 0.9, 55)
    })
  }
  add(0, 30.83, 66, 6.1, 76)
  for (const [t, n, d] of [
    [31.2, 74, 0.96],
    [32.2, 76, 0.42],
    [32.7, 78, 0.57],
    [33.31, 79, 0.69],
    [34.1, 81, 1.2],
    [35.47, 78, 0.62],
    [36.15, 76, 0.82],
    [37.07, 64, 1.33],
    [38.63, 66, 3.46],
  ])
    add(4, t, n, d, 71)
  add(2, 31.2, 57, 5.6, 56)
  add(3, 37.1, 69, 1.25, 62)
  add(2, 38.6, 62, 3.5, 68)
  add(0, 71.85, 74, 1.6, 92)
  add(1, 71.85, 50, 1.8, 70)
  add(2, 71.88, 57, 1.72, 72)
  add(3, 71.9, 66, 1.68, 64)
  return rows
}
// L. van Beethoven, WoO 59, opening (Nohl, Cotta, Stuttgart 1867, pp. 28–33).
// Broken chords, bass pulses, echo answers and upper voices arranged for the FM-1.
function elise() {
  const rows = []
  function add(track, at, note, beats, vel) {
    rows.push({ track, at, note, beats, vel })
  }
  const bars = [
    [76, 75, 76, 71, 74, 72],
    [69, 0, 0, 60, 64, 69],
    [71, 0, 0, 64, 68, 71],
    [72, 0, 0, 64, 76, 75],
    [76, 75, 76, 71, 74, 72],
    [69, 0, 0, 60, 64, 69],
    [71, 0, 0, 64, 72, 71],
    [69, 0, 0, 0, 76, 75],
  ]
  const middle = [
    [76, 75, 76, 71, 74, 72],
    [69, 0, 0, 60, 64, 69],
    [71, 0, 0, 64, 68, 71],
    [72, 0, 0, 64, 76, 75],
    [76, 75, 76, 71, 74, 72],
    [69, 0, 0, 60, 64, 69],
    [71, 0, 0, 64, 72, 71],
    [69, 0, 0, 71, 72, 74],
    [76, 0, 0, 67, 77, 76],
    [74, 0, 0, 65, 76, 74],
    [72, 0, 0, 64, 74, 72],
    [71, 0, 0, 64, 76, 64],
    [76, 64, 76, 64, 76, 75],
    [76, 75, 76, 75, 76, 75],
  ]
  const chords = { a: [45, 52, 57, 60], e: [40, 52, 56, 59], c: [48, 55, 60, 64], g: [43, 55, 59, 62] }
  add(0, 0, 76, 0.44, 89)
  add(0, 0.5, 75, 0.44, 82)
  const lines = [...bars, ...middle, ...bars, ...bars]
  lines.forEach((notes, k) => {
    let t = 1 + 3 * k,
      last = k === lines.length - 1
    const chord = ('eaeceaea' + 'eaeceaeacgaeee' + 'eaeceaea'.repeat(2))[k]
    const [bass, fifth, inner, upper] = chords[chord]
    notes.forEach((n, i) => {
      if (!n || (last && i > 0)) return
      let d = last ? 3 : notes[i + 1] === 0 ? 1.37 : 0.438
      add(0, t + i * 0.5, n, d, i === 0 ? 95 : 82)
      if (k >= 8 && i % 2 === 0) add(4, t + i * 0.5, n - 12, Math.min(0.68, d), 56)
      if (k >= 22 && i === 0) add(7, t + 0.02, n + 12, 0.9, 53)
    })
    if (![0, 4, 8, 12, 20, 21, 22, 26, 30, 34].includes(k)) {
      add(1, t, bass, 1.32, 77)
      add(2, t + 0.5, fifth, 1.01, 66)
      add(3, t + 1, inner, 1.46, 65)
      if (k > 5) add(5, t + 0.04, upper, 2.33, 55)
      if (k > 8 && !last) add(6, t + 1.5, bass + 12, 0.48, 64)
    }
  })
  return rows
}
export const extras = [portage(), elise()]
