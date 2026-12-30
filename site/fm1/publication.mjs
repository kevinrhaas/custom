import { account } from './sync.mjs?v=walk1'
const emulator = location.hostname === '127.0.0.1' && location.port === '8460'
const host = emulator ? 'http://127.0.0.1:8189' : 'https://firestore.googleapis.com'
const root =
  'projects/' + (emulator ? 'demo-fm1' : 'favorable-beach-192305') + '/databases/fm1-studio/documents'
async function request(suffix, commit) {
  const headers = { 'Content-Type': 'application/json' }
  if (account) headers.Authorization = 'Bearer ' + (await account.getIdToken())
  const response = await fetch(host + '/v1/' + root + suffix, {
    headers,
    method: commit ? 'POST' : 'GET',
    body: commit ? JSON.stringify(commit) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(18000),
  })
  if (!commit && response.status === 404) return null
  if (!response.ok)
    throw Error(
      [409, 412, 400].includes(response.status)
        ? 'Release changed or could not be applied. Reopen the review.'
        : response.status === 403
          ? 'Only a Chicago 4D publisher can change the public score.'
          : 'Could not reach the publisher. Review the current release before trying again.',
    )
  return response.json()
}
const body = (doc) => doc?.fields?.body?.stringValue
export async function releaseStatus() {
  const granted =
    account?.emailVerified && (await request('/publishers/' + encodeURIComponent(account.uid)))
  const current = await request('/soundtracks/chicago')
  const previous = granted && (await request('/soundtracks/previous'))
  return {
    authorized: !!granted,
    stamp: current?.updateTime,
    live: body(current),
    previous: body(previous),
  }
}
export async function release(plan, status) {
  if (!status.authorized) throw Error('Publisher permission required.')
  const body = JSON.stringify(plan)
  if (new Blob([body]).size > 850000)
    throw Error('Too large to publish. Use fewer or shorter personal songs.')
  const update = (slot, value) => ({
    name: root + '/soundtracks/' + slot,
    fields: { body: { stringValue: value } },
  })
  // The compare-and-set also prevents a stale preview from overwriting a newer release.
  const writes = [
    {
      update: update('chicago', body),
      currentDocument: status.stamp ? { updateTime: status.stamp } : { exists: false },
    },
  ]
  if (status.live) writes.push({ update: update('previous', status.live) })
  return request(':commit', { writes })
}

// Probe the deployed mixer's import rather than inferring compatibility from
// the existence of the public score. Never evaluate the remote source.
let checked
export function playerSupport() {
  if (!checked || Date.now() - checked.at > 120000) {
    const check = async (base) => {
      try {
        const res = await fetch(base + 'walk/js/recorded-audio.js', {
          credentials: 'omit',
          cache: 'no-cache',
          signal: AbortSignal.timeout(4500),
        })
        if (!res.ok || !res.headers.get('content-type')?.includes('javascript')) return null
        return (await res.text()).includes('studio-score.js')
      } catch {
        return null
      }
    }
    checked = {
      at: Date.now(),
      result: Promise.all([
        check('https://chicago.polecat.live/4d/'),
        check('https://dev.chicago.polecat.live/4d/dev/'),
      ]),
    }
  }
  return checked.result
}
