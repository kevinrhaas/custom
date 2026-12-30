# FM1 sync

The web app uses the site's Google sign-in provider and a named Firestore database, `fm1-studio`. The account UID scopes every collection. The production site needs its existing Firebase Auth helper files at /__/auth/. Build the checked-in SDK bundle with `npm ci && npm run build` in this directory. Deploy the rules for this database only with `firebase deploy --only firestore:fm1-studio --project favorable-beach-192305`.

Each saved version has an immutable document. Replacing a song atomically deletes the previous version and adds a new one. Concurrent saves from a shared base produce separate versions. Cloud listeners use Firestore's persistent cache. An explicit import moves signed-out device items only after acknowledgement. Guest storage, active drafts and cloud accounts are separate.

Score projects use the sproject- document prefix within the existing owner-only collection. Each project includes its sections, cue references, timings and attached scene mixes. Song references use a stable songId or a legacy save timestamp. Standalone mix presets remain local.

Each phone gets a revocable upload capability. Only the account holder can create or list these grants. The Swift app sends the capability inside an HTTPS commit and stores it in the device-only Keychain. The database permits a new phone score or an identical retry. QR images and commit payloads are private. Never log them. The web client validates the incoming notes before converting a phone take to an editable score.

For isolated tests start the Firebase Auth and Firestore emulators with `firebase emulators:start --only auth,firestore --project demo-fm1`. Serve site/fm1 on 127.0.0.1 port 8460. That exact origin uses emulators. Other origins use the production project. Run `node fm1/test.mjs` from the repository root for note import and scheduler tests.
