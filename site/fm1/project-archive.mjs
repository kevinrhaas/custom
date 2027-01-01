// Portable project files contain score data only. Built-in music and FX use
// catalog IDs. Private songs are embedded once, even across several sections.
import { chicagoYears, scenes } from './engine.mjs?v=canvas1'
import { places } from './map-plan.mjs'
import { validatedSequence } from './panel-seq.mjs'
import { encodeVoice } from './panel-voice.mjs'

const format = 'fm1-score-project'
export const maxArchiveBytes = 8_000_000
const uid = () => crypto.randomUUID()
const within = (x, a, b) => Number.isFinite(x) && x >= a && x <= b
const int = (x, a, b) => Number.isInteger(x) && within(x, a, b)
const str = (x) => typeof x === 'string' && x.length <= 512
const list = (xs, n) => Array.isArray(xs) && xs.length === n
const pick = (x, fields) =>
  Object.fromEntries(
    fields
      .split(' ')
      .filter((k) => Object.hasOwn(x, k))
      .map((k) => [k, x[k]]),
  )
function check(ok, msg = 'This backup contains invalid project data.') {
  if (!ok) throw Error(msg)
}
function note(n) {
  check(int(n.note, 0, 127) && int(n.vel, 1, 127) && within(n.at, 0, 8) && within(n.beats, 0.00001, 128))
  return pick(n, 'note vel at beats')
}

