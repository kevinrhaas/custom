# Chicago snowflakes

![overview](overview.png)

Five flat, six-fold snowflakes made only of exact Chicago stars (inner/outer 0.36, point
up; scaled and moved, never stretched) and straight struts. Struts always run along a
star's own point axis, so where a strut meets a star it flows out of the point at an
open angle: no slivers or shards. Three stepped heights (struts 2.2 mm, stars 3.0 mm,
centre star 3.8 mm) make the stars stand up like crystals.

| # | Design | Size |
|---|---|---|
| 1 | Stellar dendrite: arms with paired branches, a star on every tip and junction | 75 x 87 mm |
| 2 | Fern: long arms with four pairs of fronds each, all ending in stars | 80 x 92 mm |
| 3 | Sectored ring: a hexagon ring links the arms, star crown on each arm | 73 x 84 mm |
| 4 | Star fractal: stars on stars, outer stars chained into a ring | 64 x 73 mm |
| 5 | Star lace: hexagon plate pierced with star windows, stars on every corner and edge | 62 x 71 mm |

Print flat, no supports, 0.4 mm nozzle, 0.2 mm layers. Hang from the hole in the top
star. Checks (`*_check.txt`, after an STL round trip): every piece is one watertight
body, no face under 45°, nothing starts in mid-air, no neck under 1 mm, no gap under
0.8 mm between features. Generator: `../src/snowflakes.py` (with `snowlib.py`,
`starlib.py`).
