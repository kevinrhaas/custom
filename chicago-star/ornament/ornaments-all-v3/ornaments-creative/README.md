# Five creative Chicago star ornaments

![overview](overview.png)

Every star in every piece is the exact Chicago flag star (six points, inner/outer
radius 0.36, point up), only scaled, turned or moved, never stretched. Every STL is one
closed, watertight body (checked after an STL round trip), with no face shallower than
45° and nothing starting in mid-air on a 0.2 mm layer check. No supports anywhere.
Each folder has the STL(s), a preview and the check report; generators are in `src/`
(`PYTHONPATH=src python3 src/<name>.py --help`).

| # | Design | Print | Size | Assembly |
|---|---|---|---|---|
| 1 | **Faceted gem star**: a solid 3D star cut like a gem, every slice an exact star | `gem-star_half.stl` x2, flat back down | 55 x 69 x 23 mm assembled, ~13 g | Glue the halves back to back (two 1.75 mm filament pins align them); the two small rings past the top point become one 2.4 mm thread loop with a 2.4 mm hole |
| 2 | **Twisted icicle**: a star swept into a tapering spire that twists 220° | `twisted-icicle.stl`, star face down, point up | 30 x 34 x 99 mm, ~14 g solid | Hangs point down; thread through the small diamond hole across the top |
| 3 | **Star tree**: six faceted stars stacked into a fir tree, each turned 30° | `star-tree.stl`, upright | 43 x 50 x 71 mm, ~17 g solid | None. Small foot: use a brim |
| 4 | **Star of stars**: a snowflake of stars on stars, three stepped layers | `star-of-stars.stl`, flat | 56 x 61 x 4.2 mm, ~6 g | Thread through the hole in the top star |
| 5 | **Star twirler**: a star that spins inside a star frame | `star-twirler_frame.stl` + `star-twirler_star.stl`, flat | frame 69 x 80 x 3 mm, star 33 mm | Tie the star's top and bottom holes to the frame's; wind it up and it twirls. Nice in two colours |

Notes
- Star tree: under every point the ridge descends at 47° and the faces at ~76°, so the
  drooping branches print clean. The tiers drift 0.35° from an exact 30° turn each so
  the mesh stays clean; you cannot see it.
- Gem (updated 2026-11-30): the thread groove is gone. Each half has a flat 1.2 mm ring just past its top
  point and a 1.2 mm girdle under the facets, so the points have real thickness and the loop is anchored
  in solid star. Everything is vertical walls or upward facets: no supports.
- Star of stars: each small star sits on its parent's point and they cross in straight
  edges (no slivers); unrelated stars keep at least 2 mm apart.
- Twirler: the inner star is the biggest that turns a full circle with ≥ 1.3 mm
  clearance, allowing for its thickness.
