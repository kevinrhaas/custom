# FM1 Ambient Studio

[Open the studio](https://custom.polecat.live/fm1/)

This is a static instrument controller for the M-VAVE FM-1 running official V16. Audio comes from the physical synthesizer. The player uses an audio file for comparison and sends timestamped MIDI for live performance. It has no software oscillator or substitute synthesizer.

## Start here

1. Click **Play** in Preview to hear the selected USB recording. In **Audition**, use **Match position** to switch takes at the same timestamp.
2. For real-time control, open the studio in desktop Chrome or Edge over HTTPS. Connect one FM-1 via USB-C. Stop its sequencer, turn off USB Loopback, and listen through its headphones or speaker.
3. Select Voice 1 on MIDI channel 1. Use PRESETS or GLOBE to set each enabled Voice to its own channel. Avoid All/Omni. Use **Connect FM-1**, allow MIDI with SysEx, and choose **Connect MIDI**. The controller requires an FM-1_016 response before starting playback.
4. Click the routing control above the mixer. Use one part for a single timbre, three parts for the ambient recordings, Chamber for Chicago, or eight parts with Voices 1–8 enabled on channels 1–8. Select the instrument icon on a mixer strip to assign a preset. The first channel can use an original custom patch. Each of the remaining parts can select any numbered program on the device.
5. Click **Live FM-1** and **Play**. The infinity button runs a continuous performance. Keep the computer awake and the tab open. A worker drives the scheduler, but browser suspension, sleeping, unplugging USB and closing the page can interrupt playback. Press **Stop** before leaving the page. To release stuck notes on V16, hold the instrument's PLAY/STOP button.
6. To see and record the live stereo waveform, enable USB audio from the connection panel. Grant the browser audio input access. The browser briefly opens and closes the default input if necessary to discover labels, then accepts only FM-1 Audio. There is no monitoring loop. The record button captures up to ten minutes to WAV. Stop and save takes before changing scenes.

**Save** keeps named copies of the synthesis, generator, mix, routing and effect parameters in this browser profile. Clearing site data removes them. The recording attached to a saved variation remains the original reference. To hear edits use Live FM-1.

## Voices and level controls

The 20 ambient scenes have different modes, contours, progressions, chord lengths, six-operator patches and effect settings. Each uses a repeatable seed. After the opening, different instrumental layers rise and fall on independent cycles. The allocator budgets up to 18 of V16's 20 dynamically shared notes, including a release allowance for ambient parts. Very long hardware releases or layered channels can still cause voice stealing. The generator runs in the browser. The two bonus arrangements follow a fixed score with tempo, transposition and intensity control.

The eight mixer strips are musical lines. In the recorded three-part setup, the first channel carries the pad, bass and bells, channel 2 carries the strings, counterline and upper air, and channel 3 carries melody and pulse. The other two hardware timbres were the existing selections on the connected unit. Other units can sound different. V16 does not expose all eight part settings in one readable block.

Volume shapes note velocity. Mute and solo affect scheduled notes. Meters show note velocity. The transport displays the recorded waveform at rest and real audio during playback or USB monitoring. Pan goes to exported eight-channel MIDI and the hardware stem mix. For live stereo placement use PRESETS → Voice → K3. The FM-1 does not expose an established per-part CC pan command on this firmware.

## Files and safe operation

- **8-track MIDI** exports a type-1 file with a conductor track, eight channels, shared FX controllers, pan CC10 for compatible players, and the selected custom voice when active. **Routed MIDI** retains the current grouping. Both include one beat of setup and an opening performance. MIDI playback can change the connected synth's live voice and FX.
- **Voice SysEx** exports a 163-byte DX7 VCED single-voice frame. Its 155 data bytes start with operator 6. The checksum is the negated data sum modulo 128. This file contains the editor sound only.
- **Preview WAV** decodes the compressed web copy. **Record USB** captures the live stereo mix. **Record stem mix** performs channels in sequence, using Voice 1 for each pass and applying the mixer pan settings on the computer. Shared effects are recorded on each pass, so the result differs from a single performance.
- **64-step chart** gives a quantized, 16-beat excerpt for manual pattern entry. Stock V16 supports 16 patterns of up to 64 steps and an eight-row, eight-column arrangement. These charts are readable instructions. They are not device project files.
- **Receive bank backup** listens for a panel-initiated 32-voice DX7 Bank Export. Repeat for each bank. **Download snapshot** keeps the selected edit buffer, readable settings and live effects. Neither captures a full device image.

The studio sends no flash store, bank write, firmware, reset or sequencer programming command. The selected voice changes in RAM and may appear as an unsaved edit until restored. Stop restores the captured voice and global effects. Do not press SAVE, change selected Voice, or power down while editing. Other channels may require manual program reselection. Avoid using another MIDI editor at the same time.

All complete generative arrangements require the browser. A manually stored patch or pattern can play independently. No empty slot can be guaranteed remotely, so the studio leaves that choice and any on-device save to the owner. No power-cycle persistence is claimed.

## Recordings and sources

The 20 one-minute takes and the Neon Keys performance were played through the physical FM-1 in three-part mode. The first part used the scene's original edit-buffer voice. USB audio was recorded at 44.1 kHz stereo, level matched and faded, then encoded as 192 kb/s MP3. No synth samples or preset dumps are distributed.

- [M-VAVE FM-1 product and downloads](https://www.sincoaudio.com/product?id=fm-1)
- [Official V16 release notes](https://yms-file-store.oss-cn-hongkong.aliyuncs.com/software/releaseNote/firmware/FM-1.txt) supersede the older CC0–23 list. V16 uses CC70–93 on Effect Ch, CC7 for master level and CC11 for expression.
- [Community research on stock V16](https://github.com/benny-sparra/fm1-dx7-patch-importer/blob/main/docs/fm1-research.md) informed the read-only protocol. The device returns packed 7-bit frames. The app reads the 176-byte settings block, 156-byte current voice and 54-byte live effects. Voice dumps target the panel selection.
- **Portage** is an FM reduction of the supplied Chicago 4D main-title recording. The original soundtrack is not bundled. **Für Elise** takes its opening from Beethoven, WoO 59, Ludwig Nohl's [1867 first edition](https://imslp.org/wiki/Fur_elise), Neue Briefe Beethovens, Stuttgart, J. G. Cotta, pp. 28–33, with an original keyboard arrangement.
- [Artwork and prompts](art/credits.txt)

The repository's existing GitHub Pages workflow serves the static files under site/fm1. No new hosting service or application installation is necessary.

## Chicago 4D alternate score

[Chicago 4D library](https://custom.polecat.live/fm1/#chicago)

Choose a map, a jaunt and its reading level or a self-guided trek. Play the route or jump to a stop. The music follows the route's nominal reading times. Travel between stops and branching decisions in the live Chicago app are independent. The score, pace, effects and layer controls work without the instrument. Stop all clears the mix.

- **Chamber** is the default routing for Portage and the seven map themes covering 1812, 1835, 1871, both 1893 maps, 1904 and 1933. Channel 1 carries the principal line with a custom voice. Channel 2 uses the string sound already selected on Voice 2. Select a sustained string voice there if needed. No notes go to channel 3. Other scenes keep their own routing. The eight-part version specifies string and woodwind programs for the standard bank.
- These scores use upper melodies, moving inner parts and held cello notes. The only active effects are a low-pass filter and room reverb. The hardware previews combine a direct performance with separately recorded FM-1 bow and reed notes arranged into sections, with expressive swells, stereo placement and room ambience. Live playback is a smaller ensemble. The recordings are modern FM interpretations, not archival performances or recordings of acoustic instruments.
- All 108 mood, route and transition cues use the chamber material. Looping cues carry their releases across the seam. Their note sources and the seven map performances come from the FM-1 over USB. The separate effects library and original ambient and neon selections are unchanged. The score generator is in fm1/score.mjs.
- The route manifest uses Chicago 4D's data/music/jaunts.json (Git blob 2075af9288801d624776d59162e118d1d0a80501), jaunt reading times and 19 trek IDs. The 1893 and 1933 scenes have their own openings, beds and finales in place of the earlier 1904 assignments. The Fort Dearborn and Great Fire cue changes follow the project plan.
- The [effects manifest](chicago/effects.json) lists each source, credit and license. There are 65 nonmusical library excerpts from the project's CC0 and public-domain collection. Level adjustment, clipping to the selected excerpt and short edge fades were applied. Six additional sound designs (early motorcar, sedan, wagon wheels, dog growl, winter wind and belt-driven shop) were generated with Sound. Year filters are suggested placements, not historical evidence or approval for the primary Chicago 4D site.
- The exported catalog and source folders are designed for an independent audition. No changes are made to the Chicago 4D production site or its soundtrack.

Run the scheduler and manifest checks with `node fm1/test.mjs` from the repository root.

## Camera composer

Choose **Camera** to audition [Coral and Aqua](coral-and-aqua.mp3), a 16-bar performance captured over FM-1 USB at 96 BPM. [Download the eight-track score](coral-and-aqua.mid), [the single-channel version](coral-and-aqua-portable.mid) or [the hook](coral-and-aqua-hook.mid). A controlled video shows two subjects, then one, then both again. The earlier [Theme and return](theme-and-return.mp3) example is still available.

1. Choose Weightless, Nocturne, Glass pulse or Film score and a key, tempo and length. On touch devices select Front or Rear before turning on the camera.
2. Select **Turn on camera** and allow camera access. Each colored box has a matching four-note figure below the picture. These notes show its starting shape in the home key. The actual phrase adapts to the chord.
3. **Compose & save** turns recent changes into a repeatable score. For **Perform live & save**, connect MIDI first, then open Camera. The normal three-part studio setting switches to Chamber for the camera, with a custom melody and pulse on channel 1 and sustained strings on channel 2. One-part and eight-part routing are also available. Keep the window open through the ending. Closing it early cancels the take.
4. Open the finished piece under **Saved** in the same browser. Replay with the camera off, change the mix or export MIDI. Choose **Export → Two-bar hook** to save the opening melody as an eight-beat MIDI clip. To capture a WAV, enable USB audio and record a replay.

The opening two-bar hook repeats immediately. A steady quarter-note pulse and a shared eighth-note grid keep the answers in time. New colors can take the next two-bar phrase, answer in a lower register or wait. The 16- and 32-bar forms bring the hook back after the contrasting section. The eight-bar sketch brings back its head before the final resolution.

Tracking uses approximate category, position, size and color. Similar subjects can trade places. No facial identification is performed. The detector runs in the tab. The boxes and scores use assigned musical colors. The saved piece does not include camera frames, detector categories or measured colors. Older saved scores display musical colors while retaining their existing notes.

### iPhone playback

For live camera composition, install [FM1 Ambient Studio for iPhone](https://github.com/kevinrhaas/custom/tree/main/fm1/iPhone). Open the app, plug in the FM-1 and allow camera access. It sends notes directly over USB and saves scores on the phone. No export or separate player is needed.

#### Browser-only playback

[M-VAVE lists iOS support](https://www.cuvave.com/product?id=fm-1). Use a USB data cable. A browser needs Web MIDI with SysEx for live control, which [iPhone Safari does not provide](https://caniuse.com/midi). Browser support for the camera is separate from MIDI support.

For file playback from the browser, choose **Export → Portable MIDI**. Use **Share MIDI** if offered, or download to Files. Open the file in an iOS player with Core MIDI output, for example [NS MIDI Player](https://apps.apple.com/us/app/ns-midi-player/id1514225088) with the paid MIDI output feature. Select FM-1 as the hardware destination. Enable Voice 1 on channel 1 and choose a sound on the instrument. Portable MIDI uses one track and sends notes on channel 1. It contains no SysEx, controller or program changes. The current sound on the unit will differ from the layered recording.

The browser assets in vision/ include [MediaPipe Tasks Vision 1.5.0](https://www.npmjs.com/package/@mediapipe/tasks-vision), its license and notices, and Google's [EfficientDet Lite0 int8 COCO detector](https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector). The model comes from the [versioned MediaPipe release](https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite).
