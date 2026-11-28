# Memories: a family photo album

A private-feeling, static photo album for a family's old photos, letters and keepsakes. A keeper scans the boxes into a Google Drive folder. Relatives, grandparents included, sign in with Google, Microsoft or their email, and can look through the photos, read the stories and save copies. There can be many albums, each with its own link, settings and list of people. The owner sees every album and chooses the admins; admins make and share their own albums; anyone else who opens a link can ask, and the album's keepers let them in. Everything the album keeps lives in Firebase, one project with separate dev and prod data: see [FIREBASE.md](FIREBASE.md).

Live at **https://custom.polecat.live/memories/** (GitHub Pages, served from this repo's `site/` folder).

House rules: static-first, no build step, no frameworks. Plain HTML, ES modules and CSS, and vendored code only (nothing loaded from a CDN at runtime).

## File layout

```
site/memories/
  index.html            the album (app shell)
  js/config.js          the album's defaults; waits for the signed-in session
  js/session.js         sign in → on the list? → read settings and tags (or the gate stays up)
  js/firebase-config.js the Firebase project, and which environment (dev or prod) a page uses
  js/auth.js            Firebase sign-in: Google, Microsoft, email link, email + password
  js/firestore.js       a small Firestore REST client (no Firestore SDK)
  js/store.js           what the album keeps in Firestore (people, requests, settings, tags)
  js/demo-db.js         in-memory stand-in for local previews and tests (?demo=, localhost only)
  js/gate.js            the front door: sign in, confirm email, ask for access
  js/settings.js        album settings schema and validation
  js/app.js             the UI
  js/library.js         loads the photos and normalizes them (the Library contract lives here)
  js/sources/manifest.js  source: data/library.json (the sample set)
  js/sources/drive.js     source: a shared Google Drive folder
  css/skins.css         looks (skins): tokens for light and dark
  css/app.css           app layout
  css/gate.css          gate styles (.gate-*), reads only skin tokens
  admin/                the Keeper's page: albums, people, settings, tagging, admins (keepers only, noindex)
  vendor/firebase-13.3.0/ Firebase app + auth (Apache-2.0), byte-for-byte as kevinrhaas/chicago vendors them
  vendor/polecat-shell/ icons.js, fonts
  vendor/qrcode/        qrcode-generator 2.0.4 (MIT, Kazuhiko Arase), ESM build

memories/               (outside site/, not published)
  README.md             this file
  FIREBASE.md           sign-in, access, data layout, and setting up the Firebase project
  KEEPER-GUIDE.md       one-page guide for the owner and admins
  firebase/             firestore.rules, firebase.json, .firebaserc
  tools/                tests (see Validation) and the AI caption tool
```

## Edit and save on the Keeper's page

Sign in at `/memories/admin/` as the owner or an admin, choose the album in the bar,
then open **Settings**. Change the names, welcome message, photos, or look and press
**Save**. Settings are saved to Firestore (`albums/<id>/data/settings`) and everyone
sees them the next time they open that album. Connection details and less-used
choices are folded away.

A new album starts from `newAlbumSettings()` in `js/config.js` (sample photos).
Settings are validated by `js/settings.js` before they are saved and again when they
are read, and the security rules allow only that album's keepers to write them.

## Public settings and technical defaults

| Field | What it does |
|---|---|
| `title` | Album name: welcome page, browser tab, gate. |
| `honorees` | `[{ name, years }]`, names on the album with optional dates or notes. |
| `dedication` | One or two sentences under the names. |
| `people` | Names to spot in titles and captions automatically. |
| `sample` | `true` shows a small "Sample photos" note. Set to `false` for real photos. |
| `source` | `'manifest'` (data/library.json) or `'drive'`. |
| `manifestUrl` | Path to the manifest when `source: 'manifest'`. |
| `metadataUrl` | Default tags/people/caption sidecar, default `data/tags.json`; `false` or `null` disables the sidecar. |
| `approvedMetadata` | Set by the session from Firestore `album/approved`; tools pass `null` for source data only. |
| `drive.apiKey` | Browser API key, restricted (see below). |
| `drive.folderId` | The ID from the folder's share link. A full share URL works too. |
| `defaultSkin` | The look a first-time visitor sees. |
| `helper` | Name of the person who helps maintain the site. |

