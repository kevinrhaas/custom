// DX7 VCED edit buffers, in wire order (OP6 first). The final six-bit operator
// enable mask in a V16 live read is session state, outside the Yamaha message.
const opMax = [99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 3, 3, 7, 3, 7, 99, 1, 31, 99, 14]
const commonMax = [99, 99, 99, 99, 99, 99, 99, 99, 31, 7, 1, 99, 99, 99, 99, 1, 5, 7, 48]
const limits = [...Array(6).fill(opMax).flat(), ...commonMax, ...Array(10).fill(127), 63]
// Legacy studio voices specified only the operators, algorithm, feedback and name.
const legacyPitch = [85, 63, 63, 63, 50, 50, 50, 50]
const legacyLfo = [24, 36, 2, 0, 0, 4, 1]
const valid = (n, max) => Number.isInteger(n) && n >= 0 && n <= max
function sequence(value, length, label) {
  if ((!Array.isArray(value) && !(value instanceof Uint8Array)) || value.length !== length)
    throw Error('Invalid ' + label + '. Expected ' + length + ' values.')
  return Array.from(value)
}
function input(bytes) {
  if (bytes instanceof ArrayBuffer) return new Uint8Array(bytes)
  if (Array.isArray(bytes) || bytes instanceof Uint8Array) return bytes
  throw Error('Expected voice data as bytes.')
}
function checkVoice(a) {
  if (a.length !== 155 && a.length !== 156)
    throw Error('Expected a 155-byte voice or a 156-byte FM-1 live voice.')
  for (let i = 0; i < a.length; i++) {
    if (!valid(a[i], limits[i]))
      throw Error('Voice byte ' + i + ' must be between 0 and ' + limits[i] + '.')
  }
}
function readable(bytes) {
  return String.fromCharCode(...bytes)
    .replace(/[^ -~]/g, ' ')
    .trimEnd()
}
function voiceName(v) {
  if (typeof v.name !== 'string') throw Error('Expected a voice name.')
  if (v.nameBytes !== undefined) {
    const original = sequence(v.nameBytes, 10, 'voice name')
    if (!original.every((n) => valid(n, 127))) throw Error('Invalid voice name bytes.')
    // Preserve unusual padding/characters unless the user actually renamed this voice.
    if (readable(original) === v.name) return original
  }
  return Array.from(
    v.name
      .replace(/[^ -~]/g, ' ')
      .slice(0, 10)
      .padEnd(10),
    (c) => c.charCodeAt(0),
  )
}
export function decodeVoice(bytes) {
  const a = input(bytes)
  checkVoice(a)
  const slice = (i, n) => Array.from(a.slice(i, i + n))
  const nameBytes = slice(145, 10)
  return {
    name: readable(nameBytes),
    nameBytes,
    ops: Array.from({ length: 6 }, (_, i) => slice(i * 21, 21)),
    pitch: slice(126, 8),
    algorithm: a[134] + 1,
    feedback: a[135],
    oscSync: a[136],
    lfo: slice(137, 7),
    transpose: a[144],
    operatorEnable: a[155] ?? 63,
  }
}
export function encodeVoice(v) {
  if (!v || !Number.isInteger(v.algorithm)) throw Error('Invalid voice algorithm.')
  const ops = sequence(v.ops, 6, 'operator list').flatMap((op, i) => sequence(op, 21, 'OP' + (6 - i)))
  const { pitch = legacyPitch, lfo = legacyLfo, oscSync = 0, transpose = 24 } = v
  const data = [
    ...ops,
    ...sequence(pitch, 8, 'pitch envelope'),
    v.algorithm - 1,
    v.feedback,
    oscSync,
    ...sequence(lfo, 7, 'LFO'),
    transpose,
    ...voiceName(v),
  ]
  checkVoice(data)
  if (v.operatorEnable !== undefined && !valid(v.operatorEnable, 63))
    throw Error('Invalid operator enable mask.')
  return data
}

