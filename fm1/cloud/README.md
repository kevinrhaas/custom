# FM1 sync

The web app uses the site's Google sign-in provider and a named Firestore database, `fm1-studio`. The account UID scopes every collection. The production site needs its existing Firebase Auth helper files at /__/auth/. Build the checked-in SDK bundle with `npm ci && npm run build` in this directory. Deploy the rules for this database only with `firebase deploy --only firestore:fm1-studio --project favorable-beach-192305`.

Each saved version has an immutable document. Replacing a song atomically deletes the previous version and adds a new one. Concurrent saves from a shared base produce separate versions. Cloud listeners use Firestore's persistent cache. An explicit import moves signed-out device items only after acknowledgement. Guest storage, active drafts and cloud accounts are separate.

Score projects use the sproject- document prefix within the existing owner-only collection. Each project includes its sections, cue references, timings and attached scene mixes. Song references use a stable songId or a legacy save timestamp. Standalone mix presets remain local.

Each phone gets a revocable upload capability. Only the account holder can create or list these grants. The Swift app sends the capability inside an HTTPS commit and stores it in the device-only Keychain. The database permits a new phone score or an identical retry. QR images and commit payloads are private. Never log them. The web client validates the incoming notes before converting a phone take to an editable score.

For isolated tests start the Firebase Auth and Firestore emulators with `firebase emulators:start --only auth,firestore --project demo-fm1`. Serve site/fm1 on 127.0.0.1 port 8460. That exact origin uses emulators. Other origins use the production project. Run `node fm1/test.mjs` from the repository root for note import and scheduler tests.

## Publishing to Chicago 4D

The public player reads only the named database document `soundtracks/chicago`. Its single `body` field contains a versioned JSON string. The initial value `{"v":1,"revision":"original","maps":{},"songs":{}}` delegates all maps to the built-in score. The previous release is stored in `soundtracks/previous`.

Grant a verified publisher by creating `publishers/{uid}` with administrator access. The grant depends on document existence. Delete it to revoke publishing. Clients cannot grant themselves access. Only publishers can read the previous version or update either release slot. The editor uses a Firestore REST commit to atomically replace the public document and save its predecessor. The current document update time prevents a stale review from overwriting a newer score. No access to a publisher's ordinary account data is needed for playback.

Use the emulators to test release, withdrawal, rollback, stale reviews and denied writes. Avoid real library material. The live and preview compatibility indicators check for the deployed walk mixer import. They indicate support, not a particular visitor's audio state. The studio and Chicago 4D repositories share the same studio-score.js module. Keep the files identical when changing the release format. The Chicago development gate and owner release process apply to changes to the player.
