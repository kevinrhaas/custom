# Theme Building, LAX: sources and measurements

Pereira & Luckman, 1961. LA Conservancy page:
https://www.laconservancy.org/learn/historic-places/theme-building-lax/
("a UFO-like restaurant suspended from the center of two massive crossed arches ...
A screen wall of decorative concrete block surrounds the building").

The building's lattice is its **structure**: two crossed parabolic arches holding the
saucer. Option A shows it in elevation and option B in plan. Option C shows the second
lattice the Conservancy names, the **concrete-block screen wall**. Generator:
`../src/theme-building.py`.

## Photos used

| for | photo | credit / licence |
|---|---|---|
| A | https://commons.wikimedia.org/wiki/File:6207-LAX_Theme_Building-Restaurant.jpg (July 1962, broadside, near-level camera; 1280 px copy) | EditorASC, CC BY-SA 4.0 |
| A (cross-check) | https://commons.wikimedia.org/wiki/File:Control_towers_buildings.jpg | Andrew McMillan, public domain |
| B | Esri World Imagery, zoom 20 tiles around 33.9445 N, 118.4022 W (near-nadir aerial) | Esri, Maxar, Earthstar Geographics (used for reference measurement only) |
| C | https://commons.wikimedia.org/wiki/File:Outside_Encounter_(10818495135).jpg (2013 night close-up of the screen wall) | Sam Howzit, CC BY 2.0 |
| C (cross-check) | https://www.laconservancy.org/wp-content/uploads/2022/10/ThemeBuilding_ARG-scaled.jpg | Architectural Resources Group / LA Conservancy |

## How each photo was rectified

- **A:** The broadside arch is planar, so I fitted one homography to it. I modelled its outer
  edge as an even (symmetric) curve, then fitted the curve together with the camera's roll
  (1.2 deg) and yaw (a keystone of 2.3 % per 1000 px) to 340 edge points from both legs.
  The fit has an rms of 0.5 px, against 1.7 px without the correction. Every other
  element was measured in that rectified frame. Units are rectified px; X is measured from
  the arch axis and V points down.
- **B:** I rotated the aerial 6.7 deg so the arches run along x and y. The two arches
  measure 89.4 deg apart, so I drew them square. Elements stand at different heights, so in
  the aerial each one leans north by a different amount. I registered each element on its
  own centre: the wall ring at ground level, the saucer roof, and the deck.
- **C:** I fitted a homography to the block joints and the hole rows: 3 block columns by
  7 rows, mapped to square modules. After the warp the remaining rows fall evenly, with web
  centres every 299-302 px against 300 px expected.

## Measured spec

**A, elevation** (rectified px; the arch's half-span to the leg/wing junction is 400):
- Arch centreline: V 117 at the crown, 130 at |X| = 100, 168.5 at 200, 231 at 300,
  316.5 at 400 (where the wing joins the leg), and 423.5 at 500. The legs fall at about
  1.17 V per X.
- Eye tip at |X| about 340. The saucer and wing centreline sits at V 277.5 at the centre
  (deck edge 261, underside 296) and descends to 316.5 where it meets the leg.
- Glazing band: V 296 to 336, ends slanting from |X| 207 to 197.
- Bowl: V 336 to 384.5. Upper drum: |X| 62, top at V 238. Core: |X| 63, from V 384 to 454.
- Screen-wall top: V 454. Ground: V 578.
- The second arch is seen end-on as a vertical member on the axis.

**B, plan** (aerial px; wall-ring centreline radius 295.5):
- Deck disc: r 110.
- Saucer-roof circle: r 192 (measured 188 on the north side and 197 on the south, because
  of the lean).
- Each side of each arch has a concave flank. Its radius is 95 (least-squares fit to
  8 samples, rms 6 px), and it runs out to the arch about 266 from the centre.
- The wall ring's outer face fits r 299.5 with an rms of 1.7 px.
- Arch breadth: about 15-20 px.

**C, screen wall** (one block module = 1):
- The blocks are square modules, one hole per block, stacked in vertical columns. The
  vertical joints fall on the module lines.
- Hole: superellipse with exponent n = 2.5, 0.725 wide by 0.755 tall, centred. These are
  medians of 28 holes in the 3 flattest columns, with spread under +-0.01.
- Webs: 0.275 between columns and 0.245 between rows.

## Options (all print OK: one piece, no thin spots)

- **A, "Theme Building - arches, elevation":** a 640 px square crop of the 1962 photo
  (X -320..320, V 30..670) at 0.144 mm/px. It shows the crown, the saucer with its
  wings, the glazing band, bowl, drum and core, the end-on arch, the wall top and the
  ground. The legs leave through the sides just inside the eyes.
- **B, "Theme Building - from above":** the plan at 0.1354 mm/px, with the wall ring at
  r 40 mm, the deck disc at 14.9 mm, the roof circle at 26 mm, and four star points
  running out along the crossed arches.
- **C, "Theme Building - screen wall":** the block screen at a module of 8.16 mm, chosen so
  the thinnest web (0.245 of a module) comes out at exactly 2.0 mm. That gives 11 x 11 holes
  of 5.9 x 6.2 mm, with a hole centred on the coaster.

## Liberties and inferences (read these)

- **A, pylon placement.** The end-on arch is drawn on the axis. The photo shows it about
  10-14 px right of the axis at its foot, because that leg comes toward the camera and is
  seen in perspective. In a true elevation it lies on the axis.
- **A, symmetry.** Left and right were averaged; after rectification they differ by under
  2 px.
- **A, member widths.** Every member is a 2 mm centreline. The real arch is 9-30 px thick
  and the pylon about 30 px, so the eye openings close slightly further out than in the
  photo.
- **B, star points.** The flank is cut where it would run closer to the arch than one
  strut width (t = 1.5 x 13.5 px). From there it eases onto the arch's centreline over
  30 px, so the point merges into the arch instead of leaving a slit. Elevated parts lean
  in the aerial by up to 16 px (the arch crossing), which I removed by registering each
  element on its own centre.
- **C, module shape.** The 1:1 module is an assumption, because the rectification cannot
  fix the absolute aspect. Square blocks give near-square holes (0.725 x 0.755). The
  Conservancy photo, near eye level, gives a column-to-row pitch of 46-47 to 45-49 px,
  which agrees within about 5 %.
- **A and C, omitted details.** The 1962 photo shows cables from the arches to the saucer,
  but they are too faint to measure, so they are left out. The shallow vertical grooves of
  the block joints are surface detail and are also left out.

## Check images

- `reference.jpg` / `reference_overlay.png`: A's exact crop, with the centrelines in magenta.
- `reference_A_wide_overlay.png`: the whole rectified photo, with A's crop boxed.
- `reference_B.jpg` / `reference_B_overlay.png`: the aerial crop at B's exact field.
- `reference_C.jpg` / `reference_C_overlay.png`: a 4 x 4-module rectified crop with the
  hole outlines drawn over it.