// Expand one Yamaha VMEM record (6 × 17 + 26) into VCED (6 × 21 + 29).
function unpack(a) {
  const v = []
  for (let i = 0; i < 102; i += 17) {
    const curve = a[i + 11],
      scale = a[i + 12],
      sens = a[i + 13],
      osc = a[i + 15]
    v.push(
      ...a.slice(i, i + 11),
      curve & 3,
      curve >> 2,
      scale & 7,
      sens & 3,
      sens >> 2,
      a[i + 14],
      osc & 1,
      osc >> 1,
      a[i + 16],
      scale >> 3,
    )
  }
  const fb = a[111],
    mod = a[116]
  v.push(
    ...a.slice(102, 111),
    fb & 7,
    fb >> 3,
    ...a.slice(112, 116),
    mod & 1,
    (mod >> 1) & 7,
    mod >> 4,
    ...a.slice(117),
  )
  return decodeVoice(v)
}

// Only a single, complete Yamaha bulk dump. No arbitrary SysEx forwarding.
export function parseVoices(bytes) {
  const a = input(bytes),
    bank = a.length === 4104
  if (!bank && a.length !== 163)
    throw Error('Choose a single voice (163 bytes) or a 32-voice bank (4104 bytes).')
  if (
    a[0] !== 0xf0 ||
    a[1] !== 0x43 ||
    !valid(a[2], 15) ||
    a[3] !== (bank ? 9 : 0) ||
    a[4] !== (bank ? 32 : 1) ||
    a[5] !== (bank ? 0 : 27) ||
    a[a.length - 1] !== 0xf7
  )
    throw Error('Expected a Yamaha DX7 single voice or bank SysEx file.')
  let sum = 0
  for (let i = 6; i < a.length - 1; i++) {
    if (!valid(a[i], 127)) throw Error('Invalid SysEx data. Expected seven-bit bytes.')
    sum += a[i]
  }
  if (sum & 127) throw Error('The voice checksum failed. Choose an intact SysEx file.')
  if (!bank) return [decodeVoice(a.slice(6, 161))]
  return Array.from({ length: 32 }, (_, i) => {
    try {
      return unpack(a.slice(6 + i * 128, 6 + (i + 1) * 128))
    } catch (e) {
      throw Error('Invalid bank voice ' + (i + 1) + '. ' + e.message)
    }
  })
}

const page = (name, help, ...controls) => ({ name, help, controls })
const labels =
  (...values) =>
  (n) =>
    values[n]
