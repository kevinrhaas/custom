import { $, text, options, icon } from './ui.mjs?v=home1'
import { createStudioScore, selectScene } from './studio-score.js'
import { compile, mapOf, settings, places, compareReleases } from './map-plan.mjs'
import { releaseStatus, release, playerSupport } from './publication.mjs'
import { account } from './sync.mjs?v=walk1'
const mapLabel = (id) => (id === '1893' ? '1893 Fair' : id === '1893_downtown' ? '1893 Downtown' : id)
const names = {
  walk: 'Street',
  idle: 'Square',
  river: 'River',
  lake: 'Lake',
  inside: 'Inside',
  crowd: 'Market',
  rain: 'Rain',
  night: 'Night',
  fire: 'Fire',
  ruins: 'Ruins',
}
function landscape(place) {
  return {
    room: place === 'inside',
    moving: place === 'walk',
    night: place === 'night',
    water: ['river', 'lake'].includes(place) ? place : null,
    distance: 4,
    crowd: place === 'crowd' ? 8 : 0,
    rain: place === 'rain' ? 1 : 0,
    roam: { kind: place },
  }
}
function stamp(value) {
  if (!value) return 'Original Chicago soundtrack'
  const plan = JSON.parse(value)
  return Object.keys(plan.maps).length
    ? Object.keys(plan.maps).length + ' maps · ' + new Date(plan.published).toLocaleString()
    : 'Original Chicago soundtrack'
}
let stop = () => {}
export function stopWalk() {
  stop()
}
export function mapRoom(project, s, catalog, api) {
  stop()
  const { plan, issues, omitted, labels, unbound } = compile(project, catalog)
  const year = mapOf(s),
    map = plan.maps[year],
    zones = year ? settings(s) : []
  const maps = project.sections.map(mapOf).filter((v, i, a) => v && plan.maps[v] && a.indexOf(v) === i)
  const all = [...catalog.routes.jaunts, ...catalog.routes.treks].filter((r) => r.year === year)
  const points = [
    [38, 68],
    [22, 51],
    [49, 35],
    [86, 43],
    [58, 75],
    [68, 47],
  ]
  $('program').innerHTML = `<div class="walkRoom">
 <div class="walkTitle"><div><small>CHICAGO 4D · DRAFT</small><h2>Walk the score</h2></div><button class="outline" id="linkMap">${icon('pen')}${year ? 'Change map' : 'Link map'}</button></div>
 ${
   map
     ? `<p>Tap a place to hear a transition. In Chicago, movement and route stops drive the mix.${[3, 4, 6].includes(s.era) ? ' Water cues on this map follow named route stops where the shoreline is unclassified.' : ''}</p>
 <div class="walkMap"><svg viewBox="0 0 700 240" preserveAspectRatio="none" aria-hidden="true">
 <defs><pattern id="blocks" width="44" height="30" patternUnits="userSpaceOnUse" patternTransform="rotate(-9)"><rect x="2" y="2" width="40" height="26" rx="3" fill="#34403f"/><path d="M21 2v26" stroke="#424f4d"/></pattern></defs>
 <rect width="700" height="240" fill="url(#blocks)"/><path d="M130 -30 Q104 50 218 70 Q259 97 375 79 T580 67 M-10 225Q80 207 125 128T218 70" stroke="#193644" stroke-width="25" fill="none"/><path d="M510 0L545 38L535 56L576 112L570 141L610 240H705V0Z" fill="#193644"/>
 <path d="M510 0L545 38L535 56L576 112L570 141L610 240 M628 0q-63 72 0 140t7 130 M664 0q-63 72 0 140t7 130" stroke="#40727d" fill="none"/>
 <path d="M150 130 L340 180 L308 52 L465 82 L600 104" stroke="#dcaa81" stroke-width="2" stroke-dasharray="4 7" fill="none"/></svg>
 ${zones
   .slice(0, 6)
   .map(
     ({ key }, i) =>
       `<button data-place="${key}" style="left:${points[i][0]}%;top:${points[i][1]}%">${names[key]}</button>`,
   )
   .join('')}</div>
 <div class="conditions">${zones
   .slice(6)
   .map(({ key }) => `<button data-place="${key}" class="outline">${names[key]}</button>`)
   .join('')}<button id="walkStop">${icon('stop')}Stop</button></div>
 <div id="walkNow" role="status">Illustrative map · Press a place to start</div>
 <div class="routePicker"><label>Follow a jaunt or trek<select id="walkTrip">${options(
   all.map((t) => t.name + ' · ' + (t.version || 'Trek')),
   0,
 )}</select></label><button id="walkGo" class="outline">${icon('play')}Start</button></div>
 <div id="walkStops"></div><label class="autoBeds"><input type="checkbox" id="autoBeds" ${s.routeFx !== false ? 'checked' : ''}> Suggest quiet ambience at matching stops</label>
 <h3>Music and ambience</h3><p>Choose a cue and a background loop for each setting. To change a stop, add its jaunt to the section and edit the cue in Score.</p>
 ${zones.map((z) => `<button class="guideRow" data-scene="${z.key}"><span>${z.title}</span><b>${text(catalog.byId[z.cue.id]?.title)}</b><span>${text(catalog.fx.find((f) => f.id === z.fx)?.title || 'No loop')}</span>${icon('pen')}</button>`).join('')}`
     : `<p>${year ? 'Check your section below.' : 'Link this section to a Chicago map to preview its music and ambience. Your other projects stay private.'}</p>`
 }
 </div>`
  $('linkMap').onclick = api.link
  const side = $('walkSide')
  side.innerHTML = `<small>RELEASE</small><h2>Chicago 4D</h2><p>${maps.length} of 7 maps · ${Object.values(plan.maps).reduce((n, m) => n + Object.keys(m.routes).length, 0)} routes</p>
 <p>${text(maps.map(mapLabel).join(' · '))}</p>
 ${issues.map((i) => `<p class="gap">${text(i)}</p>`).join('')}
 ${omitted.length ? `<p>Unlinked sections stay private · ${text(omitted.join(', '))}</p>` : ''}
 ${unbound.length ? `<details><summary>${unbound.length} timeline-only cues</summary><p>Assign these cues to a place or route to include them.</p><p>${text([...new Set(unbound.map((c) => catalog.byId[c.id]?.title))].join(' · '))}</p></details>` : ''}
 <p>Route stops follow the visitor. Cue-sheet timers only apply to linear playback. Unlinked maps use Chicago’s original audio.</p>
 <button class="primary filled" id="reviewWalk" ${issues.length ? 'disabled' : ''}>Review & publish</button>
 <div id="releaseState" aria-live="polite"></div>
 <div id="releaseTools"></div><div id="playerCheck" role="status"></div><a target="_blank" rel="noopener" href="https://dev.chicago.polecat.live/4d/dev/">Open Chicago preview ↗</a>
 <p>Publishing updates the public score. Chicago players need the compatible release to hear it.</p>`
  let ctx,
    engine,
    loop,
    disposed = false,
    reading,
    support = 'Checking the Chicago players…',
    selected,
    tripIndex = 0
  function silence() {
    clearInterval(loop)
    engine?.dispose()
    engine = null
    if (ctx) ctx.close().catch(() => {})
    ctx = null
  }
  stop = () => {
    disposed = true
    silence()
  }
  const show = (el, msg) => {
    if (!disposed && $(el)) $(el).textContent = msg
  }
  function highlight(selector, active) {
    document.querySelectorAll(selector).forEach((b) => b.setAttribute('aria-pressed', b === active))
  }
  function audition(extra, b) {
    highlight('[data-place],[data-step]', b)
    if (!ctx) {
      ctx = new AudioContext()
      const music = ctx.createGain(),
        ambience = ctx.createGain()
      music.connect(ctx.destination)
      ambience.connect(ctx.destination)
      engine = createStudioScore({ ctx, music, ambience, preview: plan, base: './' })
    }
    ctx.resume().catch(() => show('walkNow', 'Tap a place again to enable audio.'))
    selected = { year, active: true, musicOn: true, fxOn: true, duck: 1, ...extra }
    const desc = selectScene(plan, selected)
    const began = performance.now()
    const update = () => {
      engine.sync(selected)
      const ready = engine.state.playing.includes(desc.cue)
      const tail = desc.fx.map((x) => catalog.fx.find((f) => f.id === x.id)?.title).filter(Boolean)
      show(
        'walkNow',
        (ready
          ? 'Playing'
          : !desc.gain
            ? 'Music muted'
            : performance.now() - began > 16500
              ? 'Audio unavailable'
              : 'Crossfading') +
          ' · ' +
          labels.get(desc.cue) +
          (tail.length ? '  /  ' + tail.join(' + ') : ''),
      )
    }
    clearInterval(loop)
    update()
    loop = setInterval(update, 220)
  }
  if (map) {
    document
      .querySelectorAll('[data-place]')
      .forEach((b) => (b.onclick = () => audition(landscape(b.dataset.place), b)))
    $('walkStop').onclick = () => {
      silence()
      highlight('[data-place],[data-step]', null)
      show('walkNow', 'Stopped · Draft preview')
    }
    $('autoBeds').onchange = (e) => api.autoFx(e.target.checked)
    function stops() {
      const r = all[+$('walkTrip').value]
      const list = [
        ['Opening', 'opening'],
        ...r.stops.map(([label, , , goal]) => [label.replaceAll('-', ' '), goal || label]),
        ['Closing', 'closing'],
      ]
      $('walkStops').innerHTML = list
        .map(([name], i) => `<button data-step="${i}">${text(name)}</button>`)
        .join('')
      document.querySelectorAll('[data-step]').forEach(
        (b, i) =>
          (b.onclick = () => {
            tripIndex = i
            const j = {
              id: r.id,
              phase: i === 0 ? 'opening' : i === list.length - 1 ? 'closing' : 'stop',
              stop: list[i][1],
              index: i - 1,
            }
            audition(
              {
                ...(selected || landscape('walk')),
                jaunt: r.family ? j : null,
                trek: r.family ? null : j,
              },
              b,
            )
            $('walkGo').textContent = i === list.length - 1 ? 'Restart' : 'Next stop →'
            b.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          }),
      )
      tripIndex = -1
      $('walkGo').textContent = 'Start route'
      $('walkGo').onclick = () =>
        document.querySelector('[data-step="' + ((tripIndex + 1) % list.length) + '"]').click()
    }
    $('walkTrip').onchange = stops
    stops()
    document.querySelectorAll('[data-scene]').forEach(
      (b) =>
        (b.onclick = () => {
          const z = zones.find((x) => x.key === b.dataset.scene),
            list = s.cues.filter((c) => !c.trip)
          api.modal(
            z.title,
            `<label class="projectField">Music<select id="guideCue">${options(['Automatic · ' + catalog.byId[z.fallback.id].title, ...list.map((x, i) => i + 1 + ' · ' + catalog.byId[x.id].title)], list.findIndex((x) => x.key === s.guide?.[z.key]?.cue) + 1)}</select></label>
     <label class="projectField">Background loop<select id="guideFx">${options(['None', ...catalog.fx.map((x) => x.title)], catalog.fx.findIndex((x) => x.id === z.fx) + 1)}</select></label><label class="projectField">Ambience level<input type="range" id="guideGain" min="0" max="100" value="${Math.round(z.level * 100)}"></label>
     <div class="dialogActions"><button id="resetGuide">Use defaults</button><button class="primary" id="saveGuide">Apply to draft</button></div>`,
          )
          $('saveGuide').onclick = () => {
            const edit = {
              cue: list[+$('guideCue').value - 1]?.key || '',
              fx: catalog.fx[+$('guideFx').value - 1]?.id || '',
              level: +$('guideGain').value / 100,
            }
            api.close()
            api.update(z.key, edit)
          }
          $('resetGuide').onclick = () => {
            api.close()
            api.update(z.key, null)
          }
        }),
    )
  }
  async function refresh() {
    if (!account) {
      show('releaseState', 'Sign in with the publishing account to release a score.')
      $('reviewWalk').textContent = 'Sign in to publish'
      $('reviewWalk').onclick = api.connect
      return
    }
    $('reviewWalk').disabled = true
    show('releaseState', 'Checking public score…')
    try {
      reading = await releaseStatus()
      if (disposed) return
      const label = stamp(reading.live)
      show(
        'releaseState',
        'Current · ' + label + (reading.authorized ? '' : ' · Publisher access required'),
      )
      $('reviewWalk').disabled = !!issues.length || !reading.authorized
      $('reviewWalk').onclick = () => review(plan, 'Publish score', true)
      if (reading.authorized) {
        show('playerCheck', support)
        playerSupport().then(([production, preview]) => {
          if (disposed) return
          const describe = (value) =>
            value === null ? 'unverified' : value ? 'compatible' : 'update pending'
          support = 'Live player · ' + describe(production) + ' / Preview · ' + describe(preview)
          show('playerCheck', support)
          show('reviewSupport', support)
        })
        $('releaseTools').innerHTML =
          (reading.previous ? '<button id="undoRelease">Restore previous</button>' : '') +
          (reading.live && Object.keys(JSON.parse(reading.live).maps).length
            ? '<button id="withdraw">Use original score</button>'
            : '')
        if ($('undoRelease'))
          $('undoRelease').onclick = () => review(JSON.parse(reading.previous), 'Restore previous score')
        if ($('withdraw'))
          $('withdraw').onclick = () => review({ v: 1, maps: {}, songs: {} }, 'Use original score')
      }
    } catch (e) {
      show('releaseState', e.message)
      if (!disposed) {
        $('reviewWalk').disabled = false
        $('reviewWalk').textContent = 'Check again'
        $('reviewWalk').onclick = () => {
          $('reviewWalk').textContent = 'Review & publish'
          refresh()
        }
      }
    }
  }
  function review(value, verb, isDraft = false) {
    const status = reading
    const personal = Object.keys(value.songs).length
    const changes = compareReleases(status.live ? JSON.parse(status.live) : null, value)
    const routes = new Map([...catalog.routes.jaunts, ...catalog.routes.treks].map((r) => [r.id, r]))
    const describe = ({ route, point, zone }) => {
      if (zone) return places.find(([id]) => id === zone)?.[1] || zone
      if (!route) return 'Section mix'
      const r = routes.get(route)
      const stop =
        r?.stops.find(([id, , , goal]) => (goal || id) === point)?.[0] || point || 'Entire route'
      return [r?.name || route, r?.version, stop.replaceAll('-', ' ')].filter(Boolean).join(' · ')
    }
    const diff = changes
      .sort((a, b) => a.year.localeCompare(b.year))
      .map(({ year, status, changes }) => {
        const key = text(mapLabel(year))
        if (status === 'original')
          return `<div class="returnOriginal">${key} · Return to original score</div>`
        if (status === 'new')
          return `<div>${key} · New score · ${Object.keys(value.maps[year].routes).length} routes</div>`
        if (status === 'same') return `<div>${key} · Unchanged</div>`
        return `<details><summary>${key} · ${changes.length} ${changes.length === 1 ? 'change' : 'changes'}</summary><ul>${changes.map((c) => '<li>' + text(describe(c)) + '</li>').join('')}</ul></details>`
      })
      .join('')
    api.modal(
      verb + '?',
      `<p>Replace the public score for all visitors? You can restore the previous release.</p>
     <strong>Changes to the public score</strong>
     <div class="releaseDiff">${diff || 'Original Chicago recordings'}</div>
     <small id="reviewSupport">${text(support)}</small>
     <p>${personal} personal compositions · ${Object.values(value.maps).reduce((n, m) => n + Object.keys(m.routes).length, 0)} routes</p>
     ${
       isDraft && personal
         ? '<p>' +
           text(
             Object.keys(value.songs)
               .map((k) => labels.get(k))
               .join(' · '),
           ) +
           '</p>'
         : ''
     }
     ${personal ? '<p>Notes and mix data become public. Camera footage, library titles and unassigned songs stay private. Personal pieces use FM-1 samples. Only share music you have permission to publish.</p>' : ''}
     <p>Unlisted maps use the original score. Compatible players check every two minutes.</p>
     <div class="dialogActions reviewButtons"><button class="outline" id="abortRelease">Cancel</button><button class="primary" id="confirmRelease">${verb}</button></div>`,
    )
    $('abortRelease').onclick = api.close
    $('confirmRelease').onclick = async () => {
      if (disposed) return api.close()
      $('confirmRelease').disabled = $('abortRelease').disabled = true
      const original = $('confirmRelease')
      try {
        await release({ ...value, published: Date.now(), revision: crypto.randomUUID() }, status)
        if (original === $('confirmRelease')) api.close()
        if (!disposed) {
          silence()
          api.notice('Public score updated.')
          await refresh()
        }
      } catch (e) {
        if (original === $('confirmRelease')) api.close()
        if (!disposed) {
          api.notice(e.message)
          await refresh()
        }
      }
    }
  }
  refresh()
}
