import {
  initializeApp,
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  onSnapshot,
  doc,
  writeBatch,
  getDocs,
  setDoc,
  deleteDoc,
  collection,
  qr,
  connectAuthEmulator,
  connectFirestoreEmulator,
  waitForPendingWrites,
} from './cloud-sdk.mjs'
import { phoneSong } from './phone.mjs'
import { coloredSave } from './melody.mjs'
const local = location.hostname === '127.0.0.1' && location.port === '8460'
const app = initializeApp(
  {
    apiKey: 'AIzaSyBB4E3LhalKpGFRyt0sfbOtYGGNPrV1PZE',
    projectId: local ? 'demo-fm1' : 'favorable-beach-192305',
    authDomain:
      location.hostname === 'custom.polecat.live'
        ? location.hostname
        : 'favorable-beach-192305.firebaseapp.com',
    appId: '1:118884815809:web:3ceaf6ffc90d07d7fd1540',
  },
  local ? 'fm1-test' : 'fm1-studio',
)
const auth = getAuth(app)
const db = initializeFirestore(
  app,
  { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) },
  'fm1-studio',
)
if (local) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9198', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8189)
}
let warning = ''
if (sessionStorage.getItem('fm1.redirect')) {
  sessionStorage.removeItem('fm1.redirect')
  try {
    await getRedirectResult(auth)
  } catch {
    warning = 'Sign-in interrupted. Try again.'
  }
}
await auth.authStateReady()
export const account = auth.currentUser
const uid = account?.uid
export const scoped = (k) => (uid ? k + '.' + uid : k)
const guest = ['fm1.studio.collections.1', 'fm1.myhooks.1', 'fm1.scoreprojects.1']
const items = uid && collection(db, 'users', uid, 'items')
const devices = uid && collection(db, 'users', uid, 'devices')
let data = [[], [], []],
  notify = () => {},
  status = uid ? 'Connecting…' : 'On this device',
  pending = false,
  ready = false
