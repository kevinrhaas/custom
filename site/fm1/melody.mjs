// The color belongs to the recurring musical phrase. Camera categories never
// enter this module. The same palette also renders older saved performances.
const palette = [
  ['Coral', '#ff997e'],
  ['Aqua', '#59e6dc'],
  ['Lilac', '#c1a0ff'],
  ['Gold', '#ffcf62'],
  ['Sky', '#7dbdff'],
  ['Lime', '#b8e678'],
  ['Rose', '#ff92c6'],
  ['Periwinkle', '#939cff'],
  ['Mint', '#87f6b1'],
  ['Apricot', '#ffba7f'],
  ['Orchid', '#e7a1ff'],
  ['Ice', '#a3ebff'],
]
export function tint(id) {
  const [name, hex] = palette[(id - 1) % palette.length]
  const round = Math.ceil(id / palette.length)
  return { name: name + (round === 1 ? '' : ' ' + round), hex }
}
export function coloredSave(s) {
  const c = s.camera
  if (!c || c.colors) return s
  const names = new Map()
  function color(label) {
    if (!label) return null
    if (!names.has(label)) names.set(label, tint(names.size + 1))
    return names.get(label).name
  }
  c.labels = c.labels.map(color)
  for (const t of c.themes || []) t.label = color(t.label)
  for (const f of c.form || [])
    if (f) {
      f.theme = color(f.theme)
      f.reply = color(f.reply)
      f.subjects = f.subjects.map(color)
    }
  c.colors = [...names.values()]
  return s
}

