"""Santa Monica Civic Auditorium (Welton Becket & Associates, 1958): the precast-concrete
brise soleil that wraps the main hall.

The screen is a Flemish-bond-like weave: every course alternates one WIDE horizontal opening
with one NARROW tall slot, and each course is shifted half a repeat, so every slot sits
centred over (and under) the middle of a wide opening. The slot is taller than the wide
opening, so the horizontal bars step around it; where two wide openings stack, the band
between them is thicker than a single bar.

Measured on the face-on 2023 photo in the National Register nomination (photo 10,
Section 9-end p. 60; see ../santa-monica-civic/SOURCES.md) by folding ~60 repeats onto one
averaged tile (10x supersampled). Photo pixels, P = one repeat (wide + slot):
    P (repeat, wide + slot)     44.78 px      course pitch R   17.22 px  (R/P = 0.3845)
    wide opening                30.1 x 12.4   slot opening      8.7 x 16.6
    vertical bar                 3.0          horizontal bar    2.7
    wide and slot share one centreline per course; next course shifted P/2
Centreline cells (opening + one bar), as fractions of P:
    wide cell  0.739 x 0.337      slot cell  0.261 x 0.431      (0.337 + 0.431 = 2R/P)
    stacked wide cells leave a solid strip R - Hw = 0.0473 P (the thick band).
Coping (top edge): its underside lies 0.031 P above the centreline of the top course,
which is a wide-centred course, so the top course shows only its lower part.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coasterlib as cl
from shapely.geometry import box, MultiPolygon

SLUG = 'santa-monica-civic'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), SLUG)

# ---- measured spec (fractions of the repeat P) -----------------------------------------
P_PX = 44.78
R  = 17.22 / P_PX            # course pitch
WW = (30.1 + 3.0) / P_PX     # wide cell width   (opening + vertical bar)
WS = 1.0 - WW                # slot cell width   (8.7 + 3.0 px)
HW = (12.4 + 2.7) / P_PX     # wide cell height  (opening + horizontal bar)
HS = 2 * R - HW              # slot cell height  (16.6 + 2.7 px)
COPING = 1.4 / P_PX          # coping underside above the top (wide-centred) course centre


def pattern(nx=8, ny=14):
    """Unscaled screen, repeat P = 1, origin = centre of a wide opening on an 'even' course
    (even course: wide centred on integer x, slot on half-integer x; odd course swapped).
    Returns (cells, solids): opening cells and the solid strips between stacked wide cells."""
    cells, solids = [], []
    for r in range(-ny, ny + 1):
        y = r * R
        sh = 0.5 if r % 2 else 0.0
        for k in range(-nx, nx + 1):
            xw = k + sh
            xs = k + sh + 0.5
            cells.append(box(xw - WW / 2, y - HW / 2, xw + WW / 2, y + HW / 2))
            cells.append(box(xs - WS / 2, y - HS / 2, xs + WS / 2, y + HS / 2))
            # band between this wide cell and the wide cells of the course above
            # (they overlap in x by WW - 1/2 on each side of the slot above)
            for sgn in (-1, 1):
                x0 = xw + sgn * WS / 2
                x1 = xw + sgn * WW / 2
                solids.append(box(min(x0, x1), y + HW / 2, max(x0, x1), y + R - HW / 2))
    return cells, solids


def place(P, cx=0.0, cy=0.0):
    """Pattern at repeat P mm, with pattern point (cx, cy) (in P units) at the coaster centre."""
    cells, solids = pattern()
    f = lambda g: cl.T(g, scale=P, dx=-cx * P, dy=-cy * P)
    # cells go in as ONE MultiPolygon: coasterlib unions a plain list, which would merge
    # the abutting cells into a single opening
    keep = cl.OUTER.buffer(P)
    cells = [c for c in map(f, cells) if c.intersects(keep)]
    solids = [s for s in map(f, solids) if s.intersects(keep)]
    return MultiPolygon(cells), solids


OPTIONS = [
    # A: the repeat at the scale where a 2.0 mm strut equals the real bar (3.0 px of 44.78)
    dict(slug=SLUG + '-A', title='Santa Monica Civic - brise soleil',
         P=30.0, cx=0.5, cy=0.0,
         note='The weave at true bar proportion (2 mm bar = the real bar): 3 repeats across, slot centred.'),
    # B: close on two repeats, centred between courses, slot on the axis
    dict(slug=SLUG + '-B', title='Santa Monica Civic - brise soleil, close',
         P=46.0, cx=0.5, cy=R / 2,
         note='Two repeats across: the tall slot interlocking with the wide openings.'),
    # C: the top of the screen: the coaster's top border stands in for the coping, at the
    #    measured offset, so the top course is cut exactly as on the building
    dict(slug=SLUG + '-C', title='Santa Monica Civic - screen under the coping',
         P=25.0, cx=0.5, cy=None,
         note='Top border = the coping: the top course is cut where the real coping cuts it.'),
]


def resolve(o):
    if o['cy'] is None:   # coping registration: border inner edge (46 mm) = coping underside
        # pattern row 0 is wide-centred; put its centre at 46 - COPING*P, i.e. cy below
        o = dict(o, cy=-(cl.INNER_HALF / o['P'] - COPING))
    return o


def build_all():
    os.makedirs(OUT, exist_ok=True)
    res = {}
    for o in OPTIONS:
        o = resolve(o)
        cells, solids = place(o['P'], o['cx'], o['cy'])
        res[o['slug']] = cl.build(OUT, o['slug'], o['title'], cells=cells, solids=solids,
                                  note=o['note'])
    return res


if __name__ == '__main__':
    build_all()
