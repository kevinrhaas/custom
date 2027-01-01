import { stopWalk } from './map-room.mjs'
import { scoped } from './sync.mjs?v=walk1'
import { $, icon, text, options, time } from './ui.mjs?v=canvas1'
import { chicagoYears } from './engine.mjs?v=canvas1'
import { builder } from './projects.mjs?v=orange1'
import { renderMix } from './sample.mjs?v=canvas1'
import { download, wav, score as events } from './files.mjs?v=canvas1'
let sectionPlaying,
  openScore,
  desk,
  sourceFilter = 'area',
  playOrder = [],
  pending = 0
const cache = new Map()
const eras = [
  '1812 · Fort Dearborn',
  '1835 · River town',
  '1871 · The city and fire',
  '1893 · Fairgrounds',
  '1893 · Downtown',
  '1904 · Prairie Avenue',
  '1933 · Century of Progress',
]
let catalog,
  year = 1,
  view = 'plan',
  category = '',
  query = '',
  playlist = [],
  currentId,
  player,
  timer,
  clock,
  rate = 1,
  volume = 0.58,
  stage = 0,
  auto = false
const layers = new Map(),
  fading = new Set()
const url = (d) =>
  'chicago/' + (d.group ? 'fx' : 'music') + '/' + d.id + (d.group ? '.mp3' : '.mp3?v=chamber1')
const yearCode = () => chicagoYears[year]
function fade(a, end, seconds, finish) {
  if (!a) return
  clearInterval(a.timer)
  const start = a.volume,
    t = performance.now()
  fading.add(a)
  a.timer = setInterval(() => {
    const f = Math.min(1, (performance.now() - t) / 1000 / seconds)
    a.volume = Math.max(0, Math.min(1, start + (end - start) * f))
    if (f >= 1) {
      clearInterval(a.timer)
      fading.delete(a)
      if (finish) a.pause()
    }
  }, 30)
}
function stopMusic() {
  clearTimeout(timer)
  clock = null
  auto = false
  sectionPlaying = null
  pending++
  markActive()
  if (player) {
    player.onended = null
    fade(player, 0, 0.35, true)
    player = null
  }
  playingLabel()
}
function stopAll() {
  stopMusic()
  for (const a of layers.values()) a.pause()
  for (const a of fading) {
    a.pause()
    clearInterval(a.timer)
  }
  layers.clear()
  fading.clear()
}
function playingLabel() {
  if (!$('nowTitle')) return
  $('nowTitle').textContent = player ? player.dataset.title : 'Choose a cue'
  $('cueStop').disabled = !player
  document.querySelectorAll('[data-cue]').forEach((b) => {
    const on = player?.dataset.key === b.dataset.cue
    b.classList.toggle('accent', on)
    b.innerHTML = icon(on ? 'stop' : 'play')
  })
}
function fail() {
  if ($('workStatus'))
    $('workStatus').textContent = 'Audio could not load. Check the network and try again.'
}

