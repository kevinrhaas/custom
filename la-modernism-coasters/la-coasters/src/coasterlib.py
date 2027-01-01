"""Shared base for the LA landmark lattice coasters (one family, one set of numbers).

Every coaster: 100 x 100 mm square with 12 mm rounded corners (square vertical edges),
4.0 mm solid border, every lattice strut 2.0 mm wide, 4.0 mm thick, four 1.0 mm nubs under
the corners. STLs are exported in PRINT orientation: drink face on the bed (z = 0), nubs
pointing up. Previews show the drink face.

A building module describes its lattice as 2D geometry in mm, centred on (0, 0), and calls
build(). Three ways to describe it (any mix):
  lines  - centrelines (LineString / MultiLineString / list). Buffered to STRUT wide.
  cells  - the openings' centreline outlines (Polygons). Each opening becomes the cell inset
           by STRUT/2, so neighbouring cells share a STRUT-wide bar.
  solids - solid areas to add as-is (e.g. a disc or panel that the building really has).
Only the part inside the border is used, so draw the pattern past the edges.

Needs: pip install trimesh manifold3d shapely rtree scipy matplotlib pillow
"""
import math, os, sys
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import (Polygon, MultiPolygon, LineString, MultiLineString, Point, box,
                              GeometryCollection)
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from manifold3d import Manifold, CrossSection
import trimesh

# ---- family constants: do not change per building -------------------------------------
SIZE     = 100.0   # outer square, mm
CORNER_R = 12.0    # plan-view corner radius
BORDER   = 4.0     # solid border width (same as the Chicago star coaster rim)
STRUT    = 2.0     # every lattice bar
THICK    = 4.0     # body thickness
NUB_D, NUB_H = 3.2, 1.0   # feet under the corners
MIN_HOLE = 1.0     # an opening whose inscribed radius is below this is filled (would print shut)
MIN_WEB  = 1.6     # solid thinner than this anywhere is reported as a defect
RES = 32

HALF = SIZE / 2
OUTER = box(-HALF + CORNER_R, -HALF + CORNER_R, HALF - CORNER_R, HALF - CORNER_R).buffer(CORNER_R, RES)
INNER = OUTER.buffer(-BORDER, RES)                  # inner corner radius = CORNER_R - BORDER
INNER_HALF = HALF - BORDER                          # 46 mm: the lattice field is 92 x 92 mm
# nub centres: on the border midline, on the corner diagonals
_d = (HALF - CORNER_R) + (CORNER_R - BORDER / 2) / math.sqrt(2)
NUBS = [(sx * _d, sy * _d) for sx in (-1, 1) for sy in (-1, 1)]


def T(g, scale=1.0, rot=0.0, dx=0.0, dy=0.0, origin=(0, 0)):
    """Zoom/rotate/shift a pattern before it is built (strut width is applied after)."""
    if scale != 1.0:
        g = affinity.scale(g, scale, scale, origin=origin)
    if rot:
        g = affinity.rotate(g, rot, origin=origin)
    if dx or dy:
        g = affinity.translate(g, dx, dy)
    return g


def _as_geom(x):
    if x is None:
        return GeometryCollection()
    if isinstance(x, (list, tuple)):
        return unary_union([_as_geom(i) for i in x]) if x else GeometryCollection()
    return x


