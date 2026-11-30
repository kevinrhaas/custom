#!/usr/bin/env python3
"""
Faceted Chicago-star ornament: a bipyramid ("diamond") whose flat panels all lean
at 45 deg, each panel a little star coaster: a rim around a triangle of true
Chicago-flag stars joined tip to tip and to the rim.

Why 45 deg panels: on a wall leaning at 45 deg, no edge cut into it can overhang
more than 45 deg, whatever its direction. So the stars keep their exact shape
(no roofs or fills), and the body itself is enclosed and prints without supports.

Prints upright: small flat foot on the bed, peaked triangle hanger on top.
The one unavoidable spot is the top inner corner of each star hole, a downward 90
deg point that starts as a dot and widens at 45 deg (check_mesh.py lists them).

Usage:
  python3 star_ornament_faceted.py                         # defaults
  python3 star_ornament_faceted.py --sides 6 --rows 3 --size 90 --out my_ornament
"""

import argparse
import math
from pathlib import Path

import numpy as np
import manifold3d as mf
import trimesh
from shapely.geometry import Polygon, box
from shapely.geometry.polygon import orient as orient_poly
from shapely.ops import unary_union

STAR_INNER_RATIO = 0.36          # measured from ../outline.svg (Chicago flag star)
TIP_HALF = math.atan((STAR_INNER_RATIO * math.sin(math.pi / 6)) /
                     (1 - STAR_INNER_RATIO * math.cos(math.pi / 6)))


def hexagram(cx, cy, Ro, rot=0.0):
    pts = []
    for k in range(12):
        a = rot + k * math.pi / 6
        rr = Ro if k % 2 == 0 else Ro * STAR_INNER_RATIO
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return Polygon(pts)


# ----------------------------------------------------------------------------- one panel
def panel_pattern(domain, rows, hole_frac, strut_frac, min_strut, rim, base_y=0.0, spacing=None):
    """Coaster-style star triangle inside a panel.

    domain: panel polygon in 2D (base along y = base_y, apex up +y).
    Stars point sideways (tips at 0, 60, 120 ... deg) so that neighbours in the
    triangular lattice meet tip to tip, exactly like the coaster mesh.
    Returns (holes, info). The largest lattice spacing that fits is used.
    """
    inner = domain.buffer(-rim, join_style="mitre")

    def layout(a):
        Ro = hole_frac * a
        w = max(strut_frac * a, min_strut)
        y0 = base_y + rim + w + Ro * math.sin(math.pi / 3)
        cs = []
        for k in range(rows):
            y = y0 + k * a * math.sqrt(3) / 2
            n = rows - k
            for j in range(n):
                cs.append(((j - (n - 1) / 2) * a, y))
        stars = [hexagram(x, y, Ro) for x, y in cs]
        safe = inner.buffer(-w * 0.999, join_style="mitre")
        if spacing is not None:                     # fixed size: drop stars that don't fit
            stars = [s for s in stars if safe.contains(s)]
        ok = all(safe.contains(s) for s in stars)
        return ok, stars, w, Ro

    lo, hi = (spacing, spacing) if spacing else (2.0, 200.0)
    for _ in range(0 if spacing else 40):
        mid = 0.5 * (lo + hi)
        if layout(mid)[0]:
            lo = mid
        else:
            hi = mid
    a = lo
    _, stars, w, Ro = layout(a)
    outlines = unary_union([s.buffer(w, join_style="mitre", mitre_limit=10) for s in stars])
    gaps = inner.difference(outlines)
    holes = list(stars)
    for g in getattr(gaps, "geoms", [gaps]):
        # drop slivers too thin to be a clean hole; they stay solid
        if g.area > 2.0 and not g.buffer(-0.5).is_empty:
            holes.append(g)
    material = domain.difference(unary_union(holes))
    connected = material.geom_type == "Polygon"
    return holes, dict(spacing=a, star_radius=Ro, strut=w, stars=len(stars), connected=connected)


