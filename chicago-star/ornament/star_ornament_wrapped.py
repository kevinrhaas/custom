#!/usr/bin/env python3
"""
Wrapped Chicago-star ornament: a flat star mesh (like the coaster) wrapped into a
cylinder, with its ends pinched closed.

Every star is a flat tile: an exact Chicago-flag star outline, never bent or
reshaped. Around the middle the tiles stand upright, forming the cylinder band.
Toward the top and bottom each row of tiles pivots further, up to 45 deg, and
gets smaller, closing the ends. Where two tiles meet at an angle, their tip
spikes are joined by a smooth hull bridge, so the joints are clean, not jagged.
A 45 deg cone caps the top (with the peaked hanger) and the bottom (with a flat
foot).

Overhangs: the tilted rows and the caps are self-supporting (>= 45 deg). In the
upright band, the top edges of the stars' side points are short flat-ish spans
(a few mm) that bridge without support; check_mesh.py reports them.

Usage:
  python3 star_ornament_wrapped.py
  python3 star_ornament_wrapped.py --stars 12 --radius 36 --band-rows 3 \
      --top-tilts 45,45,45 --bottom-tilts 45,45,45
"""

import argparse
import math
from pathlib import Path

import numpy as np
import manifold3d as mf
import trimesh
from scipy.optimize import least_squares
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient as orient_poly

STAR_INNER_RATIO = 0.36          # measured from ../outline.svg (Chicago flag star)


def hexagram(Ro):
    return Polygon([((Ro if k % 2 == 0 else Ro * STAR_INNER_RATIO) * math.cos(k * math.pi / 6),
                     (Ro if k % 2 == 0 else Ro * STAR_INNER_RATIO) * math.sin(k * math.pi / 6))
                    for k in range(12)])


def cross_section(poly):
    poly = orient_poly(poly, 1)
    return mf.CrossSection([np.asarray(poly.exterior.coords)[:-1]] +
                           [np.asarray(r.coords)[:-1] for r in poly.interiors])


# ----------------------------------------------------------------------------- tile frames
def frame(r, z, phi, tilt):
    """Tile centre and axes. tilt > 0 leans the tile inward going up (top cap),
    tilt < 0 leans it outward going up (bottom cap)."""
    th = math.radians(tilt)
    c = np.array([r * math.cos(phi), r * math.sin(phi), z])
    eu = np.array([-math.sin(phi), math.cos(phi), 0.0])                    # around
    ev = np.array([-math.sin(th) * math.cos(phi), -math.sin(th) * math.sin(phi), math.cos(th)])  # up the tile
    n = np.cross(eu, ev)                                                    # outward
    return c, eu, ev, n


def tip(r, z, phi, tilt, a, ang):
    c, eu, ev, _ = frame(r, z, phi, tilt)
    t = math.radians(ang)
    return c + 0.5 * a * (math.cos(t) * eu + math.sin(t) * ev)


def solve_rows(N, R, band_rows, top_tilts, bottom_tilts):
    """Row list [(r, z, tilt, phase)], placed so the 60/120 deg tips of each row meet
    the 240/300 deg tips of the next."""
    c = 2 * math.tan(math.pi / N)                  # a = c * r: in-row tips meet at the fold
    dphi = math.pi / N
    rows = []
    # band, centred on z = 0
    h = c * R * math.sqrt(3) / 2
    for k in range(band_rows):
        rows.append([R, (k - (band_rows - 1) / 2) * h, 0.0, k % 2])

    def extend(last, tilts, sign):
        out = []
        r0, z0, t0, p0 = last
        for t1 in tilts:
            t1s = sign * t1
            p1 = 1 - p0
            phi0, phi1 = p0 * dphi, p1 * dphi
            # tip of a star in the previous row pointing toward the new row
            ang0, ang1 = (60, 240) if sign > 0 else (300, 120)
            P = tip(r0, z0, phi0, t0, c * r0, ang0)

            def res(x):
                return tip(x[0], x[1], phi1 + (dphi if sign > 0 else -dphi) * 0, t1s, c * x[0], ang1) - P
            # the neighbour sits half a step around: put its centre at phi0 + dphi
            def res2(x):
                return tip(x[0], x[1], phi0 + dphi, t1s, c * x[0], ang1) - P
            x0 = [r0 * 0.8, z0 + sign * c * r0]
            sol = least_squares(res2, x0)
            r1, z1 = sol.x
            out.append([r1, z1, t1s, p1])
            r0, z0, t0, p0 = r1, z1, t1s, p1
        return out

    top = extend(rows[-1], top_tilts, +1)
    bot = extend(rows[0], bottom_tilts, -1)
    return bot[::-1] + rows + top


