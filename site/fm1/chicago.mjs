import { $, icon, text, options, time } from './ui.mjs?v=canvas1'
import { chicagoYears } from './engine.mjs?v=canvas1'
import { download } from './files.mjs?v=canvas1'
let openScore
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
  view = 'routes',
  category = '',
  query = '',
  playlist = [],
  currentId,
  player,
  timer,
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
  auto = false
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
function music(id, sequence = false) {
  const d = catalog.byId[id]
  if (!d) return fail()
  clearTimeout(timer)
  if (player?.dataset.key === id && !sequence) {
    stopMusic()
    return
  }
  if (player) {
    player.onended = null
    fade(player, 0, 1.5, true)
  }
  auto = sequence
  const a = (player = new Audio(url(d)))
  a.dataset.key = id
  a.dataset.title = d.title
  a.loop = d.loop
  a.volume = 0
  a.playbackRate = rate
  a.preservesPitch = true
  a.play()
    .then(() => {
      if (a === player) fade(a, volume, 1.2)
    })
    .catch(() => {
      if (a === player) fail()
    })
  a.onended = () => {
    if (a === player) stopMusic()
  }
  playingLabel()
}
function routePlay(pos = 0) {
  const part = playlist[pos]
  if (!part) return
  clearTimeout(timer)
  stage = pos
  if (!auto || player?.dataset.key !== part.id) music(part.id, true)
  document.querySelectorAll('.segment').forEach((el, i) => el.classList.toggle('active', i === stage))
  if (pos < playlist.length - 1) {
    const seconds = part.seconds ?? Math.max(3, (catalog.byId[part.id].seconds - 3) / rate)
    timer = setTimeout(() => routePlay(pos + 1), seconds * 1000)
  }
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
    d.id +
    '">' +
    icon('play') +
    '</button><div class="itemLabel"><strong>' +
    text(d.title) +
    '</strong><small>' +
    text(meta) +
    ' · ' +
    d.seconds +
    ' s</small>' +
    by +
    '</div>' +
    (d.group
      ? ''
      : '<button class="editSource" title="Edit this cue in Compose" data-source="' +
        d.id +
        '">' +
        icon('pen') +
        '</button>') +
    '<a class="fileLink"  href="' +
    url(d) +
    '" download aria-label="Download ' +
    text(d.title) +
    '">' +
    icon('download') +
    '</a></div>'
  )
}
function bind() {
  document
    .querySelectorAll('[data-source]')
    .forEach(
      (b) =>
        (b.onclick = () =>
          openScore({ ...catalog.byId[b.dataset.source], parts: catalog.parts[b.dataset.source] })),
    )
  document.querySelectorAll('[data-cue]').forEach((b) => (b.onclick = () => music(b.dataset.cue)))
  document
    .querySelectorAll('[data-fx]')
    .forEach((b) => (b.onclick = () => startEffect(catalog.fx.find((d) => d.id === b.dataset.fx))))
  playingLabel()
  renderLayers()
}
function showCards() {
  const fx = view === 'fx'
  const rows = (fx ? catalog.fx : catalog.score).filter((d) =>
    fx
      ? !d.years.length || d.years.includes(yearCode().slice(0, 4))
      : d.year === yearCode() || d.year === 'all',
  )
  const field = fx ? 'group' : 'mood'
  const classes = [...new Set(rows.map((x) => x[field]))].sort()
  if (!classes.includes(category)) category = ''
  $('program').innerHTML =
    '<div class="row"><input type="search" id="findCue" placeholder="Search ' +
    rows.length +
    (fx ? ' effects' : ' cues') +
    '" aria-label="Search audio"><select id="typeCue" aria-label="Filter">' +
    options([fx ? 'All categories' : 'All moods', ...classes], classes.indexOf(category) + 1) +
    '</select></div><p>' +
    (fx
      ? 'Play several sounds together, then mix or loop each layer above. Years are creative suggestions. These recordings and generated effects are modern stand-ins.'
      : 'Chamber arrangements for strings and winds, made from FM-1 recordings. Pace changes the speed while keeping the pitch.') +
    '</p><div id="results" class="audGrid"></div>'
  function draw() {
    const selected = rows.filter(
      (d) =>
        (!category || d[field] === category) &&
        [d.title, d.id, d.group, d.mood].join(' ').toLowerCase().includes(query.toLowerCase()),
    )
    $('results').innerHTML = selected.map(card).join('') || '<p>No matches for this year.</p>'
    bind()
  }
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
      '</h3><button class="primary" id="runRoute">' +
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
  for (const key of ['routes', 'score', 'fx']) $('tab-' + key).classList.toggle('on', key === view)
  if (view === 'routes') showRoutes()
  else showCards()
}
export async function chicago(modal, edit) {
  openScore = edit
  if (!catalog) {
    const [routes, score, fx, parts] = await Promise.all(
      ['routes', 'score', 'effects', 'parts'].map(async (name) =>
        (await fetch('chicago/' + name + '.json?v=chamber1')).json(),
      ),
    )
    catalog = { routes, score, fx, parts, byId: Object.fromEntries(score.map((x) => [x.id, x])) }
  }
  modal(
    'Chicago 4D · Sound library',
    '<div id="eras">' +
      eras
        .map(
          (n, i) =>
            '<button data-era="' +
            i +
            '"><b>' +
            n.slice(0, 4) +
            '</b><span>' +
            n.slice(7) +
            '</span></button>',
        )
        .join('') +
      '</div>' +
      '<div class="cityGrid"><section class="cityPanel"><div class="cityTabs"><select id="year"  aria-label="Chicago year">' +
      options(eras, year) +
      '</select><div class="switch"><button id="tab-routes">Jaunts</button><button id="tab-score">Score</button><button id="tab-fx">Sound effects</button></div></div>' +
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
      '</select></label></div><input type="range" id="citySeek" aria-label="Cue position" min="0" max="1000" value="0"><small id="cityTime">No cue playing</small><h3>Sound layers</h3><div id="layers"></div><div class="row"><button class="outline" id="hush">Stop all</button><button id="mixSave" class="primary">Save mix</button></div><div id="mixes"></div><p id="cityHelp">Add a score and layer sounds from the effects tab. The pencil opens the notes of that cue in Compose.</p></div></div>' +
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
  const mark = () =>
    document
      .querySelectorAll('[data-era]')
      .forEach((b) => b.classList.toggle('selected', +b.dataset.era === year))
  document.querySelectorAll('[data-era]').forEach(
    (b) =>
      (b.onclick = () => {
        $('year').value = b.dataset.era
        $('year').dispatchEvent(new Event('change'))
      }),
  )
  mark()
  const key = 'fm1.citymix.1'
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
            $('year').value = m.year
            $('year').dispatchEvent(new Event('change'))
            volume = m.volume
            rate = m.rate
            $('cueLevel').value = volume * 100
            $('rate').value = Math.round((rate - 0.8) * 10)
            if (m.cue) music(m.cue)
            for (const [id, v, loop] of m.layers) {
              const item = catalog.fx.find((a) => a.id === id)
              if (item) {
                startEffect(item)
                layers.get(id).volume = v
                layers.get(id).loop = loop
              }
            }
            renderLayers()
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
    const name = prompt('Name this Chicago 4D mix', eras[year])?.trim()
    if (!name) return
    const m = {
      name,
      year,
      volume,
      rate,
      cue: player?.dataset.key,
      layers: [...layers].map(([id, a]) => [id, a.volume, a.loop]),
    }
    localStorage.setItem(key, JSON.stringify([m, ...mixes()]))
    savedMixes()
  }
  const timerId = setInterval(() => {
    const d = player?.duration || 0,
      t = player?.currentTime || 0
    $('citySeek').disabled = !d
    $('citySeek').value = d ? (t / d) * 1000 : 0
    $('citySeek').style.setProperty('--pct', (d ? (t / d) * 100 : 0) + '%')
    $('cityTime').textContent = d ? time(t) + ' / ' + time(d) + ' · Recording' : 'No cue playing'
  }, 220)
  $('workspace').addEventListener('close', () => clearInterval(timerId), { once: true })
  $('citySeek').oninput = (e) => {
    if (player?.duration) player.currentTime = (player.duration * e.target.value) / 1000
  }
  $('year').onchange = (e) => {
    stopAll()
    year = +e.target.value
    mark()
    query = category = ''
    section()
  }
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
    rate = 0.8 + 0.1 * Number(e.target.value)
    if (player) player.playbackRate = rate
  }
  for (const k of ['routes', 'score', 'fx'])
    $('tab-' + k).onclick = () => {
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
  $('workspace').addEventListener('close', stopAll, { once: true })
  section()
}
