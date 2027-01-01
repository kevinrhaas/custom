import { createFace } from './panel-face.mjs?v=follow1'
import { finish } from './panel-finish.mjs'
import { padNotes } from './panel-monitor.mjs'
import { createFollower } from './panel-follow.mjs'
import { keys, icon, time } from './ui.mjs?v=home1'

const name = (pitch) => keys[pitch % 12] + (Math.floor(pitch / 12) - 1)
const labels = Array.from({ length: 27 }, (_, i) => name(53 + i))
// Show the whole piano when octave folding would hide a doubled pitch.
// Widen the endpoints if a MIDI score uses notes outside an 88-key piano.
function piano(container) {
  const black = (n) => [1, 3, 6, 8, 10].includes(n % 12)
  let lower = 21,
    upper = 108,
    keys = new Map(),
    held = []
  return (notes) => {
    if (!keys.size || notes.some((n) => n < lower || n > upper)) {
      lower = Math.min(lower, ...notes)
      upper = Math.max(upper, ...notes)
      if (black(lower)) lower--
      if (black(upper)) upper++
      const range = Array.from({ length: upper - lower + 1 }, (_, i) => i + lower)
      const width = 100 / range.filter((n) => !black(n)).length
      let x = 0
      const layout = document.createDocumentFragment()
      keys.clear()
      for (const n of range) {
        const key = document.createElement('i')
        key.className = black(n) ? 'accidental' : 'natural'
        key.dataset.pitch = n
        key.style.left = (x - (black(n) ? 0.32 : 0)) * width + '%'
        key.style.width = (black(n) ? 0.64 : 1) * width + '%'
        if (!black(n)) x++
        if (n % 12 === 0) key.textContent = name(n)
        keys.set(n, key)
        layout.append(key)
      }
      container.replaceChildren(layout)
    }
    for (const n of held) keys.get(n).classList.remove('on')
    for (const n of notes) keys.get(n).classList.add('on')
    held = notes
  }
}
export function libraryKeys(song, review, player) {
  const recording = !player
  const timeline = recording ? createFollower(song, { recording: true }) : null
  const bar = document.createElement('div')
  bar.className = 'followBar'
  bar.innerHTML = `<div inert class="followKeys"></div>
    <div class="followPiano" aria-hidden="true"></div>
    <div class="followInfo"><div class="followHead"><b>${icon('keyboard')} FM-1</b><button class="followRange" aria-pressed="false">All octaves</button><button class="followZoom" aria-label="Enlarge keyboard" aria-pressed="false">Enlarge</button></div>
    <div class="followNames"></div>
    <span>${recording ? 'Score synced to recording' : 'Playing notes'} · Keys repeat by octave</span></div>`
  const strip = bar.querySelector('.followKeys'),
    face = createFace(strip)
  strip.firstChild.dataset.color = finish()
  const box = bar.querySelector('.followNames')
  const size = bar.querySelector('.followZoom')
  const wide = bar.querySelector('.followRange')
  const showPiano = piano(bar.querySelector('.followPiano'))
  wide.onclick = () => {
    const all = bar.classList.toggle('allOctaves')
    wide.setAttribute('aria-pressed', all)
    wide.textContent = all ? 'FM-1 keys' : 'All octaves'
    if (all) showPiano(last)
  }
  size.onclick = () => {
    const big = bar.classList.toggle('followBig')
    size.textContent = big ? 'Compact' : 'Enlarge'
    size.setAttribute('aria-label', size.textContent + ' keyboard')
    size.setAttribute('aria-pressed', big)
  }
  let frame,
    previous,
    last = []
  function draw() {
    if (!bar.isConnected) return
    const beat = player?.beat
    const now = recording
      ? timeline.at(review.currentTime)
      : [
          ...new Set(
            [...player.active, ...player.tails]
              .filter((e) => e.at <= beat && beat < e.off)
              .map((e) => e.note),
          ),
        ].sort((a, b) => a - b)
    const signature = now.join(',')
    if (signature !== previous) {
      previous = signature
      last = now
      if (bar.classList.contains('allOctaves')) showPiano(now)
      const mapped = padNotes(now)
      const letters = labels.map((label, i) => (mapped.has(i) ? name(mapped.get(i)[0]) : label))
      face.refresh({
        active: [...mapped.keys()],
        legends: true,
        letters,
        notes: [],
        soundingNotes: new Map([...mapped].map(([i, pitches]) => [i, pitches.map(name)])),
      })
      box.textContent = now.map(name).join('  ') || '—'
    }
    if (player) {
      const elapsed = document.getElementById('sampleTime')
      if (elapsed) elapsed.textContent = time(player.elapsed)
    }
    frame = requestAnimationFrame(draw)
  }
  return {
    mount(root) {
      cancelAnimationFrame(frame)
      root.append(bar)
      draw()
    },
    destroy() {
      cancelAnimationFrame(frame)
      face.destroy()
      bar.remove()
    },
  }
}
