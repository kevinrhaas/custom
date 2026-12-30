import { chicagoYears } from './engine.mjs?v=canvas1'
import { score } from './files.mjs?v=canvas1'
import { voiceIndex } from './sample.mjs?v=canvas1'
export const places = [
  ['walk', 'Walking', 'Walking'],
  ['idle', 'Resting', 'Calm'],
  ['river', 'Riverbank', 'Warm'],
  ['lake', 'Lakeshore', 'Wonder'],
  ['inside', 'Interiors', 'Elegant'],
  ['crowd', 'Crowds', 'Busy'],
  ['rain', 'Rain', 'Reflective'],
  ['night', 'After dark', 'Mystery'],
  ['fire', 'Great Fire', 'Peril'],
  ['ruins', 'Aftermath', 'Mourning'],
]
const ambience = {
  river: 'river',
  lake: 'lake',
  rain: 'rain-weather',
  night: 'night-crickets',
  fire: 'fire-roar-1871',
  ruins: 'wind-open-1871',
}
export const mapOf = (s) => (s.era == null ? null : chicagoYears[s.era])
export const tripKey = (id, index) => id + '/' + index
export function settings(s) {
  const list = s.cues.filter((x) => !x.trip)
  const home = list.find((c) => c.role === 'Walking') || list[0] || s.cues[0]
  return places
    .filter((_, i) => i < 8 || mapOf(s) === '1871')
    .map(([key, title, mood]) => {
      const fallback = list.find((c) => c.role === mood) || home
      const preset = s.guide?.[key]
      const cue = list.find((c) => c.key === preset?.cue) || fallback
      const fx =
        preset?.fx ??
        (key === 'crowd' ? (s.era > 2 ? 'crowd-walla-1893' : 'crowd-walla-1871') : ambience[key] || '')
      return { key, title, fallback, cue, fx, level: preset?.level ?? 0.16 }
    })
}
// Quiet editorial suggestions based on route stop IDs. These are optional
// atmosphere, not a claim that a historical event occurred here.
export function routeAmbience(label, year) {
  const id = label.toLowerCase().replaceAll(' ', '-')
  if (/river|wharf|lagoon|canal|the-forks|water-gate|basin|inlet|north-pond/.test(id)) return 'river'
  if (/lakeshore|lake-shore|beach|pier|shoreline/.test(id)) return 'lake'
  if (/tavern|sauganash|hotel|green-tree|inn$/.test(id)) return 'tavern-walla'
  if (/garden|cottonwood|wooded-island|forest|park$/.test(id)) return 'wind'
  if (/market|exchange|main-court|fairgrounds|midway|entrance|reunion|ferris-wheel/.test(id))
    return +year.slice(0, 4) >= 1893 ? 'crowd-walla-1893' : 'crowd-walla-1871'
  return ''
}
function compact(d) {
  const s = d.song
  if (d.seconds > 180)
    throw Error('Shorten “' + d.title + '” to three minutes or less before publishing.')
  const notes = score(s, 2, d.seconds)
  if (!notes.length || notes.length > 6500)
    throw Error('“' + d.title + '” needs 1 to 6,500 audible notes.')
  const ms = (beat) => Math.round((beat * 60000) / s.bpm)
  return {
    duration: d.seconds,
    parts: s.tracks.map((t, i) => [voiceIndex(s, i), t.pan]),
    events: notes.map((n) => [ms(n.at), ms(n.off), n.note, n.track, n.vel]),
  }
}
// Whitelist the musical data. Never ship the user's song object, camera subjects,
// account data, private project titles, drafts or Firestore document identifiers.
export function compile(project, catalog) {
  const plan = { v: 1, revision: crypto.randomUUID(), published: Date.now(), maps: {}, songs: {} }
  const aliases = new Map(),
    labels = new Map(),
    issues = [],
    omitted = [],
    unbound = []
  const idFor = (id) => {
    const d = catalog.byId[id]
    if (!d) throw Error('A library cue is unavailable. Replace it before publishing.')
    if (aliases.has(id)) return aliases.get(id)
    const key = d.song ? 'piece-' + (aliases.size + 1) : id
    if (d.song) plan.songs[key] = compact(d)
    labels.set(key, d.title)
    aliases.set(id, key)
    return key
  }
  for (const s of project.sections) {
    const year = mapOf(s)
    if (!year) {
      omitted.push(s.title)
      continue
    }
    if (plan.maps[year]) {
      issues.push('Use one section per Chicago map. Check ' + s.title + '.')
      continue
    }
    if (!s.cues.length) {
      issues.push('Add music to ' + s.title + '.')
      continue
    }
    try {
      const map = {
        zones: {},
        fx: {},
        routes: {},
        gain: s.mix?.volume ?? 0.75,
        rate: s.mix?.rate ?? 1,
        layers: s.mix?.layers || [],
      }
      if (map.layers.length > 6)
        throw Error('Keep up to six attached layers on ' + s.title + ' to leave space for the walk.')
      const used = new Set()
      for (const { key, cue, fx, level } of settings(s)) {
        map.zones[key] = idFor(cue.id)
        if (fx) map.fx[key] = [[fx, level, true]]
        used.add(cue.key)
      }
      const local = catalog.score.filter((x) => x.year === year)
      const authored = {}
      const bindings = {}
      for (const c of s.cues) {
        if (!catalog.byId[c.id]) throw Error('Replace the missing song in ' + s.title + '.')
        if (c.trip) {
          bindings[c.trip] = c
          continue
        }
        const seed = local.find((x) => x.mood === c.role)
        if (seed) authored[seed.id] = c
      }
      for (const r of [...catalog.routes.jaunts, ...catalog.routes.treks].filter(
        (x) => x.year === year,
      )) {
        const path = { stops: {}, fx: {} }
        function get(point, id, label = point) {
          const binding = bindings[tripKey(r.id, point)]
          const c = binding || authored[id]
          const bed = routeAmbience(label, year)
          if (binding?.effect && binding.effect !== 'none')
            path.fx[point] = [[binding.effect, 0.22, false]]
          else if (bed && binding?.effect !== 'none' && s.routeFx !== false)
            path.fx[point] = [[bed, 0.125, true]]
          if (c) used.add(c.key)
          return idFor(c?.id || id)
        }
        path.opening = get('opening', r.opening)
        path.closing = get('closing', r.closing)
        path.bed = get('bed', r.bed)
        for (const [name, id, , goal] of r.stops) path.stops[goal || name] = get(goal || name, id, name)
        map.routes[r.id] = path
      }
      for (const c of s.cues) if (!used.has(c.key)) unbound.push(c)
      plan.maps[year] = map
    } catch (e) {
      issues.push(e.message)
    }
  }
  if (!Object.keys(plan.maps).length && !issues.length)
    issues.push('Link a section to a Chicago map to begin.')
  if (new Blob([JSON.stringify(plan)]).size > 850000)
    issues.push('Score too large for one release. Use fewer or shorter personal songs.')
  return { plan, labels, issues, omitted, unbound }
}

