// Large controls mirror the panel. All device operations stay in the panel's
// own handlers. In particular, moving through the live bank is a local draft.
const ids = ['master', 'select', 'presets', 'algorithm', 'k1', 'k2', 'k3', 'k4']
const help = {
  master: 'Adjust the volume of the browser preview.',
  select: 'Choose a page to change the four knobs below.',
  presets: 'Choose a voice to load into the browser editor.',
  algorithm: 'Change how the six FM operators connect to shape the sound.',
}
const pad = (n) => String(n).padStart(3, '0')
const compact = {
  __proto__: null,
  Algorithm: 'Algo',
  Transpose: 'Transp.',
  'A ModSens': 'AM sens.',
  'Break Point': 'Break',
  'Pitch Sens': 'PM sens.',
  'Out Level': 'Output',
  'Rate Scale': 'Scale',
  'Osc Mode': 'Mode',
  'Studio FX': 'FX set',
}
const put = (el, value) => {
  if (el.textContent !== String(value)) el.textContent = value
}
let serial = 0

export function createControls(root, { adjust, selectPreset, selectPage }) {
  const dialog = document.createElement('dialog')
  const prefix = 'panelDial' + ++serial
  dialog.className = 'fmDial'
  dialog.setAttribute('aria-labelledby', prefix + 'Title')
  dialog.setAttribute('aria-describedby', prefix + 'Help')
  dialog.innerHTML = `
    <div class="fdHead">
      <span class="fdRoute"></span>
      <button class="fdDone" type="button">Done</button>
    </div>
    <div class="fdBody">
      <div class="fdRead">
        <h2 id="${prefix}Title"></h2>
        <output class="fdValue" aria-live="off"></output>
      </div>
      <div id="${prefix}Help" class="fdHelp"></div>
      <div class="fdRail">
        <button type="button" class="fdLess" aria-label="Decrease">−</button>
        <div class="fdTrack">
          <input type="range" step="1" aria-describedby="${prefix}Help" autofocus>
          <span class="fdEnds" aria-hidden="true"><span></span><span></span></span>
        </div>
        <button type="button" class="fdMore" aria-label="Increase">+</button>
      </div>
      <form class="fdEntry">
        <label for="${prefix}Number">Value</label>
        <button type="button" class="fdSign" aria-label="Change sign">±</button>
        <input id="${prefix}Number" type="number" required step="1" inputmode="numeric" autocomplete="off" enterkeyhint="done">
        <button type="submit" class="fdSet">Set</button>
      </form>
      <div class="fdStatus" role="status"></div>
      <div class="fdBrowser">
        <input type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
        <div class="fdList" role="group"></div>
        <div class="fdEmpty" role="status"></div>
      </div>
    </div>
    <div class="fdSwitch" role="group" aria-label="Switch dial"></div>`
  const find = (selector) => dialog.querySelector(selector)
  const slider = find('[type=range]'),
    entry = find('[type=number]'),
    search = find('[type=search]')
  const list = find('.fdList'),
    less = find('.fdLess'),
    more = find('.fdMore')
  const submit = find('.fdSet'),
    sign = find('.fdSign'),
    status = find('.fdStatus')
  const toggles = ids.map((id) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.innerHTML = '<span class="fdLabel"></span> <span></span>'
    button.onclick = () => open(id)
    find('.fdSwitch').append(button)
    return button
  })
  root.append(dialog)

  let data = { dials: {} },
    id,
    current,
    requested,
    editing,
    key,
    rows = [],
    signature,
    disposed = false
  let lastPreset
  const dial = () => data.dials[id]
  const staging = () => id === 'presets' && data.live
  const blocked = () => data.busy || requested != null
  const bounds = () => {
    if (id === 'select') return [1, data.pages.length]
    if (id === 'presets') return [1, data.live ? 128 : data.presets?.length || dial().max || 1]
    // Zero means the user's custom FX mix, not a loadable effect group.
    if (dial().choices && current === 0) return [0, dial().max]
    return [dial().min ?? 0, dial().max ?? 127]
  }
  const actual = () => Number(dial().value) + (id === 'select' ? 1 : 0)
  function describe(n) {
    const d = dial()
    if (id === 'select') return data.pages[n - 1]
    if (id === 'presets') {
      if (staging()) return n === actual() ? d.display || pad(n) : pad(n)
      return pad(n) + ' ' + (data.presets?.[n - 1] || '')
    }
    if (n === actual() && d.display != null) return String(d.display)
    if (id === 'master') return n + '%'
    return d.choices?.[n - 1] ?? d.format?.(n) ?? String(n)
  }
  function choices() {
    const d = dial(),
      [min, max] = bounds()
    if (id === 'select') return data.pages.map((s, i) => [i + 1, s])
    if (id === 'presets')
      return Array.from({ length: max }, (_, i) => [i + 1, data.live ? '' : data.presets?.[i] || ''])
    if (d.choices) return d.choices.map((s, i) => [i + 1, s])
    if (d.format && max - min <= 8 && max > min)
      return Array.from({ length: max - min + 1 }, (_, i) => [i + min, d.format(i + min)])
    return []
  }
  // Keep list buttons in place through repaints, preserving focus and scroll.
  function buildList() {
    const options = choices(),
      token = JSON.stringify([id, !!data.live, options])
    if (key === token) return
    key = token
    list.replaceChildren()
    const numeric = staging()
    list.classList.toggle('fdNumbers', numeric)
    list.setAttribute('aria-label', dial().name + ' choices')
    search.hidden = id !== 'presets' && options.length <= 6
    search.placeholder = numeric
      ? 'Find a preset number'
      : id === 'select'
        ? 'Find a page'
        : 'Find by name or number'
    search.setAttribute('aria-label', search.placeholder)
    find('.fdBrowser').hidden = !options.length
    rows = options.map(([n, label]) => {
      const button = document.createElement('button')
      button.type = 'button'
      if (id === 'presets' || id === 'select' || dial().choices) {
        const index = document.createElement('span')
        index.className = 'fdLabel'
        index.textContent = id === 'presets' ? pad(n) : String(n)
        button.append(index)
      }
      if (label !== '') {
        const name = document.createElement('span')
        name.textContent = label
        button.append(name)
      }
      button.onclick = () => move(n)
      list.append(button)
      return { n, button, query: String(label).toLowerCase() }
    })
    filter()
  }
  function filter() {
    const q = search.value.trim().toLowerCase()
    const numbered = /^\d+$/.test(q)
    for (const row of rows)
      row.button.hidden = !!q && !(numbered && row.n === Number(q)) && !row.query.includes(q)
    put(
      find('.fdEmpty'),
      rows.length && rows.every((r) => r.button.hidden) ? 'No matches. Try another name or number.' : '',
    )
    list.scrollTop = 0
    mark()
  }
  function mark(reveal = false) {
    let selected, first
    for (const { n, button } of rows) {
      const checked = n === current
      if (button.getAttribute('aria-pressed') !== String(checked))
        button.setAttribute('aria-pressed', checked)
      button.disabled = blocked()
      button.tabIndex = -1
      if (button.hidden) continue
      first ??= button
      if (checked) selected = button
    }
    const next = selected || first
    if (next) next.tabIndex = 0
    if (reveal && selected && dialog.open) {
      const rect = selected.getBoundingClientRect(),
        viewport = list.getBoundingClientRect()
      if (rect.top < viewport.top) list.scrollTop += rect.top - viewport.top
      if (rect.bottom > viewport.bottom) list.scrollTop += rect.bottom - viewport.bottom
    }
  }
  function display(reveal = false) {
    const d = dial(),
      [min, max] = bounds()
    const text = describe(current),
      busy = blocked()
    const focused = dialog.querySelector(':focus')
    put(find('.fdValue'), text)
    find('.fdValue').classList.toggle('fdLong', String(text).length > 7)
    for (const el of [slider, entry]) {
      el.min = min
      el.max = max
      if ((el === slider || !editing) && el.value !== String(current)) el.value = current
    }
    slider.setAttribute('aria-valuetext', String(text))
    slider.style.setProperty('--fdPct', (100 * (current - min)) / (max - min || 1) + '%')
    less.disabled = busy || current <= min
    more.disabled = busy || current >= max
    slider.disabled = entry.disabled = sign.disabled = busy || max <= min
    sign.hidden = min >= 0
    submit.disabled = busy || max <= min || (!editing && staging() && current === actual())
    put(submit, staging() ? 'Load' : 'Set')
    put(find('.fdEnds span:first-child'), min)
    put(find('.fdEnds span:last-child'), max)
    put(
      status,
      busy
        ? requested
          ? 'Loading preset ' + pad(requested) + '…'
          : 'Working…'
        : staging()
          ? 'On FM-1 · ' + (d.display || pad(actual()))
          : '',
    )
    for (const [i, button] of toggles.entries()) {
      const other = data.dials[ids[i]]
      button.disabled = busy || !other
      const active = ids[i] === id
      button.setAttribute('aria-pressed', active)
      const label = other?.name || 'Unused'
      const slot = ids[i].startsWith('k') ? ids[i].toUpperCase() : ''
      const value = active ? text : (other?.display ?? other?.value ?? '')
      let summary = slot ? compact[label] || label : value
      if (other && ids[i] === 'select')
        summary = (active ? current : other.value + 1) + ' / ' + data.pages.length
      if (other && ids[i] === 'presets') summary = pad(active ? current : other.value)
      put(button.firstElementChild, slot || compact[label] || label)
      put(button.lastElementChild, summary)
      const visible=button.textContent.trim()
      const extra=[label,value].filter(x=>x!==''&&!visible.includes(String(x)))
      button.setAttribute('aria-label', [visible,...extra].join(' '))
    }
    mark(reveal)
    if (focused?.disabled && dialog.open)
      (slider.disabled ? find('.fdDone') : slider).focus({ preventScroll: true })
  }
  function render(reveal = false) {
    const d = dial()
    let hint = d.help || help[id] || ''
    if (id === 'algorithm' && d.name === 'Step') hint = 'Select a step in the current pattern.'
    if (data.live && id === 'master')
      hint = 'Set key strength. Use MASTER on the instrument for output volume.'
    if (staging())
      hint = 'Choose a number and tap Load. Switching presets may discard unsaved voice edits.'
    put(find('.fdHelp'), hint)
    put(find('.fdRoute'), data.live ? 'Live FM-1' : 'Browser FM')
    dialog.classList.toggle('fdLive', !!data.live)
    put(find('h2'), d.name)
    slider.setAttribute('aria-label', d.name)
    put(find('.fdEntry label'), id === 'presets' ? 'Preset' : id === 'select' ? 'Page' : 'Value')
    buildList()
    display(reveal)
  }
  function move(n) {
    if (!dialog.open || blocked() || !Number.isInteger(n)) return
    const [min, max] = bounds()
    const before = current
    current = Math.max(min, Math.min(max, n))
    editing = false
    // Use the last input as the baseline even before the parent's next frame.
    display(true)
    if (current === before || staging()) return
    if (id === 'presets') selectPreset(current)
    else if (id === 'select') selectPage(current - 1)
    else adjust(id, current - before)
  }
  function open(next) {
    if (disposed || !data.dials[next] || !ids.includes(next) || blocked()) return
    id = next
    signature = null
    current = actual()
    lastPreset = data.dials.presets?.value
    editing = false
    search.value = ''
    key = null
    render()
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
    mark(true)
    ;(slider.disabled ? find('.fdDone') : slider).focus({ preventScroll: true })
  }
  function close() {
    if (dialog.open) dialog.close()
    id = null
    editing = false
  }
  function refresh({ dials, pages = [], presets = null, live = false, busy = false }) {
    const previous = data
    data = { dials, pages, presets, live, busy }
    if (requested != null && !busy && (previous.busy || dials.presets?.value === requested || !live))
      requested = null
    if (!dialog.open) return
    if (!dial() || previous.live !== live) return close()
    const changed =
      previous.dials[id]?.name !== dial().name || previous.dials.select?.value !== dials.select?.value
    if (changed) {
      editing = false
      if (id !== 'select') search.value = ''
    }
    if (!staging() || lastPreset !== dials.presets?.value) current = actual()
    lastPreset = dials.presets?.value
    const next = JSON.stringify([id, dials, pages, presets, busy, requested])
    if (signature === next) return
    signature = next
    render()
  }

  slider.oninput = () => move(+slider.value)
  less.onclick = () => move(current - 1)
  more.onclick = () => move(current + 1)
  entry.onfocus = () => entry.select()
  entry.oninput = () => {
    editing = true
    if (!blocked()) submit.disabled = false
  }
  sign.onclick = () => {
    if (!entry.value) return
    entry.value = String(-entry.valueAsNumber)
    entry.oninput()
    entry.focus()
  }
  find('form').onsubmit = (event) => {
    event.preventDefault()
    if (blocked() || !entry.checkValidity()) return
    move(entry.valueAsNumber)
    if (!staging() || current === actual()) return
    requested = current
    signature = null
    display(true)
    const result = selectPreset(current)
    if (result?.then) {
      const n = current
      const settle = () =>
        requestAnimationFrame(() => {
          // A failed read can finish before the panel's first busy repaint.
          if (disposed || requested !== n || data.busy) return
          requested = null
          if (dialog.open) display()
        })
      result.then(settle, settle)
    }
  }
  search.oninput = filter
  search.onkeydown = (event) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    const hit = rows.find((r) => !r.button.hidden)
    if (hit) move(hit.n)
  }
  list.onkeydown = (event) => {
    const visible = rows.map((r) => r.button).filter((b) => !b.hidden)
    const i = visible.indexOf(event.target)
    if (i < 0) return
    const cols = getComputedStyle(list).gridTemplateColumns.split(' ').length
    const steps = {
      ArrowUp: -cols,
      ArrowDown: cols,
      ArrowLeft: -1,
      ArrowRight: 1,
      Home: -i,
      End: visible.length - 1 - i,
    }
    if (!Object.hasOwn(steps, event.key)) return
    event.preventDefault()
    const next = visible[Math.min(visible.length - 1, Math.max(0, i + steps[event.key]))]
    for (const button of visible) button.tabIndex = button === next ? 0 : -1
    next.focus()
  }
  find('.fdDone').onclick = close
  dialog.onkeydown = (event) => {
    // The panel's window listener maps letters and Space to musical actions.
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    }
  }
  let backdrop = false
  dialog.onpointerdown = (event) => {
    backdrop = event.target === dialog
  }
  dialog.onclick = (event) => {
    if (backdrop && event.target === dialog) close()
  }
  return {
    open,
    refresh,
    close,
    destroy() {
      disposed = true
      close()
      dialog.remove()
    },
  }
}
