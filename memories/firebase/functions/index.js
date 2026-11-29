// -----------------------------------------------------------------------
// The album's mail (Cloud Functions for Firebase, 2nd gen). Two Firestore
// triggers, one per kind of email; the page never says who gets mail, so
// nobody can use these to write to strangers:
//
//   envs/{env}/invites/{id}                        a keeper ticked "Email them":
//       checks they may (the album's maker or a keeper, and the person is on its list; or the
//       owner, and the person is an admin), then sends "<keeper> added you to
//       <album>" with a link that signs them in (Admin SDK) and opens the album.
//   envs/{env}/albums/{albumId}/requests/{uid}     someone asked to see an album:
//       emails its creator and keepers, plus owners who ticked "Email me when anyone asks".
//
// Sent through Resend (resend.com) from noreply@albums.polecat.live; the key is the
// secret RESEND_API_KEY (firebase functions:secrets:set RESEND_API_KEY).
// Deploy from memories/firebase/:  firebase deploy --only functions,firestore:rules
// See memories/FIREBASE.md § Album mail.
// -----------------------------------------------------------------------

import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import { logger } from 'firebase-functions';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { inviteEmail, requestEmail, pageUrl, resendBody } from './mail.js';

initializeApp();
const db = getFirestore();
const RESEND_API_KEY = defineSecret('RESEND_API_KEY');
const ENVS = new Set(['prod', 'dev']);
const OPTS = { region: 'us-central1', secrets: [RESEND_API_KEY], retry: false, maxInstances: 2, memory: '256MiB', timeoutSeconds: 30 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function send(mail) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY.value()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(resendBody(mail)),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Resend ${res.status}: ${body?.message || body?.name || 'failed'}`);
  return body.id || '';
}

export const albumInvite = onDocumentCreated({ ...OPTS, document: 'envs/{env}/invites/{id}' }, async (event) => {
  const { env } = event.params;
  const snap = event.data;
  if (!snap || !ENVS.has(env)) return;
  const inv = snap.data();
  const to = String(inv.email || '').toLowerCase();
  const by = String(inv.by || '').toLowerCase();
  const done = (fields) => snap.ref.update({ ...fields, doneAt: FieldValue.serverTimestamp() });
  try {
    if (!EMAIL_RE.test(to)) throw new Error('not an email');
    const base = db.doc(`envs/${env}`);
    const inviter = (await base.collection('members').doc(by).get()).data();
    if (!inviter || !['owner', 'admin'].includes(inviter.role)) throw new Error('not a keeper');
    let mail;
    if (inv.albumId) {
      const album = (await base.collection('albums').doc(String(inv.albumId)).get()).data();
      if (!album) throw new Error('no such album');
      if (!(inviter.role === 'owner' || album.createdBy === by || (album.keepers || []).includes(by))) throw new Error('not their album');
      if (!(album.viewers || []).includes(to)) throw new Error('not on the album');
      const page = pageUrl(env, { slug: album.slug });
      const link = await signInLink(to, page);
      mail = inviteEmail({ to, kind: 'viewer', albumName: album.name, inviter, link });
    } else {
      if (inviter.role !== 'owner') throw new Error('only the owner invites admins');
      const them = (await base.collection('members').doc(to).get()).data();
      if (!them || them.role !== 'admin') throw new Error('not an admin');
      const link = await signInLink(to, pageUrl(env, { keeper: true }));
      mail = inviteEmail({ to, kind: 'admin', inviter, link });
    }
    const id = await send(mail);
    logger.info('invite sent', { env, kind: inv.albumId ? 'viewer' : 'admin', id });
    await done({ status: 'sent' });
  } catch (err) {
    logger.warn('invite not sent', { env, error: err.message });
    await done({ status: 'failed', error: String(err.message).slice(0, 200) });
  }
});

/** A sign-in link for them that opens page (an expired one still opens it). */
async function signInLink(email, page) {
  const u = new URL(page);
  u.searchParams.set('invited', email); // the page finishes sign-in on any device (js/auth.js)
  try {
    return await getAuth().generateSignInWithEmailLink(email, { url: u.href, handleCodeInApp: true });
  } catch (err) {
    logger.warn('sign-in link not made; sending the plain page link', { error: err.message });
    return page;
  }
}

export const albumRequest = onDocumentCreated({ ...OPTS, document: 'envs/{env}/albums/{albumId}/requests/{uid}' }, async (event) => {
  const { env, albumId } = event.params;
  if (!event.data || !ENVS.has(env)) return;
  const request = event.data.data();
  const base = db.doc(`envs/${env}`);
  const album = (await base.collection('albums').doc(albumId).get()).data();
  if (!album) return;
  const owners = (await base.collection('members').where('role', '==', 'owner').get()).docs
    .map((d) => d.data()).filter((m) => m.notify).map((m) => m.email);
  const to = [...new Set([album.createdBy, ...(album.keepers || []), ...owners].map((e) => String(e || '').toLowerCase()).filter((e) => EMAIL_RE.test(e)))];
  if (!to.length) return;
  const keeperLink = `${pageUrl(env, { keeper: true })}#album=${albumId}&tab=people`;
  try {
    const id = await send(requestEmail({ to, albumName: album.name, request, keeperLink }));
    logger.info('request email sent', { env, id, recipients: to.length });
  } catch (err) {
    logger.warn('request email not sent', { env, error: err.message });
  }
});