# ----------------------------------------------------------------------------- build
def build(args):
    N, R, t = args.stars, args.radius, args.thickness
    c = 2 * math.tan(math.pi / N)
    dphi = math.pi / N
    rows = solve_rows(N, R, args.band_rows, args.top_tilts, args.bottom_tilts)

    tiles, bridges = [], []
    tile_poly = {}
    for ri, (r, z, tilt, ph) in enumerate(rows):
        a = c * r
        Ro = args.hole_frac * a
        w = max(args.strut_frac * a, args.min_strut)
        star = hexagram(Ro)
        outline = star.buffer(w, join_style="mitre", mitre_limit=10).difference(star)
        # Each tip spike stops short of the meeting point (cut back by joint_cut x a);
        # the gap is spanned by one smooth hull bridge, so nothing overlaps at the joint.
        p_cut = 0.5 * a - args.joint_cut * a
        cell = Polygon([(p_cut / math.cos(math.pi / 6) * math.cos(math.radians(30 + 60 * k)),
                         p_cut / math.cos(math.pi / 6) * math.sin(math.radians(30 + 60 * k)))
                        for k in range(6)])                        # hexagonal cell, edges face the tips
        tile = outline.intersection(cell)
        tile_poly[ri] = (tile, a)
        cs = cross_section(tile)
        slab = mf.Manifold.extrude(cs, t).translate((0, 0, -t / 2))
        for j in range(N):
            phi = (2 * j + ph) * dphi
            C, eu, ev, n = frame(r, z, phi, tilt)
            M = np.column_stack([eu, ev, n, C])
            tiles.append(slab.transform(M.tolist()))

    def tip_piece(ri, j, ang):
        r, z, tilt, ph = rows[ri]
        tile, a = tile_poly[ri]
        th = math.radians(ang)
        d = np.array([math.cos(th), math.sin(th)])
        # the last 0.5 mm of the (cut-back) spike
        e = 0.5 * a - args.joint_cut * a
        side = np.array([-d[1], d[0]]) * a
        band = Polygon([tuple(p) for p in [d * (e - 0.5) + side, d * e + side,
                                           d * e - side, d * (e - 0.5) - side]])
        # a hair inside the tile, so bridge faces never coincide with tile faces
        piece = tile.intersection(band).buffer(-0.01, join_style="mitre")
        phi = (2 * j + ph) * dphi
        C, eu, ev, n = frame(r, z, phi, tilt)
        pts = []
        for x, y in np.asarray(piece.exterior.coords):
            for o in (-t / 2 + 0.01, t / 2 - 0.01):
                pts.append((C + x * eu + y * ev + o * n).tolist())
        return pts

    # bridges between neighbours: same row (0 deg) and next row up (60, 120 deg)
    for ri in range(len(rows)):
        ph = rows[ri][3]
        for j in range(N):
            jn = (j + 1) % N
            bridges.append(mf.Manifold.hull_points(tip_piece(ri, j, 0) + tip_piece(ri, jn, 180)))
            if ri + 1 < len(rows):
                ph1 = rows[ri + 1][3]
                # star (ri, j) at angle (2j+ph)dphi; up-right neighbour at +dphi
                j_ur = (j + (1 if ph == 1 else 0)) % N if ph1 != ph else j
                j_ul = (j_ur - 1) % N
                bridges.append(mf.Manifold.hull_points(tip_piece(ri, j, 60) + tip_piece(ri + 1, j_ur, 240)))
                bridges.append(mf.Manifold.hull_points(tip_piece(ri, j, 120) + tip_piece(ri + 1, j_ul, 300)))

    body = mf.Manifold.batch_boolean(tiles + bridges, mf.OpType.Add)

    # ---- caps: 45 deg cones through the outermost tips
    def cap(ri, up):
        r, z, tilt, ph = rows[ri]
        a = c * r
        p = tip(r, z, ph * dphi, tilt, a, 90 if up else 270)          # centre of the edge, between tips
        pts = [tip(r, z, ph * dphi, tilt, a, ang) for ang in ((60, 120) if up else (240, 300))]
        rr = float(np.mean([math.hypot(q[0], q[1]) for q in pts]))
        zz = float(np.mean([q[2] for q in pts]))
        return rr, zz

    sl = math.radians(45)
    tc = t + 0.4          # caps a bit thicker than the tiles, so their faces never coincide
    rt, zt = cap(len(rows) - 1, True)
    rb, zb = cap(0, False)
    lap = 1.5                                                            # slant overlap onto the tips
    # top cone mid-surface from (rt, zt) to apex
    z_apex = zt + rt * math.tan(sl)
    dn = np.array([math.sin(sl), math.cos(sl)])                          # outward normal (r, z) of the top cone
    p0 = np.array([rt + lap * math.cos(sl), zt - lap * math.sin(sl)])
    p1 = np.array([-5.0, z_apex + 5.0 * math.tan(sl)])                  # past the axis, clipped below
    top_sec = Polygon([p0 + dn * tc / 2, p1 + dn * tc / 2, p1 - dn * tc / 2, p0 - dn * tc / 2])
    top_sec = top_sec.intersection(Polygon([(0, -1e3), (1e3, -1e3), (1e3, 1e3), (0, 1e3)]))
    top_cone = mf.Manifold.revolve(cross_section(top_sec), args.segments)
    # bottom cone down to the foot
    z_foot = zb - (rb - args.foot_radius) * math.tan(sl)
    bn = np.array([math.sin(sl), -math.cos(sl)])
    q0 = np.array([rb + lap * math.cos(sl), zb + lap * math.sin(sl)])
    q1 = np.array([args.foot_radius - 3, z_foot - 3])
    bot_sec = Polygon([q0 + bn * tc / 2, q1 + bn * tc / 2, q1 - bn * tc / 2, q0 - bn * tc / 2]).buffer(0)
    bot_cone = mf.Manifold.revolve(cross_section(bot_sec), args.segments)
    bot_cone = bot_cone.trim_by_plane((0, 0, 1), z_foot)
    sec = bot_cone.slice(z_foot + 1e-3)
    floor = mf.Manifold.extrude(mf.CrossSection.hull(sec).offset(-0.15, mf.JoinType.Round), args.floor + 1).translate((0, 0, z_foot - 1))   # cut flush with the bed below

    # ---- hanger (as before): inverted-V peak, legs at hanger_angle
    z_apex_out = z_apex + tc / 2 / math.sin(sl)
    ha = math.radians(args.hanger_angle)
    hw = args.hanger_width
    z_ip = z_apex_out + args.hanger_hole
    z_op = z_ip + hw / math.cos(ha)
    X = (z_op - (z_apex_out - 10)) / math.tan(ha)
    tri = Polygon([(0, z_op), (X, z_op - X * math.tan(ha)), (-X, z_op - X * math.tan(ha))])
    frame_poly = tri.difference(tri.buffer(-hw, join_style="mitre"))
    hanger = mf.Manifold.extrude(cross_section(frame_poly), args.hanger_thickness) \
        .translate((0, 0, -args.hanger_thickness / 2)).rotate((90, 0, 0))
    inside = mf.Manifold.revolve(cross_section(Polygon([(0, zt - 50), (rt + 50, zt - 50), (rt, zt), (0, z_apex)])),
                                 args.segments)
    hanger = hanger - inside

    body = body + top_cone + bot_cone + floor + hanger
    body = body.trim_by_plane((0, 0, 1), z_foot).translate((0, 0, -z_foot))
    body = max(body.decompose(), key=lambda p: p.volume())      # drop zero-volume specks
    body = body.simplify(0.01)                                    # collapse sub-0.01 mm slivers
    info = dict(rows=len(rows), stars=N * len(rows),
                row_tilts=[round(rw[2], 1) for rw in rows],
                star_width_mm=[round(2 * args.hole_frac * c * rw[0], 1) for rw in rows],
                strut_mm=[round(max(args.strut_frac * c * rw[0], args.min_strut), 2) for rw in rows])
    return body, info


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--stars", type=int, default=12, help="stars around each row")
    ap.add_argument("--radius", type=float, default=34.0, help="band radius at the star centres, mm")
    ap.add_argument("--band-rows", type=int, default=2, help="upright rows around the middle")
    ap.add_argument("--top-tilts", default="45,45,45", help="tilt of each row above the band, deg")
    ap.add_argument("--bottom-tilts", default="45,45,45", help="tilt of each row below the band, deg")
    ap.add_argument("--hole-frac", type=float, default=0.37, help="star radius / spacing (coaster 0.37)")
    ap.add_argument("--strut-frac", type=float, default=1 / 12, help="strut / spacing (coaster 1/12)")
    ap.add_argument("--min-strut", type=float, default=1.3)
    ap.add_argument("--joint-cut", type=float, default=0.07,
                    help="how far each tip stops short of its neighbour (x spacing); the gap gets a smooth bridge")
    ap.add_argument("--thickness", type=float, default=1.8)
    ap.add_argument("--foot-radius", type=float, default=8.0)
    ap.add_argument("--floor", type=float, default=1.2)
    ap.add_argument("--hanger-angle", type=float, default=65.0)
    ap.add_argument("--hanger-width", type=float, default=2.2)
    ap.add_argument("--hanger-thickness", type=float, default=2.6)
    ap.add_argument("--hanger-hole", type=float, default=3.8)
    ap.add_argument("--segments", type=int, default=240)
    ap.add_argument("--out", default="chicago_star_ornament_wrapped")
    args = ap.parse_args()
    args.top_tilts = [float(x) for x in args.top_tilts.split(",") if x]
    args.bottom_tilts = [float(x) for x in args.bottom_tilts.split(",") if x]
    if max(args.top_tilts + args.bottom_tilts + [0]) > 45:
        raise SystemExit("tilts above 45 deg would need supports")

    body, info = build(args)
    mesh = body.to_mesh()
    tm = trimesh.Trimesh(np.asarray(mesh.vert_properties)[:, :3], np.asarray(mesh.tri_verts), process=False)
    out = Path(args.out)
    tm.export(out.with_suffix(".stl"))
    tm.export(out.with_suffix(".3mf"))
    print(info)
    print(f"watertight={tm.is_watertight} bodies={len(body.decompose())} faces={len(tm.faces)} "
          f"extents={tm.extents.round(1).tolist()}")


if __name__ == "__main__":
    main()