const read = (i) => JSON.parse(localStorage.getItem(guest[i]) || '[]')
export const songs = () => structuredClone(uid ? data[0] : read(0)).map(coloredSave)
export const projects = () => structuredClone(uid ? data[2] : read(2))
const prefix = ['s', 'h', 'sproject-']
export const hooks = () => structuredClone(uid ? data[1] : read(1))
export const summary = () => warning || (!navigator.onLine && uid ? 'Offline · queued locally' : status)
export function login() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  const redirect = () => {
    sessionStorage.setItem('fm1.redirect', '1')
    return signInWithRedirect(auth, provider)
  }
  if (/iPhone|iPad|Android/i.test(navigator.userAgent) && !local) return redirect()
  return signInWithPopup(auth, provider).catch((e) => {
    if (e.code === 'auth/popup-blocked') return redirect()
    throw e
  })
}
export async function logout() {
  if (pending || !navigator.onLine) throw Error('Wait for sync before signing out.')
  await waitForPendingWrites(db)
  await signOut(auth)
}
function fail(e) {
  warning =
    e?.code === 'permission-denied'
      ? 'Sync denied · check your account'
      : 'Sync needs attention · retry online'
  notify(false)
}
export function watch(refresh) {
  notify = refresh
  window.addEventListener('online', () => notify(false))
  window.addEventListener('offline', () => notify(false))
  onAuthStateChanged(auth, (u) => {
    if (u?.uid !== uid) location.reload()
  })
  if (!uid) {
    window.addEventListener('storage', (e) => {
      if (guest.includes(e.key)) notify(true)
    })
    return
  }
  const cache = new Map()
  onSnapshot(
    items,
    { includeMetadataChanges: true },
    (snap) => {
      const changed = snap.docChanges()
      let invalid = 0
      for (const c of changed) {
        const { id } = c.doc
        cache.delete(id)
        if (c.type === 'removed') continue
        try {
          const raw = JSON.parse(c.doc.get('body'))
          const x = id.startsWith('p') ? phoneSong(raw) : raw
          if (id.startsWith('sproject-')) {
            if (
              typeof x.name !== 'string' ||
              !x.projectId ||
              !Array.isArray(x.sections) ||
              !x.sections.length
            )
              throw Error()
          } else if (
            typeof x.name !== 'string' ||
            (!id.startsWith('h') &&
              (!Number.isSafeInteger(x.savedAt) || !Array.isArray(x.tracks) || x.tracks.length !== 8))
          )
            throw Error()
          cache.set(id, { ...x, syncId: id })
        } catch {
          invalid++
        }
      }
      if (invalid) warning = 'An unreadable item was skipped'
      if (changed.length || !ready) {
        data = [[], [], []]
        for (const [id, x] of cache)
          data[id.startsWith('sproject-') ? 2 : Number(id.startsWith('h'))].push(x)
        for (const group of data)
          group.sort((a, b) => (b.savedAt || b.created || 0) - (a.savedAt || a.created || 0))
      }
      ready = true
      pending = snap.metadata.hasPendingWrites
      status = pending ? 'Saving…' : snap.metadata.fromCache ? 'Cached · waiting for cloud' : 'Synced'
      refresh(changed.length > 0)
    },
    fail,
  )
}
export function saveGroup(i, next) {
  if (!uid) {
    localStorage.setItem(guest[i], JSON.stringify(next))
    return
  }
  if (warning && !ready) throw Error('Cloud unavailable. Try again after reconnecting.')
  const prev = data[i],
    ids = new Set(next.map((x) => x.syncId))
  const batch = writeBatch(db)
  for (const old of prev) if (!ids.has(old.syncId)) batch.delete(doc(items, old.syncId))
  for (const x of next) {
    if (x.syncId) continue
    const id = prefix[i] + crypto.randomUUID()
    if (i === 1) x.created = Date.now()
    const body = JSON.stringify(x)
    if (new Blob([body]).size > 900000) throw Error('Too large for sync. Save a shorter arrangement.')
    batch.set(doc(items, id), { body })
    x.syncId = id
  }
  data[i] = structuredClone(next)
  status = 'Saving…'
  pending = true
  batch.commit().catch(fail)
  notify(false)
}
// Recovery is append-only. A failed batch must never leave a score pointing
// to half a library. The caller has already shown the destination and count.
export async function restoreProject({ project, songs }) {
  if (!uid) {
    const previous = localStorage.getItem(guest[0])
    const next = JSON.stringify([project, ...read(2)])
    if (songs.length) localStorage.setItem(guest[0], JSON.stringify([...songs, ...read(0)]))
    try {
      localStorage.setItem(guest[2], next)
    } catch (e) {
      if (songs.length) {
        if (previous === null) localStorage.removeItem(guest[0])
        else localStorage.setItem(guest[0], previous)
      }
      throw e
    }
    return
  }
  if (!ready || !navigator.onLine || auth.currentUser?.uid !== uid)
    throw Error('Reconnect and wait for your cloud library to load.')
  const batch = writeBatch(db)
  for (const entry of [...songs, project]) {
    const id = prefix[entry === project ? 2 : 0] + crypto.randomUUID()
    batch.set(doc(items, id), { body: JSON.stringify(entry) })
  }
  await batch.commit()
}

export function localCount() {
  return read(0).length + read(1).length + read(2).length
}
export async function importLocal() {
  if (!uid || !navigator.onLine) throw Error('Connect to the cloud first.')
  // Stable IDs make a retry after an interrupted import idempotent.
  const snapshots = guest.map((k) => localStorage.getItem(k))
  const writes = []
  for (const i of [0, 1, 2])
    for (const x of read(i)) {
      const body = JSON.stringify(x)
      const digest = new Uint8Array(
        await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body)),
      )
      const id = prefix[i] + Array.from(digest, (v) => v.toString(16).padStart(2, '0')).join('')
      writes.push([doc(items, id), { body }])
    }
  while (writes.length) {
    const batch = writeBatch(db)
    let bytes = 0
    for (let n = 0; n < 200 && writes.length && bytes < 5000000; n++) {
      const [ref, v] = writes.shift()
      batch.set(ref, v)
      bytes += v.body.length * 3
    }
    await batch.commit()
  }
  for (const [i, k] of guest.entries())
    if (localStorage.getItem(k) === snapshots[i]) localStorage.removeItem(k)
  notify(true)
}
export async function pair() {
  const token = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
  const code = 'fm1-v1.' + uid + '.' + token
  const image = await qr.toDataURL(code, { width: 264, margin: 3 })
  await setDoc(doc(devices, token), { created: Date.now() })
  return { code, image }
}
export async function deviceList() {
  return (await getDocs(devices)).docs.map((d) => ({
    created: d.get('created'),
    revoke: () => deleteDoc(d.ref),
  }))
}
