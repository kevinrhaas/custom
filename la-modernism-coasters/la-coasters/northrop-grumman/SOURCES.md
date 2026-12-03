# Northrop Grumman (Space Park, Redondo Beach): E2 tower screen

**Lattice:** the perforated precast concrete screen around the glass curtain wall of the 1967
E2 tower (A. C. Martin & Associates, project architect Craig Sturm). The LA Conservancy calls
it the campus's most distinctive building: a screen "of highly elongated hexagonal openings".

## Photo used

- LA Conservancy, Northrop Grumman page, hero photo "courtesy Architectural Resources Group":
  https://www.laconservancy.org/wp-content/uploads/2022/10/NorthropGrummanPlaza_ARG-scaled.jpg
  (2560 x 1920, Panasonic DMC-TZ50, 2013). Copyright Architectural Resources Group / LA
  Conservancy; used here only as a measuring reference, not redistributed beyond these crops.
- Page: https://www.laconservancy.org/learn/historic-places/northrop-grumman/
- Note: the other photo on that page (P1400101.jpg) shows the American Cement Building (a
  related-content link), not Space Park. I found no other face-on photo of E2: Wikimedia Commons,
  the A. C. Martin portfolio and CLUI have Space Park photos, but none of the tower's screen.

## Rectification

The photo looks up at the tower's long face at an angle. A homography was fitted to the
centroids of 237 openings (dark glass), each tagged with its bay/floor index (rms residual
0.8 px). A single plane cannot give the bay-to-floor aspect, so that came from the camera:
making the rectified axes perpendicular needs a focal length of 3005 px, and the EXIF focal
length (40 mm equivalent) gives 2844 px. Both put bay/floor at 0.36 (0.357 to 0.362).
`reference_facade_rectified.jpg` is the rectified face. The module was median-averaged over
170 unobstructed bays, and the edges were read on that average at half-maximum crossings.

## Measured spec (W = bay pitch, fin centre to fin centre)

| | value |
|---|---|
| floor pitch F | W / 0.36 = 2.778 W |
| opening height | 0.792 F = 2.200 W |
| spandrel band depth | 0.208 F = 0.578 W |
| opening width, top and bottom (flat) | 0.673 W |
| opening width at mid-height (side points) | 0.787 W |
| side lean | 2.97 deg off vertical, straight to the mid-height point |
| fin face width | 0.327 W at the spandrels, 0.213 W at the waist (hourglass) |
| grid | rectangular, not staggered |
| top floor | deeper band 0.80 W, then a 0.30 W recessed joint, then the attic (not used) |

The opening width readings, from top to middle, rise almost linearly (39.7 to 47.2 px at
60 px/W). So the sides are straight lines meeting at mid-height, a hexagon rather than a curve.
The bottom ends read slightly wider (0.70 W) than the top ends (0.65 W), probably from the
up-looking view, so the spec uses their mean. Each fin has a faint vertical joint down its
centre that cannot print, so it is left out.

## Options

The screen is a solid slab with holes punched through it. So each option is the field minus
the measured hexagons, passed as `solids=`, and the hourglass fins and deep spandrels are the
shape. A and B keep the measured member widths, with the thinnest (the fin waist) at 2.0 mm or
more. C follows the 2.0 mm family rule literally.

- **A: "Northrop Grumman E2 - screen"**: measured proportions, bay 10.22 mm (46/4.5, so the
  border falls on fin centres), floor 28.4 mm. That gives 9 bays by 3.2 floors, an opening
  column and a spandrel on the centre lines, and a fin waist of 2.2 mm. `reference.jpg` and
  `reference_overlay.png` show this exact crop (the top floor of the tower, bays 2 either side).
- **B: "Northrop Grumman E2 - screen, close"**: measured proportions, bay 20 mm, floor 55.6 mm.
  One whole hexagon sits in the centre with its hourglass fins, and the floors above and below
  are cut by the border.
- **C: "Northrop Grumman E2 - screen, 2 mm bars"**: zoomed out, bay 8 mm, floor 22.2 mm,
  11.5 bays by 4 floors. The fin waist and the spandrel are both 2.0 mm, with the measured
  bay/floor pitch and side angle. The openings come out about 15% taller than the real ones,
  because the real spandrel is 4.6 mm at this scale.

Built by `la-coasters/src/northrop-grumman.py`. All three print OK.
