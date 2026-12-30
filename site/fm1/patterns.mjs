import { score } from './files.mjs?v=chamber1'
export function sketch(s) {
  const name = (n) =>
    ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n % 12] + (Math.floor(n / 12) - 1)
  const notes = score(s, 2, (16 * 60) / s.bpm)
  const lines = [
    s.name + '  /  FM-1 V16  /  ' + s.bpm + ' BPM',
    '',
    'Manual performance sketch, first 16 quarter notes. One step is a sixteenth note.',
    'This is a transcription for the front panel. It cannot be imported by the FM-1.',
    'Use only patterns you have verified are free. Choose a row for each Voice.',
    'Positions are rounded. Layers with no events can be left blank. Tails are clipped at step 64.',
    'Voice 1 needs the matching custom patch if indicated. The global stereo effects apply to all rows.',
    '',
    'CC 70–93 in order on Effect Ch',
    '  ' + s.fx.join(' '),
    '',
  ]
  s.tracks.forEach((t, i) => {
    lines.push(
      'Voice ' +
        (i + 1) +
        '  /  ' +
        t.role +
        '  /  ' +
        (t.program < 0 ? s.voice.name : 'Preset ' + (t.program + 1)) +
        '  /  Pan target ' +
        t.pan,
    )
    lines.push('Step    Note    Gate (steps)   Velocity')
    for (const e of notes.filter((e) => e.track === i)) {
      const step = Math.min(63, Math.round(e.at * 4))
      lines.push(
        String(step + 1).padEnd(8) +
          name(e.note).padEnd(8) +
          String(Math.min(64 - step, Math.max(1, Math.round(e.beats * 4)))).padEnd(15) +
          e.vel,
      )
    }
    lines.push('')
  })
  return lines.join('\n') + '\n'
}
