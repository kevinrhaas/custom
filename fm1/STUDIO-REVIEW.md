# FM1 Ambient Studio · Usability review

**Keep the first sound one tap away.** Home and Compose now let a beginner place a melody and an experienced musician refine the same notes. The strongest part of this release is the short path from hearing a hook to editing it. The biggest remaining risk is a musician losing track of which version is playing across a browser, an instrument and a published walk.

This review compares the [previous studio](https://github.com/kevinrhaas/custom/commit/91dbf71) with the web release under test. It combines an independent walkthrough, fresh Chrome checks and the project’s test results. Adoption and retention still need evidence from musicians.

## What changed and what passed

| Workflow | Evidence |
|---|---|
| First sound | Home previews songs and hooks with FM-1 samples. I chose **Try Daybreak**, placed the hook, saved the song and played it from Recent work. Leaving during loading cancelled the preview. A failed sample download could be retried. |
| Editing | Arrow keys moved between clips. Duplicating a Keys phrase that previously overwrote *Low tide* preserved it and placed the copy in bars 17–18. The editor test also exercised note entry, Undo, Redo, tempo and key changes, MIDI and WAV export, and reopening a song. |
| Projects and Library | At 390 × 844, **Play project** moved from 2,365 to 580 pixels down the page. **Mix** now jumps to the controls. At both phone and desktop widths, Enter in **Save & assign** updated the cue once and returned to Projects. The library test blocked deletion of a song in use and named the project. |
| Camera | A controlled video produced two editable camera pieces. The phone layout kept the frame, recording state, phrase progress and **Stop & save now** together during a take. |
| Publishing | With Firebase emulators, the publishing account released seven maps covering 301 jaunt versions and 19 treks, withdrew the score and restored it. Guest and second-account writes were denied. The personal cue test excluded the private title and account ID. Published notes and mix settings are public. |
| Walking in Chicago | A local copy of the 3D walk used a test release. In 1835, river ambience faded out inland and returned at the water. In 1933, all four jaunt stops selected their cues. Mute controls and fallback to the original score worked. All 707 sampled music levels were above zero across two walks. Short glitches and subjective balance still need listening tests. |

### Follow-up work prompted by the review

- **Publishing** now lists new, changed and removed maps. Expand a changed map to see affected places and stops. A deployment check distinguishes the live and preview players. A stale publication attempt failed as intended in the emulator.
- **Project recovery** now includes linked private scores, section mixes, map settings and route assignments. Recovery into a fresh browser, duplicate restore, a simulated storage failure and cloud restore passed. Built-in audio stays in the studio catalog.
- **Loop bars** rehearses a selection across all tracks. Tests covered 3/4 and 4/4, sustaining notes across the start, ending notes on time, playback edits, pause and return to normal playback.
- **Accessibility** checks found issues with camera labels, bar-number contrast and accessible names. After fixes, an automated axe scan reported no WCAG 2.0/2.1 A or AA violations on the six screens tested. A scan cannot establish complete accessibility.

**Verification limits** — The interface now distinguishes assigning a copy from changing a shared song. The silent USB warning and the recording path still need a physical device pass. The review used simulated phone widths. The walk test measured muted browser audio and did not verify a live public deployment.

## Where to invest next

| Priority | Improvement | Proposed acceptance test |
|---|---|---|
| 1 · Publishing | Show the release a particular visitor actually heard, including whether a section fell back to its original music. The player check currently tells the publisher whether the deployed code supports releases. | Change one stop. Confirm a listener hears the intended change, verify another map remains unchanged, then roll back. Repeat on a slow connection with a failed cue download. |
| 2 · Recovery | Offer named versions and compare two drafts by listening before restoring one. Keep the portable backup option. | Make two edits on separate devices. Recover each version independently and verify the cue assignments and audio without losing the newer draft. |
| 3 · Beginners | Keep a first-time user oriented from Home through placing a hook and saving. Test camera controls one-handed on a physical phone and check keyboard and screen-reader access. | With five new musicians, aim for four to hear a first sound within 10 seconds, save and reopen a variation within three minutes, and correctly identify sample versus hardware playback. |
| 4 · Experienced musicians | Add grouped clip edits and direct dragging of note lengths and velocities. Keep shortcuts discoverable and respect reduced motion. | Ask five experienced musicians to refine a four-bar phrase, move its accompaniment and compare two versions. Aim for four to finish without help and zero accidental changes to adjacent material. |

These targets are proposed benchmarks. A week later, invite participants to continue their own work. Record who returns, how quickly they resume and where they need help.
