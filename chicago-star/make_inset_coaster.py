#!/usr/bin/env python3
"""Chicago star coaster: lattice shell with a snap-in colour disc.

Source pattern: custom/chicago-star/coaster-star-4mmrim-2mmstrut-latest.stl
(2.12 mm struts, 4 mm rim, 100 mm). The lattice outline is taken from that
file's mid-height section, re-centred, and merged with a fresh rim that has a
disc pocket and a snap lip. Shell is exported in print orientation:
lattice face on the bed, pocket opening facing up.

Needs: pip install trimesh manifold3d shapely rtree scipy
"""
import sys, numpy as np, trimesh, shapely
from shapely.geometry import Point
from manifold3d import Manifold, CrossSection

SRC = sys.argv[1] if len(sys.argv) > 1 else 'coaster-star-4mmrim-2mmstrut-latest.stl'
OUT = sys.argv[2] if len(sys.argv) > 2 else '.'

R_OUT     = 50.0   # coaster radius (100 mm)
R_POCKET  = 46.0   # pocket wall radius = inner edge of the 4 mm rim
LATTICE_H = 4.0    # lattice thickness (same as the current print)
DISC_T    = 1.5    # colour disc thickness
LIP       = 0.25   # snap lip: how far it sticks in (radial) and its half-height
CLEAR     = 0.10   # radial gap between disc and pocket wall
SEGS      = 360

POCKET_TOP = LATTICE_H + DISC_T          # underside of the lip
TOTAL_H    = POCKET_TOP + 2 * LIP        # rim top

def lattice_2d(path):
    m = trimesh.load(path)
    parts = m.split(only_watertight=False)
    lat = max(parts, key=lambda b: len(b.faces))      # the strut body (not the rim)
    lo, hi = lat.bounds
    lat.apply_translation(-(lo + hi) / 2)
    pl, _ = lat.section([0, 0, 1], [0, 0, 0]).to_2D(to_2D=np.eye(4))
    g = shapely.unary_union(pl.polygons_full)
    g = g.intersection(Point(0, 0).buffer(R_OUT - 0.5, 512))   # rim supplies the outer 0.5+
    return g

def to_cs(g):
    from shapely.geometry.polygon import orient
    loops = []
    for p in getattr(g, 'geoms', [g]):
        p = orient(p)  # CCW outer, CW holes, as manifold expects
        loops.append(np.array(p.exterior.coords)[:-1])
        loops += [np.array(h.coords)[:-1] for h in p.interiors]
    return CrossSection(loops)

def shell():
    cs = to_cs(lattice_2d(SRC))
    lattice = Manifold.extrude(cs, LATTICE_H)
    # rim profile in (r, z): solid ring with a 45-degree snap bump at the mouth
    prof = [(R_POCKET, 0), (R_OUT, 0), (R_OUT, TOTAL_H), (R_POCKET, TOTAL_H),
            (R_POCKET - LIP, POCKET_TOP + LIP), (R_POCKET, POCKET_TOP)]
    rim = Manifold.revolve(CrossSection([prof]), SEGS)
    # lattice also runs under the rim so the pocket floor is the full lattice
    return lattice + rim

def disc(r):
    c = 0.3  # edge chamfer both faces, helps it ride over the lip
    prof = [(0, 0), (r - c, 0), (r, c), (r, DISC_T - c), (r - c, DISC_T), (0, DISC_T)]
    return Manifold.revolve(CrossSection([prof]), SEGS)

def tm(mf):
    m = mf.to_mesh()
    return trimesh.Trimesh(vertices=np.asarray(m.vert_properties)[:, :3], faces=np.asarray(m.tri_verts))

if __name__ == '__main__':
    s = shell()
    d  = disc(R_POCKET - CLEAR)          # snap fit: 0.15 mm over the lip
    dl = disc(R_POCKET - CLEAR - 0.10)   # looser: 0.05 mm over the lip
    tm(s).export(f'{OUT}/chicago-star-coaster-shell.stl')
    tm(d).export(f'{OUT}/chicago-star-coaster-disc.stl')
    tm(dl).export(f'{OUT}/chicago-star-coaster-disc-loose.stl')
    print('heights: lattice', LATTICE_H, 'pocket top', POCKET_TOP, 'total', TOTAL_H)


# ---------------------------------------------------------------------------
# Stained-glass plate: the disc plus a raised piece filling every star hole,
# so the shell drops over it and the top is flush. Same coordinates as the
# shell: pieces stand on the bed (their tops get the plate texture), disc on top.
PIECE_GAP = 0.15   # clearance per side between each piece and the struts

def plate(r=R_POCKET - CLEAR, gap=PIECE_GAP):
    g = lattice_2d(SRC).union(Point(0, 0).buffer(R_OUT, 1024).difference(Point(0, 0).buffer(R_POCKET, 1024)))
    holes = [shapely.geometry.Polygon(h) for p in getattr(g, 'geoms', [g]) for h in p.interiors]
    pieces = shapely.unary_union([h.buffer(-gap, join_style=2) for h in holes])
    raised = Manifold.extrude(to_cs(pieces), LATTICE_H)
    return raised + disc(r).translate((0, 0, LATTICE_H))

if __name__ == '__main__':
    tm(plate()).export(f'{OUT}/chicago-star-coaster-glass-plate.stl')
    tm(plate(R_POCKET - CLEAR - 0.10)).export(f'{OUT}/chicago-star-coaster-glass-plate-loose.stl')
