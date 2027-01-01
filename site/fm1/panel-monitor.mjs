// Interpreting an incoming note never triggers the sound engine. Local control
// already plays the instrument and a MIDI echo would double every keystroke.
export class MidiKeys {
  channels = Array.from({ length: 16 }, () => ({ down: new Set(), held: new Set(), sustain: false }))
  receive([status, pitch, value]) {
    if (status === 255) {
      this.clear()
      return true
    }
    const op = status & 240,
      ch = this.channels[status & 15]
    if (
      !Number.isInteger(pitch) ||
      pitch < 0 ||
      pitch > 127 ||
      !Number.isInteger(value) ||
      value < 0 ||
      value > 127
    )
      return false
    if (op === 144 && value) {
      ch.down.add(pitch)
      ch.held.delete(pitch)
    } else if (op === 128 || op === 144) {
      if (ch.down.delete(pitch) && ch.sustain) ch.held.add(pitch)
    } else if (op === 176 && (pitch === 64 || pitch === 121)) {
      ch.sustain = pitch === 64 && value >= 64
      if (!ch.sustain) ch.held.clear()
    } else if (op === 176 && (pitch === 120 || pitch === 123)) {
      ch.down.clear()
      ch.held.clear()
    } else return false
    return true
  }
  clear() {
    for (const ch of this.channels) {
      ch.held.clear()
      ch.down.clear()
      ch.sustain = false
    }
  }
  get pitches() {
    return this.channels.flatMap((ch) => [...ch.down, ...ch.held])
  }
}

// The face has 27 pads. Fold only outlying notes by whole octaves and
// keep the exact pitches for the LCD, accessible labels and note readout.
export function padNotes(pitches, base = 53) {
  const index = new Map()
  for (const pitch of pitches) {
    let i = pitch - base
    if (i < 0) i += 12 * Math.ceil(-i / 12)
    if (i > 26) i -= 12 * Math.ceil((i - 26) / 12)
    if (!index.has(i)) index.set(i, [])
    index.get(i).push(pitch)
  }
  return index
}

// Locate the dial whose value changed in a V16 VCED or shared effect read.
// OP6 comes first on the wire. The monitor never tries to infer unreported
// panel navigation, Bluetooth controls or encoder positions.
export function locateChange({ slotChanged, voice, fx }) {
  if (slotChanged || voice.length > 8 || voice.some((i) => i >= 145)) return { id: 'presets' }
  if (fx.length) {
    const i = fx[0]
    return { mode: 'fx', page: Math.floor(i / 4), id: 'k' + [4, 1, 2, 3][i % 4] }
  }
  if (!voice.length) return
  const i = voice[0]
  if (i === 134) return { id: 'algorithm' }
  if (i >= 145) return { id: 'presets' }
  if (i < 126) {
    const op = 6 - Math.floor(i / 21)
    const offsets = [
      [20, 18, 19, 16],
      [0, 1, 2, 3],
      [4, 5, 6, 7],
      [14, 15, 17],
      [9, 10, 8],
      [11, 12, 13],
    ]
    const page = offsets.findIndex((row) => row.includes(i % 21))
    return { mode: 'edit', op, page, id: 'k' + (1 + offsets[page].indexOf(i % 21)) }
  }
  if (i < 134)
    return { mode: 'edit', op: 7, page: Math.floor((i - 126) / 4), id: 'k' + (1 + ((i - 126) % 4)) }
  if (i === 135 || i === 144) return { mode: 'edit', op: 8, page: 0, id: i === 135 ? 'k2' : 'k4' }
  const rows = [
    [142, 137, 139, 140],
    [138, 143, 141, 136],
  ]
  const page = rows.findIndex((row) => row.includes(i))
  return { mode: 'lfo', page, id: 'k' + (1 + rows[page].indexOf(i)) }
}

// Only the live link can poll. Reading is serialized with its queue and
// every pending read is invalidated synchronously when an edit arrives.
export function monitor(link, { enabled, changed, unavailable }) {
  let stopped = false,
    timer
  function next(ms) {
    if (!stopped) timer = setTimeout(poll, ms)
  }
  async function poll() {
    if (!enabled() || !link.live || link.pending) return next(240)
    let wait = 135
    try {
      const change = await link.observe()
      if (!stopped && enabled() && change) changed(change)
    } catch (e) {
      wait = 2300
      if (!stopped && enabled()) unavailable(e)
    }
    next(wait)
  }
  next(250)
  return () => {
    stopped = true
    clearTimeout(timer)
  }
}

// Signed offsets in the settings read are whole octaves and semitones.
export function keyboardOffsets(settings) {
  const signed = (v) => (v > 127 ? v - 256 : v)
  const octave = signed(settings[3]),
    shift = signed(settings[4])
  if (Math.abs(octave) <= 3 && Math.abs(shift) <= 12) return { octave, shift }
  return {}
}