# ----------------------------------------------------------------------------- build
def build(args):
    N = args.sides
    g = math.radians(args.slope)
    Rb = args.size / 2                                    # equator vertex radius
    ap = Rb * math.cos(math.pi / N)                       # equator apothem
    H = ap * math.tan(g)                                  # apex height above equator
    t = args.thickness
    phis = [(2 * k + 1) * math.pi / N for k in range(N)]  # vertices; faces face 0, 2pi/N ...
    V = [np.array([Rb * math.cos(p), Rb * math.sin(p), 0.0]) for p in phis]
    T, B = np.array([0, 0, H]), np.array([0, 0, -H])

    outer = mf.Manifold.hull_points([v.tolist() for v in V] + [T.tolist(), B.tolist()])
    d = ap * math.sin(g)                                  # centre-to-face distance
    inner = outer.scale([(d - t) / d] * 3)
    mid = outer.scale([(d - t / 2) / d] * 3)

    z_foot = -H + args.foot                               # foot plane (outer surface)
    shell = (outer - inner).trim_by_plane((0, 0, 1), z_foot)
    # floor plate: the outer cross-section at the foot plane, a little thick
    sec = outer.slice(z_foot + 1e-4)
    floor = mf.Manifold.extrude(sec, args.floor).translate((0, 0, z_foot))
    floor = floor ^ outer                                 # keep it inside the walls

    # ---- per-panel star holes
    L = np.linalg.norm(V[1] - V[0])
    upper_info = lower_info = None
    prisms_V, prisms_F, nv = [], [], 0
    off_in, off_out = -t - 0.4, 0.4                       # outer face plane at 0
    for k in range(N):
        A, Bv = V[k], V[(k + 1) % N]
        M = 0.5 * (A + Bv)
        for apex, upper in ((T, True), (B, False)):   # upper first: lower reuses its spacing
            ex = (Bv - A) / L
            ey = (apex - M) / np.linalg.norm(apex - M)
            n = np.cross(ex, ey)
            if np.dot(n, M) < 0:
                ex, n = -ex, -n
            S = np.linalg.norm(apex - M)
            dom = Polygon([(-L / 2, 0), (L / 2, 0), (0, S)])
            if not upper:
                y_cut = S * (1 - args.foot / H)
                dom = dom.intersection(box(-L, -1, L, y_cut))
            holes, info = panel_pattern(dom, args.rows, args.hole_frac, args.strut_frac,
                                        args.min_strut, args.rim,
                                        spacing=None if upper else upper_info["spacing"])
            if upper:
                upper_info = info
            else:
                lower_info = info
            for h in holes:
                ring = np.asarray(orient_poly(h, 1).exterior.coords)[:-1]
                vt, tri = trimesh.creation.triangulate_polygon(Polygon(ring), engine="earcut")
                idx = np.argmin(((vt[:, None, :] - ring[None]) ** 2).sum(-1), axis=1)
                tri = idx[tri]
                m = len(ring)
                P = M[None] + ring[:, :1] * ex[None] + ring[:, 1:] * ey[None]
                Vh = np.vstack([P + off_out * n, P + off_in * n])
                i = np.arange(m); j = (i + 1) % m
                F = np.vstack([tri, tri[:, ::-1] + m,
                               np.stack([i, i + m, j], 1), np.stack([j, i + m, j + m], 1)])
                if trimesh.Trimesh(Vh, F, process=False).volume < 0:
                    F = F[:, ::-1]
                prisms_V.append(Vh); prisms_F.append(F + nv); nv += len(Vh)
    cutter = mf.Manifold(mf.Mesh(vert_properties=np.vstack(prisms_V).astype(np.float32),
                                 tri_verts=np.vstack(prisms_F).astype(np.uint32)))
    if cutter.status() != mf.Error.NoError:
        raise RuntimeError(cutter.status())
    body = shell - cutter

    # ---- hanger: inverted-V peak, legs at hanger_angle, in the plane facing +x
    ha = math.radians(args.hanger_angle)
    hw = args.hanger_width
    z_ip = H + args.hanger_hole
    z_op = z_ip + hw / math.cos(ha)
    X = (z_op - (H - 12)) / math.tan(ha)
    outer_tri = Polygon([(0, z_op), (X, z_op - X * math.tan(ha)), (-X, z_op - X * math.tan(ha))])
    frame = orient_poly(outer_tri.difference(outer_tri.buffer(-hw, join_style="mitre")), 1)
    cs = mf.CrossSection([np.asarray(frame.exterior.coords)[:-1]] +
                         [np.asarray(r.coords)[:-1] for r in frame.interiors])
    hanger = mf.Manifold.extrude(cs, args.hanger_thickness).translate((0, 0, -args.hanger_thickness / 2))
    hanger = hanger.rotate((90, 0, 0)) - mid               # grows out of the top panels

    body = (body + hanger + floor).translate((0, 0, -z_foot))
    info = dict(sides=N, panel_slope=args.slope, size_across_corners=2 * Rb,
                across_flats=2 * ap, height=z_op - z_foot,
                upper_panel=upper_info, lower_panel=lower_info,
                stars=N * (upper_info["stars"] + lower_info["stars"]))
    return body, info


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--sides", type=int, default=4, help="panels around (4 = octahedron-like diamond)")
    ap.add_argument("--size", type=float, default=100.0, help="width across the equator corners, mm")
    ap.add_argument("--slope", type=float, default=45.0, help="panel angle from horizontal, deg (>= 45)")
    ap.add_argument("--rows", type=int, default=3, help="star rows per panel (3 -> 3+2+1 stars)")
    ap.add_argument("--hole-frac", type=float, default=0.37, help="star radius / spacing (coaster 0.37)")
    ap.add_argument("--strut-frac", type=float, default=1 / 12, help="strut / spacing (coaster 1/12)")
    ap.add_argument("--min-strut", type=float, default=1.4, help="thinnest strut, mm")
    ap.add_argument("--rim", type=float, default=2.2, help="panel rim width (the angular joins), mm")
    ap.add_argument("--thickness", type=float, default=1.8, help="panel thickness, mm")
    ap.add_argument("--foot", type=float, default=7.0, help="height of the bottom tip cut off for the foot, mm")
    ap.add_argument("--floor", type=float, default=1.2)
    ap.add_argument("--hanger-angle", type=float, default=65.0)
    ap.add_argument("--hanger-width", type=float, default=2.2)
    ap.add_argument("--hanger-thickness", type=float, default=2.6)
    ap.add_argument("--hanger-hole", type=float, default=3.8)
    ap.add_argument("--out", default="chicago_star_ornament_faceted")
    args = ap.parse_args()
    if args.slope < 45:
        raise SystemExit("--slope below 45 would need supports")

    body, info = build(args)
    mesh = body.to_mesh()
    tm = trimesh.Trimesh(np.asarray(mesh.vert_properties)[:, :3], np.asarray(mesh.tri_verts), process=True)
    out = Path(args.out)
    tm.export(out.with_suffix(".stl"))
    tm.export(out.with_suffix(".3mf"))
    print(info)
    print(f"watertight={tm.is_watertight} bodies={body.decompose().__len__()} faces={len(tm.faces)} "
          f"extents={tm.extents.round(1).tolist()}")


if __name__ == "__main__":
    main()