// Each figure begins on the tonic triad. The middle moves by step or third,
// and the ending can be handed to a second figure on the following bar.
const figures = [
  [0, 1, 2, 4],
  [2, 4, 3, 2],
  [4, 3, 2, 1],
  [2, 1, 0, 2],
  [0, 2, 4, 3],
  [4, 5, 4, 2],
  [2, 3, 4, 5],
  [0, 2, 1, 0],
  [4, 2, 1, 2],
  [2, 1, 2, 4],
  [0, -1, 0, 2],
  [4, 5, 6, 4],
  [2, 4, 5, 4],
  [0, 1, 2, 1],
  [4, 3, 4, 2],
  [2, 0, 1, 2],
]
export function motif(seed, items) {
  const start = seed % figures.length
  for (let i = 0; i < figures.length; i++) {
    const fig = figures[(start + i) % figures.length]
    if (!items.slice(-12).some((t) => t.cell.join() === fig.join())) return [...fig]
  }
  return [...figures[start]]
}
export const styles = [
  // The same attack pattern returns with each new phrase in a style.
  {
    name: 'Weightless',
    base: 7,
    bpm: 84,
    mode: 1,
    scale: [0, 2, 4, 5, 7, 9, 11],
    call: [0, 1, 2, 3.5],
    answer: [0, 1, 1.5, 2, 3],
    attack: 75,
    depth: 66,
  },
  {
    name: 'Nocturne',
    base: 2,
    bpm: 70,
    mode: 0,
    scale: [0, 2, 3, 5, 7, 8, 10],
    call: [0, 1.5, 2, 3],
    answer: [0, 0.5, 1, 2, 3],
    attack: 76,
    depth: 65,
  },
  {
    name: 'Glass pulse',
    base: 14,
    bpm: 92,
    mode: 4,
    scale: [0, 2, 4, 6, 7, 9, 11],
    call: [0, 0.5, 2, 3],
    answer: [0, 0.5, 1, 2, 3.5],
    attack: 83,
    depth: 68,
  },
  {
    name: 'Film score',
    base: 18,
    bpm: 78,
    mode: 2,
    scale: [0, 2, 3, 5, 7, 9, 10],
    call: [0, 1, 2, 3],
    answer: [0, 1, 1.5, 2, 3],
    attack: 60,
    depth: 67,
  },
]
export function voiceFor(scene, spec) {
  // Give the melodic voice a clear onset and short release. The string
  // part can sustain under it without obscuring successive attacks.
  scene.voice.name = ['Sea Glass', 'Night Felt', 'Prism Bell', 'Reed Song'][
    spec.mode === 1 ? 0 : spec.mode === 0 ? 1 : spec.mode === 4 ? 2 : 3
  ]
  scene.voice.feedback = 1
  scene.voice.ops.forEach((o, i) => {
    const mod = i % 2 === 0,
      p = i >> 1
    o[0] = spec.attack + p * 2
    o[1] = mod ? 53 : 43
    o[2] = 32
    o[3] = mod ? 63 : 56
    o[5] = mod ? 84 : 94
    o[6] = mod ? 65 : 84
    o[15] = mod ? 2 : 3
    o[16] = mod ? spec.depth + [-3, 2, 0][p] : [72, 84, 95][p]
    o[18] = mod ? [3, spec.mode === 4 ? 5 : 2, 1][p] : [2, 1, 1][p]
    o[20] = [9, 5, 7][p]
  })
  scene.fx = [1, 0, 86, 1, 1, 1, 63, 27, 0, 0, 30, 0, 0, 0, 0, 0, 0, 10, 20, 0, 0, 10, 20, 0]
  const roles = ['Pulse', 'Bass', 'Response', 'Viola', 'Melody', 'Harmony', 'Cello', 'Echo']
  scene.tracks.forEach((t, i) => {
    t.role = roles[i]
    t.vol = [78, 46, 38, 41, 99, 41, 39, 48][i]
    t.program = [-1, 70, 65, 66, 0, 74, 82, 69][i]
  })
}
const sections = ['Exposition', 'Development', 'Contrast', 'Return']
const progressions = [
  [0, 5, 0, 4, 0, 5, 3, 4],
  [3, 0, 1, 4, 3, 5, 1, 4],
  [5, 2, 3, 4, 5, 0, 3, 4],
  [0, 3, 0, 4, 0, 5, 4, 0],
]
const nameOf = (o) => tint(o.id).name
const mod = (n, d) => ((n % d) + d) % d
export function writeMusic(scene, spec) {
  const { bars, key, camera } = scene
  const pitch = (d) => 60 + key + 12 * Math.floor(d / 7) + spec.scale[mod(d, 7)]
  const octave = (d, target) => pitch(d) + 12 * Math.round((target - pitch(d)) / 12)
  const memory = new Map()
  let opening, lead, reply, baseLine, previous, answerLine, heardBack
  const sectionLength = bars / 4
  // Capture the opening two bars as played, including their syncopation.
  // The string answer can change under a literal return of that hook.
  const hook = []
  const isHook = (i) =>
    i < 4 || (bars > 8 && i >= bars * 0.75 && i < bars * 0.75 + 2) || (bars === 32 && i >= 12 && i < 14)
  const signature = [
    [0, 0.5, 1.5, 2, 3],
    [0, 1, 1.5, 2, 3.5],
    [0, 0.5, 1, 2, 3],
    [0, 0.5, 1.5, 2.5, 3],
  ][styles.indexOf(spec)]
  const rootAt = (i) => {
    if (isHook(i)) return i % 2 ? 5 : 0
    if (i === bars - 1) return 0
    if (i === bars - 2) return 4
    return progressions[Math.floor(i / sectionLength)][i % sectionLength]
  }
  const closeTo = (degrees, goal) =>
    degrees.reduce((a, b) => (Math.abs(a - goal) <= Math.abs(b - goal) ? a : b))
  function chordTone(root, goal) {
    const possible = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8].filter((d) =>
      [0, 2, 4].includes(mod(d - root, 7)),
    )
    return closeTo(possible, goal)
  }
  function choose(i, parts) {
    const visible = new Set(parts.map((o) => o.id))
    for (const o of parts) {
      let m = memory.get(o.id)
      if (!m) {
        m = { ...o, plays: 0, answers: 0, entered: i }
        memory.set(o.id, m)
        const label = nameOf(o)
        camera.labels.push(label)
        camera.colors.push(tint(o.id))
        camera.themes.push({ label, cell: [...o.cell] })
      }
      if (m.visits !== o.visits) {
        m.entered = i
        m.returned = i
      }
      Object.assign(m, o, { last: i })
    }
    // Never splice a new detection into a phrase already in progress.
    if (i % 2 === 0) {
      const pool = [...memory.values()]
      const rank = (o) =>
        (visible.has(o.id) ? 8 : 0) + (i - o.entered < 2 ? 3 : 0) + o.size * 2 - o.plays * 2
      const current = pool
        .filter((o) => visible.has(o.id) || !visible.size)
        .sort((a, b) => rank(b) - rank(a) || a.id - b.id)
      opening ??= current[0]
      const reprise = isHook(i) || i === bars - 2
      const repeat =
        sectionLength >= 4 &&
        i % 4 === 2 &&
        visible.has(lead?.id) &&
        !current.some((o) => o !== lead && i - o.entered < 2)
      const prior = lead
      lead = reprise ? opening : repeat ? lead : current[0] || opening
      if (lead) {
        lead.plays++
        const candidates = pool.filter(
          (o) => o !== lead && (visible.has(o.id) || i - o.last <= 4 || !visible.size),
        )
        // A just-departed lead can finish its thought in the answering voice.
        const priority = (o) =>
          (i - o.entered < 2 ? 4 : 0) + (o === prior ? 2 : 0) + (visible.has(o.id) ? 1 : 0) - o.answers
        reply = candidates.sort((a, b) => priority(b) - priority(a) || a.id - b.id)[0]
        if (reply) reply.answers++
        heardBack = [lead, reply].some((o) => o && i - o.returned <= 2)
      }
    }
    return visible
  }
  function bar(i, parts) {
    const row = (camera.rows[i] = []),
      visible = choose(i, parts)
    const phase = Math.floor(i / sectionLength),
      root = rootAt(i),
      last = i === bars - 1
    const call = i % 2 === 0,
      chorus = isHook(i)
    const shape = last ? 0.76 : [0.91, 1, 0.86, 0.96][phase]
    const main = lead?.cell || [0, 1, 2, 4],
      other = reply?.cell || main

    const tag = lead ? nameOf(lead) : 'Prelude'
    camera.form[i] = {
      movement: sections[phase],
      hook: chorus,
      theme: tag,
      reply: reply ? nameOf(reply) : null,
      memory: !!lead && (!visible.has(lead.id) || (!!reply && !visible.has(reply.id))),
      returning: !!heardBack,
      subjects: parts.map(nameOf),
    }
    const put = (track, at, note, dur, strength) => {
      row.push({ track, at, note, beats: Math.min(dur, 3.97 - at), vel: Math.round(strength * shape) })
    }
    // Double the first attack to make a rhythmic signature. In the middle,
    // vary the ending of this figure using the answering color's interval.
    let line, gates
    if (chorus) {
      if (i === 0) {
        line = [main[0], main[0], main[1], main[2], main[3]]
        gates = signature
      } else if (i === 1) {
        // A small arch over the relative chord leads back toward the call.
        const up = main[3] >= 3
        const rise = other[1] > other[0]
        line = up ? (rise ? [5, 6, 7, 5, 3] : [5, 4, 2, 0, 1]) : rise ? [2, 3, 4, 2, 1] : [2, 1, 0, 2, 3]
        line[4] = main[0] + (line[3] > main[0] ? 1 : -1)
        gates = spec.answer
      } else {
        line = hook[i % 2].line.slice()
        gates = hook[i % 2].gates
      }
    } else if (call) {
      const first = chordTone(root, main[0])
      line = main.map((d) => d + first - main[0])
      line[2] = chordTone(root, line[2])
      if (phase === 1) line[3] = line[2] + Math.sign(other[1] - other[0])
      if (phase === 2) line[1] = line[0] + Math.sign(main[1] - main[0])
      gates = spec.call
      if (phase === 1 && i % 4 === 0) {
        line.unshift(line[0])
        gates = signature
      }
      if (i === bars - 2) {
        const openingNote = hook[0].line[0]
        line = [openingNote, openingNote, openingNote >= 2 ? openingNote - 1 : 2, 1, -1]
        gates = signature
      }
    } else {
      const a = chordTone(root, baseLine.at(-1))
      const shift = other[1] - other[0]
      const b = a + other[2] - other[0]
      const end = chordTone(root, a + other[3] - other[0])
      const destination =
        i === bars - 3 || isHook(i + 1)
          ? hook[0].line[0]
          : chordTone(rootAt(Math.min(i + 1, bars - 1)), main[0])
      // Place the answering fragment on the chord, then lead into the
      // next question with a step or common tone.
      line = [a, a + shift, b, end, end + (Math.sign(destination - end) || Math.sign(b - end) || 1)]
      if (phase === 2 && i % 4 === 3) line[1] = a + Math.sign(shift)
      if (i === bars - 3 || isHook(i + 1)) {
        line[3] = Math.round((b + destination) / 2)
        line[4] = destination + (line[3] > destination ? 1 : -1)
      }
      gates = spec.answer
      if (last) {
        line = [0]
        gates = [0]
      }
    }
    // Aim for singable intervals, including across a change of subject.
    // The final leading tone must resolve to the tonic.
    for (let j = 0; j < line.length; j++) {
      let d = Math.min(8, Math.max(-2, line[j]))
      if (previous !== undefined && !last) {
        while (Math.abs(pitch(d) - pitch(previous)) > 7) d += Math.sign(previous - d)
      }
      if (chorus && i >= 2) d = line[j]
      if (
        j > 0 &&
        d === previous &&
        i < bars - 2 &&
        !(gates === signature && j === 1) &&
        !(chorus && i >= 2)
      ) {
        const toward = Math.sign((line[j + 1] ?? 0) - d) || 1
        d = d >= 8 ? 7 : d <= -2 ? -1 : d + toward
      }
      line[j] = d
      previous = d
      const end = gates[j + 1] ?? 4
      const anchor = gates === signature && j === 0
      const articulation = anchor ? 0.72 : j === line.length - 1 ? 0.83 : 0.94
      put(
        4,
        gates[j],
        pitch(d),
        (end - gates[j]) * (last ? 0.91 : articulation),
        j === 0 ? 96 : gates[j] === 2 ? 91 : 84,
      )
    }
    if (i < 2) hook.push({ line: line.slice(), gates })
    if (call) baseLine = line
    const bottom = octave(root, 41)
    put(1, 0, bottom, 3.82, 67)
    put(5, 0, octave(root + 4, 59), 3.8, 55)
    put(3, 0.5, octave(root + 2, 62), 3.26, 60)
    if (i % 2 === 0 || phase === 1) put(6, 2, octave(root, 51), 1.82, 48)
    // The four quiet quarter notes continue across changes of subject.
    // The cadence sustains in place of a further pickup.
    const pulse = phase === 2 ? [0, 2, 4, 2] : [0, 4, 2, 4]
    for (let beat = 0; beat < (last ? 1 : 4); beat++) {
      const length = last ? 3.5 : 0.62
      const tones = [pulse[beat], 0, 2, 4].map((d) => octave(root + d, 53))
      // Keep the pulse audible if a low melody note crosses its register.
      const tone = tones.find(
        (p) =>
          !row.some(
            (e) => e.track === 4 && e.note === p && beat < e.at + e.beats && e.at < beat + length,
          ),
      )
      put(0, beat, tone ?? tones[0] - 12, length, [76, 63, 70, 62][beat])
    }
    if (last) {
      put(2, 0.5, octave(root + 4, 66), 2.96, 43)
    } else {
      // Delay the echo into spaces between melody attacks. Preserve the
      // second color's opening interval and leave room at phrase endings.
      const onset = call ? [1.5, 2.5, 3.5] : [1.5, 2.5]
      const free = onset.filter((t) => !gates.includes(t))
      const start = chordTone(root, other[0])
      free.forEach((at, n) => {
        let d = start + other[n] - other[0]
        const sounding = line[gates.findLastIndex((t) => t <= at)]
        if ([1, 6].includes(mod(sounding - d, 7))) d = chordTone(root, sounding - 2)
        const note = octave(d, answerLine ?? 60)
        answerLine = note < 53 ? note + 12 : note > 66 ? note - 12 : note
        put(2, at, answerLine, 0.46, reply ? 54 : 46)
      })
      if (i > 0 && i < bars - 2 && (!call || phase === 1)) {
        put(7, 3, octave(root + 4, 78), 0.72, phase === 1 ? 50 : 43)
      }
    }
    // A grouped channel cannot retrigger an already held pitch. Reserve
    // melody and pulse first, then fit supporting voices around them.
    const priority = [4, 0, 1, 2, 3, 5, 6, 7]
    const kept = []
    for (const track of priority)
      for (const e of row.filter((n) => n.track === track)) {
        if (!kept.some((k) => k.note === e.note && k.at < e.at + e.beats && e.at < k.at + k.beats))
          kept.push(e)
      }
    camera.rows[i] = kept.sort((a, b) => a.at - b.at)
  }
  return bar
}