// Rebuild static instrument and generator values from the shipped scene.
// Never import file-supplied executable fields, raw MIDI commands or identity.
function song(s) {
  check(
    int(s.id, 0, scenes.length - 1) &&
      str(s.name) &&
      s.name.trim() &&
      int(s.key, 0, 11) &&
      int(s.mode, 0, 4) &&
      within(s.bpm, 30, 160),
  )
  const result = structuredClone(scenes[s.id])
  for (const k of ['density', 'complexity', 'variation', 'intensity']) check(within(s[k], 0, 100))
  check(list(s.fx, 24) && s.fx.every((n) => int(n, 0, 127)) && list(s.tracks, 8))
  const v = s.voice
  check(v && str(v.name))
  encodeVoice(v) // The same per-field validation as a voice exported to the instrument.
  result.voice = pick(v, 'name nameBytes ops algorithm feedback pitch lfo oscSync transpose operatorEnable')
  if (s.panelSeq != null) result.panelSeq = validatedSequence(s.panelSeq)
  if (s.performance != null) {
    const p = s.performance
    check(int(p.octave, -3, 3) && int(p.shift, -12, 12) && int(p.velocity, 1, 127))
    check(int(p.chord, 0, 5) && int(p.mono, 0, 1) && int(p.master, 0, 100))
    result.performance = pick(p, 'octave shift velocity chord mono master')
  }
  result.tracks = s.tracks.map((t) => {
    check(
      str(t.role) &&
        !/[<>"&]/.test(t.role) &&
        int(t.program, -2, 127) &&
        within(t.vol, 0, 127) &&
        within(t.pan, -100, 100),
    )
    check(t.sample == null || int(t.sample, 0, 9))
    check(typeof t.mute === 'boolean' && typeof t.solo === 'boolean')
    return pick(t, 'role program vol pan mute solo sample')
  })
  check(s.route == null || int(s.route, 0, 3))
  check(s.stringProgram == null || int(s.stringProgram, -2, 127))
  check(
    s.foldPrograms == null || (list(s.foldPrograms, 2) && s.foldPrograms.every((p) => int(p, -2, 127))),
  )
  check(s.cue == null || str(s.cue))
  Object.assign(
    result,
    pick(
      s,
      'name key mode bpm density complexity variation intensity fx route stringProgram foldPrograms cue',
    ),
  )
  if (s.camera != null) {
    const c = s.camera
    check(str(c.style) && int(c.key, 0, 11) && Array.isArray(c.rows) && int(c.rows.length, 1, 256))
    check(
      Array.isArray(c.labels) &&
        c.labels.every(str) &&
        Array.isArray(c.colors) &&
        c.colors.every((x) => str(x.name) && str(x.hex) && /^#[\da-f]{6}$/i.test(x.hex)),
    )
    check(Array.isArray(c.form) && Array.isArray(c.themes))
    const form = c.form.map((f) => {
      if (f === null) return null
      check(str(f.movement) && (f.theme == null || str(f.theme)) && (f.reply == null || str(f.reply)))
      check(
        ['hook', 'memory', 'returning'].every((k) => f[k] === undefined || typeof f[k] === 'boolean'),
      )
      check(Array.isArray(f.subjects) && f.subjects.every(str))
      return pick(f, 'movement theme reply hook memory returning subjects')
    })
    const themes = c.themes.map((t) => {
      check(str(t.label) && Array.isArray(t.cell) && t.cell.every((n) => int(n, -127, 127)))
      return pick(t, 'label cell')
    })
    const colors = c.colors.map((t) => pick(t, 'name hex'))
    const rows = c.rows.map((row) =>
      row.map((n) => {
        check(int(n.track, 0, 7))
        return { ...note(n), track: n.track }
      }),
    )
    result.camera = { ...pick(c, 'style key labels'), colors, themes, form, rows }
    if (s.fromPhone === true) result.fromPhone = true
    if (!s.arr) check(s.bars === rows.length)
  }
  if (s.arr != null) {
    check(list(s.arr, 8) && int(s.bars, 2, 512))
    result.arr = s.arr.map((line) => {
      check(list(line, s.bars / 2))
      return line.map((c) => {
        if (c === null) return null
        check(str(c.name) && int(c.type, 0, 4) && int(c.key, 0, 11) && int(c.mode, 0, 4))
        return { ...pick(c, 'name type key mode'), notes: c.notes.map(note) }
      })
    })
  }
  if (s.arr || s.camera) {
    result.bars = s.bars
    result.span = result.chamber && result.span === 3 ? 3 : 4
    result.duration = (s.bars * result.span * 60) / s.bpm
  } else if (s.duration != null) {
    check(within(s.duration, 0.01, 3600))
    result.duration = s.duration
  }
  return result
}

export function backup(project, catalog) {
  const aliases = new Map(),
    songs = []
  const sections = structuredClone(project.sections)
  for (const s of sections)
    for (const c of s.cues) {
      const d = catalog.byId[c.id]
      check(d, 'Replace unavailable cues before backing up this project.')
      if (!c.id.startsWith('song-')) continue
      if (!aliases.has(c.id)) {
        aliases.set(c.id, 'private-' + songs.length)
        songs.push(song(d.song))
      }
      c.id = aliases.get(c.id)
    }
  const json = JSON.stringify({ format, version: 1, name: project.name, sections, songs })
  check(new Blob([json]).size <= maxArchiveBytes, 'This project exceeds the 8 MB backup limit.')
  // Never offer a download that this version cannot restore.
  recover(json, catalog, [], [])
  return json
}

export function recover(json, catalog, library, projects) {
  check(new Blob([json]).size <= maxArchiveBytes, 'Choose a backup under 8 MB.')
  const data = JSON.parse(json)
  check(
    data?.format === format && data.version === 1,
    'Choose an FM1 project backup. Cue sheets do not include songs.',
  )
  check(str(data.name) && data.name.trim() && Array.isArray(data.sections) && data.sections.length)
  check(Array.isArray(data.songs) && data.songs.length <= 400)
  const unique = (name, used) => {
    let copy = name,
      i = 1
    while (used.has(copy)) copy = name + ' · Copy ' + i++
    used.add(copy)
    return copy
  }
  const names = new Set(library.map((x) => x.name))
  const newest = library.reduce((t, s) => Math.max(t, s.savedAt || 0), Date.now())
  const songs = data.songs.map((s, i) => ({
    ...song(s),
    name: unique(s.name, names),
    songId: uid(),
    savedAt: newest + data.songs.length - i,
  }))
  const linked = new Map(songs.map((s, i) => ['private-' + i, 'song-' + s.songId]))
  const used = new Set(),
    fx = new Set(catalog.fx.map((f) => f.id))
  const builtins = new Set([...catalog.score, ...catalog.examples].map((x) => x.id))
  const tripIds = new Set(
    [...catalog.routes.jaunts, ...catalog.routes.treks].flatMap((r) =>
      ['opening', 'closing', 'bed', ...r.stops.map(([name, , , goal]) => goal || name)].map(
        (k) => r.id + '/' + k,
      ),
    ),
  )
  const sections = data.sections.map((s) => {
    check(
      str(s.title) &&
        str(s.year) &&
        Array.isArray(s.cues) &&
        (s.era == null || int(s.era, 0, chicagoYears.length - 1)),
    )
    const keys = new Map()
    const cues = s.cues.map((c) => {
      check(str(c.key) && !keys.has(c.key) && str(c.role) && within(c.seconds, 0, 3600))
      check(c.effect === undefined || c.effect === '' || c.effect === 'none' || fx.has(c.effect))
      check(
        c.trip === undefined || tripIds.has(c.trip),
        'A route stop is unavailable in this studio version.',
      )
      check(builtins.has(c.id) || linked.has(c.id), 'A required cue is missing from the backup.')
      keys.set(c.key, uid())
      if (linked.has(c.id)) used.add(c.id)
      return {
        ...pick(c, 'role seconds trip effect'),
        key: keys.get(c.key),
        id: linked.get(c.id) || c.id,
      }
    })
    const section = { key: uid(), title: s.title, year: s.year, era: s.era ?? null, cues }
    if (s.routeFx === false) section.routeFx = false
    if (s.mix != null) {
      const { volume, rate, layers } = s.mix
      check(within(volume, 0, 1) && within(rate, 0.8, 1.21) && Array.isArray(layers))
      for (const row of layers)
        check(list(row, 3) && fx.has(row[0]) && within(row[1], 0, 1) && typeof row[2] === 'boolean')
      section.mix = { volume, rate, layers }
    }
    if (s.guide != null) {
      check(typeof s.guide === 'object' && !Array.isArray(s.guide))
      section.guide = {}
      for (const [key, g] of Object.entries(s.guide)) {
        check(places.some((p) => p[0] === key))
        if (g === null) continue
        check(str(g.cue) && (g.fx === '' || fx.has(g.fx)) && within(g.level, 0, 1))
        // A previously removed placement follows the editor's automatic fallback.
        section.guide[key] = { cue: keys.get(g.cue) || '', fx: g.fx, level: g.level }
      }
    }
    return section
  })
  check(used.size === songs.length, 'The archive contains songs outside this project.')
  const project = {
    name: unique(data.name, new Set(projects.map((p) => p.name))),
    sections,
    projectId: uid(),
    revision: uid(),
    savedAt: Date.now(),
  }
  for (const item of [project, ...songs])
    check(new Blob([JSON.stringify(item)]).size <= 900000, 'An item is too large to restore.')
  return { project, songs }
}
