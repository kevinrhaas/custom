# Sign-in and data: Firebase

The album keeps everything in Firebase: who may open it, requests to come in, the
album settings, approved photo tags, each admin's unfinished tagging work, and each
person's loved photos. Sign-in is the same as 4D Chicago's (kevinrhaas/chicago,
`chicago/4d/docs/SIGN-IN.md`): **Google**, **Microsoft**, and **email** (an emailed
sign-in link, or an email and password that must be confirmed from the inbox).

There are two Firebase projects, so testing never touches the family's album:

| Environment | Firebase project | Used by |
|---|---|---|
| `prod` | `memories-prod` | https://custom.polecat.live/memories/ |
| `dev` | `memories-dev` | `localhost`, and the live address with `?env=dev` (remembered on that device; `?env=prod` switches back) |

Each project has its own sign-in accounts, people list and data. Pages that run on
the dev project say "Dev album" next to "Signed in as" in the footer and on the admin page.
The web configs live in `site/memories/js/firebase-config.js`. Until a project's four
values are filled in, its pages say "The album is almost ready" instead of opening.

## How access works

1. Anyone opens the album and signs in.
2. If `members/<their email>` exists, the album opens. Admins also get the admin page.
3. Otherwise they see "You're signed in, but not on the list yet" and can **Ask for
   access** with an optional note. That writes `requests/<uid>` and emails every
   admin who ticked "Email me when someone asks to come in" (through FormSubmit; each
   address confirms FormSubmit once, the first time it is used).
4. On the admin page an admin taps **Let them in** or **Decline**, or adds anyone
   directly by email, and can make someone an admin, or remove them.

A password account must confirm its email before anything opens, so nobody can claim
an address they do not own; Google, Microsoft and email-link sign-ins already prove it.
The security rules enforce all of this, not just the page (`memories/firebase/firestore.rules`).

The photos themselves still come from the shared Google Drive folder, which is
shared "anyone with the link"; the Drive folder ID and key are now stored in
Firestore (`album/settings`) for members only, but older copies remain in this
repository's history. For a folder nobody outside can find, make a new Drive folder
and save its link in Album settings.

## Data layout (each project)

| Document | What | Who |
|---|---|---|
| `members/<email>` | `email, name, role (member/admin), notify, addedBy, addedAt` | a person reads their own; admins read and write all |
| `requests/<uid>` | `uid, email, name, method, note, at` | the person writes their own; admins read and delete |
| `album/settings` | the album settings document, as JSON (`json, updatedBy, updatedAt`) | members read; admins write |
| `album/approved` | approved tags, names and captions, as JSON | members read; admins write (conflict-checked) |
| `album/notify` | `emails`: admins who want request emails | anyone signed in reads; admins write |
| `drafts/<uid>` | an admin's unfinished tagging work, as JSON | that admin only |
| `loved/<uid>` | `ids`: photos that person loved | that person only |

Looks (skin, light/dark, text size) and the offline photo-list cache stay in each
browser: they are per-device conveniences, not album data.

## Setting up a project (once for `memories-dev`, once for `memories-prod`)

All on Firebase's free Spark plan.

1. <https://console.firebase.google.com> → **Create a project** named `memories-dev`
   (then `memories-prod`). Google Analytics is not needed.
2. **Build → Authentication → Get started → Sign-in method**, enable:
   - **Google** (pick the support email)
   - **Email/Password**, with **Email link (passwordless sign-in)** also switched on
   - **Microsoft** (see below)
3. **Authentication → Settings → Authorized domains**: `localhost` is there already.
   Add `custom.polecat.live` (both projects, since `?env=dev` runs on it too).
4. **Build → Firestore Database → Create database**: production mode, location
   `nam5 (us-central)`.
5. **Firestore → Rules**: paste `memories/firebase/firestore.rules` and **Publish**.
   Or with the Firebase CLI, from `memories/firebase/`:
   `firebase deploy --only firestore:rules -P dev` (and `-P prod`).
6. **Project settings (gear) → General → Your apps → Web (`</>`)**: register an app
   (nickname `Memories`, no Hosting). Copy `apiKey`, `authDomain`, `projectId` and
   `appId` into the matching block of `site/memories/js/firebase-config.js`.
7. **First admin.** Firestore → **Start collection** `members`, document ID your email
   in lower case, fields: `email` (string, same as the ID), `name` (string), `role`
   (string `admin`), `notify` (boolean `true`), `addedBy` (string, empty), `addedAt`
   (timestamp, now). Everyone after that is added from the admin page.
8. **Album settings.** Open `/memories/admin/` (on dev: `?env=dev`), check the settings
   (they start from the defaults in `js/config.js`) and press **Save**, which writes
   `album/settings` for everyone.

### Microsoft

One Azure app registration serves both projects.

1. Firebase → Authentication → Sign-in method → Add new provider → **Microsoft**; copy
   the callback URL it shows (`https://<project>.firebaseapp.com/__/auth/handler`).
2. **portal.azure.com → App registrations → New registration**: name `Memories album`;
   supported account types **any organizational directory and personal Microsoft
   accounts**; redirect URI **Web** = the dev project's callback URL → Register. Then
   **Authentication → Add URI** for the prod project's callback URL.
3. Copy the **Application (client) ID** from Overview.
4. **Certificates & secrets → New client secret** (24 months) → copy its **Value**.
5. Paste both into each Firebase project's Microsoft dialog, enable, Save. The secret
   expires in 24 months; renew it before then or Microsoft sign-in stops.

## Testing

- Offline, no Firebase: `node --test memories/tools/test-access.mjs` (environment
  choice, REST encoding, document shapes against the rules' field lists, the demo database).
- The rules, and the site's own REST writes against them, in the Firestore emulator
  (Java needed): see the header of `memories/tools/test-rules.mjs`. CI runs both.
- In a browser, with no Firebase at all: the local demo on `localhost` only,
  `…/memories/?demo=signin|guest|member|admin` (`?demo=off` ends it). It keeps its
  data in that tab's sessionStorage. `memories/tools/test-access-e2e.mjs` and
  `test-tagging-e2e.mjs` drive it.
