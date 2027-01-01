# The Stuart Building - lattice sources

**Building:** The Stuart Building (Stuart Company / Stuart Pharmaceuticals plant and offices),
3360 E. Foothill Blvd, Pasadena. Edward Durell Stone, 1956-58; landscape by Thomas Church.
LA Conservancy: https://www.laconservancy.org/learn/historic-places/the-stuart-building/

**Lattice:** the white precast concrete screen (the "milky-white Persian inspired screening" in the
Conservancy text) that wraps the long facades and the end walls, with a bronze stud on every
joint. It is the only repeating pattern that defines the building; the same block is used for the
interior atrium screens. (Other candidates looked at and not used: the faceted pyramidal ceiling
coffers of the atrium, and the zig-zag wire trellises on the porch columns.)

## Photos

1. **Measured photo (face-on):** Marvin Rand, end panel of the screen beside the reflecting pool,
   c. 1958. SAH Archipedia entry "The Stuart at Sierra Madre Villa",
   https://sah-archipedia.org/node/49223 , image
   https://archipedia-images.s3.amazonaws.com/full/CA-01-037-0097_003.jpg
   Credit: Estate of Marvin Rand (all rights reserved; used here only as a measuring reference,
   so `reference.jpg` / the overlays are not for redistribution).
   The 4-block end panel is shot almost straight on. Rectified with a homography fitted to 16
   bronze studs (raw pitch 60.0 x 59.3 px, rms residual 1.0 px at 150 px per module).
2. Cross-checks (same block, colour, modern): Esoteric Survey blog,
   https://esotericsurvey.blogspot.com/2014/08/stuart-pharmaceutical-stone.html (photos of the
   south screen behind the hanging bronze dish; face-on but only ~33 px per block).
   Robert Skolmen, "Stuart Atrium.JPG", Wikimedia Commons, CC BY-SA 3.0,
   https://commons.wikimedia.org/wiki/File:Stuart_Atrium.JPG (interior screen, same block).
   Linda Dishman / LA Conservancy, page hero photo (oblique, long facade).

## Measured spec (units of the stud pitch s)

- Square grid, pitch s both ways; straight bars through every stud, width 0.15 s.
- A circle centred on every stud, centreline radius **r = 0.515 s** (radial profile of the
  D4-averaged tile of 27 modules: ring peak at 77.5 px of 150), ring width 0.065 s. Neighbouring
  circles just overlap on the grid bar, so each block shows a concave four-point star in its centre
  and a quarter-disc opening in each corner around a stud.
- Bronze stud on every interior node, diameter 0.21 s (none on the frame bars).
- The end panel is exactly 4 modules between its frame bars, which sit on grid lines.
- Coaster: every bar a 2.0 mm centreline (family rule, so grid bars and rings read the same
  weight; on the building the grid bars are ~2.3x the rings). The studs are the only `solids=`:
  they are a real, visible element (round bronze bosses) and their round shape is the point.

## Options

- **A - "Stuart Building - grille, three blocks"**: s = 31.33 mm, a star block at the centre,
  grid lines landing on the border like the panel frame. `reference.jpg` / `reference_overlay.png`
  are registered to this option (window inside the end panel, its frame on the left edge).
- **B - "Stuart Building - grille, one stud close"**: s = 47 mm, centred on one stud: its full
  ring and cross plus four whole stars (`reference_overlay_B.png`).
- **C - "Stuart Building - grille, end panel"**: s = 23.5 mm, the 4-block-wide end panel
  frame-to-frame, as in the measured photo (`reference_overlay_C.png`).

All three print OK (see `*_check.txt`). Built by `la-coasters/src/stuart-building.py`.

## Traced versions A2 and C2 (2026-12-03)
Traced from the photo Kevin supplied (`reference_kevin_photo.png`, the screen beside the reflecting pool) by
`src/stuart_trace.py`: homography on 29 stud heads (rms 1.0 px), 18 blocks averaged, re-centred for stud
parallax, 8-way symmetrised to cancel the oblique reveals, openings saved to `src/stuart_traced_cell.json`.
Check: `reference_traced_overlay.png`. True shapes: bars flare toward each stud (half-width 0.108 s near the
stud, 0.078 s mid-span); narrowest web 0.068 s. A2 (pitch 31.3 mm) keeps the true webs (min 2.14 mm); C2
(pitch 23.5 mm) shrinks the openings 0.20 mm so no web is under 2 mm. Studs fall inside the solid, so not shown.
