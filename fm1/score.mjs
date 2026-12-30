import { movement } from './prairie.mjs'
// The seven map scores supply the metres, keys and recurring figures.
// Cues use independent parts. All pitch material is diatonic to the scene.
import { scenes, chicagoYears } from '../site/fm1/engine.mjs'
import { score } from '../site/fm1/files.mjs'

// Tempo, mode, harmonic path, foreground contour, density, phrasing.
const forms = {
  Watchful: [67, 2, '00315240', '42 12 350 13 32 40 612 0', 53],
  Urgent: [102, 2, '03146240', '024 53 356 41 642 46 18 7', 81],
  Peril: [108, 0, '05136140', '427 765 312 535 68 65 142 0', 89],
  Tension: [79, 0, '06153440', '42 46 231 57 53 41 21 0', 62],
  Mystery: [64, 2, '05316240', '24 57 65 13 42 246 14 0', 44],
  Reflective: [61, 2, '03542140', '20 354 2 41 46 31 21 0', 45],
  Calm: [64, 1, '05230140', '24 5 642 345 42 31 1 0', 46],
  Mourning: [56, 0, '05326140', '742 5 31 42 64 32 1 0', 43],
  Elegant: [78, 1, '03512440', '247 65 420 13 46 81 21 0', 66],
  Warm: [72, 1, '03450240', '024 57 64 32 47 642 18 7', 60],
  Curious: [83, 1, '01345040', '42 135 53 461 24 42 21 0', 63],
  Busy: [98, 1, '03251440', '024 53 642 52 135 46 18 7', 80],
  Wonder: [73, 4, '01452340', '47 86 41 57 64 35 18 7', 68],
  Arrival: [84, 1, '05430340', '024 62 410 35 247 53 18 7', 71],
  Farewell: [66, 1, '03450240', '74 53 41 24 42 642 1 0', 51],
}
const shared = [0, 1, 0, 2, 0, 5, 3, 3, 6]
// Keep each area's characteristic interval in the response to a mood cue.
function answer(motif, root, reverse) {
  const steps = Array.from(motif, Number)
  const direction = steps.at(-1) > steps[0] ? 1 : -1
  const start = [2, 3, 4, 3, 4, 5, 6][root]
  const reach = direction * (reverse ? -1 : 1)
  const end = start + reach * (Math.abs(steps.at(-1) - steps[0]) > 2 ? 2 : 1)
  return (steps.length === 3 ? [start, start + reach, end] : [start, end]).join('')
}
export function chapter(row, index) {
  if (row.id.startsWith('lake-')) return movement(row.id)
  const year = chicagoYears.indexOf(row.year)
  const s = structuredClone(scenes[22 + (year < 0 ? shared[index] : year)])
  const id = s.id
  const mood = row.mood
  const seed = [...row.id].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 17)
  if (mood !== 'Walking') {
    const [bpm, mode, roots, tune, density] = forms[mood]
    const arrival = mood === 'Arrival',
      closing = mood === 'Farewell'
    s.mode = arrival || closing ? s.mode : mode
    s.bpm = bpm + Math.round((s.bpm - 78) * 0.32) + (seed % 7) - 3
    s.density = density
    s.complexity = density - 6
    let line = tune.split(' ')
    const local = s.tune
    // Country, city and fair variants have different calls, even when
    // playing the same kind of scene. The arrival quotes the title opening.
    if (arrival) {
      line[0] = '024'
      line[1] = '62'
      line[2] = '320'
      line[3] = '1'
      line[4] = local[0]
    } else if (closing) {
      line[0] = local[0]
      line[1] = local[1]
      line[5] = '42'
      line[6] = '21'
      line[7] = '0'
    } else {
      line[2] = answer(local[seed % local.length], +roots[2], false)
      line[4] = answer(local[0], +roots[4], true)
      if (!['Peril', 'Tension', 'Urgent', 'Mourning'].includes(mood)) line[0] = local[0]
    }
    if (row.id === 'fire-3-ruins') {
      line = ['42', '321', '20', '46', '64', '32', '1', '0']
      s.bpm = 53
    }
    if (row.id.startsWith('jaunt-')) {
      s.tune = [line[0], line[1], line[6], line[7]]
      s.roots = roots.slice(0, 2) + '40'
    } else {
      s.tune = line
      s.roots = roots
      if (row.loop && ['Busy', 'Urgent', 'Peril', 'Curious', 'Tension'].includes(mood)) {
        // Second strain before the reprise. Keep the moving part in the
        // middle register so urgency never comes from an ostinato bass.
        s.tune = [...line.slice(0, 4), '42', '53', '68', '46', ...line.slice(4)]
        s.roots = roots.slice(0, 4) + '0362' + roots.slice(4)
      }
    }
  }
  const beats = s.span * s.roots.length
  const notes = score(s, 3, (beats * 60) / s.bpm).filter((e) => e.at < beats - 0.005)
  return {
    id: row.id,
    source: id + 1,
    articulation: seed % 4,
    mode: s.mode,
    notes,
    bpm: s.bpm,
    beats,
    loop: row.loop,
    mood,
  }
}
export function performance(s) {
  return {
    id: s.id + 1,
    beats: (s.duration * s.bpm) / 60,
    bpm: s.bpm,
    notes: score(s, 3, s.duration).filter((e) => !s.era || e.at < s.roots.length * s.span),
  }
}
