"""Theme Building, LAX (Pereira & Luckman, 1961) - three lattice coasters.

Every number below was measured on a rectified photograph (see
../theme-building/SOURCES.md). Units are the pixels of each rectified source; each
option scales them to mm with one factor, so the photo's proportions are kept exactly.

  A  elevation  - the two crossed parabolic arches seen broadside, from the 1962 photo
                  (Commons "6207-LAX Theme Building-Restaurant.jpg"), rectified to the
                  plane of the broadside arch. X = px right of the arch axis, V = px down.
  B  plan       - the arches, saucer roof and screen-wall ring seen from directly above
                  (Esri World Imagery, zoom 20), rotated so the arches run along x / y.
                  Units: aerial px from the saucer-roof centre (y up).
  C  screen     - the perforated concrete-block screen wall that rings the building,
                  from Commons "Outside Encounter (10818495135).jpg", rectified.
                  Units: one block module = 1.

Run:  python3 theme-building.py   (writes ../theme-building/theme-building-{A,B,C}.*)
"""
import math, os, sys
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from scipy.interpolate import make_interp_spline

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coasterlib as cl

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'theme-building')

# =========================================================================================
# A - ELEVATION (1962 photo, rectified to the broadside arch's plane). (|X|, V) pairs.
# =========================================================================================
# Arch centreline. |X| <= 320: midway between the arch's outer and inner edges (column
# scans of the rectified photo). 340..420: outer edge + half the leg's thickness (the eye
# region, where arch and wing merge). >= 440: midway across the leg. Symmetric: the
# left/right halves agree to < 2 px after rectification (fit rms 0.5 px on the outer edge).
ARCH = [(0, 117.0), (20, 117.5), (40, 119.75), (60, 122.5), (80, 126.0), (100, 130.25),
        (120, 136.25), (140, 142.5), (160, 150.5), (180, 159.0), (200, 168.5), (220, 178.75),
        (240, 190.25), (260, 203.25), (280, 216.75), (300, 231.0), (320, 246.25),
        (340, 262.0), (360, 278.5), (380, 296.5), (400, 316.5), (420, 336.5), (440, 357.0),
        (460, 376.0), (480, 400.0), (500, 423.5), (560, 494.0), (640, 588.0)]
# Saucer upper band (deck edge V 261 .. underside V 296) continuing out as the wing that
# joins each leg below the eye; centreline of that member.
WING = [(0, 277.5), (130, 278.0), (170, 282.0), (200, 288.0), (237, 297.0), (270, 303.0),
        (303, 309.0), (340, 313.0), (370, 316.0), (400, 316.5)]
GLAZING_END = [(207, 290.0), (197, 336.0)]          # slanted end of the restaurant glazing band
BOWL_TOP_V = 336.0                                  # glazing band / bowl joint
BOWL = [(197, 336.0), (192, 355.0), (182, 370.0), (158, 378.0), (120, 382.5), (0, 384.5)]
DRUM = dict(half=62.0, top=238.0, base=277.5)       # dark elevator drum above the deck
CORE = dict(half=63.0, top=384.0, bottom=454.0)     # dark core cylinder under the bowl
WALL_TOP_V = 454.0                                  # top of the screen wall (ends at |X| 462)
GROUND_V = 578.0                                    # foot of the wall / pylon
PYLON = (117.0, 578.0)  # second arch, seen end-on: a vertical member on the axis


def _smooth(pts, n=200, mirror=True):
    """Even (mirrored) spline through measured (|X|, V) points -> list of (X, V)."""
    p = sorted(pts)
    if mirror:
        p = [(-x, v) for x, v in reversed(p) if x > 0] + p
    xs = np.array([a for a, _ in p]); vs = np.array([b for _, b in p])
    sp = make_interp_spline(xs, vs, k=3)
    xx = np.linspace(xs[0], xs[-1], n)
    return list(zip(xx, sp(xx)))


