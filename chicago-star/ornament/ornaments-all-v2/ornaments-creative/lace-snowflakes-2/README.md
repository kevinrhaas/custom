# Lace Chicago snowflakes, sets A and B

Same coaster star mesh as `../lace-snowflakes/`, thinner and more intricate. Every line
is the strut outline of an exact Chicago star (inner/outer 0.36, point up), and every
frill on the edge is a star point; nothing else is used. Struts 0.8 mm, 2.4 mm thick,
print flat with no supports. Hang by a thread through the top star.

**Set A, fine stars** (`set-A-fine/`): one small star size, 5.4 mm across on a 7.4 mm
lattice, 87 x 100 mm. A1 fern, A2 dendrite, A3 frosted hexagon, A4 frost ring, A5 star
of stars (a big Chicago star drawn in small ones).

**Set B, graded star sizes** (`set-B-graded/`): 4 to 6 star sizes per piece, from
4.8 mm up to a 19 to 26 mm centre star, 73 to 103 mm across. B1 graded arms, B2 star
fractal, B3 crown, B4 lace core with frost, B5 snow star. Stars of different sizes are
chained only along their point axes with the same tip-to-tip spike overlap as the
coaster, so every joint is the same clean joint. Branching uses forks (two points 120°
apart) because a side star on the next-door point would nearly touch the next star.

Checks (`*_check.txt`, after an STL round trip): one watertight body each, no face under
45°, nothing in mid-air, no joint thinner than 0.55 mm, no gap under 0.8 mm. 0.8 mm
struts are two lines with a 0.4 mm nozzle; for sturdier ones edit `W` in
`../src/lace_sets.py`.

**Update 2026-11-30, solid joints:** where two stars meet tip to tip, the joint is now
filled to at least 1.6 mm wide (four 0.4 mm lines) so the slicer prints it as shared
material, not two outlines that barely touch. The fill runs only between the two hole
tips, so every star hole is unchanged. Each `_check.txt` lists the narrowest joint.
