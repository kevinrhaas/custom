# FM1 Ambient Studio for iPhone

Use the camera to compose directly on an M-VAVE FM-1. This is a standalone iPhone edition of the camera composer in [FM1 Ambient Studio](https://custom.polecat.live/fm1/). The app includes its own copy of the web composer's musical rules, Apple Vision for on-device detection and Core MIDI for USB. After installation it works offline. The FM-1 makes all the sound.

## Install from a Mac

1. Open `FM1AmbientStudio.xcodeproj` in Xcode 16 or later with support for your phone’s iOS version. The app targets iPhone with iOS 17 or newer. No packages, Node installation or server are needed to build.
2. Connect and unlock the iPhone, accept Trust and sign in to your Apple Account in Xcode Settings. Enable [Developer Mode](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device/) on the phone if prompted.
3. Select the FM1AmbientStudio target, open **Signing & Capabilities**, leave automatic signing enabled and select your Team. Change the bundle ID to a unique one if Xcode reports a conflict.
4. Select the physical iPhone as the destination and press **Run**. After installation, disconnect the phone from the Mac and launch the app from its Home Screen.

[Apple's free Personal Team profiles expire after seven days](https://developer.apple.com/help/account/basics/about-your-developer-account). Run the same project again to refresh. Keep the bundle identifier and team the same and keep the app installed to preserve your saved scores.

## Play live

1. Turn on the FM-1 at a comfortable volume. Use a sound you like on Voice 1, receiving MIDI channel 1. Use the instrument's speaker or headphone output.
2. Open FM1 Ambient Studio on the unlocked iPhone. Plug in one FM-1 with a USB data cable. For a Lightning phone use a compatible USB camera adapter. If power is insufficient, use a powered USB hub or powered adapter.
3. Allow camera access. **Start on connection** is on by default. Keep the app in the foreground and point the camera at a person, object or landscape. You can also connect before opening the app.
4. Tap **Stop & save** to change the camera, style, key or tempo. Use **Start live** to play again. The sliders button lets you turn off automatic start or route accompaniment to a second sound if you have configured Voice 2 on MIDI channel 2.

Colored outlines represent recurring musical phrases. The camera looks for regions of interest and people. It tracks continuity by position and color, which can occasionally swap themes when subjects cross. It does not identify anyone by name. If no subject stands out, scene colors provide a starting theme. A new subject can wait for the next phrase, and an earlier theme may return after its subject leaves.

The beat runs continuously across 16-bar scores. Each score saves automatically in the app, including the current phrase when you stop. Tap **Saved** to replay one through the connected FM-1 or swipe to delete. Saved scores contain notes, timing and theme information. The sound follows the current hardware settings. No video or microphone recording is saved. Cloud sync is optional. Leaving the app stops live performance. Plugging in the device alone cannot open a closed app.

## Send a take to your Mac

1. Open [Studio home](https://custom.polecat.live/fm1/) on the Mac. Choose **Set up cloud sync**, sign in with Google and open **Cloud → Link iPhone**.
2. In the app choose **Saved → Link this iPhone → Scan code**. Only use a code from your own signed-in account. Choose **Link & sync scores**. The private upload key stays in the iOS Keychain. The first sync includes older takes. Older files without a key signature open with D as the reference key and preserve the played notes.
3. Use **Record camera score** for silent capture without hardware or **Start live** with the FM-1 attached. **Stop & save** keeps even an incomplete take. A complete sixteen-bar score saves automatically. Pending transfers retry while the app is open.
4. In **Recent songs** or **Library → Camera** on your Mac, open the piece, edit it and press **Save**. Notes, dynamics, timing and theme colors travel with it. The FM-1’s current sound and camera frames stay out of the score.

Use **All songs & hooks in Safari** to open the full editor on iPhone and sign in with the same Google account. The native recorder keeps local takes for playback and sends each one to the account once. Removing a local take does not remove an uploaded copy. Revoke the upload link in the web app to invalidate it, then unlink on iPhone.

## Connection issues

- **Connect FM-1** means the app has not found an online FM-1 MIDI output. Check power, unlock the phone, allow the accessory and try a known data cable. Disconnect extra FM-1 units.
- **FM-1 ready** with silence means you should check the volume, audio output and MIDI receive channel. Disable Omni on other voices if they double the sound.
- After an unexpected unplug, release any sustained sound on the instrument and reconnect. The app only sends timestamped Note On and Note Off messages. It never writes presets, sends SysEx, selects programs or updates firmware.

## Development checks

From this directory in the custom repository, run these commands on macOS.

```sh
node sync-engine.mjs --check
swiftc Studio/Engine.swift Studio/Instrument.swift Tests/main.swift -o /tmp/fm1-check
/tmp/fm1-check
```

After editing the shared tracker, melody code or bridge, run `node sync-engine.mjs` and commit the generated Composer.txt. The Xcode build uses the checked-in copy. The optional `--hardware` flag plays four bars over a connected FM-1. With `--hardware --input-score /path/to/fixture-score.json` it plays the full simulator test score instead.

For the simulator vision check, put a portrait test image named `fixture.jpg` in the simulator app's Documents directory and launch the Debug build with `--vision-test`. Check the overlay and the resulting `fixture-score.json` in Documents. The fixture path is excluded from physical device builds. A simulator check cannot verify physical iPhone USB routing.
