// Original middle movements. Each entry pairs the foreground in scale steps
// with its own eight-bar harmonic path. The reprise returns the call after
// a four-bar contrasting strain. The low strings hold, rather than mark time.
import { chicagoYears, scenes, routes } from '../site/fm1/engine.mjs'
import { scales } from '../site/fm1/clips.mjs'
const cycles = [
  [
    'Reflective|Wind off the dunes|58|03503240|405 72 54 2 024 53 21 0',
    'Elegant|Blue trade cloth|74|03512340|245 78 9 865 421 354 12 0',
    'Warm|Ashes of the hearth|65|05301430|42 02 35 7 854 57 32 4',
  ],
  [
    'Reflective|Cottonwood landing|61|05032540|702 4 245 32 47 54 12 0',
    'Watchful|The night ferry|70|06310540|02 41 35 24 654 20 41 0',
    'Mystery|Down the cut|59|05130640|24 57 31 62 42 16 12 0',
    'Elegant|Dance at the inn|85|02153440|247 97 86 54 357 64 81 7',
    'Urgent|Mail from the East|99|03140540|4274 53 153 641 47 502 41 0',
    'Peril|Breaking the ice|87|05163240|042 51 341 63 56 42 124 0',
    'Warm|A table for two|72|03501230|452 3 20 42 157 9 75 4',
  ],
  [
    'Reflective|Rain over the tracks|56|02350430|47 92 35 20 24 61 32 0',
    'Watchful|The bell keeper|74|05163040|420 52 13 61 35 42 11 0',
    'Elegant|Theatre lights|80|03251430|742 53 46 79 854 62 35 4',
    'Urgent|News across the bridge|103|06235040|027 61 42 535 752 42 141 0',
    'Warm|Soup kitchen windows|68|03510240|245 7 53 12 457 64 21 0',
  ],
  [
    'Reflective|Light on the basin|64|05301430|75 24 53 4 18 64 32 0',
    'Watchful|Keeper of the gate|73|03150640|02 351 42 57 742 16 41 0',
    'Mystery|Lanterns on Wooded Island|62|01560340|427 81 52 36 24 53 12 0',
    'Elegant|Court in white|91|03251040|479 85 642 57 81 742 61 7',
    'Urgent|Against the turnstile|108|01532040|047 812 575 324 46 70 181 7',
    'Peril|A gust at the summit|89|06350140|704 61 35 72 47 31 214 0',
    'Warm|A ribbon for home|76|05031230|024 75 42 35 817 6 32 4',
  ],
  [
    'Reflective|The last transfer|61|05230140|40 57 64 3 42 115 41 0',
    'Watchful|Through the viaduct|80|01630540|042 31 16 35 74 52 14 0',
    'Mystery|Under the clock|69|03615240|402 53 61 32 75 46 21 0',
    'Elegant|Gloves and parasols|94|02103540|742 46 85 74 357 52 61 7',
    'Urgent|Catch the cable car|111|03561040|2472 53 72 163 51 420 641 7',
    'Peril|Sparks on the line|96|05630140|427 52 61 35 242 31 141 0',
    'Warm|Southbound in sunlight|74|03152040|47 53 18 75 69 74 12 0',
  ],
  [
    'Watchful|Footsteps on marble|72|03156040|024 53 31 25 61 42 14 0',
    'Urgent|The telegram|101|05623040|4275 20 16 46 531 24 61 0',
    'Peril|Storm shutters|86|03160540|407 53 14 61 242 50 41 0',
  ],
  [
    'Reflective|After the exhibition|64|03251040|724 53 64 2 31 47 81 7',
    'Watchful|Night watch at the pier|78|01503640|47 31 20 42 35 61 14 0',
    'Mystery|Blue glass at midnight|66|05360140|702 54 35 16 24 31 41 0',
    'Elegant|A silver invitation|88|02513040|024 64 79 81 537 42 61 7',
    'Urgent|Across the causeway|107|01352040|0472 31 53 752 46 42 181 7',
    'Peril|Above the water|91|06310540|420 16 35 131 742 52 14 0',
    'Warm|A kite by the lagoon|78|05312030|247 52 35 18 96 74 32 4',
  ],
]
export const movements = cycles.flatMap((list, j) =>
  list.map((line, i) => {
    const [mood, title, tempo, roots, tune] = line.split('|'),
      year = chicagoYears[j]
    const id = 'lake-' + year + '-' + mood.toLowerCase()
    const bpm = +tempo,
      source = 23 + j,
      seconds = +((16 * scenes[source - 1].span * 60) / bpm).toFixed(2)
    return {
      id,
      title,
      year,
      mood,
      source,
      bpm,
      role: 'Interlude',
      loop: true,
      seconds,
      arrangement: 'Chamber',
      roots,
      tune,
      articulation: (i + j) % 4,
    }
  }),
)
export function movement(id) {
  const row = movements.find((d) => d.id === id)
  const { source, mood, bpm, articulation } = row
  const { span: n, key } = scenes[source - 1]
  const mode = { Peril: 0, Watchful: 2, Mystery: 2, Urgent: 2, Reflective: 1, Elegant: 1, Warm: 1 }[mood]
  const scale = scales[mode]
  const near = (d, target) => {
    const p = key + scale[d % 7]
    return p + 12 * Math.round((target - p) / 12)
  }
  const events = [],
    first = row.tune.split(' ')
  const bridge = ['57 986 54 31', '53 18 765 41', '24 975 68 41', '53 75 98 64'][articulation].split(' ')
  const path = row.roots + ['3541', '3154', '2544', '3524'][articulation] + row.roots.slice(0, 2) + '40'
  const tune = [...first, ...bridge, ...first.slice(0, 2), articulation % 2 ? '461' : '21', '0']
  const brisk = bpm > 84
  const tonic = near(0, 63)
  const themes = (a) => a.split('').map((x) => tonic + 12 * Math.floor(+x / 7) + scale[x % 7])
  for (let b = 0; b < 16; b++) {
    const root = +path[b],
      end = b % 4 === 3,
      verse = Math.floor(b / 4),
      energy = [0.88, 1, 1.08, 0.94][verse] * (end ? 0.88 : 1)
    const add = (track, start, pitch, dur, v) => {
      const at = n * b + start
      events.push({
        at,
        off: at + dur,
        vel: Math.round(v * energy),
        track,
        note: pitch,
        ch: routes[3][track],
      })
    }
    const melody = themes(tune[b])
    const starts =
      melody.length === 1
        ? [0]
        : melody.length === 2
          ? [0, (b + articulation) % 2 ? 2 / 3 : 0.5]
          : melody.length === 4
            ? [0, 0.25, 0.375, 0.75]
            : brisk
              ? [0, 0.375, 0.625]
              : [0, 0.5, 0.75]
    const solo = [4, 0, 4, 0][(verse + articulation) % 4]
    melody.forEach((note, i) => {
      const at = starts[i] * n + 0.03 + 0.012 * Math.sin(b + 2 * i)
      const finish = (starts[i + 1] ?? 1) * n
      add(
        solo,
        at,
        note,
        finish - at - (i === melody.length - 1 ? (end ? 0.28 : 0.12) : 0.046),
        i ? 70 : 79,
      )
    })
    // Open fifths grow into the fuller middle voices, then thin for the cadence.
    add(1, 0.09, near(root, 51), n - 0.19, 54)
    add(2, 0.17, near(root + 4, 58), n - 0.31, 47)
    if (b % 4 !== 0 || verse === 2) add(3, 0.32, near(root + 2, 64), n - 0.51, 50)
    if (verse === 2 || b === 13) add(6, 0.23, near(root + 7, 60), n * 0.63, 44)
    if (b % 2 === 1 && b < 15) {
      add(5, n * 0.44, near(root + 4, 68), n * 0.24, 48)
      add(5, n * 0.7, near(root + 2, 68), n * 0.23, 45)
    }
    if ([2, 5, 8, 10, 14].includes(b)) {
      const top = near(root + 4, 75)
      add(7, n * 0.28, top, n * 0.42, 43)
      add(7, n * 0.72, near(root + 2, top - 3), n * 0.22, 46)
    }
    if (b === 15) add(3, 0.21, near(4, 68), n - 0.49, 40)
  }
  const held = new Map()
  const notes = events
    .sort((a, b) => a.at - b.at)
    .filter((e) => {
      const k = e.note + e.ch * 128
      if (held.get(k) > e.at) return false
      held.set(k, e.off)
      return true
    })
  return { id, source, mood, bpm, mode, articulation, loop: true, beats: n * 16, notes }
}
