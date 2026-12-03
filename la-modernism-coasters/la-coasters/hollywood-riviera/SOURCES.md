# Hollywood Riviera: coaster sources

**Building:** Hollywood Riviera (now the Hollywood Biltmore), 1745 N. Orange Dr., Hollywood.
Kenneth N. Lind, 1958. LA Conservancy page:
https://www.laconservancy.org/learn/historic-places/hollywood-riviera/

**Lattice:** the brise soleil across the street front. It is a row of precast vertical
blades set perpendicular to the facade, each one storey tall between the slab edges, with
faceted (zigzag) profiles. Neighbouring blades are in opposite phase. The Conservancy says
that straight on they "seem to pair into hourglasses", and obliquely they read as "elongated
stacked hexagons". This screen is the only repeating pattern that defines the building. (The
garage gate has a hexagon grille, but its date is unknown, so it is not used.)

## Photos used

1. **Pattern geometry (rectified):** Yardi Matrix property photo 1474927, a three-quarter
   street view from the north-west after the light-grey repaint.
   https://resources.yardimatrix.com/watermark/Metro%20Los%20Angeles/1000x/1474927.jpg
   (it is on https://www.yardimatrix.com/property-types/multifamily/metrolosangeles/hollywood-biltmore-1745-orange-drive-ca-90028--12815).
   Credit: "Image courtesy of Yardi Matrix". It is copyrighted and used here as a private
   design reference only. I rectified the lower storey to the facade plane:
   - Verticals: the blade-top and blade-bottom lines of that storey.
   - Horizontals: a 1-D projective fit to the eight measured gap centres (residual 0.5 px
     or less).
   - Horizontal scale: set so that the blade height matches photo 2.

   The result is `reference.jpg` (cropped to option A's field) and `reference_overlay.png`.
2. **Proportions (near-frontal):** Yardi Matrix photo 1474926, taken straight across the
   street. https://resources.yardimatrix.com/watermark/Metro%20Los%20Angeles/1000x/1474926.jpg
   Straight on, the blades are seen almost edge-on, as thin strips over the windows. This
   photo gives the pitch, the storey height and the slab depth.
3. **Context:** the Conservancy page photo, courtesy Architectural Resources Group (before the
   repaint, when the blades were dark).
   https://www.laconservancy.org/wp-content/uploads/2022/10/HollywoodRiviera_ARG-scaled.jpg

No straight-on photo shows the hourglass pattern, because the pattern exists only when the
blades are seen at an angle. The pattern geometry comes from the rectified 3/4 view. The
pitch-to-height ratio comes from the frontal view.

## Measured spec (P = blade pitch)

| quantity | value | from |
|---|---|---|
| blade clear height H (slab soffit to slab top) | 5.95 P (78.5 px / 13.2 px) | photo 2, lower storey |
| slab-edge band B between storeys | 0.85 P (11.3 px / 13.2 px) | photo 2 |
| zigzag of the dark gap between blades | half-amplitude a = 0.12 P (alternate gaps 0.15 P / 0.09 P; the 3/4 view exaggerates one side) | photo 1, rectified, 32 rows x 8 gaps |
| zigzag vertices | at 0, H/4, H/2, 3H/4, H, with straight facets between (measured 0.25-0.27, 0.49-0.51, 0.71-0.73, 0.95-0.97 H) | photo 1 (both storeys) |
| phase | adjacent gaps in opposite phase, so the blade faces alternate between wide at top/middle/bottom and wide at the quarter points. Both storeys are identical and their columns align | photo 1 |
| blade face width at 3/4 view | 0.47 P at a waist, 0.85 P at its widest | photo 1 |

The coaster draws the centreline of each dark gap as a 2 mm bar. Each opening is then one
blade face: a column of hexagons that pinch into hourglasses, and neighbouring columns
alternate phase. The slab edge is drawn as a solid band (`solids=`) because the horizontal
slab is the building's other defining element ("horizontal emphasis").

Inferred or simplified: the gap zigzag is modelled as symmetric, using the mean 0.12 P, so
the 3/4-view lighting asymmetry is not copied. Each bar is a constant 2 mm, while the real
dark gaps vary in width.

## Options (all OK: one piece, no thin spots, watertight)

- **A: "Hollywood Riviera - screen, one storey".** Pitch 11.2 mm, one full storey (66.6 mm)
  centred, with the slab and fascia bands running into the rim. Seven blade faces across.
  Smallest opening inscribed radius 3.5 mm.
- **B: "Hollywood Riviera - hourglass pair, close".** Pitch 22 mm, centred at mid-storey: one
  full hexagon in the middle and its two waists, with the neighbouring columns in opposite
  phase. Smallest opening inscribed radius 7.3 mm.
- **C: "Hollywood Riviera - two storeys at the slab".** Pitch 8.9 mm, the slab band (7.6 mm)
  centred, with the screens of both storeys above and below it. Smallest opening inscribed
  radius 3.0 mm.

Generator: `../src/hollywood-riviera.py` (`python3 hollywood-riviera.py [photo1.jpg]`; with a
photo path it also rebuilds the reference and overlay).

## Variants D-H (2026-12-03, Kevin: more major horizontals, offset major verticals)
Generator `../src/hollywood-riviera-posts.py`. Same measured screen. Major horizontals are the real slab bands
(E and F centre a whole storey so two slabs show). Major verticals are a design addition, not on the building:
solid posts as wide as the slab band (0.85 P), standing on blade-gap lines, one storey tall, every 4 blades,
shifted 2 blades between storeys. D/E at C's zoom (P 8.9 mm), F 10 mm, G 11.5 mm, H 13 mm.