## The Library contract

Every source returns the same raw shape, `{ chapters, photos }`, and `library.js` normalizes it. The full contract is in the header comment of [`site/memories/js/library.js`](../site/memories/js/library.js). The UI reads nothing else.

The Drive source also sets `fallback` and `thumbFallback` on each photo. The UI swaps to those if the main image fails to load.

## How the Drive source reads the folder

`loadDrive({ apiKey, folderId })` in `js/sources/drive.js`:

- **Root subfolders become chapters**, in name order. A leading sort number is dropped ("01 Early years" becomes "Early years"; a folder called "1950s" keeps its name). The folder's Drive description becomes the chapter blurb.
- **Images directly in the root** go into a last chapter called "The album".
- **One level of nested folders** is folded into its parent chapter. Anything deeper is ignored.
- **Only `image/*` files** are used. PDFs, docs and videos are skipped, so scan letters as JPG or PNG, not PDF.
- **Title and year come from the file name** (`parseName`):
  `1948 - Wedding day.jpg` → 1948, "Wedding day". `c1948` / `~1948` / `about 1948` / `circa 1948` → about 1948. `1940s …` → 1940, approximate. A year at the end also works: `Wedding day (about 1948).jpg`. Underscores and slug dashes become spaces, and ALL-CAPS names are calmed down. Camera names like `IMG_2231` give no title, so the caption's first sentence is used instead (or "A family photo").
- **No year in the name?** It falls back to the photo's camera date, but only if that date is older than the year the file was added to Drive. Scanners stamp the scan date, and we don't want every 1950s scan labeled 2026.
- **Caption = the file's Drive description.** `#keepsake` / `#letter` in it sets the kind (and is removed). A line `Place: Joliet` (or `Where: …`) sets the place. A folder with "keepsake" in its name makes its photos keepsakes, and "letters" makes them letters.
- **Image URLs:** `src`/`thumb` = `https://lh3.googleusercontent.com/d/<id>=w1600` / `=w480`. The fallbacks use `https://drive.google.com/thumbnail?id=<id>&sz=w1600|w480`. Downloads use `https://drive.google.com/uc?export=download&id=<id>` with the original file name.
- **Errors** are thrown with friendly messages and an `err.code`: `no-key`, `no-folder`, `not-folder`, `not-shared` (404), `key` (invalid key), `referrer` (key not allowed on this address), `api-disabled`, `quota`, `forbidden`, `network`, `empty`. If Drive is unreachable, `library.js` falls back to the last good copy saved on the device.

Run the tests: `node memories/tools/test-drive-parse.mjs`

## Drive setup, step by step

1. **Make the folder.** In your Google Drive, create one folder for the album (for example "Family album"). Subfolders inside it are the chapters.
2. **Share it.** Right-click the folder, choose **Share**, and under *General access* pick **Anyone with the link** with the **Viewer** role. Copy the link. The folder ID is the long part after `/folders/`.
3. **Open the Google Cloud console** (console.cloud.google.com) with any Google account and create a project (for example "family-album").
4. **Enable the Drive API:** APIs & Services → Library → "Google Drive API" → **Enable**.
5. **Create an API key:** APIs & Services → Credentials → **Create credentials → API key**.
6. **Restrict the key** (Edit API key):
   - *Application restrictions:* **Websites** (HTTP referrers), and add
     `https://custom.polecat.live/*`. Use a separate development key with localhost referrers if local testing is needed.
   - *API restrictions:* **Restrict key** → only **Google Drive API**.
   - Save. Restrictions can take a few minutes to take effect.
