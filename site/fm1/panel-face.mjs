// All positions are in a 1024 by 618 drawing space. The first key is F3 (MIDI 53).
const dials = [
  ['master', 'Master', 86, 98],
  ['select', 'Select', 194, 98],
  ['presets', 'Presets', 86, 206],
  ['algorithm', 'Algorithm', 194, 206],
  ...[578, 692, 806, 920].map((x, i) => ['k' + (i + 1), 'Knob' + (i + 1), x, 98]),
]
const switches = [
  ['oct-', 'OCT−', 'Octave down'],
  ['oct+', 'OCT+', 'Octave up'],
  ['fx', 'FX', 'Effects'],
  ['sel', 'SEL', 'Select'],
  ['env', 'ENV', 'Envelope'],
  ['lfo', 'LFO', 'Low frequency oscillator'],
  ['edit', 'EDIT'],
  ['glo', 'GLO', 'Global'],
  ['home', 'HOME'],
  ['save', 'SAVE'],
  ['arp', 'ARP', 'Arpeggiator'],
  ['seq', 'SEQ', 'Sequencer'],
  ['play', 'PLAY STOP'],
  ['rec', 'REC', 'Record'],
]
const upper = [1, 3, 5, 8, 10, 13, 15, 17, 20, 22, 25]
const marks = ['OP1', 'OP2', 'OP3', 'OP4', 'OP5', 'OP6', 'PIT', 'GLO', 'MONO', 'POLY']
const pos = (x, y, w, h) =>
  'left:' + x / 10.24 + '%;top:' + y / 6.18 + '%;width:' + w / 10.24 + '%;height:' + h / 6.18 + '%'
const center = (x, y, w, h) => pos(x - w / 2, y - h / 2, w, h)
const keyX = (n) => 79.6 + 57.55 * n
const keys = Array.from({ length: 27 }, (_, n) => {
  const i = upper.indexOf(n)
  const white = n - upper.filter((k) => k < n).length
  return { x: keyX(white - (i >= 0 ? 0.5 : 0)), y: i >= 0 ? 415 : 515, mark: marks[i] || '' }
})
const content = `
  <div class="ff-well ff-oct" style="${pos(60, 264, 159, 52)}"></div>
  <div class="ff-well ff-bank" style="${pos(546, 171, 406, 144)}"></div>
  <div class="ff-well ff-bed" style="${pos(39, 352, 945, 226)}"></div>
  ${[
    [749, 244],
    [283, 465],
    [455, 465],
    [685, 465],
    [856, 465],
  ]
    .map(([x, y]) => `<i class="ff-pin" style="${center(x, y, 6, 6)}"></i>`)
    .join('')}
  <div class="ff-bezel" style="${pos(265, 45, 243, 246)}"></div>
  <div class="fm1LCD" style="${pos(298, 79, 176, 176)}"></div>
  <svg class="ff-brand" aria-hidden="true" viewBox="0 0 108 24" style="${pos(333, 306, 108, 24)}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M2 22V5Q2 -1 5 4L10 19Q12 24 14 19L19 4Q22 -1 22 5V22 M28 13H36 M41 3L47 20Q49 24 51 20L57 3 M56 22L63 4Q65 0 67 4L73 22 M72 3L78 20Q80 24 82 20L88 3 M106 3H95Q92 3 92 6V19Q92 22 95 22H106 M97 12.5H105"/>
  </svg>
  ${dials
    .map(
      ([id, label, x, y]) => `
    <div class="ff-dial" style="${center(x, y, 64, 64)}">
      <span class="ff-caption">${label}</span>
      <span class="ff-knob" aria-hidden="true"><i></i></span>
      <input type="range" data-dial="${id}" min="0" max="127" value="0" aria-label="${label}" />
    </div>`,
    )
    .join('')}
  ${switches
    .map(([id, label, meaning], i) => {
      const xy =
        i < 2
          ? center(99 + i * 78, 291, 64, 42)
          : center(590 + ((i - 2) % 6) * 64, i < 8 ? 211 : 276, 57, 57)
      return `<button type="button" class="ff-pad ff-switch" style="${xy}" data-switch="${id}" aria-label="${label}${meaning ? ', ' + meaning : ''}"><span>${id === 'play' ? '<b>PLAY</b> STOP' : label}</span></button>`
    })
    .join('')}
  ${keys
    .map(
      ({ x, y, mark }, n) => `
    <button type="button" class="ff-pad ff-note" style="${center(x, y, 56, 99)}" data-key="${n}">
      <span><i></i><b>${mark}</b> <kbd></kbd> <small></small></span>
    </button>`,
    )
    .join('')}`

