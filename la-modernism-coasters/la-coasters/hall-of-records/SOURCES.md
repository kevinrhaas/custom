# Los Angeles County Hall of Records: lattice coaster sources

**Building:** Los Angeles County Hall of Records, 320 W. Temple St. (Richard Neutra with Robert
Alexander, 1962). LA Conservancy page:
https://www.laconservancy.org/learn/historic-places/los-angeles-county-hall-of-records/

**Lattice chosen:** the "massive decorative ceramic screen": Malcolm Leland's eight-storey screen
of extruded terra-cotta units, made with Gladding, McBean. It covers the ventilation ducts beside
the records wing. The Conservancy and the Getty both name it as one of the building's signature
elements. The screen is made of vertical faceted terra-cotta units laid in horizontal courses.
Narrow dark slots separate the units, and alternate courses step sideways.

Two other lattices on the building are worth noting:
- the long vertical aluminium sun louvers on the south (office) façade, with the window mullion
  grid behind them. A near-face-on shot exists (Shulman, neutra.org image 38), but it is foreshortened
  sideways (the roofline slopes), and nothing in it gives the true module ratio. I did not use it.
- the stack-bond / vertically laid white terra-cotta tile cladding of the windowless stem. It is
  a cladding, not a screen.

## Photo used (measurement)

- **Julius Shulman, Hall of Records, screen seen from the Temple St. forecourt steps (c. 1962).**
  © J. Paul Getty Trust, Getty Research Institute, Julius Shulman Photography Archive
  (2004.R.10). The image file was taken from the Neutra Institute project page:
  https://neutra.org/project/county-of-los-angeles-hall-of-records/
  (file https://neutra.org/wp-content/uploads/2023/05/County-of-Los-Angeles-Hall-of-Records-49.jpg,
  1639 x 2048). A copy is kept here as `photo_source.jpg` for rebuilding the references.
  Copyright still applies, so it is for private reference only.
  It was taken with a view camera, so verticals stay parallel and the screen is close to face-on.
  The lower two-thirds is in full sun, which gives about 40 courses x 20 units of clean repeat.
- Unit shape check (not measured, oblique): Shulman's upward view of the same screen,
  https://neutra.org/wp-content/uploads/2023/05/County-of-Los-Angeles-Hall-of-Records-47.jpg.
  It shows the units are faceted prisms with chamfered sides, separated by open dark slots.

Other photos looked at: the Conservancy's ARG photo (south louvers, oblique),
the Getty walking-tour photo
(https://www.getty.edu/news/walking-tour-of-downtown-los-angeles-architecture/, oblique), the
iamnotastalker.com 2014 photo set (screen only seen from far away) and Wikimedia Commons
(Category:Los Angeles County Hall of Records: no screen close-up).

## Rectification and measurement

The photo needed only a small affine correction. I fitted it to the screen itself: a source
shear of dx = +0.0075·dy brings the slot phase drift over 40 courses to zero, and dy = +0.0215·dx
makes the course joints level (both measured from Fourier phase, residual 0.15 px rms). The
repeat was then measured by Fourier analysis, then by averaging the dark-slot profile over all
courses (a phase-aligned average tile):

| quantity | pixels | ratio (W = unit pitch = 1) |
|---|---|---|
| unit pitch W (slot centre to slot centre) | 13.714 px | 1 |
| course height H | 21.42 px | **1.56** (top-to-bottom range 1.557 to 1.569) |
| stagger of alternate courses | 3.76 px (phase) / 3.96 px (trough centres) | **0.28** (0.274 to 0.289): a back-and-forth step of about a quarter unit, *not* a half-bond |
| dark slot width (half-depth) | 3.8 to 4.7 px | **0.31** (0.28 to 0.34; the sunlit side's chamfer blurs it) |
| slot height | the full course | 1.56 |
| right-hand screen edge | | even courses end 0.66 W past a slot centre, odd courses 0.72 W past theirs, so the edge steps in and out with the stagger |

Limits: one unit is only about 14 px wide in the best face-on photo. Pitch, course height, stagger
and edge are solid, because they are averaged over hundreds of units. The slot width is ±0.03 W.
The units' chamfered facets cannot be resolved face-on, so they are not drawn.

Files: `reference.jpg` is the rectified face-on crop covering option A's 92 mm field (a sunlit
patch, same phase). `reference_overlay.png` has option A's centrelines in magenta and the measured
slot outlines in cyan. `reference_overlay_wide.png` shows the centrelines over about 24 units x 40
courses, with no drift. `reference_overlay_edge.png` shows option C's stepped edge over the screen's
right-hand end.

## Options

All three use the same parametric pattern (`src/hall-of-records.py`, `pattern()`), with 2.0 mm
bars and the family base.

- **A, "Hall of Records - terra-cotta screen"** (W = 10.6 mm): one bar per unit joint plus the
  course joints, so every terra-cotta unit is one opening. The field is about 8.7 units x 5.6
  courses, centred on the repeat's 180-degree centre. Check: OK.
- **B, "Hall of Records - screen, close"** (W = 21 mm): close-up of about two courses. Each unit
  and its dark slot (0.31 W) are separate openings, so the narrow slot / wide unit rhythm and the
  0.28 W step read directly. Check: OK.
- **C, "Hall of Records - screen edge"** (W = 7.5 mm): wider view that ends in the screen's stepped
  right-hand edge. The flat area beyond the edge is a deliberate `solids=` element: the plain
  wall the screen stands against. The last, partial unit in each course is about 3 mm wide,
  as measured. Check: OK.
