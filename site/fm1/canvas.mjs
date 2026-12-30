import { $, icon, keys, text, options } from './ui.mjs?v=canvas1'
import {
  meter,
  ink,
  generate,
  makeClip,
  notes,
  board,
  materialize,
  defaultLane,
  clipTypes,
  hooks,
} from './clips.mjs?v=canvas1'
import { phrase } from './engine.mjs?v=canvas1'
const clone = structuredClone
const laneTypes = [1, 2, 1, 0, 0, 4, 3, 4]
import { hooks as list, saveGroup } from './sync.mjs?v=walk1'

const animated = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')

// Keep these shortcuts scoped to Compose. A dialog owns its own keystrokes.
function guide() {
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl '
  const bindings = [
    ['Move between clips', '← ↑ ↓ →'],
    ['First or last clip in a track', 'Home / End'],
    ['Edit notes or place the chosen hook', 'Enter'],
    ['Play or pause the song', 'Space'],
    ['Play from this column', 'Shift + Space'],
    ['Loop this clip’s bars on all tracks or turn off', 'L'],
    ['Choose a loop range', 'Shift + L'],
    ['Hear this clip with samples', 'A'],
    ['Mute or solo this track', 'M / S'],
    ['Change the instrument', 'T'],
    ['Copy or paste a clip', mod + 'C / ' + mod + 'V'],
    ['Duplicate into the next free slot', mod + 'D'],
    ['Undo or redo', mod + 'Z / ' + mod + 'Shift Z'],
    ['Save the song', mod + 'S'],
  ]
  const panel = document.createElement('dialog')
  panel.id = 'clipGuide'
  panel.setAttribute('aria-labelledby', 'guideTitle')
  panel.innerHTML = `<div class="dialogTitle"><h2 id="guideTitle">Compose guide</h2><button aria-label="Close guide">${icon('close')}</button></div>
    <div class="introGuide"><p><strong>Start with two bars.</strong> Pick a hook or generate one. Tap a + on a track to place it. Tap the bar numbers above the clips to play from there.</p>
    <p>Drag a clip onto another to swap them. Hold Option or Alt as you drag to copy. Double-click a clip to draw notes.</p></div>
    <h3>With a slot selected</h3><dl>${bindings.map(([label, key]) => `<div><dt>${label}</dt><dd><kbd>${key}</kbd></dd></div>`).join('')}</dl>`
  $('desk').append(panel)
  $('arrHead')
    .querySelector('h2')
    .insertAdjacentHTML(
      'afterend',
      '<button id="showClipGuide" aria-haspopup="dialog" aria-keyshortcuts="?" title="Compose guide and shortcuts (?)" aria-label="Compose guide and shortcuts">?</button>',
    )
  $('showClipGuide').onclick = () => panel.showModal()
  panel.querySelector('button').onclick = () => panel.close()
  document.addEventListener('keydown', (e) => {
    if (panel.open) {
      e.stopPropagation()
      if (!e.repeat && e.key === '?') panel.close()
      return
    }
    if (
      e.key === '?' &&
      !$('desk').hidden &&
      !document.querySelector('dialog[open]') &&
      !e.target.closest('input,textarea,select,[contenteditable]') &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      e.preventDefault()
      panel.showModal()
    }
  })
}
function miniature(events) {
  const n = events.map((e) => e.note),
    lo = Math.min(...n),
    hi = Math.max(...n)
  return (
    '<svg viewBox="0 0 96 23" preserveAspectRatio="none" aria-hidden="true" class="mininotes">' +
    events
      .map(
        (e) =>
          `<rect x="${e.at * 12}" y="${2 + ((hi - e.note) * 16) / Math.max(4, hi - lo)}" width="${Math.max(2, Math.min(96 - e.at * 12, e.beats * 12 - 1))}" height="2.7" rx="1.1"/>`,
      )
      .join('') +
    '</svg>'
  )
}
export function canvasEditor({ song, change, refresh, hear, seek, notify, preset, loopRange }) {
  let row = 4,
    col = 0,
    chosen = null,
    holding = null,
    clipboard = null,
    grid,
    personal = false,
    editing = false

  let restoring = false,
    playingColumn = -1,
    follow = false
  let velocity = 88,
    subdivision = 4,
    noteCursor
  guide()
  const sheet = $('sheet')
  const selected = () => $('slot-' + row + '-' + col)
  const roll = $('roll')
  roll.tabIndex = -1
  sheet.setAttribute('role', 'group')
  sheet.setAttribute(
    'aria-label',
    'Arrangement. Use arrow keys to move, Enter to edit and ? for shortcuts.',
  )
  // A reset from undo or redo keeps the same track and bar. Loading a song starts at bar one.
  for (const id of ['undo', 'redo'])
    $(id).addEventListener('click', () => {
      restoring = true
    })
  const placeTip = document.createElement('div')
  placeTip.id = 'placementTip'
  placeTip.hidden = true
  placeTip.innerHTML = `<span role="status"></span><button aria-label="Cancel placement">${icon('close')}</button>`
  placeTip.querySelector('button').onclick = () => action('dismiss')
  const firstStep = document.createElement('div')
  firstStep.id = 'firstStep'
  firstStep.innerHTML = `<span>Start with a melody or choose a + to write your own.</span><button class="outline">${icon('spark')} Add melody</button>`
  firstStep.querySelector('button').onclick = () => {
    inspect(4, 0)
    action('generate')
    focusSlot()
  }
  roll.before(placeTip, firstStep)
  const locate = () => grid[row]?.[col]
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || $('desk').hidden || document.querySelector('dialog[open]')) return
    if ($('palette').classList.contains('expanded')) {
      e.stopPropagation()
      $('hidePalette').click()
      $('openPalette').focus()
    } else if (chosen && !e.target.closest('input,select,textarea')) {
      e.stopPropagation()
      action('dismiss')
      focusSlot()
    }
  })
  const current = () => song()
  const btn = (action, label, symbol) =>
    `<button data-edit="${action}" title="${label}" aria-label="${label}">${symbol ? icon(symbol) : label}</button>`
  function retain(h) {
    delete h.syncId
    delete h.created
    const data = [h, ...list()]
    saveGroup(1, data)
    personal = true
    chosen = h
    $('hookQuery').value = ''
    $('hookKind').value = -1
    palette()
  }
  function palette() {
    const offset = $('hooks').scrollTop
    $('allHooks').classList.toggle('selected', !personal)
    $('myHooks').classList.toggle('selected', personal)
    const mine = list(),
      kind = +$('hookKind').value,
      q = $('hookQuery').value.trim().toLowerCase()
    const focused = document.activeElement.closest('.hook')
    const resume = focused ? [...$('hooks').children].indexOf(focused) : 0
    const key = focused && document.activeElement.classList[0]
    $('hooks').replaceChildren()
    const all = personal ? mine : [...mine, ...hooks]
    for (const [idx, h] of all.entries()) {
      if (
        (kind >= 0 && h.type !== kind) ||
        !(h.name + ' ' + clipTypes[h.type]).toLowerCase().includes(q)
      )
        continue
      const item = document.createElement('div')
      item.className = 'hook'
      item.style.setProperty('--t', ink[defaultLane[h.type]])
      item.draggable = true
      item.classList.toggle('picked', !!chosen && JSON.stringify(h) === JSON.stringify(chosen))
      const clip = makeClip(current(), h)
      item.innerHTML = `<button class="listen" aria-label="Listen to ${text(h.name)}">${icon('play')}</button><button class="pick" title="Select ${text(h.name)}"><b>${text(h.name)}</b><small>${clipTypes[h.type]} · 2 bars</small></button>${miniature(clip.notes)}${personal ? '<button class="forget" aria-label="Remove hook">' + icon('close') + '</button>' : ''}`
      item.querySelector('.pick').setAttribute('aria-pressed', item.classList.contains('picked'))
      item.ondragstart = (e) => {
        holding = { h }
        e.dataTransfer.setData('text/plain', h.name)
        e.dataTransfer.effectAllowed = 'copy'
      }
      item.ondragend = clearDrag
      item.querySelector('.listen').onclick = (e) => {
        e.stopPropagation()
        audition(e.currentTarget, clip, defaultLane[h.type])
      }
      item.onclick = (e) => {
        if (e.target.closest('.listen,.forget')) return
        chosen = item.classList.contains('picked') ? null : h
        document.querySelectorAll('.hook.picked').forEach((b) => {
          b.classList.remove('picked')
          b.querySelector('.pick').setAttribute('aria-pressed', false)
        })
        item.classList.toggle('picked', !!chosen)
        item.querySelector('.pick').setAttribute('aria-pressed', !!chosen)
        $('palette').classList.remove('expanded')
        inspector()
        if (chosen && e.detail === 0) focusSlot()
      }
      if (personal)
        item.querySelector('.forget').onclick = (e) => {
          if (!confirm('Remove “' + h.name + '” from your hooks? Placed clips stay in your songs.'))
            return
          mine.splice(idx, 1)
          saveGroup(1, mine)
          chosen = null
          palette()
          inspector()
        }
      $('hooks').append(item)
    }
    $('hooks').scrollTop = offset
    const rows = $('hooks').children
    if (rows.length) {
      const item = rows[Math.min(resume, rows.length - 1)]
      for (const other of rows) hookTab(other, other === item)
      if (focused) item.querySelector('.' + key)?.focus({ preventScroll: true })
    }
    if (!$('hooks').children.length)
      $('hooks').innerHTML =
        '<p class="tip">No matching hooks. Generate one or save a clip from the arrangement.</p>'
  }
  const hookTab = (item, active) =>
    item.querySelectorAll('button').forEach((btn) => (btn.tabIndex = active ? 0 : -1))
  $('hooks').addEventListener('focusin', (e) => {
    const item = e.target.closest('.hook')
    if (item) for (const other of $('hooks').children) hookTab(other, other === item)
  })
  $('hooks').onkeydown = (e) => {
    const next = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[e.key]
    const hook = e.target.closest('.hook')
    if (!next || !hook) return
    e.preventDefault()
    hook[next]?.querySelector('.' + e.target.classList[0])?.focus()
  }
  $('hooks').setAttribute('role', 'group')
  $('hooks').setAttribute('aria-label', 'Hooks. Up and down move between hooks.')
  let auditioning
  function clearAudition() {
    if (!auditioning) return
    auditioning.classList.remove('auditioning')
    auditioning.innerHTML = icon('play')
    auditioning.setAttribute('aria-pressed', false)
    auditioning = null
  }
  function audition(button, clip, lane) {
    if (button === auditioning && !$('hearStop').hidden) return $('hearStop').click()
    clearAudition()
    auditioning = button
    button.classList.add('auditioning')
    button.innerHTML = icon('stop')
    button.setAttribute('aria-pressed', true)
    hear(clip, lane)
  }
  new MutationObserver(() => {
    if ($('hearStop').hidden) clearAudition()
  }).observe($('hearStop'), { attributes: true, attributeFilter: ['hidden'] })
  $('hookKind').innerHTML = '<option value="-1">All types</option>' + options(clipTypes, -1)
  $('allHooks').onclick = () => {
    personal = false
    palette()
  }
  $('myHooks').onclick = () => {
    personal = true
    palette()
  }
  $('hookQuery').oninput = $('hookKind').onchange = palette
  $('generate').onclick = () => {
    const h = generate(Math.max(0, +$('hookKind').value))
    retain(h)
    $('hooks').scrollTop = 0
    inspector()
    const preview = $('hooks').querySelector('.listen')
    if (preview) audition(preview, makeClip(current(), h), defaultLane[h.type])
  }
  function browseHooks() {
    if (matchMedia('(max-width:1020px)').matches) $('palette').classList.add('expanded')
    if (matchMedia('(pointer:fine)').matches) $('hookQuery').focus()
    else $('hooks').querySelector('.pick')?.focus({ preventScroll: true })
  }
  $('openPalette').onclick = browseHooks
  $('mixJump').onclick = () =>
    document.querySelector('.rack').scrollIntoView({ block: 'start', behavior: animated() })
  function update() {
    const s = current()
    if (!s.arr) Object.assign(s, { density: 50, complexity: 50, variation: 50 })
    board(s, grid)
    change()
    refresh()
    draw()
  }
  function add() {
    if (grid[0].length >= 32) return notify('Maximum length is 64 bars.')
    grid.forEach((line) => line.push(null))
    update()
  }
  $('lengthen').onclick = add
  $('shorten').onclick = () => {
    if (grid[0].length <= 1) return
    if (
      grid.some((line) => line.at(-1)) &&
      !confirm('Remove the last two bars from all tracks? You can undo this.')
    )
      return
    grid.forEach((line) => line.pop())
    col = Math.min(col, grid[0].length - 1)
    update()
  }
  function place(h, r, c) {
    const replaced = grid[r][c]?.name
    grid[r][c] = makeClip(current(), h, r, c)
    row = r
    col = c
    chosen = null
    update()
    if (replaced) notify('Replaced “' + replaced + '”. Undo restores it.')
  }
  function clearDrag() {
    holding = null
    document.querySelectorAll('.over').forEach((n) => n.classList.remove('over'))
  }

  // One tab stop per control, independent of the length of an arrangement.
  function mark(r, c, active) {
    const el = $('slot-' + r + '-' + c)
    if (!el) return
    el.classList.toggle('focused', active)
    el.setAttribute('aria-pressed', active)
    el.tabIndex = active ? 0 : -1
    const lane = el.closest('.lane')
    lane.classList.toggle('selectedLane', active)
    lane.querySelectorAll('.laneHead button').forEach((b) => (b.tabIndex = el.tabIndex))
    const start = sheet.querySelector('.ruler').children[c + 1]
    start.tabIndex = el.tabIndex
    start.classList.toggle('selectedStart', active)
  }
  function inspect(r, c) {
    mark(row, col, false)
    row = r
    col = c
    mark(row, col, true)
    inspector()
  }

  function focusSlot() {
    selected().focus({ preventScroll: true })
    selected().scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  sheet.onkeydown = (e) => {
    if (!e.target.classList.contains('cell') || e.metaKey || e.ctrlKey || e.altKey) return
    const key = e.key.toLowerCase(),
      last = grid[0].length - 1
    const moves = {
      arrowleft: [row, Math.max(col - 1, 0)],
      arrowright: [row, Math.min(col + 1, last)],
      arrowup: [Math.max(row - 1, 0), col],
      arrowdown: [Math.min(row + 1, 7), col],
      home: [row, 0],
      end: [row, last],
    }
    if (Object.hasOwn(moves, key)) {
      e.preventDefault()
      inspect(...moves[key])
      focusSlot()
      return
    }
    if (!['enter', ' ', 'm', 's', 'a', 't', 'escape'].includes(key)) return
    if (key === 'escape' && !chosen && !editing) return
    e.preventDefault()
    e.stopPropagation()
    if (e.repeat) return
    if (key === 'escape') return action(chosen ? 'dismiss' : 'edit')
    if (key === 'enter') {
      if (chosen) return action('place')
      action(locate() ? 'edit' : 'create')
      if (editing) $('piano').querySelector('.steps')?.focus({ preventScroll: true })
      return
    }
    if (key === ' ') return e.shiftKey ? seek(col * meter(current()) * 2) : $('play').click()
    if (key === 'm' || key === 's') return $((key === 'm' ? 'mute' : 'solo') + row).click()
    if (key === 't') return preset(row)
    if (key === 'a' && !chosen) action('listen')
  }
  function action(key) {
    const clip = locate(),
      s = current()
    if (key === 'dismiss') {
      chosen = null
      palette()
      return inspector()
    }
    if (chosen && key !== 'place') return
    if (key === 'browse') return browseHooks()
    if (key === 'generate') {
      const type = laneTypes[row]
      const h = generate(type)
      retain(h)
      place(h, row, col)
      return action('listen')
    }
    if (key === 'place' && chosen) return place(chosen, row, col)
    if (key === 'paste' && clipboard) return place(clipboard, row, col)
    if (key === 'create') {
      grid[row][col] = { name: 'My phrase', notes: [], type: laneTypes[row], key: s.key, mode: s.mode }
      editing = true
      update()
      $('piano').scrollIntoView({ block: 'nearest', behavior: animated() })
      return
    }
    if (!clip) return
    if (key === 'edit') {
      editing = !editing
      inspector()
      if (editing) $('piano').scrollIntoView({ block: 'nearest', behavior: animated() })
      return
    }
    if (key === 'listen')
      return audition($('inspector').querySelector('[data-edit="listen"]'), clip, row)
    if (key === 'save') {
      const name = prompt('Save this phrase to My hooks', clip.name)
      if (name?.trim()) {
        retain({ ...clone(clip), name: name.trim().slice(0, 32) })
        chosen = null
        inspector()
        notify('Saved in Hook palette · Mine')
      }
      return
    }
    if (key === 'copy') {
      clipboard = clone(clip)
      inspector()
      return notify('Clip copied. Select a slot and paste.')
    }
    if (key === 'duplicate') {
      let target = col + 1
      while (grid[row][target]) target++
      if (target >= 32) return notify('No free slot ahead. Remove a clip or paste into an earlier slot.')
      if (target === grid[row].length) grid.forEach((line) => line.push(null))
      grid[row][target] = clone(clip)
      col = target
      update()
      focusSlot()
      return notify('Duplicated into bars ' + (target * 2 + 1) + '–' + (target * 2 + 2) + '.')
    } else if (key === 'remove') {
      grid[row][col] = null
      editing = false
    } else if (key === 'up' || key === 'down' || key === 'vary') {
      const ns = notes(s, clip)
      for (const [j, n] of ns.entries()) {
        let step = key === 'up' ? 12 : key === 'down' ? -12 : 0
        if (key === 'vary' && j % 3 === 1) step = n.note > 72 ? -12 : 12
        if (n.note + step <= 108 && n.note + step >= 24) n.note += step
        if (key === 'vary') n.beats = Math.min(7.98 - n.at, n.beats * (j % 2 ? 0.85 : 1.08))
      }
      Object.assign(clip, { notes: ns, mode: s.mode, key: s.key })
      if (key === 'vary') clip.name = clip.name.replace(/ · B$/, '') + ' · B'
    } else return
    update()
  }
  function inspector() {
    const clip = locate()
    const lastTool = document.activeElement?.dataset.edit
    firstStep.hidden = !!chosen || grid.some((lane) => lane.some(Boolean))
    placeTip.hidden = !chosen
    if (chosen) {
      placeTip.querySelector('span').textContent =
        chosen.name + ' · Tap + to add or a clip to replace it.'
      placeTip.style.setProperty('--t', ink[defaultLane[chosen.type]])
    }
    sheet.classList.toggle('placing', !!chosen)
    $('inspector').style.setProperty('--t', ink[row])
    $('inspector').innerHTML = chosen
      ? `<b>${text(chosen.name)}</b><span>Select a slot to place this hook</span>${btn('place', clip ? 'Replace here' : 'Place here') + btn('dismiss', 'Cancel', 'close')}`
      : `<b>${clip ? text(clip.name) : 'Empty slot'}</b><span>Bars ${col * 2 + 1}–${col * 2 + 2}</span>` +
        (clip
          ? btn('listen', 'Hear clip', 'play') +
            btn('edit', editing ? 'Close notes' : 'Edit notes') +
            btn('vary', 'Variation') +
            btn('save', 'Save hook') +
            btn('up', 'Octave up', 'plus') +
            btn('down', 'Octave down', 'minus') +
            btn('copy', 'Copy', 'copy') +
            btn('duplicate', 'Duplicate') +
            btn('remove', 'Delete clip', 'trash')
          : btn('browse', 'Find a hook') +
            btn('generate', 'Generate hook') +
            btn('create', 'Draw notes')) +
        (clipboard ? btn('paste', 'Paste') : '')
    $('inspector')
      .querySelectorAll('button')
      .forEach((b) => (b.onclick = () => action(b.dataset.edit)))
    $('piano').hidden = !editing || !clip || !!chosen
    if (!$('piano').hidden) piano(clip)
    if (lastTool) {
      const tool = $('inspector').querySelector('[data-edit="' + lastTool + '"]')
      if (tool) tool.focus({ preventScroll: true })
      else selected().focus({ preventScroll: true })
    }
  }
  const rollSize = new ResizeObserver(() => {
    const viewport = $('piano').querySelector('.noteScroll')
    if (viewport) viewport.onscroll()
  })
  rollSize.observe($('piano'))

  function piano(clip) {
    const s = current(),
      ns = notes(s, clip)
    const mid = ns.length ? Math.round(ns.reduce((a, e) => a + e.note, 0) / ns.length) : 60 + s.key
    const scroll = $('piano').querySelector('.noteScroll')
    const keyboard = document.activeElement.matches('.steps')
    if (!noteCursor || noteCursor.clip !== clip) noteCursor = { clip, pitch: mid, start: 0, size: 1 }
    const el = $('piano'),
      top = Math.min(120, Math.max(24, mid + 12, ...ns.map((e) => e.note))),
      bottom = Math.min(top - 24, ...ns.map((e) => e.note))
    el.innerHTML = `<div class="notehead"><input id="clipName" aria-label="Clip name" maxlength="32" value="${text(clip.name)}"><label>Grid <select id="noteGrid" aria-label="Grid for new notes"><option value="2">1/8</option><option value="3">1/8 triplet</option><option value="4">1/16</option><option value="6">1/16 triplet</option></select></label><label>Velocity <input aria-label="Velocity of new notes" id="noteVelocity" type="range" min="1" max="120" value="${velocity}"><output for="noteVelocity">${velocity}</output></label><button id="shutPiano" aria-label="Close notes">${icon('close')}</button></div><p id="stepTip"><span>Drag to draw. Tap a note to erase. Arrows move, Shift + ← → sets length and Enter adds or removes.</span></p><div id="notePages"><button aria-label="Scroll to earlier notes">${icon('prev')}</button>
      <span>Bars ${col * 2 + 1}–${col * 2 + 2}</span>
      <button aria-label="Scroll to later notes">${icon('next')}</button></div><div class="noteScroll"><div class="steps" tabindex="0" role="group" aria-label="Note entry" aria-describedby="stepTip" style="--t:${ink[row]};height:${(top - bottom + 1) * 17}px"></div></div>`
    $('noteGrid').value = subdivision
    $('noteGrid').onchange = (e) => {
      const next = +e.target.value
      noteCursor.start = Math.min(
        meter(s) * next * 2 - 1,
        Math.round((noteCursor.start * next) / subdivision),
      )
      noteCursor.size = 1
      subdivision = next
      piano(clip)
      $('noteGrid').focus({ preventScroll: true })
    }
    $('noteVelocity').oninput = (e) => {
      velocity = +e.target.value
      el.querySelector('output').textContent = velocity
    }
    $('clipName').onchange = (e) => {
      clip.name = e.target.value.trim() || 'My phrase'
      update()
    }
    $('shutPiano').onclick = () => action('edit')
    const steps = el.querySelector('.steps')
    // The drawing surface captures the pointer. Give touch users a way to
    // reach both ends of a two-bar roll even when no scrollbar is visible.
    const viewport = el.querySelector('.noteScroll')
    const [back, next] = $('notePages').querySelectorAll('button')
    const page = (direction) =>
      viewport.scrollBy({ left: direction * viewport.clientWidth * 0.82, behavior: animated() })
    back.onclick = () => page(-1)
    next.onclick = () => page(1)
    const showPage = () => {
      back.disabled = viewport.scrollLeft <= 0
      next.disabled = viewport.scrollLeft + viewport.clientWidth >= viewport.scrollWidth - 1
    }
    viewport.onscroll = showPage
    showPage()
    const divisions = meter(s) * 2 * subdivision,
      unit = 8 / divisions
    steps.style.setProperty('--step', 100 / divisions + '%')
    steps.style.setProperty('--beat', 100 / (meter(s) * 2) + '%')
    for (let n = top; n >= bottom; n--) {
      const line = document.createElement('div')
      line.className = 'pitch' + (keys[n % 12].length > 1 ? ' black' : '')
      line.innerHTML = `<span>${keys[n % 12]}${Math.floor(n / 12) - 1}</span>`
      steps.append(line)
    }
    ns.forEach((e, i) => {
      const b = document.createElement('button')
      b.style.cssText = `left:${e.at * 12.5}%;top:${(top - e.note) * 17 + 1}px;width:${Math.min(e.beats, 8 - e.at) * 12.5}%`
      b.tabIndex = -1
      b.title = b.ariaLabel =
        'Erase ' +
        keys[e.note % 12] +
        ' on beat ' +
        +((e.at * meter(s)) / 4 + 1).toFixed(2) +
        ' · Velocity ' +
        e.vel
      b.style.opacity = 0.55 + 0.45 * Math.min(1, e.vel / 120)
      b.onclick = () => {
        clip.notes.splice(i, 1)
        update()
      }
      steps.append(b)
    })
    if (scroll) {
      viewport.scrollTop = scroll.scrollTop
      viewport.scrollLeft = scroll.scrollLeft
      showPage()
    }
    function placeNote(pitch, at, beats) {
      const kept = ns.filter((ev) => ev.note !== pitch || ev.at >= at + beats || ev.at + ev.beats <= at)
      kept.push({ note: pitch, at, beats, vel: velocity })
      Object.assign(clip, { key: s.key, mode: s.mode, notes: kept.sort((a, b) => a.at - b.at) })
      update()
    }

    // A single focusable cursor edits the roll instead of a tab stop per note.
    const ghostKey = document.createElement('i')
    ghostKey.className = 'keyCursor'
    steps.append(ghostKey)
    const entry = noteCursor
    const noteAtCursor = () =>
      ns.findIndex(
        (n) =>
          n.note === entry.pitch &&
          n.at < (entry.start + 1) * unit &&
          n.at + n.beats > entry.start * unit,
      )
    const announce = () => {
      entry.pitch = Math.max(bottom, Math.min(top, entry.pitch))
      entry.size = Math.min(entry.size, divisions - entry.start)
      const covered = noteAtCursor() !== -1
      ghostKey.style.top = (top - entry.pitch) * 17 + 'px'
      ghostKey.style.left = (100 * entry.start) / divisions + '%'
      ghostKey.style.width = (100 * entry.size) / divisions + '%'
      ghostKey.classList.toggle('covered', covered)
      const label =
        keys[entry.pitch % 12] +
        (Math.floor(entry.pitch / 12) - 1) +
        ' · Step ' +
        (entry.start + 1) +
        ' of ' +
        divisions +
        ' · ' +
        (covered ? 'Enter to erase' : 'Length ' + entry.size + ' · Enter to draw')
      tip.textContent = label
      $('stepTip').setAttribute('aria-live', 'polite')
    }
    const tip = $('stepTip').firstChild
    const pointerTip = tip.textContent
    $('stepTip').dataset.hint = pointerTip
    steps.onfocus = announce
    steps.onblur = () => {
      $('stepTip').removeAttribute('aria-live')
      tip.textContent = pointerTip
    }
    steps.onkeydown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        action('edit')
        return focusSlot()
      }
      const horizontal = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      const vertical = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
      if (!horizontal && !vertical && !['Enter', 'Delete', 'Backspace'].includes(e.key)) return
      e.preventDefault()
      e.stopPropagation()
      if (horizontal || vertical) {
        entry.pitch += vertical
        if (e.shiftKey) entry.size = Math.max(1, entry.size + horizontal)
        else entry.start = Math.max(0, Math.min(divisions - 1, entry.start + horizontal))
        announce()
        ghostKey.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      } else if (!e.repeat) {
        const n = noteAtCursor()
        if (n >= 0) {
          clip.notes.splice(n, 1)
          update()
        } else if (e.key === 'Enter')
          placeNote(entry.pitch, entry.start * unit, unit * (entry.size - 0.04))
      }
    }
    if (keyboard) steps.focus({ preventScroll: true })
    const x = (e) =>
      Math.max(
        0,
        Math.min(
          divisions - 1,
          Math.floor((divisions * (e.clientX - steps.getBoundingClientRect().left)) / steps.clientWidth),
        ),
      )
    steps.onpointerdown = (e) => {
      if (e.target.closest('button') || e.button !== 0) return
      e.preventDefault()
      steps.blur()
      const start = x(e),
        pitch = top - Math.floor((e.clientY - steps.getBoundingClientRect().top) / 17)
      steps.setPointerCapture(e.pointerId)
      const ghost = document.createElement('button')
      ghost.style.cssText = `top:${(top - pitch) * 17 + 1}px;opacity:.65`
      steps.append(ghost)
      const mark = (ev) => {
        ghost.style.left = (Math.min(start, x(ev)) * 100) / divisions + '%'
        ghost.style.width = ((Math.abs(x(ev) - start) + 1) * 100) / divisions + '%'
      }
      mark(e)
      steps.onpointermove = mark
      steps.onpointercancel = () => {
        ghost.remove()
        steps.onpointerup = steps.onpointermove = null
      }
      steps.onpointerup = (ev) => {
        const at = Math.min(start, x(ev)) * unit,
          beats = unit * (0.96 + Math.abs(x(ev) - start))
        placeNote(pitch, at, beats)
      }
    }
  }
  function showRange() {
    const range = loopRange?.()
    for (const button of sheet.querySelectorAll('.ruler [data-time]')) {
      const first = +button.dataset.time / meter(current())
      const left = range && first >= range.start && first < range.end
      const right = range && first + 1 >= range.start && first + 1 < range.end
      button.classList.toggle('rangeStart', !!left)
      button.classList.toggle('rangeEnd', !!right)
    }
  }
  function draw(reset = false) {
    const s = current()
    const keepFocus = sheet.contains(document.activeElement) && (!reset || restoring)
    if (reset && !restoring) {
      roll.scrollLeft = 0
      row = 4
      col = 0
      chosen = null
      editing = false
    }
    restoring = false
    playingColumn = -1
    grid = materialize(s, phrase)
    col = Math.min(col, grid[0].length - 1)
    const count = grid[0].length
    $('shorten').disabled = count <= 1
    $('lengthen').disabled = count >= 32

    sheet.style.setProperty('--cols', count)
    sheet.innerHTML =
      `<div class="ruler"><div class="barClock"><span id="barNumber">TRACKS</span><button id="followGrid" aria-pressed="${follow}" title="Scroll the grid during playback">Follow</button></div>${grid[0].map((_, i) => `<button tabindex="-1" aria-description="Play from bar ${2 * i + 1}" title="Play from bar ${2 * i + 1}" data-time="${i * meter(s) * 2}">${2 * i + 1} <small>${i * 2 + 2}</small></button>`).join('')}</div>` +
      grid
        .map(
          (line, i) =>
            `<div class="lane" style="--t:${ink[i]}"><div class="laneHead"><button tabindex="-1" title="Choose sound" class="soundPick" data-track="${i}">${icon(['pad', 'bass', 'string', 'flute', 'keyboard', 'bell', 'pulse', 'air'][i])}<span>${text(s.tracks[i].role)}</span></button>${['mute', 'solo'].map((k) => `<button tabindex="-1" title="${k === 'mute' ? 'Mute' : 'Solo'} track ${i + 1}" data-ms="${k + i}" aria-label="${k} track ${i + 1}" aria-pressed="${s.tracks[i][k]}">${k[0].toUpperCase()}</button>`).join('')}</div>${line.map((c, j) => `<button tabindex="-1" class="cell ${c ? 'has' : ''}" id="slot-${i}-${j}" aria-label="${text(s.tracks[i].role)}, bars ${j * 2 + 1} to ${j * 2 + 2}, ${c ? text(c.name) : 'empty'}" draggable="${!!c}">${c ? '<b>' + text(c.name) + '</b>' + miniature(c.notes) : '+'}</button>`).join('')}</div>`,
        )
        .join('') +
      '<div id="cursor"></div>'
    showRange()
    $('followGrid').onclick = () => {
      follow = !follow
      playingColumn = -1
      $('followGrid').setAttribute('aria-pressed', follow)
    }
    sheet.querySelectorAll('[data-time]').forEach((b) => (b.onclick = () => seek(+b.dataset.time)))
    sheet.querySelectorAll('[data-track]').forEach((b) => (b.onclick = () => preset(+b.dataset.track)))
    sheet.querySelectorAll('[data-ms]').forEach((b) => (b.onclick = () => $(b.dataset.ms).click()))
    sheet.querySelectorAll('.cell').forEach((el) => {
      const [, r, c] = el.id.split('-').map(Number)
      el.onclick = () => {
        if (chosen) return place(chosen, r, c)
        inspect(r, c)
        if (!grid[r][c]) $('inspector').scrollIntoView({ block: 'nearest', behavior: animated() })
      }
      el.ondblclick = () => {
        if (grid[r][c]) {
          editing = true
          inspect(r, c)
        } else action('create')
      }
      el.ondragstart = (e) => {
        holding = { r, c }
        e.dataTransfer.setData('text/plain', grid[r][c].name)
        e.dataTransfer.effectAllowed = 'copyMove'
      }
      el.ondragend = clearDrag
      el.ondragover = (e) => {
        if (!holding) return
        e.preventDefault()
        e.dataTransfer.dropEffect = holding.h || e.altKey ? 'copy' : 'move'
        el.classList.add('over')
      }
      el.ondragleave = () => el.classList.remove('over')
      el.ondrop = (e) => {
        if (!holding) return
        e.preventDefault()
        const from = holding
        clearDrag()
        if (from.h) return place(from.h, r, c)
        if (r === from.r && c === from.c) return
        const clip = grid[from.r][from.c]
        if (!e.altKey) grid[from.r][from.c] = grid[r][c]
        grid[r][c] = clone(clip)
        row = r
        col = c
        update()
      }
    })
    palette()
    inspect(row, col)
    if (keepFocus) focusSlot()
  }
  function tick(beat, playing = false) {
    if (!$('cursor')) return
    const length = grid[0].length * 2 * meter(current())
    const pos = (beat % length) / length
    $('cursor').style.setProperty('--pos', pos)
    const step = Math.floor(pos * grid[0].length * 2)
    const next = playing ? Math.floor(step / 2) : -1
    const label = playing ? 'BAR ' + (step + 1) : 'TRACKS'
    if ($('barNumber').textContent !== label) $('barNumber').textContent = label
    if (next === playingColumn) return
    playingColumn = next
    sheet.querySelectorAll('.sounding').forEach((el) => el.classList.remove('sounding'))
    if (next < 0) return
    const active = sheet.querySelector('.ruler').children[next + 1]
    active.classList.add('sounding')
    grid.forEach((_, i) => $('slot-' + i + '-' + next).classList.add('sounding'))
    if (follow) {
      const rail = sheet.querySelector('.barClock').offsetWidth
      const x = active.offsetLeft - roll.scrollLeft
      if (x < rail || x + active.offsetWidth > roll.clientWidth)
        roll.scrollTo({ left: active.offsetLeft - rail, behavior: animated() })
    }
  }
  function sync() {
    document
      .querySelectorAll('[data-ms]')
      .forEach((b) => b.setAttribute('aria-pressed', $(b.dataset.ms).getAttribute('aria-pressed')))
  }
  return {
    draw,
    tick,
    sync,
    action,
    palette,
    showRange,
    selectedBar: () => 2 * col,
    pick(h) {
      personal = !hooks.includes(h)
      chosen = h
      $('hookKind').value = -1
      $('hookQuery').value = ''
      palette()
      inspector()
      $('hooks').querySelector('.picked')?.scrollIntoView({ block: 'nearest' })
    },
  }
}
