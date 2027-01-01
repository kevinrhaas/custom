# LA landmark lattice coasters

One TPU coaster per LA Conservancy building, 3 options each (A/B/C). `contact-sheet.png` shows them all
next to the face-on photo each lattice was traced from.

Family (src/coasterlib.py): 100 x 100 mm, 12 mm rounded corners (square vertical edges), 4 mm border,
2 mm struts, 4 mm thick, four 3.2 x 1 mm nubs under the corners. STLs are in print orientation:
drink face on the bed, nubs up, no supports. Every option is one piece with no thin spots (see *_check.txt).

Each building folder: the three STLs, `_top.png` / `_preview.png`, `_check.txt`, `reference.jpg`
(the rectified face-on photo), `reference_overlay*.png` (traced lines over the photo) and `SOURCES.md`
(photo credits, measured ratios, liberties). Reference photos are mostly copyrighted: private reference only.

Generators: `src/<building>.py` (run with python3; they import coasterlib). `src/contact.py` rebuilds the sheet.

Exceptions to the family rule:
- Northrop Grumman A and B use the real tapered bars (2.2 mm at the narrowest, wider elsewhere) and deep
  floor bands; C is the strict 2 mm version.
- Solid elements: Stuart studs, Hollywood Riviera floor slabs, Norwalk B's bronze boxes, Hall of Records C's wall band.
