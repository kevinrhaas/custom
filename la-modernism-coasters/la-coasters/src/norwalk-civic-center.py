"""Norwalk Civic Center - William Allen's bronze entrance screen (Los Cerritos Regional
Library, 1968-69; the Conservancy page calls it 'a smaller version of the same geometric
screen' as the Superior Court next door).

The screen is a field of bronze boxes hung on a grid of thin rods: every box is one column
wide (square, short or tall) or two columns wide (a horizontal bar). The layout below was
measured block by block from the rectified, face-on photo of the library entrance
(see ../norwalk-civic-center/SOURCES.md). Units are pixels of that rectified image
(rect.png, 1146 x 780 px, the screen's inner frame = (0,0)-(1146,780)); nothing is invented,
and the one area hidden behind a pendant lamp is left out (UNKNOWN).

Two readings of the same measured layout:
  'grille'  - the dark gaps between boxes become the 2.0 mm struts and every box becomes an
              opening (cells=). At the scales used, a 2 mm strut is 15-21 % of the column
              pitch, the same share the real gaps take (12 px of ~57 px), so the openings are
              the boxes at their true size.
  'boxes'   - the true figure/ground: the boxes are solid (solids=, their shape is the point),
              the gaps are open, and the real hanger rods (vertical rod on every column
              centre, horizontal rods on the five levels seen running through the gaps) are
              the 2.0 mm struts.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coasterlib as cl
from shapely.geometry import box, LineString, MultiPolygon

SLUG = 'norwalk-civic-center'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), SLUG)

# ---- measured from the rectified photo (px) ---------------------------------------------
# Column boundaries = centres of the dark gaps between box columns. Three frames are
# covered: the left side panel (cols 0-2), the double centre panel (cols 3-8) and the right
# side panel (cols 9-11). Between frames is the mullion: frame bar, bronze post, frame bar,
# whose dark slivers sit at x = 365 / 405 and 736 / 777.
COLX = [(198, 248), (248, 306), (306, 365),
        (405, 457), (457, 513), (513, 572), (572, 629), (629, 685), (685, 736),
        (777, 835), (835, 895), (895, 944)]
FRAME_TOP, FRAME_BOT = -3, 783          # inner top / bottom frame bars of the screen
GAP = 6                                 # box face inset from a gap centre (12 px gaps)
# (first column, span 1|2, top y, bottom y) of every box, read off the rectified photo
BLOCKS = [
    (0, 1, 59, 172), (0, 1, 241, 355), (0, 1, 367, 410), (0, 1, 425, 539), (0, 1, 611, 723),
    (0, 2, 2, 44), (0, 2, 182, 227), (0, 2, 552, 596), (0, 2, 735, 779),
    (1, 1, 109, 172), (1, 1, 298, 353), (1, 1, 369, 411), (1, 1, 481, 538), (1, 1, 610, 666),
    (1, 1, 681, 723), (1, 2, 57, 100), (1, 2, 236, 283), (1, 2, 424, 469),
    (2, 1, 2, 45), (2, 1, 109, 230), (2, 1, 297, 344), (2, 1, 348, 411), (2, 1, 480, 525),
    (2, 1, 536, 611), (2, 1, 624, 666), (2, 1, 682, 779),
    (3, 1, 4, 47), (3, 1, 109, 229), (3, 1, 298, 343), (3, 1, 353, 414), (3, 1, 481, 541),
    (3, 1, 553, 598), (3, 1, 613, 669), (3, 1, 681, 725), (3, 1, 740, 780),
    (3, 2, 59, 102), (3, 2, 241, 285), (3, 2, 426, 470),
    (4, 1, 109, 230), (4, 1, 300, 357), (4, 1, 481, 527), (4, 1, 538, 613), (4, 1, 625, 669),
    (4, 1, 681, 780), (4, 2, 1, 44), (4, 2, 368, 412),
    (5, 1, 243, 357), (5, 1, 426, 541), (5, 1, 552, 597), (5, 1, 611, 725), (5, 2, 738, 780),
    (6, 1, 4, 46), (6, 1, 297, 340), (6, 1, 353, 413), (6, 1, 482, 541), (6, 1, 552, 597),
    (6, 1, 611, 669), (6, 1, 681, 724), (6, 2, 59, 101), (6, 2, 240, 284), (6, 2, 426, 470),
    (7, 1, 110, 229), (7, 1, 298, 356), (7, 1, 482, 527), (7, 1, 537, 614), (7, 1, 626, 669),
    (7, 1, 684, 780), (7, 2, 2, 45), (7, 2, 369, 413),
    (8, 1, 59, 173), (8, 1, 185, 228), (8, 1, 243, 356), (8, 1, 427, 542), (8, 1, 551, 598),
    (8, 1, 611, 725), (8, 1, 739, 780),
    (9, 1, 4, 47), (9, 1, 112, 231), (9, 1, 297, 341), (9, 1, 353, 413), (9, 1, 480, 528),
    (9, 1, 537, 614), (9, 1, 625, 668), (9, 1, 682, 780),
    (9, 2, 59, 102), (9, 2, 240, 285), (9, 2, 426, 472),
    (10, 1, 112, 173), (10, 1, 299, 356), (10, 1, 371, 413), (10, 1, 483, 542),
    (10, 1, 611, 669), (10, 1, 681, 724), (10, 2, 3, 45), (10, 2, 185, 229), (10, 2, 547, 598),
    (10, 2, 737, 780),
    (11, 1, 61, 174), (11, 1, 242, 356), (11, 1, 370, 411), (11, 1, 428, 541), (11, 1, 611, 726),
]
# hidden behind the entrance's pendant lamp in the photo: never drawn, never cropped into
UNKNOWN = box(513, 46, 629, 240)
# hanger rods seen running unbroken through the gaps
ROD_X = [222, 281, 341, 431, 487, 543, 599, 655, 711, 801, 861, 920]   # one per column
ROD_Y = [137, 262, 392, 577, 760]
FRAME_X = [372, 399, 743, 770]          # the frame bars either side of each mullion


def _levels():
    """Cell boundaries per column: midway between stacked boxes; a two-column box forces
    the same boundary in both of its columns (union-find), so cells tile without slivers."""
    per = {c: [] for c in range(len(COLX))}
    for i, (c, s, a, b) in enumerate(BLOCKS):
        for k in range(s):
            per[c + k].append((a, b, i))
    parent = {}

    def find(n):
        while parent.setdefault(n, n) != n:
            n = parent[n]
        return n
    val = {}
    for c, lst in per.items():
        lst.sort()
        for k in range(len(lst) + 1):
            if k == 0:
                v = FRAME_TOP if lst[0][0] < 20 else None
            elif k == len(lst):
                v = FRAME_BOT if lst[-1][1] > 760 else None
            else:
                gap = box(COLX[c][0], lst[k - 1][1], COLX[c][1], lst[k][0])
                # a gap that runs into the lamp-hidden area has no known midline
                v = None if gap.intersection(UNKNOWN).area > 0 else (lst[k - 1][1] + lst[k][0]) / 2
            val[(c, k)] = v
    # tie the boundaries of two-column boxes together
    for c, lst in per.items():
        for k, (a, b, i) in enumerate(lst):
            if BLOCKS[i][1] == 2 and BLOCKS[i][0] == c:
                other = [kk for kk, t in enumerate(per[c + 1]) if t[2] == i][0]
                for d in (0, 1):
                    ra, rb = find((c, k + d)), find((c + 1, other + d))
                    if ra != rb:
                        parent[ra] = rb
    groups = {}
    for n, v in val.items():
        if v is not None:
            groups.setdefault(find(n), []).append(v)
    lev = {n: (sum(groups[find(n)]) / len(groups[find(n)]) if val[n] is not None else None)
           for n in val}
    return per, lev


def pattern(reading='grille'):
    """Unscaled pattern in rectified-photo pixels (y down). Returns dict(lines, cells, solids)."""
    if reading == 'grille':
        per, lev = _levels()
        cells = []
        for c, lst in per.items():
            for k, (a, b, i) in enumerate(lst):
                c0, s = BLOCKS[i][0], BLOCKS[i][1]
                if c0 != c:
                    continue
                top, bot = lev[(c, k)], lev[(c, k + 1)]
                # next to the lamp-hidden area: stop half a gap past the box's own edge
                top = a - GAP if top is None else top
                bot = b + GAP if bot is None else bot
                cells.append(box(COLX[c0][0], top, COLX[c0 + s - 1][1], bot))
        # the screen's bottom frame bar runs on unbroken under the mullion posts
        lines = [LineString([(COLX[0][0] - 60, FRAME_BOT), (COLX[-1][1] + 60, FRAME_BOT)])]
        return dict(cells=cells, lines=lines, solids=[])
    if reading == 'boxes':
        solids = [box(COLX[c][0] + GAP, a, COLX[c + s - 1][1] - GAP, b) for c, s, a, b in BLOCKS]
        lines = [LineString([(x, FRAME_TOP), (x, FRAME_BOT)]) for x in ROD_X]
        lines += [LineString([(COLX[0][0] - 40, y), (COLX[-1][1] + 40, y)]) for y in ROD_Y]
        lines += [LineString([(x, FRAME_TOP), (x, FRAME_BOT)]) for x in FRAME_X]
        return dict(cells=[], lines=lines, solids=solids)
    if reading == 'hollow':
        # Kevin's variant of 'boxes': every box is an outline only (a STRUT-wide frame whose
        # outer edge is the box face, so the gaps keep their measured width), its inside is
        # open. Rods and mullion frame bars show only in the gaps, as on the building, where
        # they pass behind the boxes. The frames are added in build_option (strut is in mm).
        from shapely.ops import unary_union
        faces = [box(COLX[c][0] + GAP, a, COLX[c + s - 1][1] - GAP, b) for c, s, a, b in BLOCKS]
        allb = unary_union(faces)
        lines = [LineString([(x, FRAME_TOP), (x, FRAME_BOT)]) for x in ROD_X]
        lines += [LineString([(COLX[0][0] - 40, y), (COLX[-1][1] + 40, y)]) for y in ROD_Y]
        lines += [LineString([(x, FRAME_TOP), (x, FRAME_BOT)]) for x in FRAME_X]
        lines = [l.difference(allb) for l in lines]
        return dict(cells=[], lines=[l for l in lines if not l.is_empty], solids=[], frames=faces)
    raise ValueError(reading)


def hollow_struts(faces, w, rows=()):
    """Struts for the hollow-box reading inside crop window w (px), per Kevin 2026-12-03: crop centred,
    no separate frame-bar lines, and every outermost box on the left and right tied to the side border
    by ONE strut at its vertical centre (like the column-centre rods above and below the boxes).
    Kept: vertical rods (column centres) in the gaps; horizontal rods only where they run box to box."""
    from shapely.ops import unary_union
    allb = unary_union(faces)
    x0, y0, x1, y1 = w.bounds
    out, rods_h = [], []
    for x in ROD_X:
        out.append(LineString([(x, FRAME_TOP - 400), (x, FRAME_BOT + 400)]).difference(allb))
    for y in ROD_Y:
        seg = LineString([(x0 - 50, y), (x1 + 50, y)]).difference(allb)
        for g in getattr(seg, 'geoms', [seg]):
            gx0, _, gx1, _ = g.bounds
            if gx0 > x0 + 1 and gx1 < x1 - 1:          # runs box to box, not out to the border
                out.append(g)
                rods_h.append(g)
    # extra full-width rows for stability (Kevin, 2026-12-03, on F): every gap along the row is
    # bridged, box to box and out to both borders, all at one height
    for y in rows:
        seg = LineString([(x0 - 50, y), (x1 + 50, y)]).difference(allb)
        for g in getattr(seg, 'geoms', [seg]):
            out.append(g)
            rods_h.append(g)
    for b in faces:
        bx0, by0, bx1, by1 = b.bounds
        if not b.intersects(w):
            continue
        yc = (by0 + by1) / 2
        if by0 < y0 or by1 > y1:
            continue          # cut by the top/bottom border: already held there, no extra corner strut
        if not (y0 < yc < y1):
            continue
        # line the side strut up with the rod that carries on from the box's other side, if
        # there is one (Kevin: "make sure the horizontal bars are in alignment"); else mid-height
        through = [g.bounds[1] for g in rods_h if g.distance(b) < 0.6 and by0 < g.bounds[1] < by1]
        if through:
            yc = min(through, key=lambda y: abs(y - (by0 + by1) / 2))
        for side in ('L', 'R'):
            if side == 'L' and bx0 > x0:
                ray = LineString([(x0 - 50, yc), (bx0, yc)])
            elif side == 'R' and bx1 < x1:
                ray = LineString([(bx1, yc), (x1 + 50, yc)])
            else:
                continue                                   # box runs into the border itself
            inside = ray.intersection(w)
            if any(inside.intersects(c.buffer(-0.5)) for c in faces if c is not b):
                continue                                   # another box sits between it and the border
            out.append(ray)
    return [g for g in out if not g.is_empty]


def to_mm(g, cx, cy, mm_per_px):
    """Rectified-photo px (y down) -> coaster mm centred on (cx, cy) (y up)."""
    from shapely import affinity
    g = affinity.translate(g, -cx, -cy)
    return affinity.scale(g, mm_per_px, -mm_per_px, origin=(0, 0))


def window(cx, cy, mm_per_px):
    h = cl.INNER_HALF / mm_per_px
    return box(cx - h, cy - h, cx + h, cy + h)


# ---- the three options -------------------------------------------------------------------
# centre (px) and scale (mm per px) of each crop
OPTIONS = {
    # the double centre panel between its two frames (dark slivers at x 405 / 736 -> +-40 mm)
    'A': dict(reading='grille', cx=570.5, cy=455, k=80.0 / 331,
              title='Norwalk Civic Center - bronze screen',
              note='Library entrance screen, centre panel (6 box columns), gaps as struts'),
    # close-up, true figure/ground: solid boxes on their hanger rods
    'B': dict(reading='boxes', cx=571, cy=440, k=0.39,
              title='Norwalk Civic Center - boxes on rods',
              note='Close-up: bronze boxes solid, gaps open, hanger rods as struts'),
    # wide: the centre panel, both mullions and parts of both side panels, down to the sill
    'C': dict(reading='grille', cx=570.5, cy=532, k=0.158,
              title='Norwalk Civic Center - screen and mullions',
              note='Wide crop: centre panel, both mullion posts, side panels, bottom frame'),
    # Kevin, 2026-12-03: B with hollow boxes (outlines only), at three zooms; centred on the centre
    # panel (cx 570.5); zoom and height picked by search for no opening under 3.5 mm
    'D': dict(reading='hollow', cx=570.5, cy=528, k=0.56,
              title='Norwalk Civic Center - hollow boxes, close',
              note='Boxes as 2 mm outlines, gaps open, rods as struts; closest zoom'),
    'E': dict(reading='hollow', cx=570.5, cy=564, k=0.39,
              title='Norwalk Civic Center - hollow boxes',
              note='Boxes as 2 mm outlines, gaps open, rods as struts; about B\'s zoom'),
    'F': dict(reading='hollow', cx=570.5, cy=486, k=0.265,
              title='Norwalk Civic Center - hollow boxes, wide',
              note='Boxes as 2 mm outlines, gaps open, rods as struts; widest zoom; two added '
                   'full-width tie rows for stability',
              # added for stability (Kevin 2026-12-03): mid-height of the long boxes and of the
              # short boxes under them; the tall right box's own mid strut moves onto the lower row
              rows=(448, 504)),
}


def build_option(key, render3d=True):
    o = OPTIONS[key]
    k = o['k']
    w = window(o['cx'], o['cy'], k)
    assert not w.intersects(UNKNOWN), f'option {key} crops into the lamp-hidden area'
    p = pattern(o['reading'])
    conv = lambda gs: [to_mm(g, o['cx'], o['cy'], k) for g in gs]
    # coasterlib unions a *list* of cells (touching cells would merge into one opening),
    # so hand the cells over as one MultiPolygon, which it keeps cell by cell
    cells = MultiPolygon(conv(p['cells'])) if p['cells'] else None
    if p.get('frames'):
        # outline frame: outer edge on the box face, STRUT wide, inside open
        rings = [g.difference(g.buffer(-cl.STRUT, join_style=2)) for g in conv(p['frames'])]
        lines = hollow_struts(p['frames'], w, o.get('rows', ()))
        return cl.build(OUT, f'{SLUG}-{key}', o['title'], lines=conv(lines) or None,
                        solids=[r for r in rings], note=o['note'], render3d=render3d)
    return cl.build(OUT, f'{SLUG}-{key}', o['title'], lines=conv(p['lines']) or None,
                    cells=cells, solids=conv(p['solids']) or None,
                    note=o['note'], render3d=render3d)


if __name__ == '__main__':
    keys = sys.argv[1:] or list(OPTIONS)
    for key in keys:
        build_option(key)
