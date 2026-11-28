// The album's emails (memories/firebase/functions/mail.js): what they say, where
// their links go, and that names typed by people cannot break the page.
//   node --test memories/tools/test-mail.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { inviteEmail, requestEmail, pageUrl, resendBody, FROM } from '../firebase/functions/mail.js';

test('page links: the live album, the dev album, the Keeper\'s page', () => {
  assert.equal(pageUrl('prod', { slug: 'our-family' }), 'https://custom.polecat.live/memories/?a=our-family');
  assert.equal(pageUrl('dev', { slug: 'our-family' }), 'https://custom.polecat.live/memories/?a=our-family&env=dev');
  assert.equal(pageUrl('prod', { keeper: true }), 'https://custom.polecat.live/memories/admin/');
});

test('an invitation names who added them and the album, and replies go to them', () => {
  const m = inviteEmail({ to: 'amber@example.com', albumName: 'Our family', inviter: { name: 'Kevin Haas', email: 'kevin@example.com' }, link: 'https://x.example/?a=our-family' });
  assert.equal(m.subject, 'Kevin Haas added you to Our family');
  assert.equal(m.replyTo, 'kevin@example.com');
  assert.match(m.text, /https:\/\/x\.example\/\?a=our-family/);
  assert.match(m.html, /href="https:\/\/x\.example\/\?a=our-family"/);
  assert.match(m.text, /amber@example\.com/);
  const a = inviteEmail({ to: 'sis@example.com', kind: 'admin', inviter: { email: 'kevin@example.com' }, link: 'https://x.example/admin/' });
  assert.equal(a.subject, 'kevin@example.com made you a keeper of Family Albums');
  assert.match(a.html, /Open the Keeper&#39;s page/);
});

test('a request email says who asked, with their note, and replies go to them', () => {
  const m = requestEmail({ to: ['admin@example.com'], albumName: 'Reunion', request: { name: 'Pat <b>', email: 'pat@example.com', note: 'Aunt June\nsaid to ask' }, keeperLink: 'https://x.example/admin/#album=1&tab=people' });
  assert.equal(m.subject, 'Pat <b> asked to see Reunion');
  assert.equal(m.replyTo, 'pat@example.com');
  assert.match(m.text, /Their note: "Aunt June said to ask"/);
  assert.doesNotMatch(m.html, /<b>/, 'typed names are escaped');
  assert.match(m.html, /Pat &lt;b&gt;/);
  const body = resendBody(m);
  assert.equal(body.from, FROM);
  assert.deepEqual(body.to, ['admin@example.com']);
  assert.equal(body.reply_to, 'pat@example.com');
});
