import { $, icon, text, art, keys } from './ui.mjs?v=home1'
import {
  makeClip,
  defaultLane,
  ink,
  clipTypes,
  hooks as starters,
  materialize,
} from './clips.mjs?v=canvas1'
import { phrase } from './engine.mjs?v=canvas1'
import * as cloud from './sync.mjs?v=projects1'
function preview(s) {
  const rows = materialize(s, phrase)
  return (
    '<svg viewBox="0 0 560 212" aria-hidden="true">' +
    rows
      .map((r, i) =>
        r
          .slice(0, 8)
          .map((clip, k) => {
            const x = k * 70,
              y = 3 + i * 26
            return (
              `<rect x="${x}" y="${y}" width="66" height="22" rx="4" fill="${clip ? ink[i] : '#fff'}" opacity="${clip?.notes.length ? '0.16' : '0.045'}"/>` +
              (clip?.notes || [])
                .map(
                  (n) =>
                    `<rect x="${x + 3 + n.at * 7.4}" y="${y + 16 - (n.note % 17) * 0.76}" width="${Math.min(8 - n.at, n.beats) * 7.2}" height="2.4" fill="${ink[i]}" rx="1.2"/>`,
                )
                .join('')
            )
          })
          .join(''),
      )
      .join('') +
    '</svg>'
  )
}
const age = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
export function homePage({ scene, dirty, hasDraft, hw, open, library, hook, panel }) {
  const all = cloud.songs(),
    mine = cloud.hooks(),
    phone = all.filter((s) => s.fromPhone),
    latest = all.slice(0, 5)
  const hooks = (mine.length ? mine : starters).slice(0, 5)
  const resume = !hasDraft && all.length ? all[0] : scene
  const signed = !!cloud.account,
    local = signed && cloud.localCount()
  const card = (id, symbol, title, caption) =>
    `<button id="${id}">${icon(symbol)}<span><b>${title}</b><small>${caption}</small></span>${icon('arrow')}</button>`
  $('landing').innerHTML =
    `<div class="welcome"><h1>Studio home</h1><button id="cloudStatus" class="outline">${icon('cloud')} ${signed ? 'Cloud · ' + text(cloud.summary()) : 'Set up cloud sync'}</button></div>
 <div class="startGrid"><div class="resume">
 <div class="homeNotes">${preview(resume)}</div>
 <div class="homeInfo"><strong>${hasDraft ? (dirty ? 'CONTINUE DRAFT' : 'LAST OPENED HERE') : resume !== scene ? 'LATEST SONG' : 'STARTER ARRANGEMENT'}</strong>
 <h2>${text(resume.name)}</h2>
 <p>${keys[resume.key]} · ${resume.bpm} BPM · ${resume.bars ? resume.bars + ' bars' : '8 tracks'}${resume.fromPhone ? ' · iPhone' : ''}</p>
 <button class="primary" id="resume">${icon('pad')} ${hasDraft ? 'Continue composing' : 'Open in Compose'}</button></div></div>
 <div class="quickStart">${card('createSong', 'plus', 'New song', 'Blank or generated arrangement')}${card('cameraSong', 'camera', 'Camera composer', 'Record a piece from movement')}${card('citySong', 'city', 'Score projects', 'Build a score or explore Chicago 4D')}</div></div>
 ${local ? `<button class="moveLocal" id="importLocal">${icon('cloud')} Add ${local} local item${local === 1 ? '' : 's'} to this account ${icon('arrow')}</button>` : ''}
 <div class="homeLists"><section><div class="sectionHead"><h2>Recent songs</h2><button id="allSongs">Library ${icon('arrow')}</button></div>
 ${latest.map((s, i) => `<button class="libraryLine" data-recent="${i}">${art(s.id, true)}<span><b>${text(s.name)}</b><small>${s.fromPhone ? 'iPhone camera' : s.camera ? 'Camera' : 'Arrangement'} · ${keys[s.key]} · ${s.bpm} BPM</small></span><small>${age(s.savedAt)}</small>${icon('arrow')}</button>`).join('') || `<div class="noRecent">${icon('folder')}<b>Your songs will appear here</b><p>Save a song in Compose or link your iPhone to bring in camera recordings.</p><button id="seeExamples" class="outline">Browse examples</button></div>`}
 </section><section><div class="sectionHead"><h2>${mine.length ? 'My hooks' : 'Try a hook'}</h2><button id="allMyHooks">Hook palette ${icon('arrow')}</button></div>
 ${hooks
   .map(
     (h, i) =>
       `<button class="libraryLine" data-hook-index="${i}" style="--t:${ink[defaultLane[h.type]]}"><svg viewBox="0 0 72 30">${makeClip(
         scene,
         h,
       )
         .notes.map(
           (n) =>
             `<rect x="${3 + n.at * 8}" y="${23 - (n.note % 19)}" width="${Math.max(2, Math.min(8 - n.at, n.beats) * 7.8)}" height="2.6" rx="1" fill="currentColor"/>`,
         )
         .join(
           '',
         )}</svg><span><b>${text(h.name)}</b><small>${clipTypes[h.type]} · 2 bars</small></span>${icon('plus')}</button>`,
   )
   .join('')}
 </section></div>
 <div class="homeFoot">${card('linkPhone', 'mobile', phone.length ? 'iPhone camera songs' : 'Link iPhone', phone.length ? phone.length + ' in Library · Camera' : 'Bring scores from your phone to this Mac')}${card('setupHardware', 'usb', hw ? 'FM-1 connected' : 'Connect FM-1', hw ? 'Manage or disconnect' : 'Use USB for live sound and recording')}</div>`
  $('resume').onclick = () => (resume === scene ? $('studio').click() : open(resume))
  $('createSong').onclick = () => $('new').click()
  $('cameraSong').onclick = () => $('camera').click()
  $('citySong').onclick = () => $('chicago').click()
  $('allSongs').onclick = () => library('mine')
  $('allMyHooks').onclick = () => {
    $('studio').click()
    $(mine.length ? 'myHooks' : 'allHooks').click()
    if (getComputedStyle($('openPalette')).display !== 'none') $('palette').classList.add('expanded')
  }
  if ($('seeExamples')) $('seeExamples').onclick = () => library('examples')
  $('linkPhone').onclick = () => (phone.length ? library('camera') : panel())
  $('setupHardware').onclick = () => $('connect').click()
  $('cloudStatus').onclick = panel
  if (local) $('importLocal').onclick = panel
  document.querySelectorAll('[data-recent]').forEach((b, i) => (b.onclick = () => open(latest[i])))
  document.querySelectorAll('[data-hook-index]').forEach((b, i) => (b.onclick = () => hook(hooks[i])))
}
export function cloudPanel({ modal, notice, close }) {
  const a = cloud.account,
    n = cloud.localCount()
  modal(
    'Cloud sync',
    a
      ? `<p>Signed in as <b>${text(a.email)}</b></p><p>${text(cloud.summary())} · ${cloud.songs().length} songs · ${cloud.hooks().length} hooks · ${cloud.projects().length} projects</p>
 <p>Save a song or hook to sync it. Drafts stay on this device until you save. Deleting a synced item removes it from your account.</p>
 ${n ? `<button id="bring" class="primary filled">Move ${n} device items to this account</button>` : ''}
 <h3>iPhone camera</h3><p>Link once to send saved scores here. Each link allows uploads only. Camera images stay on your phone.</p>
 <button id="pair" class="outline filled">${icon('mobile')} Link iPhone</button><div id="deviceList"></div>
 <button id="logout" class="outline">Sign out</button>`
      : `<p>Sign in with the same Google account on each device. Saved songs, projects and hooks will sync automatically. You can also link your iPhone camera app.</p>
 <p>${n ? `You have ${n} local items. After sign-in, choose whether to move them to your account.` : 'Your current draft stays on this device.'}</p>
 <button class="primary filled" id="login">Continue with Google</button>`,
  )
  const run = (id, fn) =>
    ($(id).onclick = async (e) => {
      const b = e.currentTarget
      b.disabled = true
      try {
        await fn()
      } catch (err) {
        notice(err.message || 'Check your connection and try again.')
      } finally {
        b.disabled = false
      }
    })
  if (!a) {
    run('login', cloud.login)
    return
  }
  if (n)
    run('bring', async () => {
      notice('Moving saved songs, projects and hooks…')
      await cloud.importLocal()
      close()
      notice('Saved to cloud library')
    })
  run('logout', cloud.logout)
  run('pair', async () => {
    notice('Creating private link…')
    const { image, code } = await cloud.pair()
    modal(
      'Link iPhone',
      `<p>In FM1 Ambient Studio on iPhone, open <b>Saved → Link this iPhone</b> and scan this code. You can also copy the link and paste it there.</p>
   <img class="privateQR" src="${image}" alt="Private FM1 pairing code"><p>Keep this code private. Revoke this link anytime from Cloud sync.</p>
   <div class="dialogActions"><button id="copyPair" class="outline">Copy link</button><button class="primary" id="pairDone">Done</button></div>`,
    )
    run('copyPair', async () => {
      await navigator.clipboard.writeText(code)
      notice('Copied. Paste in the iPhone app.')
    })
    $('dialog').addEventListener(
      'close',
      () => {
        if ($('copyPair')) $('content').replaceChildren()
      },
      { once: true },
    )
    $('pairDone').onclick = close
  })
  const target = $('deviceList')
  cloud
    .deviceList()
    .then((list) =>
      list
        .sort((a, b) => b.created - a.created)
        .forEach((x) => {
          const b = document.createElement('button')
          b.textContent = 'Revoke link · ' + new Date(x.created).toLocaleString()
          b.onclick = async () => {
            if (confirm('Stop uploads through this link? Existing songs will stay in your library.'))
              try {
                await x.revoke()
                b.remove()
              } catch {
                notice('Could not revoke. Try again online.')
              }
          }
          target.append(b)
        }),
    )
    .catch(() => (target.textContent = 'Connect to manage devices.'))
}