def elevation_pattern():
    """Centrelines of the elevation in rectified-photo px: list of (name, [(X, V), ...])."""
    L = []
    L.append(('arch', _smooth(ARCH, 400)))
    wing = _smooth(WING, 160)
    L.append(('saucer + wings', wing))
    for s in (-1, 1):
        L.append(('glazing end', [(s * x, v) for x, v in GLAZING_END]))
        L.append(('core', [(s * CORE['half'], CORE['top']), (s * CORE['half'], CORE['bottom'])]))
        L.append(('drum side', [(s * DRUM['half'], DRUM['base']), (s * DRUM['half'], DRUM['top'])]))
    L.append(('drum top', [(-DRUM['half'], DRUM['top']), (DRUM['half'], DRUM['top'])]))
    L.append(('bowl top', [(-197, BOWL_TOP_V), (197, BOWL_TOP_V)]))
    L.append(('bowl', _smooth(BOWL, 80)))
    L.append(('pylon', [(0, PYLON[0]), (0, PYLON[1])]))
    L.append(('wall top', [(-700, WALL_TOP_V), (700, WALL_TOP_V)]))
    L.append(('ground', [(-700, GROUND_V), (700, GROUND_V)]))
    return L


# A's crop: a 640 px square, X -320..320, V 30..670 (crown 12.5 mm below the top edge,
# ground 13 mm above the bottom); legs leave the sides just inside the eyes.
A_CROP = dict(x0=-320.0, v0=30.0, size=640.0)


def elev_to_mm(X, V, crop=A_CROP):
    k = 2 * cl.INNER_HALF / crop['size']
    xc = crop['x0'] + crop['size'] / 2; vc = crop['v0'] + crop['size'] / 2
    return ((X - xc) * k, (vc - V) * k)


def elevation_lines_mm(crop=A_CROP):
    out = []
    for _, pts in elevation_pattern():
        out.append(LineString([elev_to_mm(x, v, crop) for x, v in pts]))
    return out


# =========================================================================================
# B - PLAN (aerial, rotated 6.7 deg so the arches lie on x / y). Aerial px, saucer centre.
# =========================================================================================
PLAN = dict(
    deck_r=110.0,      # observation-deck disc (grey) on top of the saucer
    roof_r=192.0,      # saucer roof (white) - a circle between the star points (188 N, 197 S)
    arm_half=13.5,     # where each concave flank runs into the arch (flank asymptote 15-17 px
                       # measured; 13.5 so the flank strut closes onto the arch strut cleanly)
    fillet_r=95.1,     # radius of the concave flank (least-squares fit, rms 6 px, 8 samples)
    wall_r=295.5,      # screen-wall ring, centreline (outer face fit r 299.5, rms 1.7 px)
    arm_len=700.0,
)


def star_outline(R0=PLAN['roof_r'], w=PLAN['arm_half'], rho=PLAN['fillet_r'], n=40):
    """The saucer-roof outline: circle R0 with a concave fillet (radius rho) into each side
    of each arch (arch edges at +-w). Returns 8 flank curves + 4 circle arcs as point lists."""
    sc = math.sqrt((R0 + rho) ** 2 - (w + rho) ** 2)     # fillet centre, along the arm
    tc = w + rho
    a_t = math.atan2(tc, sc)                             # where the fillet meets the circle
    parts = []
    # fillet: from the circle tangent point out to the arch edge (s = sc, t = w)
    ang0 = math.atan2(R0 * math.sin(a_t) - tc, R0 * math.cos(a_t) - sc)   # on fillet circle
    # Beyond t = 1.5 w the flank runs alongside the arch closer than a strut width (the
    # photo's white strip there is no wider than the arch itself), so the flank is cut at
    # t = 1.5 w and eased onto the arch's centreline: its strut tapers into the arch strut
    # instead of ending in a knob or leaving a slit beside it.
    t_cut = 1.5 * w
    ang1 = -math.pi / 2 - math.acos((tc - t_cut) / rho)
    fil = [(sc + rho * math.cos(a), tc + rho * math.sin(a)) for a in np.linspace(ang0, ang1, n)]
    s_cut = fil[-1][0]
    fil += [(s_cut + 10, w * 0.95), (s_cut + 20, w * 0.5), (s_cut + 30, 0.0)]
    for k in range(4):
        th = k * math.pi / 2
        c, s = math.cos(th), math.sin(th)
        for sgn in (1, -1):
            parts.append([(c * x - s * sgn * y, s * x + c * sgn * y) for x, y in fil])
        # circle arc between this arm's +side fillet and the next arm's -side fillet
        arc = [(R0 * math.cos(th + a), R0 * math.sin(th + a))
               for a in np.linspace(a_t, math.pi / 2 - a_t, 60)]
        parts.append(arc)
    return parts


