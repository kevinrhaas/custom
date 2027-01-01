# Norwalk Civic Center: sources and measurements

**Lattice:** William Allen's bronze ornamental screen at the Norwalk Civic Center (1968-69).
The LA Conservancy page describes the Superior Court's "vertical panels of ornamental metal
screen in geometric shapes" and the Los Cerritos Regional Library entrance with "a smaller
version of the same geometric screen". The screen is a field of bronze boxes hung on thin rods.
Each box is one column wide (short, medium or tall) or two columns wide (a horizontal bar),
and there are dark gaps between the boxes. The measurements come from the library entrance
screen, because it is the only face-on photo found.

## Photos

| Use | Photo | Credit / licence |
|---|---|---|
| **Measured (face-on)** | `front.jpg`, Norwalk Regional Library entrance, 1000x749 px. https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiszW-py7Bz8Tncw3V1s-Pg6pouXduR60S1HN269cd38TP7PjtysYB3cbj4DZZb8mZKknHYGVBd3F9JCAY5HBJqJd7gyEQuXl4eMUrGwWYBoOolo9GxcR_veHydrEHuRWRCBq50mogROrI/s1600/front.jpg (post: https://lalibrarytour.blogspot.com/2010/09/ , "Los Angeles Library Tour: Norwalk Regional Library", Sept 2010) | Blog author, *Los Angeles Library Tour*. No licence stated (all rights reserved). Used only as a private design reference. |
| Context (courthouse, oblique) | https://www.laconservancy.org/wp-content/uploads/2022/10/NorwalkCivicCenter_ARG-scaled.jpg | Architectural Resources Group, via the LA Conservancy. It shows the same box-and-gap screen on the court building, but too oblique and small to measure. |
| Context | the same blog post: `side.jpg` and `norwalk.jpg` (the library's side screens and the entrance) | as above |

A Wikimedia Commons search was rate-limited (HTTP 429), and no free-licence face-on photo of the screen turned up.

**Rectification.** The library photo is nearly straight-on. The only distortion is a 3 % keystone
from the camera looking up (the screen is 371 px wide at the top and 382 px at the bottom).
`cv2.getPerspectiveTransform` maps the screen's four inner frame corners (321,221), (692,221),
(315,481), (697.5,481) to a 1146 x 780 px rectangle, at a uniform 3x scale in both axes. In the
result the mullions are vertical, the column pitch is constant across the centre panel, and the
rods are straight (`reference_rectified_full.png`).

## Measured spec (px of the rectified image; P = column pitch, about 57 px)

- The screen has five frames: side panel | double centre panel | side panel, plus narrower end panels.
  The double centre panel has **6 box columns**, and each side panel has 3.
- **Column pitch:** 57 px in the centre panel. The gap centres are at x = 457, 513, 572, 629, 685,
  and the frame-side slivers are at 405 and 736. The side panels measure 58-65 px per column.
- **Gaps between boxes:** about 12 px side by side (**0.21 P**) and 12-15 px when stacked. So at
  P = 9.5-13 mm, the 2.0 mm family strut has the same proportion as the real gap.
- **Box widths:** 44-46 px for one column (0.79 P) and about 100 px for two columns (1.75 P).
- **Box heights**, from 102 boxes measured one by one: short/square 41-48 px (0.78 P), medium
  55-63 px (1.03 P), long 75-77 px (1.33 P), tall 112-121 px (2.03 P). Of the 102 boxes, 25 are
  two-column bars.
- **Rods:** a vertical rod runs down every column centre (x = 431, 487, 543, ...). Horizontal rods are
  visible running through the gaps at y = 137, 262, 392, 577 and 760.
- **Mullion between frames:** frame bar, bronze post, frame bar. The dark slivers either side are
  40 px apart (0.7 P). The screen's bottom frame bar (y ≈ 783) runs unbroken under the posts.
- **Repeat:** the left and right halves of the centre panel follow the same 3-column layout. The one
  exception is the bottom two-column bar, which straddles the joint between them. The side panels
  use the same four box sizes in a different arrangement. The right panel's first column matches the
  centre panel's first column down to y ≈ 470, and the columns differ elsewhere.
- **Not drawn:** a pendant lamp hides the area x 513-629, y 46-240 (two centre columns, near the
  top). That area is excluded (`UNKNOWN` in the module), and no option crops into it.

The full layout is `BLOCKS` in `src/norwalk-civic-center.py`, one entry per box as
(column, span, top, bottom).

**Two readings** of the same measured layout:
- *grille* (A, C): the dark gaps become the 2.0 mm struts, and each box becomes an opening of its
  true size. Bronze reads as open and shadow reads as solid, and this holds everywhere. The mullion
  posts become narrow slots and the bottom frame becomes a strut.
- *boxes* (B): the true figure and ground. The boxes are solid (`solids=`, because their shape is
  the point), the gaps are open, and the real hanger rods are the 2.0 mm struts.

Registration: `reference_overlay.png` (A), `reference_overlay_B.png` and `reference_overlay_C.png`
draw the coaster's cell edges, box outlines and rods over the rectified photo. In all three, the
lines run down the middle of the real gaps. `reference.jpg` is option A's crop with no overlay.

## Options

- **A, "Norwalk Civic Center - bronze screen":** the double centre panel's 6 columns between its
  two frames (±40 mm, 0.242 mm/px, P ≈ 13.8 mm), rows y 265-645. Gaps are drawn as struts.
  `OK`, 34 openings, the smallest has an inscribed radius of 2.5 mm.
- **B, "Norwalk Civic Center - boxes on rods":** a close-up at 0.39 mm/px (P ≈ 22 mm). The bronze
  boxes are solid, the gaps are open, and the column and horizontal rods hold them. `OK`, the
  smallest opening has an inscribed radius of 2.5 mm.
- **C, "Norwalk Civic Center - screen and mullions":** a wide view at 0.158 mm/px (P ≈ 9 mm, where the
  struts match the real gaps exactly). It shows the centre panel, both mullion posts as slots, a
  column and a half of each side panel, and the screen's bottom frame. `OK`, the smallest opening
  is 3.2 mm (the side strips).

## Hollow-box versions D, E, F (2026-12-03, Kevin)
B's reading with every bronze box drawn as a 2 mm outline (outer edge on the box face, inside open), rods and
frame bars only in the gaps. Zoom 0.50 / 0.39 / 0.30 mm per px; crop centres picked by a search for no opening
under 3.4 mm and the least extra solid along the border.
Round 2 (Kevin): crops centred on the centre panel (x 570.5 px), no frame-bar lines, horizontal rods kept only
box to box, and every outermost box on the left and right tied to the side border by one strut at its mid-height; boxes cut by the top or bottom border get none (no extra corner pieces).
Zoom/height: D 0.56 mm/px at y 528, E 0.39 at 564, F 0.265 at 486.


**F, stability rows (Kevin, 2026-12-03):** two full-width horizontal tie rows added at photo y 448 (mid-height of the long boxes) and y 504 (mid-height of the short boxes below), bridging every gap box to box and out to both borders at one height. The tall right box's own mid-height border strut was removed; it is now held by both rows. Design addition for stiffness, not on the building.
