# Sign-in and data: Firebase

The albums keep everything in Firebase: the owner and admins, each album with its
link name and who may open it, requests to come in, each album's settings, approved
photo tags, a keeper's unfinished tagging work, and each person's loved photos. Sign-in is the same as 4D Chicago's (kevinrhaas/chicago,
`chicago/4d/docs/SIGN-IN.md`): **Google**, **Microsoft**, and **email** (an emailed
sign-in link, or an email and password that must be confirmed from the inbox).

One Firebase project serves both environments (as 4D Chicago does): Google Cloud
project `favorable-beach-192305`, shown as "memories". Sign-in accounts are shared;
each environment keeps its own people list and data under its own root in Firestore,
so testing never touches the family's album:

| Environment | Firestore root | Used by |
|---|---|---|
| `prod` | `envs/prod/…` | https://custom.polecat.live/memories/ |
| `dev` | `envs/dev/…` | `localhost`, and the live address with `?env=dev` (remembered on that device; `?env=prod` switches back) |

Being on one list says nothing about the other: a prod owner is a stranger to dev
until added there. Pages on dev say "Dev album" next to "Signed in as" in the footer
and on the admin page. The web config lives in `site/memories/js/firebase-config.js`;
until its four values are filled in, pages say "The album is almost ready".

**Where it stands (2026-11-28):** steps 1 to 7 below are done. Google, email link
and email/password sign-in are on; `custom.polecat.live` is an authorized domain;
Firestore `(default)` is in `nam5` with these rules published; the web app
"Memories" is in `firebase-config.js`; the owner is admin in `envs/prod` and
`envs/dev`. Microsoft has its Azure app registration ("Memories album sign-in",
tenant polecat.live, client ID `3d90f1dc-5803-4445-ba0a-9ae32b04170d`, any
organization plus personal accounts, redirect URI set); its client secret and the
Firebase Microsoft provider (Microsoft steps 4 and 5) are left to the owner, since
the secret is a credential.

## How access works

Three roles, set per environment:

- **Owner** (`members/<email>`, role `owner`, set by hand once): sees and manages
  every album, and is the only one who adds or removes admins (Keeper's page →
  **Admins**). An owner cannot be made from the page.
- **Admin** (`members/<email>`, role `admin`): makes albums and manages the ones they
  made: name, link, settings, tags, who can see it, archive and delete. The owner or
  an album's maker can also name admins as that album's **keepers**
  (`albums/<id>.keepers`, People tab → "Who helps look after it"): a keeper manages
  that album too, but cannot delete it or change its keepers. Admins see no other
  albums on the Keeper's page (an album they are only a viewer of opens on the album
  page, not the Keeper's page).
- **Viewer**: an email on one album's list (`albums/<id>.viewers`). They open that
  album while it is active, and nothing else.

**Sample library.** The owner can press **Add to samples** on any album
(`albums/<id>.sample = true`). While it is active, every admin can open it, see it on the
Albums tab, and start a new album from it, which copies its photo folder, key, look and
approved tags into an album of their own. Only the owner adds or removes samples.

How someone gets in:

1. A keeper shares an album's link, `…/memories/?a=<link name>`, or adds the person's
   email on the Keeper's page (**People** tab). Adding them is enough: they sign in
   with that email and the album opens. With "Email them a sign-in link" ticked (the
   default), the album's mail function emails them an invitation (see **Album mail**).
   Adding an admin does the same with a link to the Keeper's page.
2. Someone who signs in with the link but is not on its list sees "Ask to see <album>"
   and can send a note. That writes `albums/<id>/requests/<uid>` and emails the album's
   creator, plus any owner who ticked "Email me about every request" (through
   FormSubmit; each address confirms FormSubmit once, the first time it is used).
3. On the **People** tab a keeper taps **Let them in** or **Decline**.
4. With no link, the album page opens the person's only album, lets them pick when
   they have several (`?pick=1` always shows the list), and remembers the last one.

An archived album tells its viewers it was put away; its keepers still see it. A
password account must confirm its email before anything opens, so nobody can claim an
address they do not own; Google, Microsoft and email-link sign-ins already prove it.
The security rules enforce all of this, not just the page
(`memories/firebase/firestore.rules`).

Each album's photos come from its own Google Drive folder (Keeper's page → **Photos**).
A new album starts with no photos (`source: 'none'`, and the album page shows keepers an
"Add photos from Google Drive" button) or with the basic sample photos. The photos come from that folder, shared
"anyone with the link"; the folder ID and key are stored in that album's settings for
its viewers only, but older copies remain in this repository's history. For a folder
nobody outside can find, make a new Drive folder and save its link in the album's
settings.

## Sign-in emails

Sign-in links, confirmation and password-reset emails come from
**Memory Album <noreply@albums.polecat.live>** (named "Family Albums" until 2026-11-29): Authentication → Templates →
Customise domain, set up on 2026-11-28. Four DNS records at GoDaddy (polecat.live)
make that work, and must stay: TXT `albums` (`v=spf1 include:_spf.firebasemail.com ~all`),
TXT `albums` (`firebase=favorable-beach-192305`), and CNAMEs
`firebase1._domainkey.albums` / `firebase2._domainkey.albums` →
`mail-albums-polecat-live.dkim1|dkim2._domainkey.firebasemail.com`. The default
firebaseapp.com sender was being held or dropped by Yahoo.

