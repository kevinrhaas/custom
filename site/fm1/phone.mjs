// Convert the actual performed notes. Re-running detection or the phrase generator
// would lose the player's timing, entrances and recurring themes.
import { arranger } from './camera.mjs?v=canvas1'
import { styles, tint } from './melody.mjs'
export function phoneSong(take) {
  const { bars, bpm, key = 2, style, date } = take
  const idx = styles.findIndex((s) => s.name === style)
  function check(ok) {
    if (!ok) throw Error('Invalid phone score')
  }
  const within = (n, min, max) => Number.isInteger(n) && n >= min && n <= max
  check(
    idx >= 0 &&
      within(key, 0, 11) &&
      within(bpm, 30, 160) &&
      Array.isArray(bars) &&
      within(bars.length, 1, 16),
  )
  const savedAt = Math.round((date + 978307200) * 1000)
  check(Number.isFinite(date) && savedAt > 0 && savedAt < Date.now() + 86400000)
  const label = new Date(savedAt).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  const { scene: s } = arranger(null, idx, key, bars.length, bpm, style + ' · ' + label)
  const palette = Array.from({ length: 256 }, (_, i) => tint(i + 1))
  const color = (name) => {
    if (!name) return null
    const swatch = palette.find((x) => x.name === name)
    if (!swatch) return 'Prelude'
    if (!s.camera.labels.includes(name)) {
      s.camera.labels.push(name)
      s.camera.colors.push(swatch)
    }
    return name
  }
  for (const [i, b] of bars.entries()) {
    check(Array.isArray(b.notes) && b.notes.length <= 200)
    s.camera.rows[i] = b.notes.map((n) => {
      check(
        within(n.track, 0, 7) &&
          within(n.pitch, 1, 127) &&
          within(n.velocity, 1, 127) &&
          Number.isFinite(n.at) &&
          n.at >= 0 &&
          n.at < 4 &&
          Number.isFinite(n.length) &&
          n.length > 0 &&
          n.length <= 8,
      )
      return { track: n.track, note: n.pitch, vel: n.velocity, at: n.at, beats: n.length }
    })
    const theme = color(b.theme),
      reply = color(b.answer)
    s.camera.form.push({
      theme,
      reply,
      hook: !!b.hook,
      movement: ['Exposition', 'Development', 'Contrast', 'Return'].includes(b.section)
        ? b.section
        : 'Phrase',
      subjects: [theme, reply].filter(Boolean),
    })
  }
  // Hardware performance velocity already includes gain and intensity.
  s.tracks.forEach((t) => (t.vol = 80))
  Object.assign(s, { savedAt, fromPhone: true, intensity: 65, route: 0 })
  return s
}