7. **Enter it:** sign in to `/memories/admin/`, choose the album, and pick Google Drive photos on its **Settings** tab. Paste the folder link, then enter the key under **Connection details**. **Check the folder** can show its chapters and photo counts.
8. **Save.** Everyone gets these settings the next time they open the album. No file editing or publishing is needed.

A referrer-restricted, Drive-only key is designed to be public in browser code. It can only read files that are already shared publicly.

## Who can open the album

Sign-in and per-album lists replaced invite links on 2026-11-28. See
[FIREBASE.md](FIREBASE.md) for how access works and the data layout. In short: each
album has its own link (`?a=<link name>`) and its own list of emails; keepers add
people on the **People** tab, anyone else with the link can ask, and the album's
keepers let them in. The Firestore security rules enforce it.

### Be honest about what this is

Sign-in protects the album's data (settings, tags, the people list) and keeps the
album itself closed to anyone not on the list. The photos are still files in a Drive
folder that anyone with the folder link can view, and their image URLs work without
signing in. A real wall around the images means moving them off a public Drive folder.

## Adding a skin

1. Add a block to `css/skins.css` for both schemes:
   `html[data-skin="<id>"][data-scheme="light"] { … }` and `…[data-scheme="dark"] { … }`, defining the tokens listed in that file's header (`--bg --bg-2 --surface --surface-2 --text --muted --line --accent --accent-ink --focus --radius --radius-lg --shadow --font-display --font-body …`).
2. Add an entry to `js/skins.js` so it shows up in the album's style picker.
3. The sign-in page and admin page need no changes. They read only these tokens, with warm fallbacks.

Check contrast in both light and dark, and at 390x780.

## Local preview

```sh
cd site && python3 -m http.server 8765
# album:  http://localhost:8765/memories/
# admin:  http://localhost:8765/memories/admin/
```

The Drive API key must allow `localhost/*` for Drive mode to work locally.

On localhost the album uses the dev environment (`envs/dev`). To look around with no
Firebase at all, add `?demo=owner` (or `admin`, `viewer`, `guest`, `signin`; `?demo=off`
ends it): two in-memory albums with the sample photos, kept in that browser tab.

End-to-end tests (need Playwright, and the server above running from `site/`):

```sh
CHROMIUM_PATH=/path/to/chromium node memories/tools/test-access-e2e.mjs
```

It drives the demo: sign in, ask to see an album, the owner letting them in and
declining, adding and removing someone, making, renaming, archiving, restoring and
deleting an album, its settings, adding an admin, an admin seeing only their albums,
picking between albums, and signing out, at 390x780 and 1280x800 with zero page errors.

## Known caveats

