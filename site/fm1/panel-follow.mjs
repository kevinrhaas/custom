import { scenes } from './engine.mjs?v=orange1'
import { score } from './files.mjs?v=orange1'

// Follow the MIDI gates that drove the performance, independent of the audio
// path. Synth envelopes, room reflections and MP3 padding aren't new key presses.
export function createFollower(song, { recording = false } = {}) {
  const s = recording ? scenes[song.id] : song
  // Player changes the length of the two fixed scores when the tempo changes.
  // Saved clips and camera takes already store their adjusted duration.
  const fixed = s.bars && !s.arr && !s.camera
  const duration = fixed ? (s.duration * scenes[s.id].bpm) / s.bpm : s.duration || 60

  // Direct USB takes left room at the end for the release. The eight chamber
  // mixes used the full ensemble score, including the doubled bow/reed parts.
  // Library auditions of saved songs always use the eight-channel sample route.
  const direct = recording && !s.chamber
  const route = !recording ? 2 : direct ? 1 : 3
  const lastAttack = direct ? (s.duration ? duration - 2 : 54.8) : duration
  const lastRelease = direct ? (s.duration ? duration - 1 : 56.6) : duration
  const byPitch = new Map()
  const events = score(s, route, duration).sort((a, b) => a.at - b.at)

  // Merge overlapping unisons on different tracks. Each pair of boundaries
  // denotes a half-open interval [key down, key up) for a single piano key.
  for (const e of events) {
    const start = (e.at * 60) / s.bpm
    const end = Math.min(lastRelease, (e.off * 60) / s.bpm)
    if (start > lastAttack || start >= end || e.note < 0 || e.note > 127) continue
    const spans = byPitch.get(e.note)
    if (!spans) byPitch.set(e.note, [start, end])
    else if (start > spans.at(-1)) spans.push(start, end)
    else spans[spans.length - 1] = Math.max(spans.at(-1), end)
  }
  const keys = [...byPitch.keys()].sort((a, b) => a - b)

  // Use absolute playback time so dragging the scrubber in either direction,
  // switching examples at matched times and backgrounding the tab need no reset.
  function at(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0 || seconds >= duration) return []
    return keys.filter((pitch) => {
      const edges = byPitch.get(pitch)
      let low = 0,
        high = edges.length
      while (low < high) {
        const mid = (low + high) >>> 1
        if (edges[mid] <= seconds) low = mid + 1
        else high = mid
      }
      return low % 2 === 1
    })
  }
  return { at, duration }
}
