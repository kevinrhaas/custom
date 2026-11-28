// -----------------------------------------------------------------------
// mail.js — what the album's emails say. Pure, so tests can read every word
// (memories/tools/test-mail.mjs). index.js decides who gets them and sends them.
//
//   inviteEmail({ to, kind, albumName, inviter, link })   "Kevin added you to Our family"
//   requestEmail({ to, albumName, request, keeperLink })  "Pat asked to see Our family"
//
// Each returns { to, subject, text, html, replyTo? } for the mail service.
// -----------------------------------------------------------------------

export const FROM = 'Family Albums <noreply@albums.polecat.live>';
export const SITE = 'https://custom.polecat.live/memories/';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || '';
const oneLine = (s, max = 120) => String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** An environment's page address: the live album, or the dev album (?env=dev). */
export function pageUrl(env, { slug = '', keeper = false, site = SITE } = {}) {
  const u = new URL(keeper ? 'admin/' : '', site);
  if (slug) u.searchParams.set('a', slug);
  if (env && env !== 'prod') u.searchParams.set('env', env);
  return u.href;
}

/** A plain, warm page: one heading, a few lines, one button. Works in every mail app. */
function page({ heading, lines, button, link, foot }) {
  const p = (t) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5;color:#3b2a20">${t}</p>`;
  return `<!doctype html><html><body style="margin:0;padding:24px 12px;background:#f4ede3;font-family:Georgia,'Times New Roman',serif">
<div style="max-width:520px;margin:0 auto;background:#fffaf3;border:1px solid #e6d9c6;border-radius:14px;padding:28px 24px">
<h1 style="margin:0 0 16px;font-size:24px;font-weight:normal;color:#3b2a20">${esc(heading)}</h1>
${lines.map((l) => p(esc(l))).join('\n')}
<p style="margin:22px 0"><a href="${esc(link)}" style="display:inline-block;background:#8a4b2a;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:16px">${esc(button)}</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#7a6658">${esc(foot)}</p>
</div></body></html>`;
}

/**
 * Someone was added to an album (kind 'viewer') or made an admin (kind 'admin').
 * link signs them straight in when it is fresh, and opens the page either way.
 */
export function inviteEmail({ to, kind = 'viewer', albumName = '', inviter = {}, link }) {
  const who = oneLine(inviter.name) || oneLine(inviter.email) || 'Someone';
  const album = oneLine(albumName) || 'a family album';
  const admin = kind === 'admin';
  const subject = admin ? `${who} made you a keeper of Family Albums` : `${who} added you to ${album}`;
  const heading = admin ? 'You can make family albums now' : `You're invited to see ${album}`;
  const lines = admin
    ? [`${who} added you as an admin of Family Albums. You can make your own albums, fill them from a Google Drive folder, and choose who sees each one.`,
      'Tap the button to open the Keeper\'s page. It signs you in with this email, so there is no password to remember.']
    : [`${who} added you to ${album}, a private family photo album.`,
      'Tap the button to open it. It signs you in with this email, so there is no password to remember. Next time, the album opens straight away on this phone or computer.'];
  const foot = `The button signs you in for a few hours. After that it still opens the page; sign in there with Google, Microsoft, or ${to}.`;
  const button = admin ? "Open the Keeper's page" : `Open ${album}`;
  const text = [heading, '', ...lines.flatMap((l) => [l, '']), link, '', foot].join('\n');
  return { to, subject, text, html: page({ heading, lines, button, link, foot }), ...(inviter.email ? { replyTo: inviter.email } : {}) };
}

/** Someone signed in with an album's link and asked to come in. Replies go to them. */
export function requestEmail({ to, albumName = '', request = {}, keeperLink }) {
  const who = oneLine(request.name) || oneLine(request.email) || 'Someone';
  const album = oneLine(albumName) || 'your album';
  const subject = `${who} asked to see ${album}`;
  const heading = subject;
  const lines = [
    `${who}${request.name ? ` (${oneLine(request.email, 254)})` : ''} signed in with ${album}'s link and asked to see it.`,
    ...(request.note ? [`Their note: "${oneLine(request.note, 500)}"`] : []),
    "Let them in or decline on the Keeper's page.",
  ];
  const foot = `Reply to this email to write to ${firstName(request.name) || 'them'}. You get these because you look after ${album}.`;
  const text = [heading, '', ...lines.flatMap((l) => [l, '']), keeperLink, '', foot].join('\n');
  return {
    to, subject, text,
    html: page({ heading, lines, button: "Open the Keeper's page", link: keeperLink, foot }),
    ...(request.email ? { replyTo: request.email } : {}),
  };
}

/** The Resend API body. */
export function resendBody(mail, from = FROM) {
  return {
    from,
    to: Array.isArray(mail.to) ? mail.to : [mail.to],
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
  };
}