export function createFace(root, { onDial, onButton, onKey, onFocus, onOpen } = {}) {
  const face = document.createElement('div')
  face.className = 'fm1Face'
  face.setAttribute('role', 'group')
  face.setAttribute('aria-label', 'FM-1 controls and keyboard')
  face.innerHTML = content
  root.replaceChildren(face)
  const inputs = [...face.querySelectorAll('[data-dial]')]
  const pads = [...face.querySelectorAll('[data-switch]')]
  const bank = [...face.querySelectorAll('[data-key]')]
  const controls = [...inputs, ...pads, ...bank]
  const controller = new AbortController()
  const listen = (el, event, fn, options) =>
    el.addEventListener(event, fn, { ...options, signal: controller.signal })
  const holds = new Map()
  const keyboard = new Map()
  const detail = new Map()
  const setText = (el, s) => {
    if (el.textContent !== s) el.textContent = s
  }
  const updateAttr = (el, name, value) => {
    if (el.getAttribute(name) !== String(value)) el.setAttribute(name, value)
  }
  function refresh({
    dials: params = {},
    lit = [],
    active = [],
    soundingNotes = new Map(),
    letters = [],
    notes = [],
    octave = 0,
    labels = [],
    legends = false,
    selected = null,
  } = {}) {
    for (const [i, el] of inputs.entries()) {
      const [id, caption] = dials[i]
      const d = params[id]
      const name = (i >= 4 && labels[i - 4]) || caption
      const shell = el.parentElement
      setText(shell.firstElementChild, name)
      if (el.disabled !== !d) el.disabled = !d
      if (!d) continue
      const { value, min = 0, max = 127, display = String(value) } = d
      const label = d.name && d.name.toLowerCase() !== name.toLowerCase() ? name + ', ' + d.name : name
      const last = detail.get(el)
      if (
        last &&
        last.value === value &&
        last.min === min &&
        last.max === max &&
        last.label === label &&
        last.display === display &&
        +el.value === value
      )
        continue
      detail.set(el, { min, max, value, label, display })
      el.min = min
      el.max = max
      el.value = value
      updateAttr(el, 'aria-label', label)
      updateAttr(el, 'aria-valuetext', display)
      el.title =
        label +
        ' · ' +
        display +
        '\nTap or press Enter for large controls. Drag, scroll or use arrow keys. Shift for precision.'
      const fraction = Math.min(1, Math.max(0, (value - min) / (max - min || 1)))
      shell.style.setProperty('--turn', fraction * 286 - 143 + 'deg')
    }
    const lights = new Set(lit)
    for (const el of pads) {
      const id = el.dataset.switch
      const oct = id === 'oct-' ? -octave : id === 'oct+' ? octave : 0
      updateAttr(el, 'data-oct', oct > 0 ? oct : 0)
      updateAttr(el, 'aria-pressed', lights.has(id) || oct > 0)
    }
    const sounding = new Set(active)
    face.classList.toggle('ff-letters', !!legends)
    for (const [i, el] of bank.entries()) {
      const mark = keys[i].mark
      const letter = letters[i] || ''
      const note = notes[i] || ''
      setText(el.querySelector('kbd'), letter)
      setText(el.querySelector('small'), note)
      updateAttr(el, 'title', [note, mark, letter].filter(Boolean).join(' · '))
      updateAttr(
        el,
        'aria-label',
        [mark, legends && letter, note || 'Key ' + (i + 1)].filter(Boolean).join(' '),
      )
      updateAttr(el, 'aria-pressed', sounding.has(i) || selected === i)
      el.classList.toggle('ff-selected', selected === i)
      const names = soundingNotes.get(i)
      if (names) updateAttr(el, 'data-sounding', names.join(' · '))
      else if (el.hasAttribute('data-sounding')) el.removeAttribute('data-sounding')
    }
  }

  function adjust(el, delta) {
    const d = detail.get(el)
    if (!d || el.disabled) return
    // SELECT, PRESETS and ALGORITHM are endless encoders. Let the panel
    // wrap their pages and apply OCT modifiers even at the displayed limit.
    if (el.dataset.dial === 'master' || el.dataset.dial.startsWith('k'))
      delta = Math.min(d.max - d.value, Math.max(d.min - d.value, delta))
    if (delta) onDial?.(el.dataset.dial, delta)
  }
  function press(el, id, velocity) {
    const first = ![...holds.values()].some((h) => h.el === el)
    holds.set(id, { el })
    if (!el) return
    el.classList.add('ff-down')
    if (el.dataset.key != null) onKey?.(+el.dataset.key, true, id, velocity)
    else if (first) onButton?.(el.dataset.switch, true)
  }
  function release(id) {
    const h = holds.get(id)
    if (!h) return
    holds.delete(id)
    const el = h.el
    if (!el) return
    const last = ![...holds.values()].some((q) => q.el === el)
    if (last) el.classList.remove('ff-down')
    if (el.dataset.key != null) onKey?.(+el.dataset.key, false, id, 0)
    else if (el.dataset.switch && last) onButton?.(el.dataset.switch, false)
  }
  function releaseAll() {
    keyboard.clear()
    for (const id of [...holds.keys()]) release(id)
  }
  function velocity(el, e) {
    if (e.pointerType === 'pen' && e.pressure > 0) return Math.max(12, Math.round(127 * e.pressure))
    const box = el.getBoundingClientRect()
    return Math.max(55, Math.min(127, Math.round(65 + (62 * (e.clientY - box.top)) / box.height)))
  }
  function keyUnder(e) {
    const rect = face.getBoundingClientRect()
    const x = ((e.clientX - rect.left) * 1024) / rect.width
    const y = ((e.clientY - rect.top) * 618) / rect.height
    return bank[keys.findIndex((k) => Math.abs(x - k.x) <= 28.78 && Math.abs(y - k.y) <= 50)]
  }
  for (const [i, el] of controls.entries()) {
    const { dial, switch: button } = el.dataset
    const keyId = -1000 - i
    listen(el, 'focus', () => {
      if (dial || button) onFocus?.(dial || button)
    })
    listen(el, 'pointerdown', (e) => {
      if (e.button !== 0 || el.disabled) return
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      el.focus({ preventScroll: true })
      if (dial) {
        const d = detail.get(el)
        if (!d) return
        holds.set(e.pointerId, {
          el,
          y: e.clientY,
          x0: e.clientX,
          y0: e.clientY,
          moved: false,
          residue: 0,
          scale: Math.max(12, Math.min(200, d.max - d.min)) / 164,
        })
        el.classList.add('ff-down')
      } else press(el, e.pointerId, velocity(el, e))
    })
    listen(el, 'pointermove', (e) => {
      const h = holds.get(e.pointerId)
      if (!h) return
      if (dial) {
        if (!h.moved && Math.hypot(e.clientX - h.x0, e.clientY - h.y0) < 4) return
        h.moved = true
        const amount = h.residue + (h.y - e.clientY) * h.scale * (e.shiftKey ? 0.16 : 1)
        h.y = e.clientY
        h.residue = amount - Math.trunc(amount)
        adjust(el, Math.trunc(amount))
      } else if (!button) {
        const hit = keyUnder(e)
        if (hit === h.el) return
        release(e.pointerId)
        press(hit, e.pointerId, hit ? velocity(hit, e) : 0)
      }
    })
    listen(el, 'lostpointercapture', (e) => release(e.pointerId))
    if (dial) {
      listen(
        el,
        'wheel',
        (e) => {
          if (e.ctrlKey || !e.deltaY || el.disabled) return
          e.preventDefault()
          el.focus({ preventScroll: true })
          adjust(el, -Math.sign(e.deltaY))
        },
        { passive: false },
      )
      listen(el, 'input', () => adjust(el, Number(el.value) - detail.get(el).value))
      if (onOpen) el.setAttribute('aria-haspopup', 'dialog')
      listen(el, 'keydown', (e) => {
        if (onOpen && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          if (!e.repeat) onOpen(dial)
          return
        }
        const d = detail.get(el)
        if (!d) return
        const keys = {
          ArrowUp: 1,
          ArrowRight: 1,
          ArrowDown: -1,
          ArrowLeft: -1,
          PageUp: 10,
          PageDown: -10,
          Home: d.min - d.value,
          End: d.max - d.value,
        }
        if (!Object.hasOwn(keys, e.key)) return
        e.preventDefault()
        e.stopPropagation()
        adjust(el, keys[e.key])
      })
    } else {
      listen(el, 'keydown', (e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return
        e.preventDefault()
        e.stopPropagation()
        if (e.repeat || keyboard.has(e.key) || holds.has(keyId)) return
        keyboard.set(e.key, keyId)
        press(el, keyId, 100)
      })
      listen(el, 'click', (e) => {
        // Assistive tech and programmatic activations do not dispatch pointer events.
        if (e.detail === 0 && !holds.has(keyId)) {
          press(el, keyId, 100)
          release(keyId)
        }
      })
    }
  }
  // Keep modifiers held while focus moves, e.g. hold OCT+ and turn Algorithm.
  listen(
    window,
    'keyup',
    (e) => {
      if (!keyboard.has(e.key)) return
      const id = keyboard.get(e.key)
      keyboard.delete(e.key)
      e.preventDefault()
      release(id)
    },
    { capture: true },
  )
  for (const event of ['pointerup', 'pointercancel'])
    listen(
      window,
      event,
      (e) => {
        const hold = holds.get(e.pointerId)
        release(e.pointerId)
        if (
          event === 'pointerup' &&
          hold?.el?.dataset.dial &&
          !hold.moved &&
          Math.hypot(e.clientX - hold.x0, e.clientY - hold.y0) < 5
        )
          onOpen?.(hold.el.dataset.dial)
      },
      { capture: true },
    )
  listen(window, 'blur', releaseAll)
  listen(window, 'pagehide', releaseAll)
  listen(document, 'visibilitychange', () => {
    if (document.hidden) releaseAll()
  })
  listen(face, 'contextmenu', (e) => e.preventDefault())
  return {
    screen: face.querySelector('.fm1LCD'),
    refresh,
    destroy() {
      controller.abort()
      releaseAll()
      face.remove()
    },
  }
}