def lattice_2d(lines=None, cells=None, solids=None, strut=STRUT):
    """Return (solid polygon of the whole coaster face, notes)."""
    notes = []
    parts = [OUTER.difference(INNER)]
    L = _as_geom(lines)
    if not L.is_empty:
        parts.append(L.buffer(strut / 2, RES // 4, join_style=2, mitre_limit=2.5))
    if isinstance(cells, (list, tuple)):   # keep each cell separate (a union would merge neighbours)
        polys = [g for c in cells for g in (getattr(c, 'geoms', None) or [c]) if not g.is_empty]
    else:
        C = _as_geom(cells)
        polys = [] if C.is_empty else ([C] if isinstance(C, Polygon) else list(getattr(C, 'geoms', [])))
    if polys:
        open_ = unary_union([p.buffer(-strut / 2, RES // 4, join_style=2) for p in polys])
        # cells: everything inside the field that is not an (inset) opening is solid
        hull = unary_union(polys).buffer(strut / 2, join_style=2)
        parts.append(hull.difference(open_))
    S = _as_geom(solids)
    if not S.is_empty:
        parts.append(S)
    face = unary_union(parts).intersection(OUTER)
    # fill openings too small to print open
    face, filled = _fill_small_holes(face)
    if filled:
        notes.append(f'filled {filled} tiny openings (inscribed radius < {MIN_HOLE} mm)')
    # drop any loose islands (should not happen once the border is in)
    if isinstance(face, MultiPolygon):
        big = max(face.geoms, key=lambda p: p.area)
        lost = face.area - big.area
        notes.append(f'ISLANDS removed: {len(face.geoms) - 1} pieces, {lost:.1f} mm2')
        face = big
    return face, notes


def _fill_small_holes(face):
    polys = [face] if isinstance(face, Polygon) else list(face.geoms)
    out, filled = [], 0
    for p in polys:
        keep = []
        for h in p.interiors:
            hp = Polygon(h)
            if hp.buffer(-MIN_HOLE).is_empty:
                filled += 1
            else:
                keep.append(h)
        out.append(Polygon(p.exterior, keep))
    return unary_union(out), filled


def checks(face):
    """Printability numbers for the 2D face (it is a straight extrusion, so 2D = 3D)."""
    r = {}
    polys = [face] if isinstance(face, Polygon) else list(face.geoms)
    r['pieces'] = len(polys)
    r['openings'] = sum(len(p.interiors) for p in polys)
    r['solid_pct'] = 100 * face.area / OUTER.area
    # thin webs: what a MIN_WEB-wide opening (erode then dilate) removes
    opened = face.buffer(-MIN_WEB / 2, RES // 2).buffer(MIN_WEB / 2, RES // 2)
    thin = face.difference(opened).buffer(-0.05)
    thin_parts = [g for g in getattr(thin, 'geoms', [thin]) if not g.is_empty and g.area > 0.05]
    r['thin_spots'] = len(thin_parts)
    r['thin_area_mm2'] = sum(g.area for g in thin_parts)
    # does it stay one piece once the thin bits are gone? (true connectivity, not grazing contact)
    op = opened if not opened.is_empty else face
    r['pieces_after_thin_removed'] = len(getattr(op, 'geoms', [op]))
    # smallest opening
    ins = []
    for p in polys:
        for h in p.interiors:
            hp = Polygon(h)
            lo, hi = 0.0, 20.0
            for _ in range(18):
                mid = (lo + hi) / 2
                if hp.buffer(-mid).is_empty:
                    hi = mid
                else:
                    lo = mid
            ins.append(lo)
    r['min_opening_inscribed_r'] = min(ins) if ins else None
    r['ok'] = (r['pieces'] == 1 and r['pieces_after_thin_removed'] == 1 and r['thin_area_mm2'] < 1.0)
    return r


def _cs(face):
    loops = []
    for p in (face.geoms if isinstance(face, MultiPolygon) else [face]):
        p = orient(p)
        loops.append(np.array(p.exterior.coords)[:-1])
        loops += [np.array(h.coords)[:-1] for h in p.interiors]
    return CrossSection(loops)


def solid(face):
    """Manifold in print orientation: drink face z=0 on the bed, nubs up."""
    body = Manifold.extrude(_cs(face), THICK)
    r = NUB_D / 2
    prof = [(0, 0), (r, 0), (r, NUB_H * 0.55), (r - NUB_H * 0.45, NUB_H), (0, NUB_H)]
    nub = Manifold.revolve(CrossSection([prof]), 48)
    for (x, y) in NUBS:
        body = body + nub.translate([x, y, THICK - 0.01])
    return body


def to_trimesh(man):
    m = man.to_mesh()
    return trimesh.Trimesh(vertices=np.asarray(m.vert_properties)[:, :3], faces=np.asarray(m.tri_verts))


# ---- previews ---------------------------------------------------------------------------
COLOR = (31, 111, 139)   # one family colour for every preview


def draw_face(face, px=900, color=COLOR, bg=(246, 245, 242), lines_overlay=None):
    """Crisp top view of the drink face with a soft bevel shadow."""
    from PIL import Image, ImageDraw, ImageFilter
    ss = 2
    W = px * ss
    s = W / (SIZE * 1.08)

    def P(xy):
        return [(W / 2 + x * s, W / 2 - y * s) for x, y in xy]

    def poly_mask(g):
        im = Image.new('L', (W, W), 0)
        d = ImageDraw.Draw(im)
        for p in getattr(g, 'geoms', [g]):
            d.polygon(P(p.exterior.coords), fill=255)
            for h in p.interiors:
                d.polygon(P(h.coords), fill=0)
        return im
    m = poly_mask(face)
    img = Image.new('RGB', (W, W), bg)
    shadow = m.filter(ImageFilter.GaussianBlur(5 * ss))
    sh = Image.new('RGB', (W, W), (0, 0, 0))
    off = Image.new('L', (W, W), 0); off.paste(shadow, (int(1.2 * s), int(1.6 * s)))
    img = Image.composite(Image.blend(img, sh, 0.25), img, off.point(lambda v: int(v * 0.8)))
    img.paste(Image.new('RGB', (W, W), color), (0, 0), m)
    img = img.resize((px, px), Image.LANCZOS)
    return img


def preview(face, mesh, path, title, sub=''):
    from PIL import Image, ImageDraw, ImageFont
    sys.path.insert(0, os.path.dirname(__file__))
    import _render3d as r3
    top = draw_face(face, 760)
    m = mesh.copy()
    m.apply_transform(trimesh.transformations.rotation_matrix(math.pi, [1, 0, 0]))  # nubs down
    tmp = path + '.3d.png'
    r3.render([m], tmp, [(-28, -55, 'underside: nubs')], colors=['#1f6f8b'], px=380, ss=2)
    side = Image.open(tmp).convert('RGB'); os.remove(tmp)
    out = Image.new('RGB', (760 + 380 + 10, 760 + 70), 'white')
    out.paste(top, (0, 70)); out.paste(side, (770, 70 + 190))
    d = ImageDraw.Draw(out)
    f1 = ImageFont.truetype('DejaVuSans-Bold.ttf', 26); f2 = ImageFont.truetype('DejaVuSans.ttf', 16)
    d.text((16, 10), title, fill=(20, 20, 20), font=f1)
    d.text((16, 44), sub, fill=(100, 100, 100), font=f2)
    out.save(path)


def build(out_dir, slug, title, lines=None, cells=None, solids=None, note='', render3d=True):
    """Build one option: writes <slug>.stl, <slug>_preview.png, <slug>_top.png, <slug>_check.txt."""
    os.makedirs(out_dir, exist_ok=True)
    face, notes = lattice_2d(lines, cells, solids)
    rep = checks(face)
    man = solid(face)
    mesh = to_trimesh(man)
    stl = os.path.join(out_dir, slug + '.stl')
    mesh.export(stl)
    back = trimesh.load(stl)
    rep['watertight'] = bool(back.is_watertight)
    rep['bodies'] = len(back.split(only_watertight=False))
    rep['ok'] = rep['ok'] and rep['watertight'] and rep['bodies'] == 1
    rep['extents'] = tuple(round(float(v), 2) for v in back.extents)
    draw_face(face, 900).save(os.path.join(out_dir, slug + '_top.png'))
    if render3d:
        preview(face, back, os.path.join(out_dir, slug + '_preview.png'), title, note)
    txt = [f'{title}  ({slug}.stl)', note, '',
           f'family: {SIZE:.0f} mm square, {CORNER_R:.0f} mm corners, border {BORDER} mm, strut {STRUT} mm, '
           f'{THICK} mm thick, 4 nubs {NUB_D} x {NUB_H} mm',
           'print orientation: drink face on the bed, nubs up, no supports'] + \
          [f'{k}: {v}' for k, v in rep.items()] + notes
    open(os.path.join(out_dir, slug + '_check.txt'), 'w').write('\n'.join(txt) + '\n')
    print(('OK  ' if rep['ok'] else 'FAIL') + f' {slug}: ' + ', '.join(f'{k}={v}' for k, v in rep.items()))
    return face, rep
