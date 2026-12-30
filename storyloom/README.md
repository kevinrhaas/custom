# Storyloom

[Open Storyloom online](https://custom.polecat.live/storyloom/). Choose **Sign in to sync** or the account icon, then **Continue with Google**. When the status reads **Synced**, open the same URL and use the same Google account on another device. If the app is already open there, use **Refresh cloud library** in the account menu.

To run locally on this Mac, open [localhost](http://localhost:5184/) or double-click **Open Storyloom.command**. The launcher runs a localhost server for this login session. It uses the production site in [site/storyloom](../site/storyloom/). To stop it, run `launchctl remove live.polecat.storyloom`.

## Try it

- **Play** starts a read-through of *The Last Signal*. Follow the recording or search the wreck. Each choice counts only the time on that path.
- Click the **2 choices** badge on *First Contact*. Pick an outcome, adjust ripple strength, then choose **Create version**. This creates a separate story with the chosen outgoing path, preserves shared descendants, and adds editable consequences. **Versions** reopens the original or saves a new named draft.
- **Templates** offers 36 starting points from literature, film, theater and TV. Select up to four. Pick **Star Wars** and **Driving Miss Daisy** with default three-act settings to try a hand-authored crossover. Try either cast option. Other combinations use a local rule system to bring each cast’s goals, objects and reversals together.
- **New story** accepts a premise, theme, goal, object, setting and names. Review automatic name suggestions, which use capitalization and can mistake a place for a person. Add cast members ten at a time. Pick character depth, plot intensity and a writing style. Multiple chapters repeat the selected structure with variations. The offline engine supplies a starting outline or short draft passages. It does not generate a finished full-length manuscript.
- **My stories** opens the home library. Duplicate, import or reopen work there. Edits in dialogs take effect when saved. The Script tab saves as you type. Keep JSON exports as backups.

## Working on the canvas

Drag the background to pan. Zoom with the wheel or pinch. Drag scene cards to position them and drag from a colored port to make a link. Click a line to choose its arc or describe the consequence. Click the arc name to highlight it, the eye to hide it or the Story arcs heading to edit arcs. Search with ⌘K or Ctrl+K. Focus a character, location, goal, section or prop to highlight related scenes.

Shift-click or use box selection to move a group. Delete opens the selection actions. **F** fits the selection or the whole canvas. **Organize** resets the layout. Use the minimap or the chapter selector for long stories. At very low zoom, choose a colored tile to jump into its section. **3D** lets you orbit the story. Edit individual depths in the scene editor. Canvas positions and the Outline reading order are independent. Outline arrows reorder scenes and arrange the cards. Edit connections separately to control playback.

The clock compares the scene plan and the written estimate with your target. Screen and audio drafts use roughly 140 words per minute. Set action, pauses and exploration manually. For a two-day game set 48 hours, including gameplay. Books use words. Whole-story totals count every branch. Play mode totals only the route taken.

## Files and storage

- Storyloom JSON restores the complete editable project including positions and links. Reimport creates a new copy. Fountain and plain text exchange linear scripts and drafts. Their importers recognize common headings and uppercase speaker cues. They do not preserve branching or every Fountain extension.
- Guest data stays in IndexedDB for the browser and origin. On the device and address where the guest story was written, open that draft, sign in and select **Copy last guest draft to my account**. The local launcher and the online site share the signed-in library.
- The browser keeps a local copy of each signed-in draft. **Device only** means you should reconnect and wait or use **Refresh cloud library**. **Conflict · reload** means another device saved first. Reload to keep both copies and look in **My stories** for a recovered draft. Save open dialogs before refreshing. Local copies are accessible to people with access to the browser profile.
- The site uses the existing Custom domain Firebase Auth configuration and same-origin helpers for Google sign-in. Stories are stored under `users/{uid}/stories` in the separate named Firestore database `storyloom` in `favorable-beach-192305`. Each saved draft is gzip compressed and split into up to ten 800,000-byte chunks with a transaction that checks the previous revision. Larger files should be exported as JSON. Deletion leaves an empty marker to keep other devices from restoring a deleted story.
- The database has its own [access rules](firebase/firestore.rules). Use only the named database when deploying rules from the firebase directory. The default database belongs to another application. Publishing the website deploys only the static assets.
- **Settings** defaults to Offline. In the Mac launcher, the optional OpenAI and Anthropic writers use a key held in tab memory. **Draft a scene** sends the key and story context through the local proxy only on request. The context includes the selected scene, linked elements, premise, theme, format, length and direction. Review before appending or replacing. Provider billing and data handling apply. No keys are exported with the story.

## Development

Use Node 24+ and npm in this directory. Run `npm ci`, then `npm run dev` with the launcher stopped. Run `npm run build` to refresh the static site. `npm start` runs the production server on localhost. Restart the server after rebuilding to pick up new asset filenames.

Run `npm test` for model, import, branching and isolated API tests. With the server running, `npm run browser` runs Chrome flows in disposable profiles, including the 400-scene case. These use no live model credits or Google login. [Artwork and prompts](ART.md) document the local assets.