## Album mail

Invitations and request emails come from **Memory Album
<noreply@albums.polecat.live>** through [Resend](https://resend.com) (free tier:
3,000 a month, 100 a day; account set up 2026-11-28, signed in with Google). Two
Cloud Functions (2nd gen, `us-central1`, codebase `memories`) in
`memories/firebase/functions/` send them; the page only says what happened, never
who gets mail:

- `albumInvite`, on a new `invites/<id>` (`email, albumId, by, at`; `albumId` empty
  for an admin): checks again that `by` may invite them, makes a sign-in link with the
  Admin SDK (`?invited=<email>`, so it works on any device), sends "<keeper> added you
  to <album>", and marks the entry `status: sent|failed`.
- `albumRequest`, on a new `albums/<id>/requests/<uid>`: emails the album's creator,
  its keepers, and owners with `notify` on.

Resend's DNS records for albums.polecat.live at GoDaddy (next to the Firebase ones):
TXT `resend._domainkey.albums` (DKIM), CNAME `send.albums` → `send.forge.rmta.net`,
CNAME `rsend.albums` → `rsend.forge.rmta.net`. The API key (sending only, this
domain) is the secret `RESEND_API_KEY`.

Deploy, from `memories/firebase/` with the Firebase CLI signed in:

    firebase functions:secrets:set RESEND_API_KEY     # paste the key; once
    firebase deploy --only functions:memories,firestore:rules

`MAIL_FUNCTION` in `site/memories/js/firebase-config.js` says the function is live;
with it `false`, "Email them a sign-in link" falls back to Firebase Auth's own
sign-in email (`sendSignInLinkToEmail`, plain wording) and requests send no email.
Tests: `node --test memories/tools/test-mail.mjs` (the words and links) and the
invites rules in `test-store-rules.mjs`.

## Data layout (under `envs/prod/` and `envs/dev/`)

| Document | What | Who |
|---|---|---|
| `members/<email>` | `email, name, role (owner/admin), notify, addedBy, addedAt` | a person reads their own; the owner reads and writes all |
| `config/notify` | `emails`: owners who want an email about every request | anyone signed in reads; the owner writes |
| `slugs/<link name>` | `albumId, name, notify` (the album's creator) | anyone signed in reads (that is how a link opens); the album's managers write |
| `albums/<id>` | `name, slug, status (active/archived), createdBy, createdAt, updatedAt, viewers, names`, `keepers` (admins who help manage it), and `sample` (in the sample library) | the owner, its creator, its keepers and its viewers read (every admin too, while it is an active sample); the owner, its creator and its keepers write; only the owner or its creator change `keepers` or delete it; only the owner sets `sample` |
| `albums/<id>/data/settings` | the album's settings document, as JSON (`json, updatedBy, updatedAt`) | its viewers read while active; its managers write |
| `albums/<id>/data/approved` | approved tags, names and captions, as JSON | the same (conflict-checked) |
| `invites/<id>` | `email, albumId, by, at`, then `status, error, doneAt` from the mail function | a keeper creates one for a person on their album (the owner: an admin); nobody reads them from the page |
| `albums/<id>/requests/<uid>` | `uid, email, name, method, note, at` | the person writes their own; its managers read and delete |
| `albums/<id>/drafts/<uid>` | a keeper's unfinished tagging work, as JSON | that keeper only |
| `albums/<id>/loved/<uid>` | `ids`: photos that person loved in that album | that person only |
| `album/settings`, `album/approved` | the first single album, before albums existed | the owner reads it once and deletes it |

The first time the owner opens the Keeper's page with no albums, the old single
album (`album/settings` and `album/approved`) is brought into a new album named after
its honorees, and the old documents are removed. Its people are not carried over:
add them on the **People** tab, or let them ask.

Looks (skin, light/dark, text size) and the offline photo-list cache stay in each
browser: they are per-device conveniences, not album data.

## Setting up the project (once)

1. <https://console.firebase.google.com> → **Add Firebase to Google Cloud project**
   (the account was at its Firebase project limit) → `My First Project`
   (`favorable-beach-192305`). That project has billing, so it is on the Blaze plan;
   the album stays well inside the free allowance.
2. **Build → Authentication → Get started → Sign-in method**, enable:
   - **Google** (pick the support email)
   - **Email/Password**, with **Email link (passwordless sign-in)** also switched on
   - **Microsoft** (see below)
3. **Authentication → Settings → Authorized domains**: `localhost` is there already.
   Add `custom.polecat.live`.
4. **Build → Firestore Database → Create database**: production mode, location
   `nam5 (us-central)`.
5. **Firestore → Rules**: paste `memories/firebase/firestore.rules` and **Publish**.
   Or with the Firebase CLI, from `memories/firebase/`: `firebase deploy --only firestore:rules`.
6. **Project settings (gear) → General → Your apps → Web (`</>`)**: register an app
   (nickname `Memories`, no Hosting). Copy `apiKey`, `authDomain`, `projectId` and
   `appId` into `FIREBASE` in `site/memories/js/firebase-config.js`.
7. **First owner, in each environment.** Firestore → **Start collection** `envs`,
   document `prod`, then in it the subcollection `members`, document ID your email in
   lower case, fields: `email` (string, same as the ID), `name` (string), `role`
   (string `owner`), `notify` (boolean `true`), `addedBy` (string, empty), `addedAt`
   (timestamp, now). Do the same under `envs/dev`. Admins are added on the Keeper's
   page (**Admins** tab), and viewers per album (**People** tab). An existing entry
   with role `admin` becomes the owner by changing that one field to `owner`.
8. **Albums.** Open `/memories/admin/` (on dev: `?env=dev`) → **Albums** → **New
   album**. Each album starts with sample photos; set its Drive folder in **Settings**.

### Microsoft

One Azure app registration.

1. Firebase → Authentication → Sign-in method → Add new provider → **Microsoft**; copy
   the callback URL it shows (`https://<project>.firebaseapp.com/__/auth/handler`).
2. **portal.azure.com → App registrations → New registration**: name `Memories album`;
   supported account types **any organizational directory and personal Microsoft
   accounts**; redirect URI **Web** = the callback URL → Register.
3. Copy the **Application (client) ID** from Overview.
4. **Certificates & secrets → New client secret** (24 months) → copy its **Value**.
5. Paste both into Firebase's Microsoft dialog, enable, Save. The secret
   expires in 24 months; renew it before then or Microsoft sign-in stops.

## Sign-in on the album's address

Google and Microsoft sign-in hand the person to the provider and back through a
Firebase helper page. By default that page lives on `favorable-beach-192305.firebaseapp.com`,
a different site from the album, and Safari, every iPhone browser and the browsers
other apps open (Kindle, Facebook, Instagram…) keep each site's storage apart. The
helper page then cannot find where sign-in started and shows "Unable to process
request due to missing initial state" (2026-11-28, a relative on an iPhone, opened
from the Kindle app).

