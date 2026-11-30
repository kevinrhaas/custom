# Chicago star ornament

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

Print upright, as exported: flat foot on the bed, hanger on top. **No supports, no
brim needed** (the foot is a 22 mm disc; add a brim if your bed is slick).
0.4 mm nozzle, 0.2 mm layers; 3+ walls so the 1.2–2 mm struts print solid.
About 77.6 mm across, 108 mm tall including the hanger, ~21 g of PLA.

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
`--hole-frac` (star size vs spacing), `--hanger-hole`, `--cone-slope`.