// Compare the actual notes, not piece numbers. These numbers can change when
// the author reorders two sections, and stay the same when a melody changes.
export function compareReleases(before, after) {
  const keys = (a, b) => [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])]
  const signatures = new Map()
  function lookup(plan) {
    return new Map(
      Object.entries(plan?.songs || {}).map(([id, song]) => {
        const value = JSON.stringify(song)
        if (!signatures.has(value)) signatures.set(value, signatures.size)
        return [id, signatures.get(value)]
      }),
    )
  }
  const old = lookup(before),
    next = lookup(after)
  const differs = (a, b, fx1, fx2) =>
    (old.get(a) ?? a) !== (next.get(b) ?? b) || JSON.stringify(fx1 || []) !== JSON.stringify(fx2 || [])
  return keys(before?.maps, after.maps).map((year) => {
    const a = before?.maps?.[year],
      b = after.maps[year]
    if (!b) return { year, status: 'original', changes: [] }
    if (!a) return { year, status: 'new', changes: [] }
    const changes = []
    if (a.gain !== b.gain || a.rate !== b.rate || differs(null, null, a.layers, b.layers))
      changes.push({ mix: true })
    for (const zone of keys(a.zones, b.zones)) {
      if (differs(a.zones[zone], b.zones[zone], a.fx?.[zone], b.fx?.[zone])) changes.push({ zone })
    }
    for (const route of keys(a.routes, b.routes)) {
      const p = a.routes?.[route],
        q = b.routes?.[route]
      if (!p || !q) {
        changes.push({ route })
        continue
      }
      for (const point of ['opening', 'bed', 'closing', ...keys(p.stops, q.stops)]) {
        if (
          differs(p.stops[point] ?? p[point], q.stops[point] ?? q[point], p.fx?.[point], q.fx?.[point])
        )
          changes.push({ route, point })
      }
    }
    return { year, status: changes.length ? 'changed' : 'same', changes }
  })
}
