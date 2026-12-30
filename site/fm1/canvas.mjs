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
import { hooks as list, saveGroup } from './sync.mjs?v=projects1'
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
export function canvasEditor({ song, change, refresh, hear, seek, notify, preset }) {
  let row = 4,
    col = 0,
    chosen = null,
    holding = null,
    clipboard = null,
    grid,
    personal = false,
    editing = false
  const locate = () => grid[row]?.[col]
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
      item.ondragstart = (e) => {
        holding = { h }
        e.dataTransfer.setData('text/plain', h.name)
        e.dataTransfer.effectAllowed = 'copy'
      }
      item.ondragend = clearDrag
      item.querySelector('.listen').onclick = () => hear(clip, defaultLane[h.type])
      item.onclick = (e) => {
        if (e.target.closest('.listen,.forget')) return
        chosen = item.classList.contains('picked') ? null : h
        document.querySelectorAll('.hook.picked').forEach((b) => b.classList.remove('picked'))
        item.classList.toggle('picked', !!chosen)
        $('palette').classList.remove('expanded')
        inspector()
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
    if (!$('hooks').children.length)
      $('hooks').innerHTML =
        '<p class="tip">No matching hooks. Generate one or save a clip from the arrangement.</p>'
  }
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
    hear(makeClip(current(), h), defaultLane[h.type])
  }
  $('openPalette').onclick = () => $('palette').classList.toggle('expanded')
  $('mixJump').onclick = () =>
    document.querySelector('.rack').scrollIntoView({ block: 'start', behavior: 'smooth' })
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
    grid[r][c] = makeClip(current(), h, r, c)
    row = r
    col = c
    chosen = null
    update()
  }
  function clearDrag() {
    holding = null
    document.querySelectorAll('.over').forEach((n) => n.classList.remove('over'))
  }
  function inspect(r, c) {
    row = r
    col = c
    document.querySelector('.cell.focused')?.classList.remove('focused')
    $('slot-' + r + '-' + c)?.classList.add('focused')
    inspector()
  }
  function action(key) {
    const clip = locate(),
      s = current()
    if (key === 'dismiss') {
      chosen = null
      palette()
      return inspector()
    }
    if (key === 'place' && chosen) return place(chosen, row, col)
    if (key === 'paste' && clipboard) return place(clipboard, row, col)
    if (key === 'create') {
      grid[row][col] = { name: 'My phrase', notes: [], type: 0, key: s.key, mode: s.mode }
      editing = true
      return update()
    }
    if (!clip) return
    if (key === 'edit') {
      editing = !editing
      inspector()
      if (editing) $('piano').scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      return
    }
    if (key === 'listen') return hear(clip, row)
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
      if (col === 31) return notify('Maximum length is 64 bars.')
      if (col === grid[row].length - 1) grid.forEach((line) => line.push(null))
      grid[row][++col] = clone(clip)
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
    $('inspector').innerHTML = chosen
      ? `<b>${text(chosen.name)}</b><span>Select a slot to place this hook</span>${btn('place', 'Place here') + btn('dismiss', 'Cancel', 'close')}`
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
          : btn('create', 'Draw notes')) +
        (clipboard ? btn('paste', 'Paste') : '')
    $('inspector')
      .querySelectorAll('button')
      .forEach((b) => (b.onclick = () => action(b.dataset.edit)))
    $('piano').hidden = !editing || !clip || !!chosen
    if (!$('piano').hidden) piano(clip)
  }
  function piano(clip) {
    const s = current(),
      ns = notes(s, clip)
    const mid = ns.length ? Math.round(ns.reduce((a, e) => a + e.note, 0) / ns.length) : 60 + s.key
    const scroll = $('piano').querySelector('.noteScroll')
    const el = $('piano'),
      top = Math.min(120, Math.max(24, mid + 12, ...ns.map((e) => e.note))),
      bottom = Math.min(top - 24, ...ns.map((e) => e.note))
    el.innerHTML = `<div class="notehead"><input id="clipName" aria-label="Clip name" maxlength="32" value="${text(clip.name)}"><span>Tap a note to erase. Drag across the grid to draw.</span><button id="shutPiano" aria-label="Close notes">${icon('close')}</button></div><div class="noteScroll"><div class="steps" style="--t:${ink[row]};height:${(top - bottom + 1) * 17}px"></div></div>`
    $('clipName').onchange = (e) => {
      clip.name = e.target.value.trim() || 'My phrase'
      update()
    }
    $('shutPiano').onclick = () => action('edit')
    const steps = el.querySelector('.steps')
    steps.style.setProperty('--step', 100 / (meter(s) * 8) + '%')
    for (let n = top; n >= bottom; n--) {
      const line = document.createElement('div')
      line.className = 'pitch' + (keys[n % 12].length > 1 ? ' black' : '')
      line.innerHTML = `<span>${keys[n % 12]}${Math.floor(n / 12) - 1}</span>`
      steps.append(line)
    }
    ns.forEach((e, i) => {
      const b = document.createElement('button')
      b.style.cssText = `left:${e.at * 12.5}%;top:${(top - e.note) * 17 + 1}px;width:${Math.min(e.beats, 8 - e.at) * 12.5}%`
      b.ariaLabel = 'Erase ' + keys[e.note % 12] + ' on beat ' + (e.at + 1)
      b.onclick = () => {
        clip.notes.splice(i, 1)
        update()
      }
      steps.append(b)
    })
    if (scroll) {
      el.querySelector('.noteScroll').scrollTop = scroll.scrollTop
      el.querySelector('.noteScroll').scrollLeft = scroll.scrollLeft
    }
    const divisions = meter(s) * 8,
      unit = 8 / divisions
    const x = (e) =>
      Math.max(
        0,
        Math.min(
          divisions - 1,
          Math.floor((divisions * (e.clientX - steps.getBoundingClientRect().left)) / steps.clientWidth),
        ),
      )
    steps.onpointerdown = (e) => {
      if (e.target.closest('button')) return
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
        const kept = ns.filter(
          (ev) => ev.note !== pitch || ev.at >= at + beats || ev.at + ev.beats <= at,
        )
        kept.push({ note: pitch, at, beats, vel: 88 })
        Object.assign(clip, { key: s.key, mode: s.mode, notes: kept.sort((a, b) => a.at - b.at) })
        update()
      }
    }
  }
  function draw(reset = false) {
    const s = current()
    if (reset) {
      row = 4
      col = 0
      chosen = null
      editing = false
    }
    grid = materialize(s, phrase)
    col = Math.min(col, grid[0].length - 1)
    const count = grid[0].length
    $('shorten').disabled = count <= 1
    $('lengthen').disabled = count >= 32
    const roll = $('sheet')
    roll.style.setProperty('--cols', count)
    roll.innerHTML =
      `<div class="ruler"><b>TRACKS</b>${grid[0].map((_, i) => `<button title="Play from bar ${2 * i + 1}" data-time="${i * meter(s) * 2}">${2 * i + 1}<small>${i * 2 + 2}</small></button>`).join('')}</div>` +
      grid
        .map(
          (line, i) =>
            `<div class="lane" style="--t:${ink[i]}"><div class="laneHead"><button title="Choose sound" class="soundPick" data-track="${i}">${icon(['pad', 'bass', 'string', 'flute', 'keyboard', 'bell', 'pulse', 'air'][i])}<span>${text(s.tracks[i].role)}</span></button>${['mute', 'solo'].map((k) => `<button data-ms="${k + i}" aria-label="${k} track ${i + 1}" aria-pressed="${s.tracks[i][k]}">${k[0].toUpperCase()}</button>`).join('')}</div>${line.map((c, j) => `<button class="cell ${c ? 'has' : ''}" id="slot-${i}-${j}" aria-label="${text(s.tracks[i].role)}, bars ${j * 2 + 1} to ${j * 2 + 2}, ${c ? text(c.name) : 'empty'}" draggable="${!!c}">${c ? '<b>' + text(c.name) + '</b>' + miniature(c.notes) : '+'}</button>`).join('')}</div>`,
        )
        .join('') +
      '<div id="cursor"></div>'
    roll.querySelectorAll('[data-time]').forEach((b) => (b.onclick = () => seek(+b.dataset.time)))
    roll.querySelectorAll('[data-track]').forEach((b) => (b.onclick = () => preset(+b.dataset.track)))
    roll.querySelectorAll('[data-ms]').forEach((b) => (b.onclick = () => $(b.dataset.ms).click()))
    roll.querySelectorAll('.cell').forEach((el) => {
      const [, r, c] = el.id.split('-').map(Number)
      el.onclick = () => (chosen ? place(chosen, r, c) : inspect(r, c))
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
  }
  function tick(beat) {
    if (!$('cursor')) return
    const length = grid[0].length * 2 * meter(current())
    $('cursor').style.setProperty('--pos', (beat % length) / length)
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
    pick(h) {
      personal = true
      chosen = h
      $('hookKind').value = -1
      $('hookQuery').value = ''
      palette()
      inspector()
    },
  }
}