The fix is Firebase's "self-host the helper code" option:

- At each deploy, `.github/workflows/deploy.yml` copies the helper pages from
  `favorable-beach-192305.firebaseapp.com/__/auth/…` into the site at
  `site/__/auth/` (`handler.html`, `iframe.html`, their scripts) and
  `site/__/firebase/init.json`, so they are served at
  `https://custom.polecat.live/__/auth/handler`. They are not committed. After
  deploying, it checks both addresses answer with a page and fails loudly if not.
- On `custom.polecat.live`, `firebase-config.js` (`authDomainFor`) uses
  `custom.polecat.live` as the sign-in address. Localhost and the emulator keep
  `firebaseapp.com`.
- Google and Microsoft must accept the new return address. **Both are one-time
  console steps, and must be done before this ships, or Google and Microsoft
  sign-in stop working on the live album:**
  1. **console.cloud.google.com → project `favorable-beach-192305` → APIs & Services →
     Credentials → OAuth 2.0 Client IDs → "Web client (auto created by Google
     Service)"** → Authorized redirect URIs → **Add URI**
     `https://custom.polecat.live/__/auth/handler` → Save. (Keep the firebaseapp.com
     one; localhost still uses it.) Authorized JavaScript origins should list
     `https://custom.polecat.live` too.
  2. **portal.azure.com → App registrations → "Memories album sign-in" →
     Authentication → Web → Redirect URIs → Add URI**
     `https://custom.polecat.live/__/auth/handler` → Save. Keep the old one.
  3. Firebase → Authentication → Settings → Authorized domains already lists
     `custom.polecat.live`; nothing to do.

Sign-in still tries a popup first and falls back to a full-page redirect; both now
stay on the album's own site. Pages opened inside another app's built-in browser
(Facebook, Instagram, an Android app's web view…) show a note asking to open the
album in Safari or Chrome, with the email way opened beneath it, since Google
refuses to sign anyone in inside those views. If a redirect sign-in fails, the
sign-in page now says so instead of quietly starting over.

## Testing

- Offline, no Firebase: `node --test memories/tools/test-access.mjs` (environment
  choice, link names, REST encoding, document shapes against the rules' field lists,
  and the demo database: albums, people, requests, rename, archive, delete).
- The rules, and the site's own REST writes against them, in the Firestore emulator
  (Java needed): see the header of `memories/tools/test-rules.mjs`. CI runs both.
- In a browser, with no Firebase at all: the local demo on `localhost` only,
  `…/memories/?demo=owner|admin|viewer|guest|signin` (`?demo=off` ends it). It keeps
  its data in that tab's sessionStorage. `memories/tools/test-access-e2e.mjs` and
  `test-tagging-e2e.mjs` drive it.
- In a browser against the real rules: start the emulators from `memories/firebase/`
  (`firebase emulators:start --only auth,firestore --project demo-memories`) and open
  `http://localhost:8765/memories/?emulator=1` (`?emulator=off` ends it).
