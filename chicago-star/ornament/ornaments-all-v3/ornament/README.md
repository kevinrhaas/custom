# Chicago star ornament

Three versions live here.

## Wrapped star mesh (current pick)

![wrapped preview](preview_wrapped.png)

`chicago_star_ornament_wrapped.3mf` / `.stl`, made by `star_ornament_wrapped.py`.
Kevin's design: a flat coaster-style star mesh wrapped into a cylinder, with the ends
pinched closed. Every star is a flat tile, an exact Chicago star outline that is never
bent. The two rows around the middle stand upright. Above and below, each row pivots
to 45° and gets smaller, closing the ends. Where tiles meet at an angle, the tip
spikes stop just short of the meeting point and one straight, smooth bridge spans
the gap, so nothing overlaps or sticks out at the joints (`--joint-cut`). 45° cones
cap the top (with a thread-hole spire, see below) and the bottom (with a 16 mm flat foot).

- 72 mm across, 102 mm tall with the spire; ~19 g PLA; 96 stars (12 around x 8 rows)
- Stars are 13.5 mm across in the middle rows, shrinking to 6 mm next to the caps
- Print upright, no supports. The tilted rows and caps are all 45° or steeper. In the
  two upright middle rows, the top edges of the stars' side points are short
  shallow spans (up to ~6 mm) that bridge without support: an upright Chicago star
  always has them
- Check (`check_report_wrapped.txt`): one watertight body; shallow faces only in the
  upright rows (~870 mm²) plus ~80 mm² of small bridge facets
- Knobs: `--stars`, `--radius`, `--band-rows`, `--top-tilts`, `--bottom-tilts`
  (comma list, each up to 45), `--min-strut`, `--foot-radius`, `--thread-hole`

## Thread hole at the peak (round and wrapped baubles)

![thread hole close-up](preview_peak.png)

Both baubles end in a small solid spire (`finial.py`) with a 2.6 mm teardrop hole
through it for a thread or string. A hollow 45° cap can't simply turn solid at the
top (its inside ceiling would be flatter than 45°), so the spire is steeper (70°):
the cavity keeps closing at 45° and ends in a point inside the spire, and above that
point the spire is solid. The hole sits 1.6 mm above that point, with 2.3–2.6 mm of
wall on each side, and its point-up teardrop roof is 45°, so it prints cleanly with
no support. `--thread-hole` sets the hole size (raise `--peak-radius` for bigger
holes). The faceted diamond keeps its small triangle hanger.

## Faceted diamond

![faceted preview](preview_faceted.png)

`chicago_star_ornament_faceted.3mf` / `.stl`, made by `star_ornament_faceted.py`.
An eight-panel diamond (square bipyramid) whose panels all lean at exactly 45°. Each
panel is a little star coaster: a 2.2 mm rim with a triangle of true Chicago stars
(3 + 2 + 1), joined tip to tip and to the rim. The rims are the angular joins.

Because every panel leans at 45°, no edge cut into it can overhang more than 45°,
whatever its direction. So every star keeps its exact flag shape, with no roofs or
fills, including the ones next to the equator.

- 70.7 mm across the flats, 100 mm across the corners, 72.7 mm tall with the hanger; ~14 g PLA
- 44 stars, each 11 mm across (the bottom panels drop their tip star to make room for the foot)
- Print upright with no supports. The foot is a flat 14 mm square; a brim helps it stick
- Check (`check_report_faceted.txt`): one watertight body, no face under 45°. The only
  mid-air starts are the bottom inner corners of the star holes, one per star, each a
  dot that widens at 45° (same as any star cut into a wall)
- Knobs: `--size`, `--rows` (stars per panel side), `--sides` (6 = hexagonal diamond),
  `--rim`, `--min-strut`, `--foot`, `--hanger-hole`

## Round onion version (first draft)

A Christmas ornament made of connected Chicago flag stars, meshed the same way as the
star coaster (`../chicago_star_mesh_5x5-v2.stl`): six-pointed star holes on a
triangular lattice, 2 mm-class struts, neighbouring tips overlapping into joints.

![preview](preview.png)

| File | What |
| --- | --- |
| `chicago_star_ornament.3mf` / `.stl` | print-ready mesh, upright as printed |
| `star_ornament.py` | parametric generator (all sizes are flags; `--help`) |
| `check_mesh.py` | manifold + overhang + layer-by-layer support check |
| `check_report.txt` | check output for the committed mesh |

## Printing

Print upright, as exported: flat foot on the bed, thread spire on top. **No supports, no
brim needed** (the foot is a 22 mm disc; add a brim if your bed is slick).
0.4 mm nozzle, 0.2 mm layers; 3+ walls so the 1.2–2 mm struts print solid.
About 77.6 mm across, 107 mm tall including the spire, ~21 g of PLA.

## Why this shape

A true sphere can't print without supports: its top and bottom are flatter than 45°.
So the body is a sphere band closed by two cones that rise at 46°, an onion/finial
bauble. Every shell surface is at least 46° from horizontal.

The stars are cut through that shell. Where the wall is near vertical (around the
widest part), some hole tops would be flatter than 45°; the generator finds those on
a raster of the unrolled pattern and gives them pointed 45° roofs (the FDM
"teardrop" trick). The star holes themselves keep their shape; the roofs land mostly
in the gaps between stars, as small gothic arches.

The star layout is a conformal map of a flat triangular lattice onto the bauble, so
each star stays a true Chicago star and all six of its tips still touch neighbours;
the stars shrink toward the top and bottom (12 around, 108 in all).

## Checks (`python3 check_mesh.py chicago_star_ornament.stl`)

- One body, watertight, consistent winding (manifold).
- Overhangs: no face shallower than 45° except 2 slivers with ~0 mm² area.
- Layer check (0.2 mm): 84 spots start in mid-air. They are the top inner corner of
  each star hole, one per star, where the material comes to a downward 90° point. No
  star-shaped hole in a wall can avoid it; each starts as a dot under 0.4 mm² and
  widens at 45°, which bridges fine without support.

## Regenerate

```
pip install numpy scipy shapely manifold3d trimesh scikit-image pillow mapbox_earcut rtree
python3 star_ornament.py --diameter 76 --stars 12 --out chicago_star_ornament
python3 check_mesh.py chicago_star_ornament.stl
```

Useful knobs: `--diameter`, `--stars` (around each row), `--min-strut`, `--thickness`,
`--hole-frac` (star size vs spacing), `--thread-hole`, `--peak-radius`, `--cone-slope`.