- **lh3 / thumbnail URLs are not a documented Google API.** `lh3.googleusercontent.com/d/<id>` and `drive.google.com/thumbnail` work for publicly shared files today, but Google can rate-limit them (HTTP 429) or change them. That's why every photo carries a fallback. If both fail for a big album, the robust option is a one-time export of resized copies into `photos/` plus a manifest.
- **Downloads** go to `drive.google.com/uc?export=download`, which sends the original file as an attachment. The `download` attribute is ignored across origins, so the file name comes from Drive (it's the original name anyway). Very large files (>100 MB) get Google's virus-scan page, which isn't an issue for photos.
- **HEIC** files from iPhones are listed (they're `image/*`). The thumbnail URLs return a JPEG rendering, but the download is still HEIC, which older Windows PCs can't open. Scanning to JPG avoids this.
- The Drive source has been tested against mocked API responses and error bodies. A live test folder still needs the family's restricted Drive API key and folder link; that setup has not yet been verified.

## Search tags, AI drafts, and local face groups

The album now searches explicit `tags` and `people` as well as titles, captions,
places, years, and chapter names. Google's Photos face groups and object labels
are not imported.

### Manual labels in Drive

Add these lines to a photo's Description box:

```text
June with the pony at the county fair.
Place: Joliet
Tags: horse, county fair, Ferris wheel
People: June Hale; Walter Hale
```

`Tags:` and `People:` accept comma- or semicolon-separated lists, including
repeated lines. These lines become searchable metadata rather than appearing
in the caption. Names found in the title/caption still work too.

### Review before saving

Sign in to `/memories/admin/` and open **Tag photos**. Edit a photo's labels and
caption, import AI drafts, or use local face grouping. Suggestions remain drafts
until approved. Press **Save approved tags** to make approved additions searchable
for everyone (Firestore `album/approved`). Drafts stay in the review tool, saved to
your account (`drafts/<uid>`) so they follow you between devices. Downloading an
approved backup is optional. The save checks whether another admin saved since you
opened the page and asks you to resolve conflicting edits.

Saved approvals replace the default sidecar's additions. Only approved text is
stored; no images or face vectors are included. Tools that need source data only
pass `approvedMetadata: null`.

The public metadata format is:

```json
{
  "version": 1,
  "photos": {
    "stable-photo-id": {
      "tags": ["horse", "county fair"],
      "people": ["June Hale"],
      "caption": "June with the pony at the county fair."
    }
  }
}
```

Use the exact album photo ID (the Drive file ID in Drive mode), not its title.
Tags and people are added to source metadata. An explicit `caption` replaces the
source caption; omit it to keep future edits in Drive visible. An empty caption
is an intentional replacement. Drafts, API keys, and face vectors must never be
added to this public file. The loader accepts only the text fields above.
`CONFIG.metadataUrl` selects the sidecar; `false` or `null` disables it.

### AI captions and object tags

AI tagging runs as a local command with Claude. Only the selected images are
sent to Anthropic when the command is run with a configured API key. The public
website never receives that key. The command drafts object/scene tags and a
caption, not people's identities. Review uncertain details, especially on faded
scans; no model can guarantee correct recognition.

See [the AI tagging guide](AI-TAGGING.md) for inputs, key setup, resumable runs,
and importing drafts. Keep the key and draft output outside `site/`; neither is
needed by relatives. Live API testing is deferred until a key is connected.

### Local face grouping

The admin tool uses locally selected image files and vendored models. Match
files to their album photos, scan, review the suggested groups, and supply the
names yourself. Correct individual mismatches before accepting suggestions.
Selected image bytes and face embeddings are processed locally in the browser;
the AI caption command is a separate, explicitly run operation. The saved
metadata contains only confirmed names associated with photo IDs.

Face grouping is approximate, particularly for old, blurred, or profile photos.
Use a desktop for large batches and keep the originals. There is no automatic
identification and no demographic or emotion analysis.

## Validation and remaining setup

Run the offline regression checks from the repository root:

```sh
node memories/tools/test-drive-parse.mjs
node memories/tools/test-metadata.mjs
node memories/tools/test-faces.mjs
node memories/tools/test-tagging-state.mjs
node --test memories/tools/test-ai-tagging.mjs
node --test memories/tools/test-settings.mjs
node --test memories/tools/test-approved-metadata.mjs
node --test memories/tools/test-access.mjs
```

The security rules, and the site's own Firestore writes against them, run in the
Firestore emulator (see the header of `memories/tools/test-rules.mjs`).

These also run in the scoped Family album tests GitHub Actions workflow. For
browser checks, start the local server above and use Playwright with Chromium:

```sh
CHROMIUM_PATH=/path/to/chromium node memories/tools/test-tagging-e2e.mjs
CHROMIUM_PATH=/path/to/chromium node memories/tools/test-faces-e2e.mjs
CHROMIUM_PATH=/path/to/chromium node memories/tools/test-access-e2e.mjs
```

The browser suites run on the local demo (`?demo=`), so they never touch a real
Firebase project.
The face suite defaults to a sample illustration with no detectable face; set
`FACE_TEST_IMAGE=/path/to/portrait.jpg` to exercise detection and name approval
with a real photographic fixture. Neither face test uploads the selected image.

The existing Drive connection is preserved as the default. Family details and
future Drive changes are saved for everyone from the admin form. Claude live calls
remain optional and unconnected until the maintainer supplies a local key.