const percent = (n) => n + '%'
const onOff = labels('Off', 'On')
const sync = labels('Free', 'Sync')
const signed = (n) => (n > 0 ? '+' + n : String(n))
function knob(name, help, max, get, write, format, min = 0) {
  return {
    name,
    help,
    min,
    max,
    get,
    set(n) {
      if (!Number.isInteger(n) || n < min || n > max)
        throw Error(name + ' must be between ' + min + ' and ' + max + '.')
      write(n)
    },
    format,
  }
}
// Three stock V16 display readings. Interpolate the other steps on a log scale,
// without pretending that the manual specifies an exact display conversion.
function cutoff(n) {
  if (n === 0 || n === 53 || n === 107) return { 0: 100, 53: 1602, 107: 20000 }[n] + ' Hz'
  const hz = n < 53 ? 100 * (1602 / 100) ** (n / 53) : 1602 * (20000 / 1602) ** ((n - 53) / 54)
  return '≈' + Math.round(hz) + ' Hz'
}
function effects(fx) {
  const cc = (i, name, help, max = 100, format = percent) =>
    knob(
      name,
      help + ' · CC ' + (70 + i),
      max,
      () => fx[i],
      (n) => {
        fx[i] = n
      },
      format,
    )
  const power = (i) => cc(i, 'Power', 'Switch this effect on or bypass it.', 1, onOff)
  const mix = (i) => cc(i, 'Mix', 'Blend the effect with the dry sound.')
  const sweep = (i, name, help) =>
    page(
      name,
      help,
      cc(i + 1, 'Freq', 'Set the speed of the sweep.'),
      cc(i + 2, 'Depth', 'Set how far the sweep travels.'),
      mix(i + 3),
      power(i),
    )
  return [
    page(
      'Filter',
      'Shape the frequency range.',
      cc(
        1,
        'Type',
        'Choose which frequencies pass through.',
        2,
        labels('Low pass', 'Band pass', 'High pass'),
      ),
      cc(
        2,
        'Cutoff',
        'Move the edge of the filter. Intermediate frequencies are estimates.',
        107,
        cutoff,
      ),
      cc(3, 'Q', 'Emphasize frequencies near the cutoff.', 10, (n) => String(n * 10)),
      power(0),
    ),
    page(
      'Reverb',
      'Set the sense of space.',
      cc(5, 'Type', 'Choose the kind of space.', 2, labels('Room', 'Hall', 'Plate')),
      cc(6, 'Decay', 'Set how long the reverb lasts.'),
      mix(7),
      power(4),
    ),
    page(
      'Delay',
      'Blend in repeating echoes.',
      cc(9, 'Decay', 'Set how long the echoes last.'),
      cc(10, 'Rate', 'Change the spacing between echoes.'),
      mix(11),
      power(8),
    ),
    page(
      'Distortion',
      'Start with a low level, then increase gain.',
      cc(13, 'Gain', 'Drive the signal harder.'),
      cc(14, 'Tone', 'Adjust the brightness of the driven sound.'),
      cc(15, 'Level', 'Set output level after distortion.'),
      power(12),
    ),
    sweep(16, 'Chorus', 'Add width with gently detuned copies.'),
    sweep(20, 'Phaser', 'Sweep a series of notches through the sound.'),
  ]
}
function envelope(v) {
  // V16's additional hardware ENV layer is outside VCED. These macros edit
  // the equivalent segments in all six VCED envelopes, leaving pitch intact.
  const macro = (name, help, k, invert = true) =>
    knob(
      name,
      help,
      100,
      () => {
        const average = v.ops.reduce((sum, op) => sum + op[k], 0) / 6
        return Math.round(((invert ? 99 - average : average) * 100) / 99)
      },
      (n) => {
        // There are 101 dial positions but only 100 rates. Distribute the
        // fractional step across operators so a single click can cross 50%.
        const total = Math.round(((invert ? 100 - n : n) * 99 * 6) / 100)
        v.ops.forEach((op, i) => {
          op[k] = Math.floor((total + i) / 6)
        })
      },
      percent,
    )
  return [
    page(
      'Envelope',
      'Studio macro across all six operators. Values start at the average of their envelopes.',
      macro('Attack', 'Higher values slow the first rise.', 0),
      macro('Decay', 'Higher values slow the change from the peak to the second level.', 1),
      macro('Sustain', 'Set the level held while a key is down.', 6, false),
      macro('Release', 'Higher values slow the final fade after key release.', 3),
    ),
  ]
}
function value(target, key, max, name, help, format, fallback, min = 0) {
  return knob(
    name,
    help,
    max,
    () => target[key] ?? fallback,
    (n) => {
      target[key] = n
    },
    format,
    min,
  )
}
function oscillatorSync(v) {
  return value(v, 'oscSync', 1, 'Osc Sync', 'Restart the operators at the start of each note.', sync, 0)
}
function common(v, key, index, max, name, help, format) {
  const initial = key === 'pitch' ? legacyPitch : legacyLfo
  return knob(
    name,
    help,
    max,
    () => (v[key] ?? initial)[index],
    (n) => {
      v[key] ??= initial.slice()
      v[key][index] = n
    },
    format,
  )
}
function lfo(v) {
  const param = (...args) => common(v, 'lfo', ...args)
  return [
    page(
      'LFO shape',
      'Move pitch and amplitude in a repeating cycle.',
      param(
        5,
        5,
        'Wave',
        'Choose the movement shape.',
        labels('Triangle', 'Saw down', 'Saw up', 'Square', 'Sine', 'Sample & hold'),
      ),
      param(0, 99, 'Speed', 'Higher speeds produce faster motion.'),
      param(2, 99, 'PMD', 'Increase the depth of pitch modulation.'),
      param(3, 99, 'AMD', 'Increase the depth of amplitude modulation.'),
    ),
    page(
      'LFO response',
      'Choose how each new note starts.',
      param(1, 99, 'Delay', 'Wait before introducing modulation.'),
      param(6, 7, 'Pitch Sens', 'Set how strongly pitch responds to modulation.'),
      param(4, 1, 'LFO Sync', 'Restart the modulation cycle for each note.', sync),
      oscillatorSync(v),
    ),
  ]
}
function stages(bind, which) {
  const steps = (start, label, help) =>
    Array.from({ length: 4 }, (_, j) => bind(start + j, 99, label + ' ' + (j + 1), help[j]))
  return [
    page(
      which + ' rates',
      'Higher rates reach their targets faster.',
      ...steps(0, 'Rate', [
        'Travel to the first level.',
        'Travel from level 1 to 2.',
        'Travel to the held level.',
        'Return to level 4 after key release.',
      ]),
    ),
    page(
      which + ' levels',
      which === 'Pitch' ? '50 is the original pitch.' : 'Shape the four stages of each note.',
      ...steps(4, 'Level', [
        'Set the first target.',
        'Set the second target.',
        'Set the level held until release.',
        'Set the starting and ending level.',
      ]),
    ),
  ]
}
function breakpoint(n) {
  const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
  return names[(n + 9) % 12] + (Math.floor((n + 9) / 12) - 1)
}
function edit(v, operator) {
  if (operator === 8)
    return [
      page(
        'Global',
        'Adjust the full voice.',
        value(
          v,
          'algorithm',
          32,
          'Algorithm',
          'Choose the routing of the six operators.',
          undefined,
          5,
          1,
        ),
        value(v, 'feedback', 7, 'Feedback', 'Feed an operator back into itself to add harmonics.'),
        oscillatorSync(v),
        value(
          v,
          'transpose',
          48,
          'Transpose',
          'Shift pitch in semitones. The center is 24.',
          (n) => signed(n - 24) + ' st',
          24,
        ),
      ),
      page('Voice tools', 'Initialize, rename or copy the current voice.', null, null, null, null),
    ]
  if (operator === 7) return stages((...args) => common(v, 'pitch', ...args), 'Pitch')
  if (!Number.isInteger(operator) || operator < 1 || operator > 6)
    throw Error('Select OP1–6, Pitch or Global.')
  const op = v.ops[6 - operator]
  const param = (...args) => value(op, ...args)
  // DX7 curve IDs 2 and 3 select positive exponential and positive linear.
  const curve = labels('−LN', '−EX', '+EX', '+LN')
  return [
    page(
      'Tuning & level',
      'Tune the operator and set its strength.',
      knob(
        'Detune',
        'Offset the pitch slightly for a fuller tone.',
        7,
        () => op[20] - 7,
        (n) => {
          op[20] = n + 7
        },
        signed,
        -7,
      ),
      param(18, 31, 'Coarse', 'Set the frequency ratio or the fixed frequency range.', (n) =>
        op[17] ? 10 ** (n % 4) + ' Hz' : (n || 0.5) + '×',
      ),
      param(19, 99, 'Fine', 'Adjust frequency between coarse steps.'),
      param(16, 99, 'Out Level', 'Set the volume or strength of modulation.'),
    ),
    ...stages(param, 'Operator'),
    page(
      'Sensitivity',
      'Control how this operator responds to playing.',
      param(14, 3, 'A ModSens', 'Set sensitivity to amplitude modulation.'),
      param(15, 7, 'Velocity', 'Set how strongly key velocity changes the level.'),
      param(
        17,
        1,
        'Osc Mode',
        'Follow the played note or hold a fixed frequency.',
        labels('Ratio', 'Fixed'),
      ),
      null,
    ),
    page(
      'Key scaling',
      'Set how the level changes either side of the breakpoint.',
      param(9, 99, 'L Depth', 'Adjust scaling below the breakpoint.'),
      param(10, 99, 'R Depth', 'Adjust scaling above the breakpoint.'),
      param(8, 99, 'Break Point', 'Choose where left and right scaling meet.', breakpoint),
      null,
    ),
    page(
      'Key curves',
      'Shape response across the keyboard.',
      param(11, 3, 'L Curve', 'Set the level curve below the breakpoint.', curve),
      param(12, 3, 'R Curve', 'Set the level curve above the breakpoint.', curve),
      param(13, 7, 'Rate Scale', 'Make the envelope faster on higher notes.'),
      null,
    ),
  ]
}
export function parameterPages(mode, voice, fx, operator = 1) {
  switch (mode) {
    case 'fx':
      return effects(fx)
    case 'env':
      return envelope(voice)
    case 'lfo':
      return lfo(voice)
    case 'edit':
      return edit(voice, operator)
    default:
      return []
  }
}