function sourceFor(d) {
  if (!d.song) return url(d)
  const version = d.id + '-' + d.song.savedAt
  if (cache.has(version)) {
    const hit = cache.get(version)
    cache.delete(version)
    cache.set(version, hit)
    return hit
  }
  // Keep the current and upcoming renders, even on a long project.
  while (cache.size >= 3) {
    const [old, render] = cache.entries().next().value
    cache.delete(old)
    render.then((link) => URL.revokeObjectURL(link)).catch(() => {})
  }
  const file = renderMix(d.song, d.seconds, events)
    .then((data) => {
      const href = URL.createObjectURL(wav([data], 44100))

      return href
    })
    .catch((e) => {
      if (cache.get(version) === file) cache.delete(version)
      throw e
    })
  cache.set(version, file)
  return file
}
function markActive() {
  if ($('stopProject')) $('stopProject').hidden = !auto
  const key = auto ? playOrder[stage]?.key : null
  document
    .querySelectorAll('.segment')
    .forEach((el, i) => el.classList.toggle('active', auto && !key && i === stage))
  document.querySelectorAll('[data-slot],#cueRibbon button').forEach((el) => {
    const index = +(el.dataset.slot ?? el.dataset.jump)
    el.classList.toggle('active', !!key && desk.current().cues[index]?.key === key)
  })
}
async function music(id, sequence = false) {
  const d = catalog.byId[id]
  if (!d) return fail()
  if (player?.dataset.key === id && !sequence) {
    stopMusic()
    return
  }
  clearTimeout(timer)
  clock = null
  const token = ++pending
  auto = sequence
  markActive()
  if ($('workStatus')) $('workStatus').textContent = ''
  try {
    if (d.song) $('nowTitle').textContent = 'Rendering ' + d.title + '…'
    $('cueStop').disabled = false
    const source = await sourceFor(d)
    if (token !== pending) return
    const prior = player
    const a = new Audio(source)
    player = a
    if (prior) {
      prior.onended = null
      fade(prior, 0, 1.1, true)
    }
    a.dataset.key = id
    a.dataset.title = d.title
    a.dataset.source = d.song ? 'FM-1 samples' : 'Recording'
    a.loop = sequence || d.loop
    a.volume = 0
    a.playbackRate = rate
    a.preservesPitch = true
    a.onended = () => {
      if (a === player) stopMusic()
    }
    playingLabel()
    await a.play()
    if (a !== player || token !== pending) return
    fade(a, volume, 0.75)
    return true
  } catch (e) {
    if (token !== pending) return
    stopMusic()
    if ($('workStatus'))
      $('workStatus').textContent = d.song ? e.message : 'Unable to load this recording.'
  }
}
async function routePlay(pos = 0, list = playlist) {
  const part = list[pos]
  if (!part) return stopMusic()
  const first = list !== playOrder || !pos || !auto
  playOrder = list
  clearTimeout(timer)
  clock = null
  if (part.key) {
    const section = desk.follow(part.key)
    if (section && (first || section.key !== sectionPlaying)) {
      if (section.mix) applyMix(section.mix)
      else if (!first && sectionPlaying) applyMix({ layers: [], volume: 0.58, rate: 1 })
      sectionPlaying = section.key
    }
  }
  stage = pos
  if (first || player?.dataset.key !== part.id) {
    if (!(await music(part.id, true))) return
  }
  markActive()
  const seconds = part.seconds ?? catalog.byId[part.id].seconds
  const next = list[pos + 1]
  if (next && catalog.byId[next.id]?.song) sourceFor(catalog.byId[next.id]).catch(() => {})
  const advance = () => {
    if (next) routePlay(pos + 1, list)
    else {
      stopMusic()
      if (part.key) {
        for (const a of layers.values()) fade(a, 0, 0.8, true)
        layers.clear()
        renderLayers()
      }
    }
  }
  // Step after the assigned reading time, even if the source is a loop.
  scheduleStep(advance, 1000 * seconds)
}
function scheduleStep(advance, remaining) {
  clock = { start: performance.now(), remaining, advance }
  timer = setTimeout(() => {
    clock = null
    advance()
  }, remaining / rate)
}
function readMix() {
  return { volume, rate, layers: [...layers].map(([id, a]) => [id, a.volume, a.loop]) }
}
function applyMix(m) {
  for (const a of layers.values()) {
    a.onended = a.onerror = null
    a.pause()
  }
  layers.clear()
  volume = m.volume
  rate = m.rate
  if (player) {
    player.playbackRate = rate
    fade(player, volume, 0.2)
  }
  $('cueLevel').value = volume * 100
  $('rate').value = Math.round((rate - 0.8) * 10)
  for (const [id, v, loop] of m.layers) {
    const sound = catalog.fx.find((f) => f.id === id)
    if (!sound) continue
    startEffect(sound)
    layers.get(id).volume = v
    layers.get(id).loop = loop
  }
  renderLayers()
}
function startEffect(d) {
  const prior = layers.get(d.id)
  if (prior) {
    prior.pause()
    layers.delete(d.id)
    renderLayers()
    return
  }
  const audio = new Audio(url(d))
  audio.dataset.title = d.title
  audio.loop = d.seconds > 6 && ['Weather', 'Nature', 'Crowds', 'Fire', 'Machines'].includes(d.group)
  audio.volume = 0.28
  audio.onended = () => {
    layers.delete(d.id)
    renderLayers()
  }
  audio.onerror = () => {
    layers.delete(d.id)
    renderLayers()
    fail()
  }
  layers.set(d.id, audio)
  audio.play().catch(fail)
  renderLayers()
}
function renderLayers() {
  if (!$('layers')) return
  $('layers').innerHTML = [...layers]
    .map(
      ([id, a]) =>
        '<div class="layer"><span>' +
        text(a.dataset.title) +
        '</span><input type="range" id="mix-' +
        id +
        '" min="0" max="100" aria-label="Layer volume" value="' +
        Math.round(a.volume * 100) +
        '"><button id="loop-' +
        id +
        '" aria-label="Loop effect" class="' +
        (a.loop ? 'accent' : '') +
        '">' +
        icon('infinity') +
        '</button><button id="cut-' +
        id +
        '" aria-label="Remove">' +
        icon('close') +
        '</button></div>',
    )
    .join('')
  for (const [id, a] of layers) {
    $('mix-' + id).oninput = (e) => (a.volume = +e.target.value / 100)
    $('loop-' + id).onclick = (e) => {
      a.loop = !a.loop
      e.currentTarget.classList.toggle('accent', a.loop)
    }
    $('cut-' + id).onclick = () => startEffect({ id })
  }
  document.querySelectorAll('[data-fx]').forEach((b) => {
    b.classList.toggle('accent', layers.has(b.dataset.fx))
    b.innerHTML = icon(layers.has(b.dataset.fx) ? 'stop' : 'play')
  })
}
function card(d) {
  const actions = d.group
    ? ''
    : `<button class="assign" data-assign="${text(d.id)}" title="${desk.replace() ? 'Replace cue' : 'Add to section'}" aria-label="${desk.replace() ? 'Replace cue' : 'Add to section'}">${icon('plus')}</button>`

  const meta = d.group
    ? d.group + ' · ' + (d.recorded ? 'Library' : 'Generated')
    : d.mood + ' · ' + d.bpm + ' BPM'
  const by = d.group
    ? '<small>' +
      text(d.credit) +
      ' · ' +
      (d.source
        ? '<a target="_blank" rel="noopener" href="' + text(d.source) + '">' + text(d.license) + '</a>'
        : 'Sound design') +
      '</small>'
    : ''
  return (
    '<div class="audRow"><button aria-label="Play ' +
    text(d.title) +
    '" data-' +
    (d.group ? 'fx' : 'cue') +
    '="' +
    text(d.id) +
    '">' +
    icon('play') +
    '</button><div class="itemLabel"><strong>' +
    text(d.title) +
    '</strong><small>' +
    text(meta) +
    ' · ' +
    Math.round(d.seconds * 10) / 10 +
    ' s</small>' +
    by +
    '</div>' +
    (d.group
      ? ''
      : '<button class="editSource" title="Edit this cue in Compose" data-source="' +
        text(d.id) +
        '">' +
        icon('pen') +
        '</button>') +
    actions +
    (d.song
      ? ''
      : `<a class="fileLink" href="${url(d)}" download aria-label="Download ${text(d.title)}">${icon('download')}</a>`) +
    '</div>'
  )
}
function edit(id, target) {
  const d = catalog.byId[id]
  if (!d) return
  openScore({ ...d, parts: catalog.parts[id] }, target)
}
function bind() {
  document
    .querySelectorAll('[data-assign]')
    .forEach((b) => (b.onclick = () => desk.assign(b.dataset.assign)))
  document.querySelectorAll('[data-source]').forEach((b) => (b.onclick = () => edit(b.dataset.source)))
  document.querySelectorAll('[data-cue]').forEach((b) => (b.onclick = () => music(b.dataset.cue)))
  document
    .querySelectorAll('[data-fx]')
    .forEach((b) => (b.onclick = () => startEffect(catalog.fx.find((d) => d.id === b.dataset.fx))))
  playingLabel()
  renderLayers()
}
function showCards() {
  const fx = view === 'fx'

  const useYear = desk.current().era != null
  const rows = fx
    ? catalog.fx.filter((d) => !useYear || !d.years.length || d.years.includes(yearCode().slice(0, 4)))
    : sourceFilter === 'mine'
      ? catalog.mine
      : sourceFilter === 'camera'
        ? catalog.mine.filter((d) => d.song.camera)
        : sourceFilter === 'examples'
          ? catalog.examples
          : sourceFilter === 'all'
            ? catalog.score
            : catalog.score.filter((d) => d.year === yearCode() || d.year === 'all')
  const chips = fx
    ? ''
    : `<div id="sources">${Object.entries({
        ...(useYear ? { area: 'This map' } : {}),
        mine: 'My songs',
        camera: 'Camera',
        all: 'All Chicago',
        examples: 'Examples',
      })
        .map(
          ([id, label]) =>
            `<button data-collection="${id}" class="${sourceFilter === id ? 'selected' : ''}">${label}</button>`,
        )
        .join('')}</div>`
  const field = fx ? 'group' : 'mood'
  const classes = [...new Set(rows.map((x) => x[field]))].sort()
  if (!classes.includes(category)) category = ''
  $('program').innerHTML =
    chips +
    '<div class="row"><input type="search" id="findCue" placeholder="Search ' +
    rows.length +
    (fx ? ' effects' : ' cues') +
    '" aria-label="Search audio"><select id="typeCue" aria-label="Filter">' +
    options([fx ? 'All categories' : 'All moods', ...classes], classes.indexOf(category) + 1) +
    '</select></div><p>' +
    (fx
      ? 'Play several sounds together, then mix or loop each layer above. Years are creative suggestions. These recordings and generated effects are modern stand-ins.'
      : (desk.replace()
          ? 'Select + to replace the assigned music.'
          : 'Select + to add music to ' + text(desk.current().title) + '.') +
        ' The pencil opens the notes in Compose.') +
    '</p><div id="results" class="audGrid"></div>'
  function draw() {
    const selected = rows.filter(
      (d) =>
        (!category || d[field] === category) &&
        [d.title, d.id, d.group, d.mood].join(' ').toLowerCase().includes(query.toLowerCase()),
    )
    $('results').innerHTML =
      selected.map(card).join('') ||
      '<p>' +
        (rows.length
          ? 'No matches. Try a different search.'
          : 'No saved songs here yet. Save a piece in Compose or choose another collection.') +
        '</p>'
    bind()
  }
  document.querySelectorAll('[data-collection]').forEach(
    (b) =>
      (b.onclick = () => {
        sourceFilter = b.dataset.collection
        category = query = ''
        showCards()
      }),
  )
  $('findCue').value = query
  $('findCue').oninput = (e) => {
    query = e.target.value
    draw()
  }
  $('typeCue').onchange = (e) => {
    category = classes[e.target.value - 1] || ''
    draw()
  }
  draw()
}
function showRoutes() {
  const routes = catalog.routes.jaunts.filter((r) => r.year === yearCode())
  const treks = catalog.routes.treks.filter((r) => r.year === yearCode())
  const families = routes.filter((r) => r.family === r.id).sort((a, b) => a.name.localeCompare(b.name))
  const list = [...families, ...treks]
  const pos = Math.max(
    0,
    list.findIndex((r) => r.id === currentId || r.id === routes.find((x) => x.id === currentId)?.family),
  )
  $('program').innerHTML =
    '<div class="row"><select id="routePick" aria-label="Choose jaunt">' +
    options(
      list.map((r) => (r.family ? 'Jaunt · ' : 'Trek · ') + r.name),
      pos,
    ) +
    '</select><select id="grade" aria-label="Route version"></select></div><div id="journey"></div>'
  function timeline(r) {
    currentId = r.id
    playlist = [
      { title: 'Opening', id: r.opening },
      ...(r.stops
        ? r.stops.map(([name, id, seconds]) => ({ title: name.replaceAll('-', ' '), id, seconds }))
        : [{ title: 'On the move', id: r.bed, seconds: 45 }]),
      { title: 'Closing', id: r.closing },
    ]
    $('journey').innerHTML =
      '<div class="row"><h3>' +
      text(r.name) +
      '</h3><button class="outline" id="addRoute">Add to section</button><button class="primary" id="runRoute">' +
      icon('play') +
      'Play route</button></div><p>Auto follows the reading times. Choose any stop to jump there. The bed continues across consecutive stops that use the same cue.</p>' +
      '<div class="segments">' +
      playlist
        .map((p, i) => '<button class="segment" data-index="' + i + '">' + text(p.title) + '</button>')
        .join('') +
      '</div><div class="audGrid">' +
      [...new Set(playlist.map((p) => p.id))]
        .map((id) => (catalog.byId[id] ? card(catalog.byId[id]) : ''))
        .join('') +
      '</div>'
    $('addRoute').onclick = () => desk.addRoute(playlist, r)
    $('runRoute').onclick = () => routePlay()
    document
      .querySelectorAll('.segment')
      .forEach((el) => (el.onclick = () => routePlay(+el.dataset.index)))
    bind()
  }
  function select() {
    const r = list[+$('routePick').value]
    const variations = r.family ? routes.filter((x) => x.family === r.family) : [r]
    const version = Math.max(
      0,
      variations.findIndex((x) => x.id === currentId),
    )
    $('grade').hidden = variations.length === 1
    $('grade').innerHTML = options(
      variations.map((r) => (r.version === 'Adults' ? 'Adults' : 'Grades ' + r.version)),
      version,
    )
    $('grade').onchange = () => {
      stopMusic()
      timeline(variations[+$('grade').value])
    }
    timeline(variations[version])
  }
  $('routePick').onchange = () => {
    stopMusic()
    select()
  }
  select()
}
function section() {
  for (const key of ['plan', 'routes', 'score', 'fx'])
    $('tab-' + key).classList.toggle('on', key === view)
  stopWalk()
  const walk = view === 'walk'
  $('walkSide').hidden = !walk
  document.querySelector('.chicagoControls').hidden = walk
  $('openWalk').classList.toggle('on', walk)
  if (walk) return desk.walk()
  if (view === 'plan') {
    desk.plan()
    markActive()
  } else if (view === 'routes') showRoutes()
  else showCards()
}
export async function chicago(modal, open, helpers) {
  openScore = open
  if (!catalog) {
    const [routes, score, fx, parts] = await Promise.all(
      ['routes', 'score', 'effects', 'parts'].map(async (name) =>
        (await fetch('chicago/' + name + '.json?v=walk1')).json(),
      ),
    )
    catalog = { routes, score, fx, parts, byId: Object.fromEntries(score.map((x) => [x.id, x])) }
  }
  modal(
    'Chicago 4D · Sound library',
    '<div id="projectBar"></div><div id="eras"></div><div id="smallNow" hidden><b></b><button>Stop all</button></div>' +
      '<div class="cityGrid"><section class="cityPanel"><div class="cityTabs"><select id="year"  aria-label="Chicago year">' +
      options(eras, year) +
      '</select><div class="switch"><button id="tab-plan">Score</button><button id="tab-score">Music library</button><button id="tab-routes">Jaunts</button><button id="tab-fx">Sound FX</button></div></div>' +
      '<div id="program"></div></section><div class="chicagoControls"><h2>' +
      icon('sliders') +
      ' Scene mix</h2><div class="row"><button id="cueStop" title="Stop score">' +
      icon('stop') +
      '</button><b id="nowTitle">Choose a cue</b><label>Music <input type="range" min="0" max="100" value="' +
      Math.round(volume * 100) +
      '" id="cueLevel"></label><label>Pace <select id="rate">' +
      options(
        ['Slow · 0.8×', 'Easy · 0.9×', 'Original · 1×', 'Brisk · 1.1×', 'Fast · 1.2×'],
        Math.round((rate - 0.8) * 10),
      ) +
      '</select></label></div><input type="range" id="citySeek" aria-label="Cue position" min="0" max="1000" value="0"><small id="cityTime">No cue playing</small><h3>Sound layers</h3><div id="layers"></div><div class="row"><button class="outline" id="hush">Stop all</button><button id="mixSave" class="primary">Save mix</button></div><div id="mixes"></div><div class="sectionMix"><button id="sectionMix" class="outline">Attach mix to section</button><button id="removeSectionMix" hidden aria-label="Remove section mix">Remove</button><small id="mixNote"></small></div><p id="cityHelp">Preview uses recordings or FM-1 samples. Add sound layers in Sound FX. Saved mixes stay on this device.</p><button id="backScore" class="outline">Back to score ↑</button></div><aside id="walkSide" hidden></aside></div>' +
      '<div class="row"><span class="label">' +
      catalog.routes.jaunts.length +
      ' jaunt versions · ' +
      catalog.routes.treks.length +
      ' treks · ' +
      catalog.score.length +
      ' cues · ' +
      catalog.fx.length +
      ' effects</span><button class="outline" id="files">Export catalog</button></div>',
    true,
  )

  function switchTo(next) {
    stopAll()
    playingLabel()
    renderLayers()
    year = desk.current().era ?? 1
    view = next || view
    if (view === 'routes' && desk.current().era == null) view = 'plan'
    if (view !== 'score') desk.cancel()
    query = category = ''
    sourceFilter = desk.current().era != null ? 'area' : catalog.mine.length ? 'mine' : 'all'
    section()
  }
  desk = builder(catalog, eras, {
    ...helpers,
    edit,
    stop() {
      stopAll()
      renderLayers()
    },
    follow() {
      year = desk.current().era ?? 1
      view = 'plan'
      section()
    },
    play: (list, i) => routePlay(i, list),
    view: switchTo,
    refresh: () => {
      if (view === 'plan') section()
      if (view === 'score' && !$('findCue')?.matches(':focus')) showCards()
    },
  })
  $('sectionMix').onclick = () => {
    desk.setMix(readMix())
    helpers.notice('Section mix saved. Play the section to hear it.')
  }
  $('removeSectionMix').onclick = () => desk.setMix(null)
  view = 'plan'
  year = desk.current().era ?? 1
  const key = scoped('fm1.citymix.1')
  const mixes = () => JSON.parse(localStorage.getItem(key) || '[]')
  function savedMixes() {
    const list = mixes()
    $('mixes').innerHTML = list
      .map(
        (m, i) =>
          '<div><button data-mix="' +
          i +
          '">' +
          icon('play') +
          text(m.name) +
          '</button><button aria-label="Delete mix" data-forget="' +
          i +
          '">' +
          icon('trash') +
          '</button></div>',
      )
      .join('')
    $('mixes')
      .querySelectorAll('[data-mix]')
      .forEach(
        (b) =>
          (b.onclick = () => {
            const m = list[b.dataset.mix]
            stopAll()
            if (m.year != null && desk.current().era !== m.year) desk.restore(m.year)
            applyMix(m)
            if (m.cue) music(m.cue)
          }),
      )
    $('mixes')
      .querySelectorAll('[data-forget]')
      .forEach(
        (b) =>
          (b.onclick = () => {
            if (!confirm('Delete this mix?')) return
            list.splice(+b.dataset.forget, 1)
            localStorage.setItem(key, JSON.stringify(list))
            savedMixes()
          }),
      )
  }
  savedMixes()
  $('mixSave').onclick = () => {
    if (!player && !layers.size) {
      $('workStatus').textContent = 'Start a cue or add a sound effect to save a mix.'
      return
    }
    const name = prompt('Name this mix', desk.current().title)?.trim()
    if (!name) return
    const m = {
      name,
      year: desk.current().era ?? null,
      volume,
      rate,
      cue: player?.dataset.key,
      layers: [...layers].map(([id, a]) => [id, a.volume, a.loop]),
    }
    localStorage.setItem(key, JSON.stringify([m, ...mixes()]))
    savedMixes()
  }
  $('backScore').onclick = () => {
    view = 'plan'
    section()
    $('projectBar').scrollIntoView({ block: 'start' })
  }
  $('smallNow').querySelector('button').onclick = () => $('hush').click()
  const timerId = setInterval(() => {
    $('smallNow').hidden = !player && !layers.size
    const summary = player
      ? player.dataset.title + ' · ' + player.dataset.source
      : layers.size + ' effects'
    const label = $('smallNow').querySelector('b')
    if (label.textContent !== summary) label.textContent = summary
    const d = player?.duration || 0,
      t = player?.currentTime || 0
    $('citySeek').disabled = !d
    $('citySeek').value = d ? (t / d) * 1000 : 0
    $('citySeek').style.setProperty('--pct', (d ? (t / d) * 100 : 0) + '%')
    $('cityTime').textContent = d
      ? time(t) + ' / ' + time(d) + ' · ' + player.dataset.source
      : 'No cue playing'
  }, 220)
  $('workspace').addEventListener('close', () => clearInterval(timerId), { once: true })
  $('citySeek').oninput = (e) => {
    if (player?.duration) player.currentTime = (player.duration * e.target.value) / 1000
  }
  $('year').onchange = (e) => desk.restore(+e.target.value)
  $('cueStop').onclick = stopMusic
  $('hush').onclick = () => {
    stopAll()
    renderLayers()
    playingLabel()
  }
  $('cueLevel').oninput = (e) => {
    volume = +e.target.value / 100
    if (player) fade(player, volume, 0.05)
  }
  $('rate').onchange = (e) => {
    const prior = rate
    rate = 0.8 + 0.1 * Number(e.target.value)
    if (clock) {
      clearTimeout(timer)
      scheduleStep(
        clock.advance,
        Math.max(0, clock.remaining - (performance.now() - clock.start) * prior),
      )
    }
    if (player) player.playbackRate = rate
  }
  for (const k of ['plan', 'routes', 'score', 'fx'])
    $('tab-' + k).onclick = () => {
      if (k !== 'score') desk.cancel()
      if (k === 'score')
        sourceFilter = desk.current().era != null ? 'area' : catalog.mine.length ? 'mine' : 'all'
      view = k
      query = category = ''
      section()
    }
  $('files').onclick = () =>
    download(
      'Chicago4D-fm1.json',
      JSON.stringify({ routes: catalog.routes, music: catalog.score, effects: catalog.fx }, null, 2),
      'application/json',
    )
  $('workspace').addEventListener(
    'close',
    () => {
      stopWalk()
      stopAll()
      for (const v of cache.values()) v.then((link) => URL.revokeObjectURL(link)).catch(() => {})
      cache.clear()
      desk = null
    },
    { once: true },
  )
  section()
  return desk
}
