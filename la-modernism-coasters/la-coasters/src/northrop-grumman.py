"""Northrop Grumman Space Park, Redondo Beach: the E2 tower (A. C. Martin & Associates, 1967).

Lattice: the perforated precast concrete screen that sheathes the E2 tower's glass curtain wall,
"highly elongated hexagonal openings" (LA Conservancy). Measured on the Conservancy's photo of
the tower (courtesy Architectural Resources Group, NorthropGrummanPlaza_ARG-scaled.jpg,
2560 x 1920). The long front face was rectified with a homography fitted to the centroids of 237
openings (rms residual 0.8 px); the bay/floor aspect, which one plane cannot give, was recovered
from the camera: making the rectified axes perpendicular needs f = 3005 px, against 2844 px from
the EXIF focal length (40 mm equivalent), and both give W/F = 0.36. The module was then
median-averaged over 170 bays to read the edges.

Measured spec, in units of the bay pitch W (fin centre to fin centre):
  * a plain rectangular grid, not staggered: fins run straight up, spandrels straight across
  * floor pitch F = W / 0.36 = 2.778 W
  * opening height 0.792 F = 2.200 W, so the spandrel band is 0.208 F = 0.578 W deep
  * each opening is a hexagon: flat top and bottom 0.673 W wide, the sides kink out to a point
    at mid-height where it is 0.787 W wide (each side leans 2.97 deg off vertical)
  * so each fin is an hourglass: 0.327 W wide at the spandrels, 0.213 W at its waist
  * the top floor sits under a deeper band (0.80 W) and a recessed joint, then the attic
    (not used here; see SOURCES.md)

The screen is a solid concrete slab with holes punched in it, so each option is built as the
field minus the measured openings (passed as solids=): the hourglass fins and the deep
spandrels ARE the shape. Options A and B keep the measured member widths, scaled so the
thinnest member (the fin waist) is at least the 2.0 mm family strut. Option C applies the
family rule literally: fin waist and spandrel both 2.0 mm, bay and floor pitch and the
hexagon's side angle as measured.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coasterlib as cl
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

# ---- measured ratios (units of bay pitch W) -------------------------------------------------
FLOOR    = 1 / 0.36          # floor pitch F / W
OPEN_H   = 0.792 * FLOOR     # opening height / W   (= 2.200)
END_W    = 0.673             # opening width at top and bottom / W
MID_W    = 0.787             # opening width at mid-height / W
SLOPE    = (MID_W - END_W) / OPEN_H   # widening per unit height, both sides together (0.0518)
OUT = '/mnt/project-files/la-coasters/northrop-grumman/'


def hexagon(cx, cy, a, b, h):
    """Opening: flat top/bottom of width a, width b at mid-height, height h."""
    return Polygon([(cx - a / 2, cy + h / 2), (cx + a / 2, cy + h / 2), (cx + b / 2, cy),
                    (cx + a / 2, cy - h / 2), (cx - a / 2, cy - h / 2), (cx - b / 2, cy)])


def openings(W, x0=0.0, y0=0.0, member=None, n=12):
    """The unscaled-by-construction pattern at bay pitch W mm: list of opening polygons.

    An opening is centred at (x0 + i W, y0 + j F). member=None keeps the measured member widths;
    member=m draws fin waist and spandrel both m mm wide (family-rule version) and keeps the
    pitches and the side angle.
    """
    F = FLOOR * W
    if member is None:
        h, b, a = OPEN_H * W, MID_W * W, END_W * W
    else:
        h = F - member
        b = W - member
        a = b - SLOPE * h
    return [hexagon(x0 + i * W, y0 + j * F, a, b, h) for i in range(-n, n + 1) for j in range(-n, n + 1)]


def screen(W, x0=0.0, y0=0.0, member=None):
    holes = unary_union(openings(W, x0, y0, member))
    return box(-60, -60, 60, 60).difference(holes)


OPTIONS = {
    # A: true proportions; an opening column on the centre line and a spandrel on the centre
    # line, so the field is symmetric both ways; W = 46/4.5 puts the border on fin centres
    # (9 bays x 3.2 floors, fin waist 2.2 mm)
    'A': dict(W=46 / 4.5, x0=0.0, y0=FLOOR * (46 / 4.5) / 2, member=None,
              title='Northrop Grumman E2 - screen',
              note='E2 tower precast screen at measured proportions: bay 10.2 mm, floor 28.4 mm, hexagonal openings'),
    # B: close on one opening: a whole hexagon in the centre, its neighbours and the floors above/below
    'B': dict(W=20.0, x0=0.0, y0=0.0, member=None,
              title='Northrop Grumman E2 - screen, close',
              note='one hexagonal opening and its hourglass fins, bay 20 mm, floor 55.6 mm'),
    # C: zoomed out, family rule: every member 2.0 mm at its thinnest; a fin on the centre line,
    # an opening row on the centre line (11.5 bays x 4.1 floors)
    'C': dict(W=8.0, x0=4.0, y0=0.0, member=2.0,
              title='Northrop Grumman E2 - screen, 2 mm bars',
              note='family-rule version: fin waist and spandrel 2.0 mm, measured bay/floor pitch and hexagon angle'),
}

if __name__ == '__main__':
    which = sys.argv[1:] or list(OPTIONS)
    for k in which:
        o = OPTIONS[k]
        S = screen(o['W'], o['x0'], o['y0'], o['member'])
        cl.build(OUT, f'northrop-grumman-{k}', o['title'], solids=S, note=o['note'])
