# Storyloom

[Open Storyloom online](https://custom.polecat.live/storyloom/). Choose **Sign in to sync** or the account icon, then **Continue with Google**. When the status reads **Synced**, open the same URL and use the same Google account on another device. If the app is already open there, use **Refresh cloud library** in the account menu.

To run locally on this Mac, open [localhost](http://localhost:5184/) or double-click **Open Storyloom.command**. The launcher runs a localhost server for this login session. It uses the production site in [site/storyloom](../site/storyloom/). To stop it, run `launchctl remove live.polecat.storyloom`.

## Try it

- **Play** starts a read-through of *The Last Signal*. Follow the recording or search the wreck. Each choice counts only the time on that path.
- Click the **2 choices** badge on *First Contact*. Pick an outcome, adjust ripple strength, then choose **Create version**. This creates a separate story with the chosen outgoing path, preserves shared descendants, and adds editable consequences. **Versions** reopens the original or saves a new named draft.
- **Templates** offers 40 starting points from literature, film, theater, TV and games. Select up to four. Pick **Star Wars** and **Driving Miss Daisy** with default three-act settings to try a hand-authored crossover. Try either cast option. Other combinations use a local rule system to bring each cast’s goals, objects and reversals together.
- **New story** accepts a premise, theme, goal, object, setting and names. Review automatic name suggestions, which use capitalization and can mistake a place for a person. Add cast members ten at a time. Pick character depth, plot intensity and a writing style. Multiple chapters repeat the selected structure with variations. The offline engine supplies a starting outline or short draft passages. It does not generate a finished full-length manuscript.
- **My stories** opens the home library. Duplicate, import or reopen work there. Edits in dialogs take effect when saved. The Script tab saves as you type. Keep JSON exports as backups.

## From blank scenes to a draft

Choose **New story → Blank canvas → Plan blank scenes**. Add up to 500 scenes per batch. Enter cast names separated by commas, optionally paste scene titles one per line, and toggle automatic connections. To add another batch use the layers button beside **Add scene**. Existing positions stay in place. Open a card to edit its beat, synopsis, elements and decisions. Use **Edit group** to attach characters to several cards.

Select **Generate** to preview every empty scene, selected cards, or one route. Pick an outcome at each fork. A route stops on revisiting a card. The all-scenes pass works from incoming links and breaks cycles in outline order. Merged paths provide alternative contexts. Offline exercises use fixed language and scene details. The hosted writer uses up to ten calls per batch, one per empty scene. You can stop the batch, review partial results, edit each preview and then fill the empty cards or save a separate version. Closing the preview discards unsaved text. For a single scene, including rewriting existing text, use **Co-writer** from the card editor.

## Scene icons

Use **Icons** on the canvas or inside Play. Preview a scene in Duotone, Blueprint, Poster, Stickers or Arcade. Choose **Apply to story** to save the style in the project. The automatic symbol uses the title, decisions, beat, synopsis, linked items and a short excerpt of the draft. Matching is local and uses English keywords. An empty scene gets a clapperboard.

Open **Scene editor → Image** to pin an individual symbol or restore automatic matching. Pinned subjects follow the chosen library. The **Original artwork** section lets you opt an individual card back into an illustration. Zoomed-out tiles always use symbols.

The [build script](scripts/sprite.mjs) puts all 415 selected SVGs in the page so they need no extra requests. [Credits and license notices](public/scene-icon-licenses.txt) cover Phosphor, Lucide, Material Design Icons, Fluent Emoji Flat and Pixelarticons.

## Reading the library

Select **Templates → Full texts**, choose one title and use **Open full text**. Storyloom verifies the edition and makes an editable copy. Use **Read** to page through it, **Show on canvas** to find that passage, or **Export → Plain text** to get the joined text. The **Samples** filter contains outline-based starters. Remixing one or more templates uses the short plot and cast summaries. [Edition notes](editions/README.md) list sources, scope and limitations.

## Working on the canvas

Drag the background to pan. Zoom with the wheel or pinch. Drag scene cards to position them and drag from a colored port to make a link. Click a line to choose its arc or describe the consequence. Click the arc name to highlight it, the eye to hide it or the Story arcs heading to edit arcs. Search with ⌘K or Ctrl+K. Focus a character, location, goal, section or prop to highlight related scenes.

Shift-click or use box selection to move a group. Delete opens the selection actions. **F** fits the selection or the whole canvas. **Organize** resets the layout. Use the minimap or the chapter selector for long stories. At very low zoom, choose a colored tile to jump into its section. **3D** lets you orbit the story. Edit individual depths in the scene editor. Canvas positions and the Outline reading order are independent. Outline arrows reorder scenes and arrange the cards. Edit connections separately to control playback.

The clock compares the scene plan and the written estimate with your target. Screen and audio drafts use roughly 140 words per minute. Set action, pauses and exploration manually. For a two-day game set 48 hours, including gameplay. Books use words. Whole-story totals count every branch. Play mode totals only the route taken.

## Character flow

Open **Flow** to see the main route across the top and alternate paths below it. The main route starts at the first scene and follows the first outgoing link at each fork. Stories without links follow the outline. Choose an outcome under **Route preview** or select a side scene and click **Follow this branch**. **Main route** isolates the preview. **Reset route** restores the default. Previews leave saved decisions and canvas positions alone.

Choose one character to trace their appearances or use **Pairs** to rank characters by how often they share a scene. Counts use scene assignments and include silent roles. Colors connect consecutive appearances. When following a character, dotted lines bridge scenes where they are offstage. The overview shows up to six names per card. Select any cast member to bring their path into view. On phones, open **Cast** to find these controls.

Use the detail arrows to step through matching scenes. **Dialogue** shows adjacent turns with recognized uppercase screenplay cues. When both selected characters have a matching exchange, use the counter to read the next one. Drag the background to pan, use **Compact** or **Fit** for an overview, and click the strip below the graph to jump to a scene.

## Files and storage

- Storyloom JSON restores the complete editable project including positions and links. Reimport creates a new copy. Fountain and plain text exchange linear scripts and drafts. Their importers recognize common headings and uppercase speaker cues. They do not preserve branching or every Fountain extension.
- Guest data stays in IndexedDB for the browser and origin. On the device and address where the guest story was written, open that draft, sign in and select **Copy last guest draft to my account**. The local launcher and the online site share the signed-in library.
- The browser keeps a local copy of each signed-in draft. **Device only** means you should reconnect and wait or use **Refresh cloud library**. **Conflict · reload** means another device saved first. Reload to keep both copies and look in **My stories** for a recovered draft. Save open dialogs before refreshing. Local copies are accessible to people with access to the browser profile.
- The site uses the existing Custom domain Firebase Auth configuration and same-origin helpers for Google sign-in. Stories are stored under `users/{uid}/stories` in the separate named Firestore database `storyloom` in `favorable-beach-192305`. Each saved draft is gzip compressed and split into up to ten 800,000-byte chunks with a transaction that checks the previous revision. Larger files should be exported as JSON. Deletion leaves an empty marker to keep other devices from restoring a deleted story.
- The database has its own [access rules](firebase/firestore.rules). Use only the named database when deploying rules from the firebase directory. The default database belongs to another application. Publishing the website deploys only the static assets.
- **Settings** defaults to Offline on each load. On the hosted site, select OpenAI or Anthropic and optionally change the model ID. The [hosted writer](writer/README.md) checks the Google account before accessing provider credentials. In the Mac launcher, the optional OpenAI and Anthropic writers use a key held in tab memory. **Draft a scene** sends the key and story context through the local proxy only on request. The context includes scene text, linked elements, premise, theme, format, length, direction, nearby titles, decisions and the end of preceding scenes. Review before appending or replacing. Provider billing and data handling apply. No keys are exported with the story.

## Development

Use Node 24+ and npm in this directory. Run `npm ci`, then `npm run dev` with the launcher stopped. Run `npm run build` to refresh the static site. `npm start` runs the production server on localhost. Restart the server after rebuilding to pick up new asset filenames.

Run `npm test` for model, import, branching and isolated API tests. With the server running, `npm run browser` runs Chrome flows in disposable profiles, including the 400-scene case. These use no live model credits or Google login. [Artwork and prompts](ART.md) document the local assets.
