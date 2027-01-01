# Storyloom

[Open Storyloom online](https://custom.polecat.live/storyloom/). Choose **Sign in to sync** or the account icon, then **Continue with Google**. When the status reads **Synced**, open the same URL and use the same Google account on another device. If the app is already open there, use **Refresh cloud library** in the account menu.

To run locally on this Mac, open [localhost](http://localhost:5184/) or double-click **Open Storyloom.command**. The launcher runs a localhost server for this login session. It uses the production site in [site/storyloom](../site/storyloom/). To stop it, run `launchctl remove live.polecat.storyloom`.

## Find your way

- **Flow** puts scene cards, story arcs, character lines and branching choices on one map. Use **Story tools** at the top left to reach templates, drafts and settings. Open **Journey** to follow one character through the story. **My stories → Try the Journey sample** gives you a fresh copy of *The Last Signal* with goals, changes and ratings for each character.
- In Flow, drag the background to pan. Middle-drag or hold Space and drag over a card. Scroll or pinch to zoom at the pointer, Shift-scroll to pan horizontally, **+** and **−** to zoom and **F** to fit. Jump directly to scenes with the navigator.
- **New story → Suggest** beside any setup field uses only that setup and the direction you supply. Sign in with the configured owner account first on the hosted site. Choose Anthropic or OpenAI, check the estimate, then generate, edit and accept or discard the suggestion. No other fields are sent from your library. Format changes also set a default length, and an empty cast can be populated from the premise. **All controls** reveals the rest of the fields.
- **My stories** lets you start from an idea, build from blank scenes or return to a draft. **New story → All controls** reveals advanced options.
- Press **?** outside a text field for **Story desk**. See section progress, filter for unwritten scenes, decisions, missing cast or disconnected scenes, and jump directly into Flow. The navigator excludes alternate outlines.
- **⌘K** on Mac, **Ctrl+K** or **/** opens search. Type a command, part of a line or a scene number such as **#12**. Use the arrows and Enter.
- **Writing room** keeps one scene in view. Switch scenes with **Alt+↑** and **Alt+↓**. Text autosaves and the current scene is remembered on this device. **Versions → Compare drafts** shows changes to scenes in related drafts. It excludes timing, canvas repositioning and reordering within a section.

## Try it

- **Play** starts a read-through of *The Last Signal*. Follow the recording or search the wreck. Each choice counts only the time on that path.
- Select *First Contact* in Flow and click **Reflow a choice**. Pick an outcome, adjust ripple strength, then choose **Create version**. This creates a separate story with the chosen outgoing path, preserves shared descendants, and adds editable consequences. **Versions** reopens the original or saves a new named draft.
- **Templates** offers 43 starting points from literature, film, theater, TV and games. Select up to four. Pick **Star Wars** and **Driving Miss Daisy** with default three-act settings to try a hand-authored crossover. Try either cast option. Other combinations use a local rule system to bring each cast’s goals, objects and reversals together.
- [**Burnt Records**](https://custom.polecat.live/storyloom/#burnt-records) opens the **Chicago 4D** shelf with three original alternate-history games. Select a game and choose **Play now** to follow a route or **Open in Flow** to see all its branches. Both save a new editable copy in **My stories**. At an ending, use **Replay last decision** to try a different choice or **Download this route** to save just the scenes you visited as a Fountain screenplay. Select more titles in **Templates** to combine their outlines in the story mixer.
- **New story** accepts a premise, theme, goal, object, setting and names. Review automatic name suggestions, which use capitalization and can mistake a place for a person. Add cast members ten at a time. Pick character depth, plot intensity and a writing style. Multiple chapters repeat the selected structure with variations. The offline engine supplies a starting outline or short draft passages. It does not generate a finished full-length manuscript.
- **My stories** opens the home library. Duplicate, import or reopen work there. Edits in dialogs take effect when saved. The Script tab saves as you type. Keep JSON exports as backups.

## Burnt Records for Chicago 4D

### The Fourth Bell

[Enter the fair](https://custom.polecat.live/storyloom/#fourth-bell) as Jo Bell, a night operator in 1893. The phone rings twice. A voice Jo buried eleven years ago asks her to find Nell. Ask the apprentice printer by the Grand Basin whether she heard it too.

- **Enter the fair** starts a 3D walk with Chicago 4D’s public renderer. Click the world to look around. Use WASD to walk and Esc to release the pointer. Within 48 metres of a story landmark the conversation appears in the story panel. The people in the street have their own Chicago 4D interactions. **Close walk** returns to the story map. **Map only** has all the same encounters and works without WebGL or the Chicago server.
- **Guided trek** suggests the next stop on the seven maps. Switch to **Free roam**, jump to a different year, or choose another stop at any time. Sam, Clara and Silas each have seven leads. Choices in one thread can uncover evidence in another, in either order. Revisit decisions from the casebook. Complete one thread for a hearing or all three for the combined ending.
- **Casebook** replays five illustrated, captioned memories. Each reveals a personal question Jo can take to someone in the city. Ask it to save the reply alongside the memory. The voice and telephone rings are original Sound performances shipped with the app. Narration is optional. The recordings and captions stay fixed when you edit the script. Playing uses no model or API key.
- Each playthrough is an editable Storyloom draft. Sign in before starting to sync through your existing library. Progress includes the last chosen stop, conversations, memories and decisions. **Open in Flow** shows the 50 scripted scenes. **Explore** returns to the campaign. The encounters and their rules use the original scene IDs, so keep a copy before removing scenes or changing links.
- **Save discovered scenes** creates a Fountain reading copy in discovery order. **Download Chicago 4D routes** creates a ZIP with a route file per visited map, including prompts and summaries. The external route link includes only numbered public stops on the latest map. Chicago 4D handles its own navigation separately. The casebook stays in Storyloom.

### Standalone scripts

Each campaign is a complete branching script in Storyloom. Follow the objectives as a tabletop read-through. The timed movement, costumes and machines are directions for the game production. No model key is required. The timeline highlights the current map in gold. Select a green stop to rewind to the last scene you played there. Rewinding discards later choices from this playthrough while keeping the underlying draft intact.

| Campaign | Lead and time machine | Routes | Endings |
| --- | --- | ---: | ---: |
| A Fine Night for Business | Sam Pike sights along a steam surveyor’s transit to investigate a backdated deed. | 64 | 3 |
| The Fourth Abstract | Silas Venn listens for the false note in a dead witness’s testimony through a séance engine. | 48 | 3 |
| The Widow’s Cut | Clara Pike and Lettie Vane use a pleating press to step into costumes from other years. | 96 | 3 |

Every route visits 1812, 1835, 1871, both maps of 1893, 1904 and 1933. In a JSON export each location’s `gameMap` holds the Chicago 4D map ID. The downtown and fairgrounds IDs are `1893_downtown` and `1893`. The 1872 Act appears as evidence. Use JSON for editable branches and Fountain for a single reading order. The local scripts live in [src/burnt](src/burnt) and the [route tests](tests/games.test.ts) walk the entire graph after a JSON round trip.

The [surviving abstract books and the 1872 Act](https://www.encyclopedia.chicagohistory.org/pages/272.html) and [blue and black revenue stamps](https://postalmuseum.si.edu/object/npm_1998.2013.3273.2) are historical anchors. The arson, forged claims, eugenics racket and meetings with H. H. Holmes are invented. See [WTTW’s account of Holmes](https://www.wttw.com/chicago-stories/worlds-fair/dark-side-of-the-white-city) for background.

## Combine decisions in Flow

Choose **Multi-reflow** in Flow or **Add choice to multi-reflow** in a What if comparison. Search for a character, a choice or a scene number. Add choices in any order. Adjust each percentage or remove a choice to recompute the preview. A second route at the same fork replaces the first. Distinct editorial decisions by different characters can share a scene.

The source map and minimap show the combined result. Use the colored menus to jump to changes. **Later choices** lists affected decision scenes. **Check fit** flags possible contradictions, including overlapping endings. Select a card to compare its source, see what changed and edit the proposal or keep the original. **Off route** marks unreachable scenes. They drop out of the new version. Their decisions stay inactive in the plan until the path returns. Merged paths and other story entries remain available.

The plan saves with its source project and JSON. **Save combined draft** writes a separate editable version. **Resume plan** returns to the latest plan on the source while it remains in your library. This offline preview uses short outlines, graph reachability and editorial clues. Review any unresolved warnings before saving. It cannot infer every contradiction. The optional writer and manual edits in a single What if preview are separate.

### Resolve continuity with an optional writer

In **Flow → Multi-reflow**, add choices and open **Resolve continuity**. Choose **Conflicts** for flagged scenes, **Affected scenes** for the whole unresolved set, or **Current scene**. Adjust the checkboxes to send up to ten scenes in one run. The local estimate shows input, output and total tokens before you run. It uses prompt byte length and expected scene length, allowing for earlier results in the batch. Actual tokens and charges vary. The usage meter shows reported counts. No model request runs when you preview the estimate.

Choose **Anthropic** or **OpenAI**, check the model and optionally give writing direction. On the hosted site sign in with the configured owner account. **Run** sends one writing request per selected scene in story order, then checks the resulting prose separately with the same provider. Each includes the active choices, their intended consequences, scene text, cast, setting and excerpts from connected scenes and earlier revisions. Off-route choices and scenes are excluded. **Stop writing** stops the queue. A request already sent may still be billed.

The writer carries the full text of revised decision scenes and timing excerpts across the batch. A local check compares unambiguous changes to English month and day references against affected scenes, including some preceding-day references. The independent provider check looks for reversed roles, duplicate handoffs, obsolete dates and inconsistent elapsed time. It requires one verdict per requested scene. A failed or incomplete check blocks approval of that batch. Editing or deselecting a suggestion requires **Recheck**. Successful groups are reused if a later request fails while the panel remains open.

Enable **Check all affected scenes** to review groups, including locked scenes. **Focused** keeps key scenes, revisions and neighbors in full and selects relevant excerpts and timing evidence from more distant scenes. It can miss details. Choose **Full text** to include the entire text of every affected scene. **Check without rewriting** lets you inspect findings first. This can be much more expensive for a novel. The panel estimates validation tokens separately and includes them in the run total. **Select flagged scenes** queues up to ten eligible scenes with the reviewer’s feedback and returns to batch validation. Locked scenes remain protected. A clean check is a model judgment. Separate groups can miss indirect effects, and an unrelated date or a deliberately misleading character can trigger a false alarm.

Expand a result to compare the original and proposed text. Edit suggestions or deselect them. A writer can keep compatible text or flag choices that need your decision. Later suggestions may depend on earlier ones. **Apply to plan** saves your selections as reviewed changes. Closing before applying discards the suggestions. Use **Automatic** on a reviewed card to unlock it for another pass. Open the writer again for the next batch.

After applying suggestions, **Save only reviewed changes** is on by default. **Save combined draft** then preserves source text in other scenes on the resulting route. Turn the checkbox off to include automatic outlines. Off-route scenes remain excluded in either case. The source stays available through **Resume plan**.

### Writing costs

Anthropic and OpenAI previews estimate USD using the selected model. After a request the meter prices provider-reported input, cache usage and output. Continuity receipts include writing and validation. Check **Settings** for the rates in USD per million tokens, or set a local override for an unlisted model or a custom agreement. These figures are calculated from usage, before any credits, taxes or discounts. Use the provider billing dashboard for the final charge. The offline writer makes no model calls.

## Combine stories

Open **My stories → Combine stories** or pick templates and choose **Open story mixer**. Mix two to four projects, versions or templates. Inspect each contribution, edit its ingredients and adjust its share of scenes. Saved stories contribute selected story elements and plot cues. Templates contribute their library summaries. Choose the plot pattern, ending, tone, structure, cast, writing style, format and pacing. **Preview mix** shows a short offline draft. **Create combined story** opens an independent copy in Flow. The target sets a pacing budget. **Branching quest** adds separate routes that converge again. Other structures include choices with different consequences on the same route.

## Reflow a story

In **Flow**, click **What if** or select an alternate at a fork in a full edition. In a custom story, select **Reflow a choice** on a scene with decisions. The map highlights proposed changes in teal. Long stories group markers. Use **All downstream** to inspect each reachable scene, compare it to the original, edit it, or override a keep or revise choice. Higher ripple strength broadens the match. The original remains available under **Versions**.

Offline review uses the authored milestones, cast links, nearby scenes, objects, goals and shared words. Treat its short outlines as suggestions. It can miss indirect effects and flag unrelated scenes. To request a model review, choose a provider and click **Check continuity**. The writer receives groups of up to 24 downstream scene excerpts, the decision and story context, then proposes revised outlines. **Write this scene** and **Write next** request finished text from the original scene and nearby context. A batch runs up to ten paid requests. Check the results and save the alternate before closing or switching choices.

**Settings** shows token usage by model for this tab, including the last reported provider rate window when available. Set an optional personal token budget for a remaining count. This reminder does not enforce an account spending limit. Unreported or interrupted calls may still be billed. Each device tracks its own usage.

Flow cards show a setting and short synopsis or passage excerpt. Change **Scene setting** on the first tab of the editor, choose **Narration** for unplaced material, or add a location. **Elements** shows the current cast first. Search or expand the other characters to add them.

## From blank scenes to a draft

Choose **New story → Blank canvas → Plan blank scenes**. Add up to 500 scenes per batch. Enter cast names separated by commas, optionally paste scene titles one per line, and toggle automatic connections. Use **Add blank scenes** in the Flow toolbar for another batch. **Add unconnected scene** starts a separate thread near the center of your view. To continue from a particular card, select it and choose **+ Scene**. Open a card to edit its beat, synopsis, elements and decisions. Use **Edit group** to attach characters to several cards.

Select **Generate** to preview every empty scene, selected cards, or one route. Pick an outcome at each fork. A route stops on revisiting a card. The all-scenes pass works from incoming links and breaks cycles in outline order. Merged paths provide alternative contexts. Offline exercises use fixed language and scene details. The hosted writer uses up to ten calls per batch, one per empty scene. You can stop the batch, review partial results, edit each preview and then fill the empty cards or save a separate version. Closing the preview discards unsaved text. For a single scene, including rewriting existing text, use **Co-writer** from the card editor.

## Scene icons

In Flow, select a scene and click the thumbnail beside its title below the map. In Play, open **Icons**. Preview a scene in Duotone, Blueprint, Poster, Stickers or Arcade. Choose **Apply to story** to save the style in the project. The automatic symbol uses the title, decisions, beat, synopsis, linked items and a short excerpt of the draft. Matching is local and uses English keywords. An empty scene gets a clapperboard.

Open **Scene editor → Image** to pin an individual symbol or restore automatic matching. Pinned subjects follow the chosen library. The **Original artwork** section lets you opt an individual card back into an illustration.

The [build script](scripts/sprite.mjs) puts all 415 selected SVGs in the page so they need no extra requests. [Credits and license notices](public/scene-icon-licenses.txt) cover Phosphor, Lucide, Material Design Icons, Fluent Emoji Flat and Pixelarticons.

## Reading the library

The 16 full editions have 3,140 source scenes and 827 alternate paths. To explore the 388 additions, open a fresh copy via **Templates → Full texts → Open in Flow**. In **What if**, select **New branches**. Filter by decision maker or search for a choice. Expand **Story milestones** to see the immediate effect, the affected scene and a possible ending. Use the reflow preview to review individual changes before saving a separate draft.

Changes of place, time, action and participants can divide a printed scene or chapter into several cards. Each has its own setting and cast. The numbers in the reader follow this revised sequence. Existing projects keep their own layout, links and edits. Open a fresh copy to explore the new breakdown.

Select **Templates → Full texts**, choose one title and use **Open full text**. Storyloom verifies the edition and makes an editable copy. Use **Read** to page through it, **Show in Flow** to find that passage, or **Export → Plain text** to get the joined text. The **Samples** filter opens 24 short adaptations with original dialogue and alternative paths. Select a title and **Open sample** to save an editable copy and start in Flow. Each scene has action, speaker cues, a scene type, location, cast, props and a goal. Each sample has two forks with attributed choices and consequences. Each adaptation covers the characters and events of its own short script. Choose **Play** on a card to read from that point. **Remix outline** and **Blend** use the original short plot and cast summaries so you can change the structure and characters. Existing drafts stay as saved. Open another copy to get an updated sample. [Edition notes](editions/README.md) list sources, scope and limitations.

## Arrange scenes in Flow

Double-click a card to edit it. Drag a card by its icon, title or description. Character lines and decision arrows follow the card. To link two scenes, drag a colored port onto the destination or use **Connect** and select both scenes in order. Click the line to choose its arc and describe the cause or consequence.

- **Story arcs** gives each plot a letter and color. Click a name to highlight its scenes, use the eye to hide or show them, or click the heading to manage arcs. Drag a name from this list onto a card to reassign its storyline, or shift-click several cards and use **Edit group → Assign to arc**. Reassigned cards return to automatic positions in that arc. Hiding an arc updates the cast counts and visible connections. Scene numbers stay the same. If the map is empty, choose **Show all arcs**.
- **Auto layout** gives each of two to six visible arcs its own lane, adding rows for parallel branches. Stories with more arcs share rows to limit map height. Cards you have moved keep their saved positions.
- **Box select** or Shift-click selects several cards. Drag any selected card to move the group. **Edit group** or Delete opens actions for assigning cast, generating text, moving scenes to a section or deleting them. Use **Fit selection** to see the whole group.
- **Orbit in 3D** lets you drag to rotate the map. Adjust individual scene depths in the scene editor. **Reset 3D view** returns to the flat map.
- **Organize → Auto layout & fit** clears saved positions across the story and fits the map. **Group by section** and **Group by story arc** apply fixed arrangements. Undo restores the previous positions. Moving or arranging cards leaves the reading order and choices intact. Use Outline to reorder scenes and edit links to change playback.

Older drafts keep their saved Paths positions. If there are none, Storyloom looks for manually moved Freeform cards and adapts their spacing to fit the taller Flow cards. Use **Organize → Restore original card positions** or **Use original grid** to recover the old arrangement, including moves that matched the automatic grid. This also works when the draft had both layouts saved.

The clock compares the scene plan and the written estimate with your target. Screen and audio drafts use roughly 140 words per minute. Set action, pauses and exploration manually. For a two-day game set 48 hours, including gameplay. Books use words. Whole-story totals count every branch. Play mode totals only the route taken.

## Character flow

In **Flow**, the main route starts at the first scene and follows the first outgoing link at each fork. Stories without links follow the outline. Choose an outcome under **Route preview** or select a side scene and click **Follow this branch**. **Main route** isolates the preview. **Reset route** restores the default. Previews leave saved decisions and canvas positions alone.

Choose one character to trace their appearances or use **Pairs** to rank characters by how often they share a scene. In full editions, appearance and pair counts use the reviewed source casts, including silent participants. What-if outlines list affected roles separately. Use **Read → Other mentions** for people discussed in a passage. Older copies with the original passage layout receive corrections where the title, text and assigned cast still match and there are no manual character connections. Colors connect consecutive appearances. When following a character, dotted lines bridge scenes where they are offstage. The overview shows up to six names per card. Select any cast member to bring their path into view. On phones, open **Cast** to find these controls.

Use the detail arrows to step through matching scenes. **Dialogue** shows adjacent turns with recognized uppercase screenplay cues. When both selected characters have a matching exchange, use the counter to read the next one. Drag the background to pan, use **Compact** or **Fit** for an overview, and click the strip below the graph to jump to a scene.

### Follow a character in Journey

Open **Journey** or select one character in Flow and choose **Journey**. Follow their appearances in manuscript order or along the active route. Check the scenes between appearances, the characters they meet, their attributed decisions and recognized dialogue. In a full edition, mentions and speculative What if outlines do not count as appearances.

For each appearance, record what the character wants, what changes and how their fortunes shift on a scale from −2 to +2. For example, a detective might want to secure a witness, learn the witness has fled and end the scene at −2. Notes belong to that character in that scene. Removing them from the scene clears their notes and decision attribution. Saved drafts and Storyloom JSON include the notes.

### Edit in Flow

- Open **Flow** on any draft, or use the branching line icon on a saved project. Edits autosave and support Undo and Redo.
- Use **Esc** to cancel a drag, or **Alt + arrow keys** on a focused card to nudge it. Add Shift for a larger step. The teal mark at the top of a card indicates a saved position. **Reset position** below the map returns that card to the automatic layout. **Reset all positions** restores automatic placement across the story, including hidden branches.
- Manual positions travel with the story in JSON exports and saved drafts.
- Drag a character from **Characters** onto a scene. Drag a name from one card to another to continue the line, or hold Shift to move the appearance. Drop a name on the removal strip to take it out of that scene. This leaves written dialogue intact.
- Shared cast on adjacent scenes connects automatically. Long dashes show manual character links across gaps. These links never add a plot shortcut. **Scene cast** lets you assign characters, add new ones and connect or disconnect manual lines without dragging.
- Select a scene and choose **+ Scene** to insert a new scene after it. At a fork choose which path to split. Under **Scenes**, drop a preset onto a card to change its type or onto the background to add a scene after the selected one. Tap a preset to name the new scene first.
- Check **Include a decision** when adding any scene, or start with **Decision** to open the choices immediately. On existing cards, use **Branch**. Choose **Add choice** for more alternatives. Each path can have its own character, label, consequence and destination. Different paths can meet again later.
- **Who decides?** adds the character to the source scene. New destinations include that character by default. Uncheck the option to leave them offstage. Existing destination casts stay intact. Removing a character from the source clears their attribution. Removing a branch keeps its scenes, and **Keep one route** turns a fork back into a linear continuation.
- **Generate** starts with the selected scene. Choose **One route** to follow the preview or **All scenes** to draft across branches. Review before filling empty scenes. Existing text stays protected. Offline uses short templates for each scene type. The optional hosted writers receive the scene type and assigned elements with the prompt.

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
