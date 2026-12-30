import { $, icon, text, options, time } from './ui.mjs?v=home1'
import { scenes, chicagoYears } from './engine.mjs?v=canvas1'
import { download } from './files.mjs?v=canvas1'
import * as cloud from './sync.mjs?v=projects1'

const uid = () => crypto.randomUUID()
const saved = () => cloud.projects()
export const songRef = (s) => 'song-' + (s.songId || s.savedAt)
const item = (id, role, seconds = 0) => ({ key: uid(), id, role, seconds })
function template(names, library) {
  return {
    name: 'Chicago 4D',
    projectId: 'chicago',
    sections: names.map((n, i) => {
      const year = chicagoYears[i]

      const moods = [
        'Arrival',
        'Walking',
        'Busy',
        'Curious',
        'Elegant',
        'Warm',
        'Calm',
        'Mystery',
        'Watchful',
        'Tension',
        'Urgent',
        'Peril',
        'Mourning',
        'Reflective',
        'Wonder',
        'Farewell',
      ]
      const cues = moods.map((mood) => {
        const track = library.score.find((d) => d.year === year && d.mood === mood)
        return item(track.id, mood)
      })
      return { key: year, title: n.slice(7), year: n.slice(0, 4), era: i, cues }
    }),
  }
}
function persist(project) {
  const list = saved()
  const index = list.findIndex((p) => p.projectId === project.projectId)
  // A concurrent edit may have superseded the revision being viewed.
  if (index !== -1) {
    if (list[index].revision === project.revision) list.splice(index, 1)
    else {
      project.projectId = uid()
      project.name += ' · alternate'
    }
  }
  project.revision = uid()
  project.savedAt = Date.now()
  delete project.syncId
  cloud.saveGroup(2, [project, ...list])
}
export function assignEdit(target, song) {
  const p = saved().find((p) => p.projectId === target.projectId)
  const slot = p?.sections.flatMap((x) => x.cues).find((x) => x.key === target.key)
  if (!slot || slot.id !== target.id) return false
  slot.id = songRef(song)
  persist(p)
  return true
}
export function builder(catalog, names, api) {
  const selection = cloud.scoped('fm1.currentProject')
  let source = template(names, catalog),
    project = source,
    pos = 1,
    replacing = null
  const current = () => project.sections[pos]
  const isTemplate = () => project.projectId === 'chicago'
  const choices = () => [source, ...saved()]
  const remember = () =>
    localStorage.setItem(selection, JSON.stringify([project.projectId, current().key]))
  const read = () => JSON.parse(localStorage.getItem(selection) || '["chicago","1835"]')
  function select(p, key) {
    project = p
    pos = Math.max(
      0,
      p.sections.findIndex((s) => s.key === key),
    )
    replacing = null
  }
  function fork() {
    if (!isTemplate()) return
    project = { ...structuredClone(source), name: 'Chicago 4D · My score', projectId: uid() }
  }
  function change(mutator) {
    const before = structuredClone(project),
      at = pos
    api.stop()
    try {
      fork()
      mutator(current())
      persist(project)
      remember()
      replacing = null
      draw()
      api.view('plan')
    } catch (e) {
      project = before
      pos = at
      api.notice('Project could not save. ' + e.message)
    }
  }
  function editForm(title, fields, submit, save, extra = '') {
    api.modal(
      title,
      `<form id="projectForm">${fields}<div class="dialogActions"><button type="button" id="cancelProject" class="outline">Cancel</button><button class="primary" id="submitProject">${submit}</button></div></form>${extra}`,
    )
    $('cancelProject').onclick = api.close
    $('projectForm').onsubmit = (e) => {
      e.preventDefault()
      const f = new FormData(e.target)
      if ([...f.values()].some((v) => v.length && !v.trim())) return api.notice('Enter a name.')
      api.close()
      save(f)
    }
    $('projectForm').querySelector('input')?.select()
  }
  function field(title, key, value = '', optional = false) {
    return `<label class="projectField">${title}<input class="filled" id="p-${key}" name="${key}" value="${text(value)}" maxlength="65" ${optional ? '' : 'required'}></label>`
  }
  function projectForm(kind) {
    const fresh = kind === 'new',
      rename = kind === 'rename'
    const title = fresh ? 'New score project' : rename ? 'Rename project' : 'Duplicate project'
    editForm(
      title,
      field('Project name', 'name', fresh ? '' : project.name + (rename ? '' : ' · Copy')) +
        (fresh
          ? field('First section', 'title', 'Opening') +
            field('Year or period (optional)', 'year', '', true)
          : ''),
      rename ? 'Save name' : 'Create project',
      (f) => {
        const name = f.get('name').trim()
        if (rename) return change(() => (project.name = name))
        const sections = fresh
          ? [{ key: uid(), title: f.get('title').trim(), year: f.get('year').trim(), cues: [] }]
          : structuredClone(project.sections)
        change(() => {
          project = { name, sections, projectId: uid() }
          pos = fresh ? 0 : pos
        })
      },
    )
  }
  function sectionForm(add) {
    const section = current()
    const location = project.sections.map((s, i) => String(i + 1) + ' · ' + s.title)
    editForm(
      add ? 'Add section' : 'Edit section',
      field('Section name', 'title', add ? '' : section.title) +
        field('Year or period (optional)', 'year', add ? '' : section.year, true) +
        (!add
          ? `<label class="projectField">Position<select name="pos">${options(location, pos)}</select></label>`
          : ''),
      add ? 'Add section' : 'Save section',
      (f) =>
        change((s) => {
          if (add) {
            s = { key: uid(), cues: [] }
            project.sections.push(s)
            pos = project.sections.length - 1
          } else {
            project.sections.splice(pos, 1)
            pos = Number(f.get('pos'))
            project.sections.splice(pos, 0, s)
          }
          s.title = f.get('title').trim()
          s.year = f.get('year').trim()
        }),
      !add && project.sections.length > 1
        ? '<button class="danger" id="deleteSection">Delete section</button>'
        : '',
    )
    if ($('deleteSection'))
      $('deleteSection').onclick = () => {
        if (!confirm('Remove this section and its cue assignments? Library songs will stay.')) return
        api.close()
        change(() => {
          project.sections.splice(pos, 1)
          pos = Math.min(pos, project.sections.length - 1)
        })
      }
  }
  function reloadLibrary() {
    const mine = cloud.songs()
    const describe = (s, m) => ({
      id: m ? songRef(s) : 'example-' + s.id,
      title: s.name,
      role: m ? (s.camera ? 'Camera' : 'My songs') : 'Examples',
      mood: m ? 'Saved song' : 'Example',
      seconds: s.duration || 60,
      bpm: s.bpm,
      song: s,
    })
    catalog.mine = mine.map((s) => describe(s, true))
    catalog.examples = scenes.map((s) => describe(s, false))
    catalog.byId = Object.fromEntries(
      [...catalog.score, ...catalog.mine.slice().reverse(), ...catalog.examples].map((x) => [x.id, x]),
    )
  }
  function listProjects() {
    const list = choices()
    $('projectPick').innerHTML = options(
      list.map((p) => p.name + (p.projectId === 'chicago' ? ' · Template' : '')),
      Math.max(
        0,
        list.findIndex((p) => p.projectId === project.projectId),
      ),
    )
    $('projectPick').onchange = (e) => {
      select(list[+e.target.value])
      remember()
      draw()
      api.view('plan')
    }
  }
  function draw() {
    reloadLibrary()
    listProjects()
    $('projectStatus').textContent = isTemplate()
      ? 'Template · edits create a copy'
      : cloud.account
        ? cloud.summary()
        : 'Saved on this device'
    $('renameProject').hidden = $('deleteProject').hidden = isTemplate()
    const sections = project.sections
    $('eras').innerHTML =
      sections
        .map(
          (s, i) =>
            `<button data-era="${i}" aria-pressed="${i === pos}" class="${i === pos ? 'selected' : ''}"><b>${text(s.year || 'Section ' + (i + 1))}</b><span>${text(s.title)}</span></button>`,
        )
        .join('') +
      '<button id="addSection">' +
      icon('plus') +
      ' Section</button>'
    $('eras')
      .querySelectorAll('[data-era]')
      .forEach(
        (b, i) =>
          (b.onclick = () => {
            pos = i
            replacing = null
            remember()
            draw()
            api.view()
          }),
      )
    $('addSection').onclick = () => sectionForm(true)
    $('year').value = current().era ?? 0
    $('mixNote').textContent = current().mix
      ? 'Section mix · ' +
        current().mix.layers.length +
        ' effects · ' +
        Math.round(current().mix.volume * 100) +
        '% music'
      : 'Attach volume, pace and effects to this section.'
    $('removeSectionMix').hidden = !current().mix
    $('tab-routes').hidden = current().era == null
    $('eras').querySelector('.selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  function assign(id) {
    const cue = catalog.byId[id]
    change((s) => {
      const old = s.cues.find((x) => x.key === replacing)
      if (old) old.id = id
      else
        s.cues.push(
          item(
            id,
            cue.role === 'My songs' || cue.role === 'Examples' || cue.role === 'Camera'
              ? 'Music'
              : cue.role,
          ),
        )
    })
  }
  function plan() {
    const s = current(),
      cues = s.cues
    const all = project.sections.flatMap((x) => x.cues)
    const missing = (list) => list.filter((c) => !catalog.byId[c.id]).length
    const length = (c) => c.seconds || catalog.byId[c.id]?.seconds || 0
    const total = cues.reduce((n, c) => n + length(c), 0)
    const arrows = (i) =>
      `<button data-up="${i}" aria-label="Move cue up" ${i === 0 ? 'disabled' : ''}>↑</button><button data-down="${i}" aria-label="Move cue down" ${i === cues.length - 1 ? 'disabled' : ''}>↓</button>`
    $('program').innerHTML =
      `<div class="sectionLine"><div><h2>${text(s.title)}<button id="editSection" title="Edit section" aria-label="Edit section">${icon('pen')}</button></h2><small>${cues.length} cues · ${time(total)} · ${all.length} in project</small></div><button class="outline" id="stopProject" hidden>${icon('stop')}Stop</button><button class="outline" id="playSection" ${!cues.length || missing(cues) ? 'disabled' : ''}>${icon('play')}Section</button><button id="addCue" class="primary">${icon('plus')}Add cue</button></div>
  ${missing(all) ? `<p class="gap">${missing(all)} assignments need a song. Choose Replace to repair a missing cue.</p>` : ''}
  <p class="planHelp">Drag to reorder. Select a title to set the role and duration.</p><div id="cueRibbon">${cues.map((c, i) => `<button data-jump="${i}" style="flex-grow:${length(c)};--i:${i % 5}" title="${text(c.role)}">${i + 1}</button>`).join('')}</div>
  <div id="planRows">${
    cues
      .map((c, i) => {
        const d = catalog.byId[c.id]
        return `<div class="cueRow" data-slot="${i}" draggable="true">
    <span class="num">${String(i + 1).padStart(2, '0')}</span><button data-jump="${i}" title="Play from here" aria-label="Play from cue ${i + 1}" ${d ? '' : 'disabled'}>${icon('play')}</button>
    <button class="cueDetails" title="Edit label and timing" data-details="${i}"><strong>${text(d?.title || 'Song unavailable')}</strong><small>${text(c.role)} · ${time(length(c))}${c.seconds ? ' timed' : ''} · ${d?.song ? 'Samples' : 'Recording'}</small></button>
    <div class="cueTools">${arrows(i)}<button data-editcue="${i}" title="Edit in Compose" aria-label="Edit in Compose" ${d ? '' : 'disabled'}>${icon('pen')}</button><button data-replace="${i}">Replace</button><button data-remove="${i}" title="Remove cue" aria-label="Remove cue">${icon('close')}</button></div></div>`
      })
      .join('') ||
    `<div class="blankPlan">${icon('pad')}<h3>Choose your first cue</h3><p>Start with a saved song, a camera take or a piece from Chicago 4D.</p><button id="browseFirst" class="outline">Browse music</button></div>`
  }</div>
 <div class="endPlan"><button id="playAll" ${!all.length || missing(all) ? 'disabled' : ''}>${icon('play')}Play project</button><button id="exportPlan">${icon('download')}Cue sheet</button></div>`
    const act = (action, cb) =>
      $('program')
        .querySelectorAll('[data-' + action + ']')
        .forEach((b) => (b.onclick = () => cb(+b.dataset[action])))
    const play = (list, i) => {
      if (missing(list.slice(i))) return api.notice('Replace missing songs before playback.')
      api.play(
        list.map((c) => ({ ...c, seconds: length(c), title: c.role })),
        i,
      )
    }
    const move = (i, j) => change((s) => s.cues.splice(j, 0, s.cues.splice(i, 1)[0]))
    $('editSection').onclick = () => sectionForm(false)
    $('addCue').onclick = () => {
      replacing = null
      api.view('score')
    }
    if ($('browseFirst')) $('browseFirst').onclick = $('addCue').onclick
    $('stopProject').onclick = () => {
      api.stop()
      api.refresh()
    }
    $('playSection').onclick = () => play(cues, 0)
    $('playAll').onclick = () => play(all, 0)
    $('exportPlan').onclick = () => {
      const manifest = {
        name: project.name,
        sections: project.sections.map((s) => ({
          ...s,
          cues: s.cues.map((c) => ({
            ...c,
            title: catalog.byId[c.id]?.title || null,
            seconds: length(c),
          })),
        })),
      }
      download(project.name + ' - cue sheet.json', JSON.stringify(manifest, null, 2), 'application/json')
    }
    act('jump', (i) => play(cues, i))
    act('up', (i) => move(i, i - 1))
    act('down', (i) => move(i, i + 1))
    act('remove', (i) => {
      if (confirm('Remove this cue from the section? The source stays in your library.'))
        change((s) => s.cues.splice(i, 1))
    })
    act('replace', (i) => {
      replacing = cues[i].key
      api.view('score')
    })
    act('details', (i) =>
      editForm(
        'Cue settings',
        field('Role or stop name', 'role', cues[i].role) +
          `<label class="projectField">Play for (seconds)<input id="cueSeconds" type="number" min="0" step="any" max="3600" name="length" value="${cues[i].seconds}"></label><p>Zero uses the full piece. Longer cues loop to fill the time.</p>`,
        'Save cue',
        (f) =>
          change((s) =>
            Object.assign(s.cues[i], { role: f.get('role').trim(), seconds: +f.get('length') }),
          ),
      ),
    )
    act('editcue', (i) => {
      if (isTemplate()) change(() => {})
      const c = current().cues[i]
      api.edit(c.id, { projectId: project.projectId, key: c.key, id: c.id })
    })
    let from
    $('planRows')
      .querySelectorAll('.cueRow')
      .forEach((row, i) => {
        row.ondragstart = (e) => {
          from = i
          e.dataTransfer.setData('text/plain', String(i))
        }
        row.ondragover = (e) => {
          e.preventDefault()
          row.classList.add('dragOver')
        }
        row.ondragleave = () => row.classList.remove('dragOver')
        row.ondrop = (e) => {
          e.preventDefault()
          row.classList.remove('dragOver')
          if (from != null && from !== i) move(from, i)
          from = null
        }
        row.ondragend = () => (from = null)
      })
  }
  $('projectBar').innerHTML =
    `<select id="projectPick" aria-label="Score project"></select><button id="renameProject" title="Rename project" aria-label="Rename project">${icon('pen')}</button><button id="copyProject" class="outline">${icon('copy')}Duplicate</button><button id="deleteProject" title="Delete project" aria-label="Delete project">${icon('trash')}</button><small id="projectStatus"></small><button id="addProject" class="primary">${icon('plus')}New project</button>`
  $('addProject').onclick = () => projectForm('new')
  $('copyProject').onclick = () => projectForm('copy')
  $('renameProject').onclick = () => projectForm('rename')
  $('deleteProject').onclick = () => {
    if (
      isTemplate() ||
      !confirm('Delete “' + project.name + '” and its sections? Library songs will remain.')
    )
      return
    cloud.saveGroup(
      2,
      saved().filter((p) => p.projectId !== project.projectId),
    )
    select(source, '1835')
    remember()
    draw()
    api.view('plan')
  }
  const [id, key] = read()
  select(choices().find((x) => x.projectId === id) || source, key)
  draw()
  return {
    plan,
    assign,
    current,
    replace: () => replacing,
    cancel: () => (replacing = null),
    setMix: (mix) => change((s) => (s.mix = mix)),
    follow(key) {
      const i = project.sections.findIndex((s) => s.cues.some((c) => c.key === key))
      if (i < 0) return
      if (i !== pos) {
        pos = i
        draw()
        remember()
        api.follow()
      }
      return current()
    },
    addRoute: (rows) =>
      change((s) => s.cues.push(...rows.map((x) => item(x.id, x.title, x.seconds || 0)))),
    restore(i) {
      select(source, chicagoYears[i])
      remember()
      draw()
      api.view('routes')
    },
    changed(changed) {
      if (!$('projectPick')) return
      if (!isTemplate())
        $('projectStatus').textContent = cloud.account ? cloud.summary() : 'Saved on this device'
      if (!changed) return
      reloadLibrary()
      listProjects()
      const [id, key] = read(),
        fresh = choices().find((p) => p.projectId === id)
      if (fresh && (fresh.projectId !== project.projectId || fresh.revision !== project.revision)) {
        select(fresh, key)
        draw()
        api.view('plan')
      } else if (!fresh && !isTemplate()) {
        select(source, '1835')
        draw()
        api.view('plan')
      } else api.refresh()
    },
  }
}
