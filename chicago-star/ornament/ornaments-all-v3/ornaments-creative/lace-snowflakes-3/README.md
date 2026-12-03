# Lace Chicago snowflakes, set C: the whole flake is a Chicago star

Each flake's outline is one big six-pointed Chicago star (inner/outer 0.36, point up),
built only from small exact Chicago stars joined point to point like the coaster mesh.
Struts 0.8 mm, 2.4 mm thick, print flat with no supports. Hang from the top star.

| file | design | size |
|---|---|---|
| lace-C1-star-lace.stl | 73 stars, 4.7 mm, big star filled | 87 x 100 mm |
| lace-C2-fine-star-lace.stl | 133 smaller stars (3.3 mm), points two stars wide | 87 x 100 mm |
| lace-C3-star-window.stl | lace points and rim with six openings from the notches, centre star on spokes | 87 x 100 mm |
| lace-C4-star-rings.stl | six lace points round an open heart with a ring and centre star | 87 x 100 mm |
| lace-C5-graded-star.stl | 31 stars, 9.6 mm at the heart tapering to 4.8 mm at the tips | 92 x 107 mm |

Every piece: one watertight body, no faces under 45 deg, no mid-air islands, no thin
joints, no gaps under 0.8 mm (see the _check.txt files). Source: ../src/star_shapes.py

**Update 2026-11-30, solid joints:** where two stars meet tip to tip, the joint is now
filled to at least 1.6 mm wide (four 0.4 mm lines) so the slicer prints it as shared
material, not two outlines that barely touch. The fill runs only between the two hole
tips, so every star hole is unchanged. Each `_check.txt` lists the narrowest joint.
