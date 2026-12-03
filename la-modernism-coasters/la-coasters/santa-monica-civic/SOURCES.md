# Santa Monica Civic Auditorium: sources and measurements

**Building:** Santa Monica Civic Auditorium, 1855 Main Street, Santa Monica. Welton Becket &
Associates, 1958. LA Conservancy page:
https://www.laconservancy.org/learn/historic-places/santa-monica-civic-auditorium/

**Lattice chosen:** the precast-concrete brise soleil on the main hall. The Conservancy page
says "The entire façade is shielded by a concrete brise soleil (sun screen) of interlocking
geometric forms." It is the element that defines the building, and every photo of the hall
shows it.

Each course alternates one wide horizontal opening with one narrow, taller vertical slot. The
next course is shifted half a repeat, so each slot sits centred above and below the middle of
a wide opening, much like a Flemish brick bond. The slot is taller than the wide opening, so
the horizontal bars step around it. Where two wide openings stack, the band between them is
thicker than a single bar.

Another candidate, not used: the entrance canopy's faceted parabolic pylons with their light
masts. They are not a lattice.

## Photos

1. **Measured photo (face-on).** National Register of Historic Places registration form,
   *Santa Monica Civic Auditorium / Belmar Neighborhood Site*, photo 10
   ("CA_Los Angeles County_Santa Monica Civic Auditorium_0010": northwest/primary façade,
   detail, camera facing southeast). Photo by **Stephen Schafer, Schaf Photo Studios**,
   14 September 2023. PDF published by the Santa Monica Conservancy:
   https://smconservancy.org/wp-content/uploads/2023/11/CA_Los-Angeles-County_Santa-Monica-Civic-Auditorium-CompleteApplication_For-Web.pdf
   (Section 9-end, p. 60; embedded image 1575 x 1050 px). Rights: the nomination's photo
   credit only. No open licence is stated, so these are reference images for personal design
   use.
   - The photo is a true elevation. Course phase drifts less than 0.6 px across 1050 px (tilt
     under 0.03°). The horizontal repeat holds at 44.78 px ± 0.2% across the whole wall, apart
     from the last ~1.5 repeats at the right-hand end condition. No perspective correction
     was needed, so the rectified image is the photo itself.
2. Cross-checks of the pattern, not measured:
   - Julius Shulman photographs, Getty Research Institute (2004.R.10), as reproduced on the
     Santa Monica Conservancy property page
     (https://smconservancy.org/property/santa-monica-civic-auditorium/):
     `gri_2004_r_10_b888_f48_002` (colour, 1958) and `gri_2004_r_10_b258_f09_012`. They
     confirm the same weave in 1958, with deep reveals.
   - LA Conservancy photos by Adrian Scott Fine, 2011
     (`WEB-SM-Civic-Center-Adrian-5.2011-6-scaled.jpg` and others on the Conservancy page).

## Measurement method

I averaged ~60 repeats from the clear part of the wall, below the coping and above the
canopy plantings, into one tile. I folded the photo modulo the measured periods with 10x
sub-pixel supersampling, then took opening edges at 50% between bar and opening grey levels.

## Measured spec (photo px; P = one repeat = wide + slot)

| quantity | px | / P |
|---|---|---|
| repeat P (wide + slot) | 44.78 | 1 |
| course pitch R | 17.22 | 0.3845 |
| wide opening w x h | 30.1 x 12.4 | 0.672 x 0.277 |
| slot opening w x h | 8.7 x 16.6 | 0.194 x 0.371 |
| vertical bar | 3.0 | 0.067 |
| horizontal bar | 2.7 | 0.060 |
| wide cell (opening + bar) | 33.1 x 15.1 | 0.739 x 0.337 |
| slot cell | 11.7 x 19.3 | 0.261 x 0.431 |
| thick band between stacked wide openings | 4.8 (bar + 2.1 strip) | 0.107 |
| course offset | P/2 | 0.5 |
| coping underside above the top course's centreline | 1.4 | 0.031 |

- The wide opening and the slot share one horizontal centreline per course (11.3 vs 11.2 px).
- The cells close exactly: slot cell height + wide cell height = 2R.
- A 2.0 mm strut equals the real bar at P = 30 mm. Option A uses that scale.

## Verification

- `reference.jpg`: the photo crop covering option A's 100 mm square (149 px, upscaled to
  900 px).
- `reference_overlay.png`: the same crop with the pattern's cell centrelines in magenta and
  the 92 mm field in cyan.
- `reference_overlay_wide.png`: the whole clear band of the wall with the coping line in cyan.
  The centrelines stay on the bars across the full width and through the top course that the
  coping cuts. They come off the bars only at the far-right end condition.

## Options (100 mm coaster, 2.0 mm struts, all print OK)

- **A, "Santa Monica Civic - brise soleil"** (P = 30 mm): the weave at true bar proportion,
  3 repeats across, with a slot on the centre.
- **B, "Santa Monica Civic - brise soleil, close"** (P = 46 mm): two repeats across, centred
  between courses, so the tall slot interlocking with the wide openings reads large.
- **C, "Santa Monica Civic - screen under the coping"** (P = 25 mm): the top border stands in
  for the coping. The top course is cut at the measured 0.031 P above its centreline, as on
  the building.

## Notes and liberties

- Real bars are about 3 px of a 44.78 px repeat. The family rule draws every bar 2.0 mm, so
  bars are true to proportion only in A. In B they read thinner than the real ones, and in C
  slightly thicker.
- The thick band where wide openings stack is real. It is drawn as `solids=` strips
  (0.047 P tall), so it stays at bar + strip at every zoom.
- Hairline construction joints, about every 3 repeats, are left out. So are the right-hand end
  bay, where the modules are adjusted to meet the frame, and the depth of the reveals.
- coasterlib note: a plain Python list passed as `cells=` is unioned first, which merges
  abutting cells into one opening. `santa-monica-civic.py` passes the cells as one
  MultiPolygon to avoid this. coasterlib was not edited.