def plan_pattern():
    L = []
    L.append(('arch', [(-PLAN['arm_len'], 0), (PLAN['arm_len'], 0)]))
    L.append(('arch', [(0, -PLAN['arm_len']), (0, PLAN['arm_len'])]))
    for r, name in ((PLAN['deck_r'], 'deck'), (PLAN['wall_r'], 'wall')):
        L.append((name, list(Point(0, 0).buffer(r, 64).exterior.coords)))
    for p in star_outline():
        L.append(('roof', p))
    return L


B_SCALE = 40.0 / PLAN['wall_r']        # wall ring at r = 40 mm (6 mm inside the border)


def plan_lines_mm(scale=B_SCALE):
    return [LineString([(x * scale, y * scale) for x, y in pts]) for _, pts in plan_pattern()]


# =========================================================================================
# C - SCREEN WALL (rectified close-up). One block = 1 x 1 module (square, see SOURCES).
# =========================================================================================
SCREEN = dict(hole_w=0.725, hole_h=0.755, n=2.5)   # superellipse |x/a|^n + |y/b|^n = 1
# thinnest web = 1 - 0.755 = 0.245 module -> at a 2.0 mm web the module is 8.16 mm
C_PITCH = cl.STRUT / (1 - SCREEN['hole_h'])


def superellipse(a, b, n, cx=0.0, cy=0.0, m=72):
    pts = []
    for t in np.linspace(0, 2 * math.pi, m, endpoint=False):
        c, s = math.cos(t), math.sin(t)
        pts.append((cx + a * np.sign(c) * abs(c) ** (2 / n), cy + b * np.sign(s) * abs(s) ** (2 / n)))
    return Polygon(pts)


def screen_holes(pitch=C_PITCH, nmax=8):
    a = SCREEN['hole_w'] * pitch / 2; b = SCREEN['hole_h'] * pitch / 2
    return [superellipse(a, b, SCREEN['n'], i * pitch, j * pitch)
            for i in range(-nmax, nmax + 1) for j in range(-nmax, nmax + 1)]


def screen_cells(pitch=C_PITCH):
    # coasterlib insets each cell by STRUT/2, so pass the hole grown by STRUT/2
    return [h.buffer(cl.STRUT / 2, 16, join_style=1) for h in screen_holes(pitch)]


# =========================================================================================
OPTIONS = {
    'A': ('Theme Building - arches, elevation',
          'broadside arch, saucer, end-on arch, screen-wall top; 1962 photo, rectified'),
    'B': ('Theme Building - from above',
          'crossed arches, saucer-roof star, deck disc, screen-wall ring; aerial plan'),
    'C': ('Theme Building - screen wall',
          'concrete-block screen, 1:1 blocks, superellipse holes 0.725 x 0.755, n 2.5'),
}


def build_all(out_dir=OUT):
    res = {}
    t, n = OPTIONS['A']
    res['A'] = cl.build(out_dir, 'theme-building-A', t, lines=elevation_lines_mm(), note=n)
    t, n = OPTIONS['B']
    res['B'] = cl.build(out_dir, 'theme-building-B', t, lines=plan_lines_mm(), note=n)
    t, n = OPTIONS['C']
    res['C'] = cl.build(out_dir, 'theme-building-C', t, cells=screen_cells(), note=n)
    return res


if __name__ == '__main__':
    build_all()
