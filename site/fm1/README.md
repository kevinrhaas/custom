# FM1 Ambient Studio

[Open the studio](https://custom.polecat.live/fm1/)

Create an arrangement with eight tracks and play it through recorded FM-1 samples in the browser or send it by USB to an M-VAVE FM-1 running official V16. The source selector in Compose tells you which one you are hearing.

## Play the orange FM-1

Open [Device](https://custom.polecat.live/fm1/#device) from Home or use the keyboard button on a song in Library. The panel starts in **Browser FM**. Click, drag across keys, tap with several fingers or type the letters on the pads. G plays middle C at the default pitch. Use **Enlarge** on a phone and scroll horizontally across the instrument. **Silence** or Escape stops the notes, sustain and patterns.

- Tap **Easy dials** or click a knob for a large slider, step buttons, direct numeric entry and choices for the current page. In Live FM-1, browsing the 128 numbers leaves the hardware alone until you choose **Load**. Use **Color** to choose Orange, Black, Purple, Black-Green, Cool Gray or White-Blue. This browser remembers your choice across Device and Library.
- Drag a dial vertically, use the wheel or focus it and press the arrow keys. Hold Shift for fine adjustments. SELECT changes pages. SEL opens the page picker. Panel assist has larger controls and tips for each setting.
- In EDIT, use the marked upper pads for OP1–6, pitch, global and mono/poly. ALGORITHM changes the routing. In FX it browses Studio effect sets. GLO includes an arrangement mixer and voice tools.
- ARP follows the held chord. In SEQ, press PLAY for a starter loop or choose an empty pattern and press REC to enter notes. Press PLAY before REC to overdub. Open the step editor for sustained notes, swing, ratchets and the eight-row arrangement.
- **Save** makes a library copy with all 16 patterns, performance controls, voice and effects. Choose which score opens in Compose. **Load** accepts library sounds, one DX7 voice or a 32-voice SysEx bank. **Compose** opens the current pattern or arrangement in SEQ, or the loaded score in other modes.
- In desktop Chrome or Edge, connect V16, select Voice 1 on channel 1 and leave the onboard sequencer stopped. **Read FM-1** starts from the instrument. **Send to FM-1** starts from Studio. Both enable live editing of the temporary voice and shared effects. Use **Record USB** for a stereo WAV of the actual instrument. Press **Finish WAV** to download it. **REC** captures pattern notes.
- Switch back to **Browser FM** or choose **Restore & disconnect** and wait for confirmation before unplugging or closing the page. Abrupt USB removal and closing a browser can interrupt restoration. The web panel sends no flash writes, bank writes or firmware changes.

### Following the instrument and the score

**Device → Read FM-1** starts from the connected synth. Incoming MIDI notes on all channels light the keys without being sent back. When Live FM-1 is active, Studio periodically reads the selected voice and shared FX. The dials, display and matching parameter page follow changes that V16 reports. The reader waits for edits to finish and stops when you switch to Browser FM. It leaves the sequencer and any open dial editor on the page you chose. The physical MASTER position and menu navigation are not reliably available over MIDI. The selected voice and the current SEQ pattern have separate preset numbers. Press HOME on the synth to leave pattern editing if a preset change keeps the same edit buffer.

**Library → Listen** shows the full mix with illuminated FM-1 keys. Recorded examples follow their corresponding score at the recording’s current time, including after seeking. Saved songs follow the sample player’s scheduled notes. These lights represent note presses, so a sound can continue to decay after a light goes out. Out-of-range notes repeat by octave on the 27 pads. **All octaves** shows different registers separately on a piano. **Device → Play song** auditions the score on just the current sound, including through the real FM-1 when live. The panel’s PLAY button still starts a pattern when a song is idle.

Browser FM models six operators with up to 12 sounding notes. It approximates feedback, envelope timing and effects. The live instrument has 20 shared voices. Browser arrangements use the panel timbre. Live arrangements address the existing voices on channels 1–8. MASTER scales live note strength. ENV adjusts operator envelopes. FX ordering and group storage, voice routing, glide, device settings and permanent saves use the physical controls. The clock, keyboard helpers and pattern editor run in Studio.

The panel is drawn with CSS and SVG using the [FM-1 manual](https://manualf.oss-cn-hongkong.aliyuncs.com/manual/MIDI-KEYBOARD/FM-1-manual.pdf) and [M-VAVE’s product finishes](https://www.m-vave.com/product?id=fm-1) and [orange product reference](https://www.sincoaudio.com/images/productInfo/fm-1-orange-1.webp). The web app uses no remote product image.

## Home and cloud sync

**Home** opens the current device’s draft, recent songs, saved hooks, Camera, score projects and hardware setup. Choose **Set up cloud sync** and sign in with Google. Use the same account in other browsers, including Safari on your phone. If you have existing device items, open **Cloud sync** and choose **Move device items** on each device that has local work. This moves the saved songs, hooks and score projects into the signed-in library after the server accepts them.

**Save** commits an arrangement. Hooks sync when generated or saved. An active editor keeps its own changes if another device saves a version. Saving an older version creates a separate song. Removing an item from the signed-in web library removes it across devices. Unsaved drafts, favorites, USB recordings and standalone scene mixes stay local. A mix attached to a section syncs with its project. While disconnected, keep the app open until Home says **Synced**. Use a trusted browser profile because the browser caches cloud data.

Choose **Home → Cloud → Link iPhone** to create a private QR code. In the native app open **Saved → Link this iPhone**, scan or paste the link and confirm **Link & sync scores**. Only pair with a code from your own account. Existing phone scores and new takes appear in **Recent songs** and **Library → Camera**. To stop uploads, revoke that link on Home and unlink the phone. Use **Sync now** in the iPhone app to retry. The phone connection sends score data only. It grants no download, edit or delete access to cloud songs.

## Make a song

- Open **Compose** and press Space to hear First light. Choose **New** to start blank or generate a sixteen-bar song with your own key, mood, tempo and chord progression.
- In **Hook palette**, audition a phrase with its play button or choose a type and press **Generate**. Drag a hook onto a track, or select it and tap a slot. Each slot covers two bars. Try changing one while the song plays.
- Select a clip to draw or remove notes, transpose it, make a variation or save the hook under **Mine**. Drag clips to move or swap them. Hold Option while dragging to copy. Use Command-Z to undo. Click the ruler to jump in the song.
- **Mix & FX** opens the track and shared effects controls. **FM-1 samples** plays your current notes, levels, pan and effects in the browser. It leaves your instrument alone. These sampled timbres and effects approximate the instrument. To hear changes to individual FM operators or device presets, use **Live FM-1**.
- **Library → My songs** holds your work. Star favorites, duplicate a song or open it for editing. **Examples** plays the original recordings. Use **Match position** to compare takes, or **Edit copy** to bring the score into Compose. Editing a clip in a generative piece fixes the displayed passage into a repeatable arrangement.

Press **?** in Compose for the shortcut guide. Move with the arrow keys and use Enter to edit. Shift-Space starts at the selected column. **Follow** keeps the playhead in view. To rehearse the selected clip across all tracks, press **L**. Use **Loop bars** or **Shift-L** to set the first and last bars. Press **L** again to clear the range. This rehearsal setting leaves exported scores and the saved arrangement unchanged. Duplicate skips occupied slots. In Library, press **/** to search, try compact view, or add a saved song to a project.

## Connect the hardware

1. Save your work and stop any recording before connecting.
2. For real-time control, open the studio in desktop Chrome or Edge over HTTPS. Connect one FM-1 via USB-C. Stop its sequencer, turn off USB Loopback, and listen through its headphones or speaker.
3. Select Voice 1 on MIDI channel 1. Use PRESETS or GLOBE to set each enabled Voice to its own channel. Avoid All/Omni. Use **Connect FM-1**, allow MIDI with SysEx, and choose **Connect MIDI**. The controller requires an FM-1_016 response before starting playback.
4. Click the routing control above the mixer. Use one part for a single timbre, three parts for the ambient recordings, Chamber for Chicago, or eight parts with Voices 1–8 enabled on channels 1–8. Select the instrument icon on a mixer strip to assign a preset. The first channel can use an original custom patch. Each of the remaining parts can select any numbered program on the device.
5. Click **Live FM-1** and **Play**. The infinity button runs a continuous performance. Keep the computer awake and the tab open. A worker drives the scheduler, but browser suspension, sleeping, unplugging USB and closing the page can interrupt playback. Press **Stop** before leaving the page. To release stuck notes on V16, hold the instrument's PLAY/STOP button.
6. To see and record the live stereo waveform, enable USB audio from the connection panel. Grant the browser audio input access. The browser briefly opens and closes the default input if necessary to discover labels, then accepts only FM-1 Audio. There is no monitoring loop. The record button captures up to ten minutes to WAV. Stop and save takes before changing scenes.

The current draft is restored on reload. Without sign-in, **Save** uses this browser profile. Clearing site data removes local work. Export your music to keep independent copies.

## Voices and level controls

The 20 ambient scenes have different modes, contours, progressions, chord lengths, six-operator patches and effect settings. Each uses a repeatable seed. After the opening, different instrumental layers rise and fall on independent cycles. The allocator budgets up to 18 of V16's 20 dynamically shared notes, including a release allowance for ambient parts. Very long hardware releases or layered channels can still cause voice stealing. The generator runs in the browser. The two bonus arrangements follow a fixed score with tempo, transposition and intensity control.

The eight mixer strips are musical lines. In the recorded three-part setup, the first channel carries the pad, bass and bells, channel 2 carries the strings, counterline and upper air, and channel 3 carries melody and pulse. The other two hardware timbres were the existing selections on the connected unit. Other units can sound different. V16 does not expose all eight part settings in one readable block.

Volume shapes note velocity. Mute and solo affect scheduled notes. Meters show note velocity. Pan works in sampled playback, sampled WAV, exported eight-channel MIDI and the hardware stem mix. For live stereo placement use PRESETS → Voice → K3. The FM-1 does not expose an established per-part CC pan command on this firmware.

## Files and safe operation

- **8-track MIDI** exports a type-1 file with a conductor track, eight channels, shared FX controllers, pan CC10 for compatible players, and the selected custom voice when active. **Routed MIDI** retains the current grouping. Both include one beat of setup and an opening performance. MIDI playback can change the connected synth's live voice and FX.
- **Voice SysEx** exports a 163-byte DX7 VCED single-voice frame. Its 155 data bytes start with operator 6. The checksum is the negated data sum modulo 128. This file contains the editor sound only.
- **Sample WAV** renders the edited arrangement through browser samples. **Record USB** captures the physical FM-1 in stereo. **Record stem mix** performs channels in sequence using Voice 1 for each pass and applying mixer pan on the computer. Shared effects are recorded on each pass, so the result differs from a single performance.
- **64-step chart** gives a quantized, 16-beat excerpt for manual pattern entry. Stock V16 supports 16 patterns of up to 64 steps and an eight-row, eight-column arrangement. These charts are readable instructions. They are not device project files.
- **Receive bank backup** listens for a panel-initiated 32-voice DX7 Bank Export. Repeat for each bank. **Download snapshot** keeps the selected edit buffer, readable settings and live effects. Neither captures a full device image.

The studio sends no flash store, bank write, firmware, reset or sequencer programming command. The selected voice changes in RAM and may appear as an unsaved edit until restored. Stop in Compose or Browser FM in Device restores the captured voice and global effects. Do not press SAVE, change selected Voice, or power down while editing. Other channels may require manual program reselection. Avoid using another MIDI editor at the same time.

All complete generative arrangements require the browser. A manually stored patch or pattern can play independently. No empty slot can be guaranteed remotely, so the studio leaves that choice and any on-device save to the owner. No power-cycle persistence is claimed.

## Recordings and sources

The 20 one-minute takes and the Neon Keys performance were played through the physical FM-1 in three-part mode. The first part used the scene's original edit-buffer voice. USB audio was recorded at 44.1 kHz stereo, level matched and faded, then encoded as 192 kb/s MP3. The sample player uses a separate set of 29 short FM-1 note recordings.

- [M-VAVE FM-1 product and downloads](https://www.sincoaudio.com/product?id=fm-1)
- [Official V16 release notes](https://yms-file-store.oss-cn-hongkong.aliyuncs.com/software/releaseNote/firmware/FM-1.txt) supersede the older CC0–23 list. V16 uses CC70–93 on Effect Ch, CC7 for master level and CC11 for expression.
- [Community research on stock V16](https://github.com/benny-sparra/fm1-dx7-patch-importer/blob/main/docs/fm1-research.md) informed the read-only protocol. The device returns packed 7-bit frames. The app reads the 176-byte settings block, 156-byte current voice and 54-byte live effects. Voice dumps target the panel selection.
- **Portage** is an FM reduction of the supplied Chicago 4D main-title recording. The original soundtrack is not bundled. **Für Elise** takes its opening from Beethoven, WoO 59, Ludwig Nohl's [1867 first edition](https://imslp.org/wiki/Fur_elise), Neue Briefe Beethovens, Stuttgart, J. G. Cotta, pp. 28–33, with an original keyboard arrangement.
- [Artwork and prompts](art/credits.txt)

The repository's existing GitHub Pages workflow serves the static files under site/fm1. No new hosting service or application installation is necessary.

## Score projects

[Open Projects](https://custom.polecat.live/fm1/#projects) and choose **New project**. Name your first section and optionally give it a year or period. Use **+ Section** to add chapters. Choose the pencil beside the section name to rename it, change its position or remove it.

1. Use **Add cue** to choose a saved song, camera composition, example or Chicago score. Drag cues or use the arrows to reorder them. Select the title to change its role or duration. If a linked song is deleted, use **Replace** to repair the assignment.
2. Press play beside a cue to start there. Play the section or the entire project to follow the cue sheet. The clock uses the assigned durations and adjusts for pace. Recorded cues and previews rendered from FM-1 samples play in the browser. Open the pencil beside a cue to edit its notes in Compose or hear it through the connected FM-1. Use **Save → Save & assign** to return to the score.
3. Add ambience in **Sound FX**. Set pace and volume, then choose **Attach mix to section** to recall those settings and layers at the section entrance. **Save mix** keeps a separate preset on this device.
4. Projects save automatically. Sign in to sync them across browsers. The exported cue sheet is JSON with references to library items. It does not embed audio or song files.

Choose **Backup & restore → Download backup** for a portable project. The JSON file includes referenced personal scores, section mixes, map settings and cue assignments. Keep it private. Built-in cues and effects still require the studio catalog. **Choose backup** previews the contents and destination. Restoring makes new copies on this device or in the signed-in library. Backups may include up to 400 songs, 900 KB per stored item and 8 MB in total.

### Chicago 4D

Choose **Chicago 4D** to explore the template. The first change makes a personal copy. Each of the seven maps has a starting sequence of 16 moods. The full music library includes alternate cues, openings, transitions and finales. Under **Jaunts**, choose a reading level or trek to play or add to the selected section. Jaunts use nominal reading times. Trek stop durations are estimates.

- **Chamber** is the default routing for Portage and the seven map themes covering 1812, 1835, 1871, both 1893 maps, 1904 and 1933. Channel 1 carries the principal line with a custom voice. Channel 2 uses the string sound already selected on Voice 2. Select a sustained string voice there if needed. No notes go to channel 3. Other scenes keep their own routing. The eight-part version specifies string and woodwind programs for the standard bank.
- These scores use upper melodies, moving inner parts and held cello notes. The only active effects are a low-pass filter and room reverb. The hardware previews combine a direct performance with separately recorded FM-1 bow and reed notes arranged into sections, with expressive swells, stereo placement and room ambience. Live playback is a smaller ensemble. The recordings are modern FM interpretations, not archival performances or recordings of acoustic instruments.
- All 147 cues have editable scores. The 39 new interludes fill the missing year and mood combinations. Their original melodies use open intervals, long string lines and exchanges between reeds and strings, drawing on the orchestral color of Dvořák and Copland. The interludes are arranged from previously recorded FM-1 USB samples with releases carried across the loop. See fm1/score.mjs and fm1/prairie.mjs.
- The route manifest follows 1,695 stops in 301 jaunt versions and 82 goals across all 19 Chicago 4D treks. Each trek cue carries the goal ID so visits to the same place can have different music. The two 1893 maps and 1933 now have distinct changes within their jaunts.
- The [effects manifest](chicago/effects.json) lists each source, credit and license. There are 65 nonmusical library excerpts from the project's CC0 and public-domain collection. Level adjustment, clipping to the selected excerpt and short edge fades were applied. Six additional sound designs (early motorcar, sedan, wagon wheels, dog growl, winter wind and belt-driven shop) were generated with Sound. Year filters are suggested placements, not historical evidence or approval for the primary Chicago 4D site.
- Exporting a cue sheet or playing a draft leaves the public score unchanged.

### Publish a score from Projects

1. Choose **Chicago 4D** or link a section of your own project to a map in **Edit section**. One section can supply each map. In **Map & publish**, select a place, then weather or an interior. Hear the changes before publishing. Try a jaunt or trek and step through it.
2. Choose the music, background sound and level for each setting. Add a route to the section to edit its opening, individual stops and closing. Quiet suggested ambience at named stops can be disabled. Add up to six background layers via **Attach mix to section**. The walk also keeps its ordinary local sounds.
3. Check for missing assignments. Unlinked sections stay private. Cues listed as timeline-only need a place or route assignment to be heard during a walk. The walk follows visitor movement and route progress. Timer settings belong to the linear score.
4. Sign in with the designated publisher account. **Review & publish** lists maps and changed stops, including maps that will return to their original music. Check the preview and live player status. **Publish score** replaces the entire public Chicago release. If a player update is pending, that player keeps its original sound until updated. Releasing music does not deploy player code.
5. **Restore previous** reverses the most recent release. **Use original score** withdraws the public soundtrack. These operations also require confirmation. A newer release from another tab must be reviewed before replacement.

Only publish music you can share. Anyone can read published notes and mix settings. The release omits private song names, camera footage, account data and unrelated pieces. Personal pieces use a sampled FM-1 arrangement with note timing, velocity and pan. Hardware patches and the complete effects chain require the instrument. The walk changes playback speed and pitch together when a section pace differs from 100%. A personal piece may run up to three minutes and contain up to 6,500 audible notes. The full score must fit in 850,000 bytes.

On compatible Chicago players, enable sound and enter town. Music fades over three seconds. A brief pause before a district change avoids repeated switches near a boundary. Jaunt and trek changes respond faster. In maps without shoreline classification, named route stops can still add water sounds. Active walks check for changes every two minutes of audio time. A missing release or unavailable music cue leaves the built-in score available. The editor auditions changes immediately.

From the repository root, run `node fm1/test.mjs` for the score and map checks, `node fm1/test-loops.mjs` for rehearsal timing and `node fm1/test-project-archive.mjs` for backup and restore.

## Disconnecting the FM-1

Use **Disconnect** in the header or **Disconnect FM-1** in Camera and review the warning. Cancel keeps the connection. **Restore & disconnect** stops playback, finishes any active USB recording as a WAV, restores the selected voice and shared effects and closes the ports. Wait for the unplug message. You may need to reselect other part programs. Finish your camera take before disconnecting.

## Camera composer

Choose **Camera** to audition [Coral and Aqua](coral-and-aqua.mp3), a 16-bar performance captured over FM-1 USB at 96 BPM. [Download the eight-track score](coral-and-aqua.mid), [the single-channel version](coral-and-aqua-portable.mid) or [the hook](coral-and-aqua-hook.mid). A controlled video shows two subjects, then one, then both again. The earlier [Theme and return](theme-and-return.mp3) example is still available.

1. Choose Weightless, Nocturne, Glass pulse or Film score and a key, tempo and length. On touch devices select Front or Rear before turning on the camera.
2. Select **Turn on camera** and allow camera access. Each colored box has a matching four-note figure below the picture. These notes show its starting shape in the home key. The actual phrase adapts to the chord.
3. **Compose from scene** turns recent changes into a repeatable score. **Record live & save** follows movement as you play. Use **Connect FM-1** directly in Camera for hardware playback, or use samples. **Sign in for sync** connects the library. Without sign-in the take saves in this browser. Watch the phrase indicator, let the song finish or choose **Stop & save now** to keep a shorter take.
4. Reopen the finished piece under **Library → Camera**. Replay with the camera off, change the notes or mix and export MIDI or WAV. Choose **Export → Two-bar hook** to save the opening melody as an eight-beat MIDI clip.

The opening two-bar hook repeats immediately. A steady quarter-note pulse and a shared eighth-note grid keep the answers in time. New colors can take the next two-bar phrase, answer in a lower register or wait. The 16- and 32-bar forms bring the hook back after the contrasting section. The eight-bar sketch brings back its head before the final resolution.

Tracking uses approximate category, position, size and color. Similar subjects can trade places. No facial identification is performed. The detector runs in the tab. The boxes and scores use assigned musical colors. The saved piece does not include camera frames, detector categories or measured colors. Older saved scores display musical colors while retaining their existing notes.

### iPhone playback

For live camera composition, install [FM1 Ambient Studio for iPhone](https://github.com/kevinrhaas/custom/tree/main/fm1/iPhone). Open the app, plug in the FM-1 and allow camera access. It sends notes directly over USB and saves scores on the phone. No export or separate player is needed.

#### Browser-only playback

[M-VAVE lists iOS support](https://www.cuvave.com/product?id=fm-1). Use a USB data cable. A browser needs Web MIDI with SysEx for live control, which [iPhone Safari does not provide](https://caniuse.com/midi). Browser support for the camera is separate from MIDI support.

For file playback from the browser, choose **Export → Portable MIDI**. Use **Share MIDI** if offered, or download to Files. Open the file in an iOS player with Core MIDI output, for example [NS MIDI Player](https://apps.apple.com/us/app/ns-midi-player/id1514225088) with the paid MIDI output feature. Select FM-1 as the hardware destination. Enable Voice 1 on channel 1 and choose a sound on the instrument. Portable MIDI uses one track and sends notes on channel 1. It contains no SysEx, controller or program changes. The current sound on the unit will differ from the layered recording.

The browser assets in vision/ include [MediaPipe Tasks Vision 1.5.0](https://www.npmjs.com/package/@mediapipe/tasks-vision), its license and notices, and Google's [EfficientDet Lite0 int8 COCO detector](https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector). The model comes from the [versioned MediaPipe release](https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite).
