export const $ = (id) => document.getElementById(id)
const paths = {
  home: 'M3 10 12 3l9 7v11h-7v-7h-4v7H3z',
  cloud: 'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8H6',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  mobile: 'M6 3q0-1 2-1h8q2 0 2 1v18q0 1-2 1H8q-2 0-2-1zM11 18h2',
  undo: 'M9 5L3 11 9 17M3 11h12a6 6 0 0 1 0 12',
  redo: 'M15 5l6 6-6 6M21 11H9a6 6 0 0 0 0 12',
  spark: 'M10 3l2.3 6.7L19 12l-6.7 2.3L10 21l-2.3-6.7L1 12l6.7-2.3ZM19 2v6m-3-3h6',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  trash: 'M3 6h18m-12 0V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  pen: 'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  star: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  camera:
    'M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7zM16 13a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  city: 'M2 21V10h6v11M8 21V5h7v16M11 5V2M15 21V8h5v13M1 21h22M11 9h1m-1 4h1m-1 4h1',
  sliders: 'M5 3v7m0 5v6M12 3v12m0 5v1M19 3v2m0 5v11M2 10h6v5H2zM9 15h6v5H9zM16 5h6v5h-6z',
  phones: 'M3 15v-3a9 9 0 1 1 18 0v3M3 14q0-2 2-2h3v9H6q-3 0-3-3zM21 14q0-2-2-2h-3v9h2q3 0 3-3z',
  folder: 'M3 5h7l2 2h9v12H3zM3 10h18',
  usb: 'M12 19V3m-2 2 2-3 2 3M12 16l-6-4V9m6 4 6-4V6M5 8h2v2H5zM17 5h2v2h-2zM14 20a2 2 0 1 0-4 0 2 2 0 0 0 4 0',
  gear: 'M9 4l1-2h4l1 2 2 1 2-.2 2 3.5-1.3 1.9v3.6l1.3 1.9-2 3.5-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2-3.5 1.3-1.9v-3.6L3 8.3l2-3.5L7 5zM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0',
  search: 'M17.5 10a7.5 7.5 0 1 0-15 0 7.5 7.5 0 0 0 15 0M16 16l5 5',
  keyboard: 'M2 5h20v14H2zM7 5v14m5 0V5m5 0v14M6 5v8h2V5m8 0v8h2V5',
  save: 'M5 3h11l5 5v13H3V3zM7 3v6h9V3M7 21v-8h10v8',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  prev: 'M4 5h2v14H4zM19 5v14L8 12z',
  next: 'M20 5h-2v14h2zM5 5v14l11-7z',
  play: 'M6.5 4 20 12 6.5 20Z',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  stop: 'M5 5H19V19H5Z',
  record: 'M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  infinity: 'M12 12C9 8 8 7 6 7a5 5 0 0 0 0 10c4 0 8-10 12-10a5 5 0 0 1 0 10c-2 0-3-1-6-5Z',
  route: 'M3 4h6v6H3zM15 14h6v6h-6zM6 10v7h9M15 7h5m-2.5-2.5v5',
  wave: 'M2 12h3l2-7 4 15 3-17 3 13 2-4h3',
  fx: 'M2 8h4l3 11 5-15 3 12 2-5h3',
  reset: 'M4 11a8 8 0 1 1 1 6M4 5v6h6',
  close: 'M5 5l14 14M19 5 5 19',
  power: 'M12 2v10M7 5a9 9 0 1 0 10 0',
  more: 'M9 6l6 6-6 6',
  eq: 'M4 9v6M9 4v16M14 7v10M19 10v4',
  pad: 'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  bass: 'M1 12C4-2 10-2 12 12s8 14 11 0',
  string: 'M3 18 18 3m-9 18L21 9M3 12l9-9M12 19l7-7',
  flute: 'M2 12h4l2-7 3 14 3-14 3 14 2-7h3',
  bell: 'M3 17h18l-3-5V9a6 6 0 0 0-12 0v3ZM10 20q2 3 4 0M12 3V1',
  pulse: 'M2 16h4V8h4v8h4V8h4v8h4',
  air: 'M2 9h12a3 3 0 1 0-3-3M2 13h17a3 3 0 1 0-3-3M5 17h8a3 3 0 1 1-3 3',
  check: 'M4 12l5 5L20 6',
  dot: 'M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
}
export function icon(n) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (['play', 'pause', 'stop', 'prev', 'next', 'record'].includes(n) ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[n] +
    '"/></svg>'
  )
}
export function icons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
    el.removeAttribute('data-icon')
  })
}
export const text = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export const pad = (x) => ('0' + x).slice(-2)
export const time = (t) => Math.floor(t / 60) + ':' + pad(Math.floor(t % 60))
export const titles = [
  'Expansive cosmic drones',
  'Shimmering ethereal textures',
  'Gentle electric piano and strings',
  'Slowly rolling warm layers',
  'Vintage electronic textures',
  'Mysterious echoes of ancient ruins',
  'Quiet reflections in neon rain',
  'Soft, weightless harmonies',
  'Crystalline textures',
  'Warm, hypnotic layers',
  'Organic woodland textures',
  'Expansive, resonant harmonies',
  'Retro-futuristic pulses',
  'Sparse and introspective',
  'Delicate evolving chimes',
  'Dark, deep resonances',
  'Warm melodic currents',
  'Surreal and hypnotic',
  'Rich cinematic layers',
  'Slowly evolving nocturnal textures',
  'The Chicago 4D title · Chamber arrangement',
  'Beethoven’s opening theme with a synth pulse',
]
export const keys = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
export const mood = ['Dark', 'Warm', 'Dreamy', 'Mystic', 'Bright']
export function art(id, thumb = false) {
  if (id >= 22) id = [10, 3, 9, 7, 20, 11, 12][id - 22]
  let i = id - 1,
    src = 'deep-space',
    w = 100,
    h = 100,
    x = 0,
    y = 0
  if (id > 0) {
    const b = id > 10
    if (b) i -= 10
    src = b ? 'scenes-b' : 'scenes-a'
    w = 202
    h = b ? 620 : 525
    x = i % 2 ? 99.5 : 0.5
    y = (b ? [0.4, 20.2, 40.1, 59.9, 79.8, 99.6] : [1.1, 25.9, 50.6, 75, 99.6])[Math.floor(i / 2)]
  }
  const style =
    "--src:url('art/" +
    src +
    ".png');--w:" +
    w +
    '%;--h:' +
    h +
    '%;--x:' +
    x +
    '%;--y:' +
    y +
    '%;--focus:' +
    ([0, 2, 7, 10, 11, 14, 15, 21].includes(id) ? 16 : 4) +
    '%'
  const a = '<i class="art" style="' + style + '"></i>'
  return thumb ? '<div class="thumb">' + a + '</div>' : a
}
export function range(el, update) {
  const paint = () =>
    el.style.setProperty('--pct', ((el.value - el.min) * 100) / (el.max - el.min) + '%')
  paint()
  el.oninput = () => {
    paint()
    update(Number(el.value))
  }
}
export function options(arr, value, base = 0) {
  return arr
    .map(
      (name, i) =>
        '<option value="' +
        (i + base) +
        '" ' +
        (i + base === value ? 'selected' : '') +
        '>' +
        text(name) +
        '</option>',
    )
    .join('')
}

titles.push(
  '1812 · Fort Dearborn and the river mouth',
  '1835 · Trade at the forks of the river',
  '1871 · A city on the edge of change',
  '1893 · The Columbian Exposition',
  '1893 · Downtown and the train to the fair',
  '1904 · Inside the Prairie Avenue houses',
  '1933 · A Century of Progress',
)
