"""Los Angeles County Hall of Records (Neutra & Alexander, 1962): Malcolm Leland's
eight-storey extruded terra-cotta screen (made with Gladding, McBean), as a lattice coaster.

Measured from Julius Shulman's photograph of the screen (Shulman Photo Archive, Getty Research
Institute; published by the Neutra Institute as "County-of-Los-Angeles-Hall-of-Records-49.jpg").
That view is nearly face-on (view camera, verticals parallel). It was rectified with a small
affine correction fitted to the screen itself (zero slot drift over 40 courses, level course
joints). Then the repeat was measured by Fourier phase over ~40 courses x 20 units:

  W  unit pitch (slot centre to slot centre)      13.714 px   = 1
  H  course height                                21.42 px    = 1.56 W
  stagger: every other course is shifted 0.28 W (fundamental phase 0.274 W,
           slot-trough centres 0.289 W), so the courses zig-zag back and forth by about
           a quarter unit (NOT a half-bond)
  slot (the dark gap between two units)            ~0.31 W wide (half-depth width 0.28-0.34 W),
           running the full course height
  right-hand edge of the screen: even courses end 0.66 W past a slot centre, odd courses
           0.72 W past theirs, so the edge steps in and out with the stagger

Coordinates: the pattern is built in photo units (u right, v DOWN, W = 1, course k spans
v in [kH, (k+1)H]; even-course slot centres at u = j, odd-course ones at u = j - 0.28) and is
then flipped to the coaster's y-up mm frame. The 180-degree rotation centre of the repeat is
(u = -0.14 + n/2, v = course joint); options A and B are centred on it.

Run:  python3 hall-of-records.py          (builds the three options + reference images)
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union
from shapely import affinity
import coasterlib as cl

SLUG = 'hall-of-records'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), SLUG)

# ---- the measured spec (unit pitch W = 1) ----------------------------------------------
H = 1.56          # course height / unit pitch
STAG = 0.28       # odd courses sit this far LEFT of even ones (photo view)
SLOT = 0.31       # dark slot width
EDGE = {0: 0.66, 1: 0.72}   # right-hand screen edge: distance past the course's own slot centre

# ---- photo registration (rectified frame of photo_source.jpg) ----------------------------
PH_SRC = os.path.join(OUT, 'photo_source.jpg')
PH_KX, PH_KY, PH_X0, PH_Y0 = 0.0075, 0.0215, 760, 560   # src = (X0 + X + KX*Y, Y0 + KY*X + Y)
PH_Q, PH_P = 13.714, 21.42      # px per W, px per course
PH_U0, PH_V0 = 1.089, 1.576     # rect px of u = 0 (an even-course slot centre), v = 0 (a joint)
# a patch in the middle of the sunlit screen to use as the reference: u, v of its centre
REF_U, REF_V = 12 - 0.14, 22 * H


def offset(k):
    return 0.0 if k % 2 == 0 else -STAG


def pattern(u0, u1, k0, k1, mode='joints', edge_after=None):
    """The screen in photo units. mode 'joints': one bar per unit joint (slot centre) plus
    the course joints, so every terra-cotta unit is one opening. mode 'units': the slot is
    drawn as its own narrow cell beside each unit (unit and slot both open, at the measured
    widths). edge_after: index of the last slot before the screen's right-hand edge (that
    edge is then drawn, stepping with the stagger, and returned separately).
    Returns (lines, cells, edge_poly) in photo units, v down."""
    lines, cells, edge_pts = [], [], []
    for k in range(k0, k1):
        o = offset(k)
        va, vb = k * H, (k + 1) * H
        right = u1
        if edge_after is not None:
            right = edge_after + o + EDGE[k % 2]
            edge_pts += [(right, va), (right, vb)]
        if mode == 'joints':
            lines.append(LineString([(u0, va), (right, va)]))
            for j in range(math.floor(u0 - o) - 1, math.ceil(right - o) + 2):
                x = j + o
                if u0 - 1 <= x <= right - 1e-6:
                    lines.append(LineString([(x, va), (x, vb)]))
            if edge_after is not None:
                lines.append(LineString([(right, va), (right, vb)]))
        else:
            for j in range(math.floor(u0 - o) - 2, math.ceil(u1 - o) + 2):
                x = j + o
                cells.append(box(x - SLOT / 2, va, x + SLOT / 2, vb))           # the slot
                cells.append(box(x + SLOT / 2, va, x + 1 - SLOT / 2, vb))       # the unit
    if edge_after is not None:
        lines.append(LineString([(u0, k1 * H), (edge_pts[-1][0], k1 * H)]))
        # the wall beyond the stepped edge
        poly = Polygon(edge_pts + [(u1 + 5, k1 * H), (u1 + 5, k0 * H)])
    else:
        poly = None
    return lines, cells, poly


def to_mm(g, W, uc, vc):
    """photo units (v down) -> coaster mm (y up), with (uc, vc) at the coaster centre."""
    if g is None:
        return None
    if isinstance(g, list):
        return [to_mm(x, W, uc, vc) for x in g]
    g = affinity.translate(g, -uc, -vc)
    g = affinity.scale(g, W, -W, origin=(0, 0))
    return g


def window(W, uc, vc, pad=1.5):
    half = 50.0 / W + pad
    return (uc - half, uc + half, math.floor((vc - half) / H), math.ceil((vc + half) / H))


# ---- the three options ---------------------------------------------------------------
OPTIONS = {
    # A: every unit one opening, ~9 units across -- the screen as you see it from the plaza
    'A': dict(title='Hall of Records - terra-cotta screen', W=10.6, uc=0.36, vc=0.0,
              mode='joints',
              note='Leland screen: one opening per unit, courses 1.56 W, stagger 0.28 W; W = 10.6 mm'),
    # B: close-up, slots drawn at their measured width beside each unit
    'B': dict(title='Hall of Records - screen, close', W=21.0, uc=0.36, vc=0.0, mode='units',
              note='two courses, unit + dark slot (0.31 W) each open; W = 21 mm'),
    # C: wider, with the screen's stepped right-hand edge and the wall beyond it
    'C': dict(title='Hall of Records - screen edge', W=7.5, uc=None, vc=0.0,
              mode='joints', edge=True,
              note="screen's stepped right edge against the solid wall; W = 7.5 mm"),
}


def option_geometry(key):
    o = OPTIONS[key]
    W, vc = o['W'], o['vc']
    uc = o['uc']
    edge_after = None
    if o.get('edge'):
        # put the even-course edge ~33 mm right of centre
        edge_after = 0
        uc = edge_after + EDGE[0] - 33.0 / W
    u0, u1, k0, k1 = window(W, uc, vc)
    lines, cells, wall = pattern(u0, u1, k0, k1, o['mode'], edge_after)
    lines = to_mm(lines, W, uc, vc)
    cells = to_mm(cells, W, uc, vc)
    wall = to_mm(wall, W, uc, vc)
    return dict(lines=lines or None, cells=cells or None, solids=wall, W=W, uc=uc, vc=vc)


def border_report(key):
    """distance of every bar parallel to the border from the inner border edge (sliver check)"""
    g = option_geometry(key)
    xs, ys = set(), set()
    for ln in (g['lines'] or []):
        (x0, y0), (x1, y1) = ln.coords[0], ln.coords[-1]
        if abs(x0 - x1) < 1e-6 and min(y0, y1) < 46 and max(y0, y1) > -46:
            xs.add(round(x0, 2))
        if abs(y0 - y1) < 1e-6 and min(x0, x1) < 46 and max(x0, x1) > -46:
            ys.add(round(y0, 2))
    for c in (g['cells'] or []):
        a, b, c2, d = c.bounds
        xs |= {round(a, 2), round(c2, 2)}; ys |= {round(b, 2), round(d, 2)}
    gap = lambda s: min([46 - abs(v) for v in s if abs(v) < 46] or [99])
    return gap(xs), gap(ys)


# ---- reference images -----------------------------------------------------------------
def rectified(w_px, h_px, ua, va, up):
    """rectified photo patch: (ua, va) = top-left in photo units; up = output px per rect px"""
    import cv2
    from PIL import Image
    im = np.asarray(Image.open(PH_SRC).convert('RGB')).astype(np.float32)
    X0r = PH_U0 + ua * PH_Q
    Y0r = PH_V0 + va * PH_P / H
    Xs, Ys = np.meshgrid(X0r + np.arange(w_px) / up, Y0r + np.arange(h_px) / up)
    mx = (PH_X0 + Xs + PH_KX * Ys).astype(np.float32)
    my = (PH_Y0 + PH_KY * Xs + Ys).astype(np.float32)
    return cv2.remap(im, mx, my, cv2.INTER_CUBIC)


def make_references():
    from PIL import Image, ImageDraw
    # A field: 92 mm square of option A, in photo units
    o = OPTIONS['A']
    W, uc, vc = o['W'], o['uc'], o['vc']
    # place option A's pattern on a sunlit patch of the screen: same phase, shifted by whole
    # repeats (2 courses vertically, 1 unit horizontally) so the overlay registers
    du = round(REF_U - uc); dk = 2 * round((REF_V - vc) / (2 * H))
    ucr, vcr = uc + du, vc + dk * H
    half = 46.0 / W
    S = 900
    up = S / (2 * half * PH_Q)
    patch = rectified(S, S, ucr - half, vcr - half, up)
    img = Image.fromarray(np.uint8(np.clip(patch, 0, 255)))
    img.save(os.path.join(OUT, 'reference.jpg'), quality=92)
    # overlay: option A centrelines, plus the measured slot outline (dashed look: thin)
    ov = img.copy().convert('RGB')
    d = ImageDraw.Draw(ov)
    u0, u1, k0, k1 = ucr - half - 1, ucr + half + 1, math.floor((vcr - half) / H) - 1, math.ceil((vcr + half) / H) + 1
    lines, _, _ = pattern(u0, u1, k0, k1, 'joints')
    P = lambda u, v: ((u - (ucr - half)) * PH_Q * up, (v - (vcr - half)) * PH_P / H * up)
    for ln in lines:
        d.line([P(*c) for c in ln.coords], fill=(255, 40, 160), width=4)
    _, cells, _ = pattern(u0, u1, k0, k1, 'units')
    for c in cells[::2]:   # slot cells only
        a, b, c2, e = c.bounds
        d.rectangle([P(a, b), P(c2, e)], outline=(40, 230, 255), width=2)
    ov.save(os.path.join(OUT, 'reference_overlay.png'))
    # wide overlay over most of the sunlit screen (shows there is no drift)
    upw = 3.0
    ua, va, uw, vh = -0.5, 2 * H, 24.0, 40 * H
    wide = rectified(int(uw * PH_Q * upw), int(vh * PH_P / H * upw), ua, va, upw)
    wimg = Image.fromarray(np.uint8(np.clip(wide, 0, 255))).convert('RGB')
    d = ImageDraw.Draw(wimg)
    lines, _, _ = pattern(ua - 1, ua + uw + 1, 2, 42, 'joints')
    Pw = lambda u, v: ((u - ua) * PH_Q * upw, (v - va) * PH_P / H * upw)
    for ln in lines:
        d.line([Pw(*c) for c in ln.coords], fill=(255, 40, 160), width=2)
    wimg.save(os.path.join(OUT, 'reference_overlay_wide.png'))
    # right-hand edge overlay for option C
    upe = 6.0
    ua, va, uw, vh = 18.0, 20 * H, 9.0, 8 * H
    e = rectified(int(uw * PH_Q * upe), int(vh * PH_P / H * upe), ua, va, upe)
    eimg = Image.fromarray(np.uint8(np.clip(e, 0, 255))).convert('RGB')
    d = ImageDraw.Draw(eimg)
    lines, _, wall = pattern(ua - 1, ua + uw + 1, 20, 28, 'joints', edge_after=25)
    Pe = lambda u, v: ((u - ua) * PH_Q * upe, (v - va) * PH_P / H * upe)
    for ln in lines:
        d.line([Pe(*c) for c in ln.coords], fill=(255, 40, 160), width=3)
    eimg.save(os.path.join(OUT, 'reference_overlay_edge.png'))


def main(which='ABC', refs=True):
    os.makedirs(OUT, exist_ok=True)
    res = {}
    for key in which:
        o = OPTIONS[key]
        g = option_geometry(key)
        bx, by = border_report(key)
        print(f'{key}: nearest parallel bar to inner border edge: x {bx:.2f} mm, y {by:.2f} mm')
        res[key] = cl.build(OUT, f'{SLUG}-{key}', o['title'], lines=g['lines'], cells=g['cells'],
                            solids=g['solids'], note=o['note'])
    if refs:
        make_references()
    return res


if __name__ == '__main__':
    main(*(sys.argv[1:2] or ['ABC']))
