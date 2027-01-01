# Lace Chicago snowflakes (coaster star mesh)

![overview](overview.png)

Five flat snowflakes in the coaster's mesh: exact Chicago-star holes on a triangular
lattice, each outlined by a thin mitred strut running parallel to the star's edges,
neighbours joined where their point spikes overlap (as on the coaster). Each design
is a different six-fold choice of whole lattice stars, so every edge is a star outline,
with nothing clipped and no slivers. Struts 1.0 mm (the coaster's strut/spacing ratio is
~0.08; these are 0.08 to 0.10), 2.6 mm thick, about 80 x 92 mm.

| # | Design | Stars | Star size |
|---|---|---|---|
| 1 | Hex lace: a full hexagon of stars, three rings deep | 37 | 9.0 mm |
| 2 | Star of lace: centre cluster with a three-star arm on every point | 25 | 7.1 mm |
| 3 | Lace dendrite: four-star arms, a branch pair near each tip | 37 | 7.1 mm |
| 4 | Lace wreath: ring of stars, centre star, six spokes | 31 | 9.0 mm |
| 5 | Lace crystal: centre on spokes, open hexagon, two-star points | 31 | 7.1 mm |

Print flat, no supports, 0.4 mm nozzle, 0.2 mm layers (1 mm struts are two lines; a
slower outer wall helps). Hang by a thread through the top star. Checks
(`*_check.txt`, after an STL round trip): one watertight body each, no face under
45°, nothing in mid-air, no neck under 0.9 mm, no gap under 0.8 mm. Thicker struts:
`python3 ../src/lace_snowflakes.py --strut 1.2`.

**Update 2026-11-30, solid joints:** where two stars meet tip to tip, the joint is now
filled to at least 1.6 mm wide (four 0.4 mm lines) so the slicer prints it as shared
material, not two outlines that barely touch. The fill runs only between the two hole
tips, so every star hole is unchanged. Each `_check.txt` lists the narrowest joint.
