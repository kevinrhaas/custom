// Vector display in the face's native 176 × 176 drawing space. No animation
// loop here. The playhead, note list and lamps follow their actual events.
const dark = '#142d33',
  ink = '#0d252b',
  light = '#d2f8e9',
  glow = '#8fe7d1',
  faint = '#9bbfc1'
const amber = '#ffbf7c',
  dim = '#345159',
  grid = '#26454c'
const lastPaint = new WeakMap()
const num = (x) => (Number.isFinite(+x) ? +x : 0)
const unit = (x) => Math.max(0, Math.min(1, num(x)))
const pad = (n, len = 2) => String(n).padStart(len, '0')
const note = (n) =>
  ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][n % 12] + (Math.floor(n / 12) - 1)
const escape = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const box = (x, y, w, h, fill) =>
  `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="${fill}"/>`
function label(x, y, value, size = 15, fill = light, anchor = 'middle', width = 160) {
  const str = String(value ?? '')
    .trim()
    .slice(0, 30)
  const px = Math.min(size, width / Math.max(1, 0.61 * str.length))
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${px}">${escape(str)}</text>`
}
function trace(points, marks = false) {
  const p = points.map(([x, y]) => [Math.round(x), Math.round(y)])
  return (
    `<polyline points="${p.join(' ')}" fill="none" stroke="${glow}" stroke-width="2.5" stroke-linejoin="round"/>` +
    (marks ? p.map(([x, y]) => box(x - 2, y - 2, 5, 5, amber)).join('') : '')
  )
}
function scope() {
  let s = box(7, 55, 162, 46, ink)
  for (let i = 0; i < 8; i++) s += box(18 + 20 * i, 57, 1, 42, grid)
  return s + box(8, 78, 160, 1, dim)
}
function osc(v) {
  const wave = v.lfo?.[5] ?? 4,
    cycles = 1 + 2 * unit((v.lfo?.[0] ?? 24) / 99)
  const hold = [0.08, 0.7, 0.27, 0.88, 0.5, 0.69, 0.17, 0.41, 0.8, 0.23, 0.67, 0.42]
  const points = []
  for (let j = 0; j <= 78; j++) {
    const p = (j / 78) * cycles,
      f = p % 1
    const y = [
      1 - Math.abs(f * 2 - 1),
      1 - f,
      f,
      f < 0.5 ? 1 : 0,
      0.5 + 0.5 * Math.sin(2 * Math.PI * p),
      hold[Math.floor(p * 3)],
    ][wave]
    points.push([10 + j * 2, 96 - unit(y) * 36])
  }
  return scope() + trace(points)
}
function contour(env) {
  // Segment widths illustrate relative rates. FM time also depends on the
  // distance between levels, so the chart has no seconds scale.
  const times = env.slice(0, 4).map((r) => 12 + 99 - num(r)),
    total = times.reduce((x, y) => x + y, 0)
  const height = (i) => 96 - 36 * unit(env[i] / 99)
  let x = 11
  return (
    scope() +
    trace([[11, height(7)], ...times.map((t, i) => [(x += (154 * t) / total), height(4 + i)])], true)
  )
}
function adsr(knobs) {
  const [a, d, s, r] = knobs.map((k) => unit(k?.value / 100))
  const steps = [12 + 35 * a, 12 + 35 * d, 24, 12 + 35 * r]
  const scale = 154 / steps.reduce((x, y) => x + y, 0),
    y = 96 - 36 * s
  return (
    scope() +
    trace(
      [
        [11, 96],
        [11 + steps[0] * scale, 60],
        [11 + (steps[0] + steps[1]) * scale, y],
        [165 - steps[3] * scale, y],
        [165, 96],
      ],
      true,
    )
  )
}
function levels(v, selected = 0, home = false) {
  let s = ''
  const top = home ? 59 : 55,
    count = home ? 10 : 7
  for (let i = 0; i < 6; i++) {
    const idx = 5 - i,
      x = 10 + i * 27
    const amount = Math.round(unit(v.ops?.[idx]?.[16] / 99) * count)
    const enabled = ((v.operatorEnable ?? 63) >> idx) & 1
    const col = selected === i + 1 ? amber : glow
    for (let j = 0; j < count; j++) {
      const c = enabled && j < amount ? col : dim
      s += box(x, top + 6 * (count - 1 - j), 21, 4, c)
    }
    if (home) s += label(x + 10, 136, enabled ? i + 1 : '×', 15, enabled ? faint : amber)
    else if (selected === i + 1) s += box(x, 98, 21, 2, amber)
  }
  return s
}
function chain(fx, page) {
  const names = ['FLT', 'REV', 'DLY', 'DST', 'CHO', 'PHS']
  return names
    .map((n, i) => {
      const x = 7 + (i % 3) * 55,
        y = 55 + 25 * Math.floor(i / 3)
      const on = !!fx?.[i * 4],
        here = i === page
      return (
        box(x, y, 52, 21, here ? amber : on ? glow : grid) +
        box(x + 5, y + 8, 5, 5, on ? ink : dim) +
        label(x + 31, y + 16, n, 15, here || on ? ink : faint)
      )
    })
    .join('')
}
function steps(q) {
  const head = num(q.step),
    start = Math.floor(head / 16) * 16
  let s = ''
  for (let i = 0; i < 16; i++) {
    const at = start + i,
      x = 8 + i * 10,
      on = q.filled?.[at],
      selected = at === head
    s += box(x, 56, 8, 22, selected ? amber : at >= q.length ? ink : on ? glow : dim)
    if (selected || i % 4 === 0) s += box(x, 80, 8, 2, selected ? amber : faint)
  }
  return (
    s +
    label(
      8,
      100,
      (q.recording ? 'REC' : q.playing ? 'RUN' : 'STEP') + ' ' + pad(head + 1),
      15,
      q.recording ? amber : glow,
      'start',
    ) +
    label(168, 100, num(q.bpm) + ' BPM', 15, light, 'end')
  )
}
function pitchList(notes) {
  const list = notes.slice(0, 4).map(note).join(' ')
  return list + (notes.length > 4 ? ' +' + (notes.length - 4) : '')
}
function keyboard(notes) {
  const pcs = new Set(notes.map((n) => n % 12))
  let s = ''
  for (const [i, k] of [0, 2, 4, 5, 7, 9, 11].entries())
    s += box(8 + i * 23, 55, 21, 44, pcs.has(k) ? amber : light)
  for (const [i, k] of [
    [1, 1],
    [2, 3],
    [4, 6],
    [5, 8],
    [6, 10],
  ]) {
    const x = 8 + i * 23 - 8
    s += box(x - 1, 55, 16, 28, dark) + box(x + 1, 55, 12, 26, pcs.has(k) ? amber : ink)
  }
  return s
}
const shortNames = {
  __proto__: null,
  'A ModSens': 'AMS',
  'Pitch Sens': 'PMS',
  'Osc Sync': 'OSC',
  'LFO Sync': 'SYNC',
  'Break Point': 'BRK',
  'L Curve': 'L CRV',
  'R Curve': 'R CRV',
  'L Depth': 'L DEP',
  'R Depth': 'R DEP',
  'Out Level': 'OUT',
  'Rate Scale': 'SCALE',
  'Osc Mode': 'MODE',
  Algorithm: 'ALG',
  Velocity: 'VEL',
  Feedback: 'FDBK',
  Transpose: 'TRNS',
  Sustain: 'SUS',
  Decay: 'DEC',
  Attack: 'ATK',
  Release: 'REL',
  Cutoff: 'CUT',
  Pattern: 'PATT',
  Detune: 'DTN',
  Octave: 'OCT',
  Coarse: 'CRS',
  Tempo: 'BPM',
}
const shortValues = {
  __proto__: null,
  'Sample & hold': 'S&H',
  'Low pass': 'LP',
  'Band pass': 'BP',
  'High pass': 'HP',
  Triangle: 'Tri',
  'Saw up': 'Saw↑',
  'Saw down': 'Saw↓',
  Square: 'Sqr',
  Inclusive: 'Incl',
  Exclusive: 'Excl',
  Random: 'Rand',
  Repeat: 'Rpt',
}
function dialStrip(knobs) {
  return knobs
    .map((k, i) => {
      if (!k) return ''
      const x = i * 43 + 3,
        name = String(k.name ?? 'K' + (i + 1))
      const title = shortNames[name] ?? name.replace(/^Level /, 'L').replace(/^Rate /, 'R')
      let value = String(k.display ?? k.value ?? '–')
        .replace(' BPM', '')
        .replace(' Hz', '')
        .replace(' st', '')
      value = shortValues[value] ?? value
      if (value.length > 7) value = value.slice(0, 6) + '…'
      const amount = unit((k.value - k.min) / (k.max - k.min))
      return (
        box(x + 3, 109, 35, 3, dim) +
        box(x + 3, 109, Math.round(35 * amount), 3, glow) +
        label(x + 20, 125, title.slice(0, 6).toUpperCase(), 12, faint, 'middle', 39) +
        label(x + 20, 143, value, 15, light, 'middle', 40)
      )
    })
    .join('')
}
function performance(voice, active) {
  const alg = 'ALG ' + pad(num(voice.algorithm))
  const header = active.length
    ? label(88, 46, pitchList(active), 19, amber)
    : label(10, 46, alg, 16, light, 'start') +
      label(166, 46, 'FB ' + num(voice.feedback), 16, faint, 'end')
  return header + levels(voice, 0, true)
}
export function paintLCD(
  screen,
  {
    voice = {},
    fx = [],
    preset,
    live,
    mode = 'home',
    page = 0,
    total = 1,
    title,
    dials = {},
    active = [],
    operator = 1,
    sequence = {},
    flash,
  },
) {
  const knobs = [dials.k1, dials.k2, dials.k3, dials.k4]
  const notes = Array.from(new Set(active))
    .filter((n) => Number.isInteger(n) && n >= 0 && n < 128)
    .sort((a, b) => a - b)
  const numText = Number.isInteger(preset) && preset > 0 ? pad(preset, 3) : 'FM'
  const name = String(voice.name || 'Untitled').slice(0, 10)
  const heading = String(title || mode)
  const source = live ? 'USB' : 'WEB'
  let s =
    box(0, 0, 176, 176, dark) +
    box(0, 0, 176, 25, glow) +
    box(4, 4, 37, 17, ink) +
    label(22, 18, numText, 15, light) +
    label(46, 18, name, 18, ink, 'start', 126)
  if (mode === 'home' && flash) {
    s +=
      label(88, 66, flash.name, 19, amber, 'middle', 154) +
      label(88, 113, flash.display, 38, light, 'middle', 154)
    const dial = Object.values(dials).find((k) => k?.name === flash.name)
    if (dial) {
      const amount = unit((dial.value - dial.min) / (dial.max - dial.min))
      s += box(9, 133, 158, 5, dim) + box(9, 133, Math.round(158 * amount), 5, amber)
    }
  } else if (mode === 'home') s += performance(voice, notes)
  else {
    let caption = heading,
      graph = ''
    if (mode === 'edit') {
      if (operator <= 6) caption = 'OP' + num(operator) + ' ' + heading.replace(/^Operator /i, '')
      if (operator === 8 && page === 1) {
        caption = 'Voice tools'
        graph = ['INIT', 'NAME', 'COPY']
          .map((n, i) => box(7 + 55 * i, 59, 52, 38, dim) + label(33 + 55 * i, 84, n, 15))
          .join('')
      } else if (operator === 7) graph = contour(voice.pitch ?? [85, 63, 63, 63, 50, 50, 50, 50])
      else if (operator <= 6 && voice.ops?.[6 - operator] && (page === 1 || page === 2))
        graph = contour(voice.ops[6 - operator])
      else graph = levels(voice, operator)
    } else if (mode === 'lfo') graph = osc(voice)
    else if (mode === 'env') graph = adsr(knobs)
    else if (mode === 'fx') graph = chain(fx, page)
    else if (mode === 'seq') {
      caption = 'PAT ' + pad(num(sequence.pattern)) + '  ' + pad(num(sequence.length)) + ' STEPS'
      graph = steps(sequence)
    } else if (mode === 'arp') {
      caption = notes.length ? pitchList(notes) : sequence.latched ? 'ARP HOLD' : 'PLAY A CHORD'
      graph = keyboard(notes)
    } else graph = notes.length ? keyboard(notes) : levels(voice)
    // Keep the graph visible as the player shapes the sound.
    s += label(88, 46, caption, 16, light) + graph
    s += flash
      ? label(88, 119, flash.name, 16, amber) + label(88, 144, flash.display, 24, light)
      : dialStrip(knobs)
  }
  const modeText =
    (total > 1 ? num(page) + 1 + '/' + num(total) + ' ' : '') + String(mode).slice(0, 5).toUpperCase()
  s +=
    box(0, 151, 176, 25, dim) +
    label(8, 169, modeText, 16, light, 'start', 106) +
    box(121, 155, 47, 17, live ? amber : glow) +
    label(144, 169, source, 15, ink)
  const description = [
    numText,
    name,
    modeText,
    title,
    live ? 'USB FM-1' : 'Browser preview',
    flash?.name,
    flash?.display,
  ]
    .filter(Boolean)
    .join(' · ')
  const content = `<title>${escape(description)}</title>${s}`
  if (lastPaint.get(screen) === content && screen.firstChild) return
  lastPaint.set(screen, content)
  screen.innerHTML = `<svg viewBox="0 0 176 176" xmlns="http://www.w3.org/2000/svg" role="img"
    style="display:block;width:100%;height:100%;font-family:ui-monospace,Menlo,monospace;font-weight:700"
    shape-rendering="crispEdges">${content}</svg>`
}
