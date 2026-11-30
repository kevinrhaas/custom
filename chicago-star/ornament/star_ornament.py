#!/usr/bin/env python3
"""
Chicago-star Christmas ornament: a lattice of six-pointed Chicago flag stars on a
self-supporting "onion" bauble, with a small peaked-triangle hanger on top.

Prints upright with NO supports:
  * The body is a sphere band (|latitude| <= 90 - cone_slope) closed by two tangent
    cones whose walls rise at `cone_slope` (default 46 deg) from horizontal, so no
    shell surface is shallower than that.
  * The star outlines are cut through the shell. Where the shell is near vertical,
    some star-tip "ceilings" would be shallower than 45 deg; those are found on a
    raster of the unrolled pattern and filled with small 45 deg roofs (the standard
    FDM teardrop trick), so every in-plane edge is self-supporting too.
  * The hanger is an inverted-V peak whose legs rise at 65 deg and grow out of the
    top cone; its opening is a small diamond (~4 mm tall) for a hook or thread.
  * The one thing no star-shaped hole can avoid in a wall: the inner corner at the
    top of each star is a material point hanging downward (a 90 deg 'V'). It starts
    as a dot and widens at 45 deg each layer; it bridges in a layer or two and does
    not need support, but check_mesh.py reports these points so you know where.

How the stars are laid out: the surface of revolution is mapped conformally onto a
(u, v) strip (u = angle around, v = isothermal meridian coordinate). A triangular
lattice of N stars per row lives in that strip, so every star keeps its true Chicago
shape and touches its six neighbours tip-to-tip, exactly like the coaster mesh; the
stars just get smaller toward the top and bottom (struts never drop below
--min-strut). Proportions come from chicago_star_mesh_5x5-v2: star radius 0.37 x
spacing, strut 1/12 x spacing, neighbouring tip spikes overlapping into joints.

Usage:
  python3 star_ornament.py                       # defaults -> chicago_star_ornament.stl/.3mf
  python3 star_ornament.py --diameter 70 --stars 9 --out my_ornament

Requires: numpy, shapely, manifold3d, trimesh, scikit-image, pillow, mapbox_earcut, scipy
"""

import argparse
import math
from pathlib import Path

import numpy as np
import manifold3d as mf
import trimesh
from PIL import Image, ImageDraw
from scipy.ndimage import maximum_filter1d
from shapely import affinity
from shapely.geometry import Polygon, box, LineString
from shapely.ops import unary_union
from shapely.geometry.polygon import orient as orient_poly
from skimage import measure

# Chicago flag star: six points, inner/outer radius ratio measured from outline.svg.
STAR_INNER_RATIO = 0.36


# ----------------------------------------------------------------------------- profile
class Profile:
    """Mid-surface of the shell: sphere band + two tangent cones, as a function of v."""

    def __init__(self, R, cone_slope_deg, base_radius, n=6000):
        self.R = R
        g = math.radians(cone_slope_deg)
        phi_t = math.pi / 2 - g                       # tangent latitude
        rt, zt = R * math.cos(phi_t), R * math.sin(phi_t)
        self.z_apex = zt + rt * math.tan(g)           # top cone apex (mid surface)
        # meridian, parameterised bottom -> top by arclength
        L_cone = rt / math.cos(g)                     # slant length tangent -> apex
        L_base = (rt - base_radius) / math.cos(g)     # slant length tangent -> base
        # extend a little below the base so the bed cut is clean
        L_base_ext = L_base + 3.0
        s_parts = []
        # lower cone (going up): from base_ext to tangent
        t = np.linspace(0, 1, n // 4)
        lc_s = (1 - t) * L_base_ext                   # distance below lower tangent
        r_lc = rt - lc_s * math.cos(g)
        z_lc = -zt - lc_s * math.sin(g)
        nr_lc = np.full_like(t, math.sin(g)); nz_lc = np.full_like(t, -math.cos(g))
        # sphere band
        ph = np.linspace(-phi_t, phi_t, n // 2)[1:]
        r_sp, z_sp = R * np.cos(ph), R * np.sin(ph)
        nr_sp, nz_sp = np.cos(ph), np.sin(ph)
        # upper cone
        t = np.linspace(0, 1, n // 4)[1:]
        uc_s = t * L_cone * 0.9999
        r_uc = rt - uc_s * math.cos(g)
        z_uc = zt + uc_s * math.sin(g)
        nr_uc = np.full_like(t, math.sin(g)); nz_uc = np.full_like(t, math.cos(g))
        self.r = np.concatenate([r_lc, r_sp, r_uc])
        self.z = np.concatenate([z_lc, z_sp, z_uc])
        self.nr = np.concatenate([nr_lc, nr_sp, nr_uc])
        self.nz = np.concatenate([nz_lc, nz_sp, nz_uc])
        # wall slope from horizontal (90 = vertical)
        self.slope = np.degrees(np.arccos(np.clip(np.abs(self.nz), 0, 1)))
        ds = np.hypot(np.diff(self.r), np.diff(self.z))
        dv = ds / (0.5 * (self.r[1:] + self.r[:-1]))
        v = np.concatenate([[0], np.cumsum(dv)])
        v -= np.interp(0.0, self.z[n // 4: n // 4 + n // 2], v[n // 4: n // 4 + n // 2])  # v=0 at equator
        self.v = v
        self.g = g
        self.rt, self.zt = rt, zt
        self.z_bed = -zt - L_base * math.sin(g)
        self.base_radius = base_radius

    def at(self, v):
        """r, z, nr, nz, slope(deg) of the mid-surface at isothermal coordinate v."""
        f = lambda a: np.interp(v, self.v, a)
        return f(self.r), f(self.z), f(self.nr), f(self.nz), f(self.slope)

    def v_of_z(self, z):
        i = np.argsort(self.z)
        return float(np.interp(z, self.z[i], self.v[i]))

    def v_of_scale(self, scale, upper):
        """v where r == scale*R on the upper (or lower) side."""
        target = scale * self.R
        mid = int(np.argmax(self.r))
        if upper:
            rr, vv = self.r[mid:][::-1], self.v[mid:][::-1]
        else:
            rr, vv = self.r[:mid + 1], self.v[:mid + 1]
        return float(np.interp(target, rr, vv))

    def map(self, u, v, off):
        r, z, nr, nz, _ = self.at(v)
        rr = r + off * nr
        return np.stack([rr * np.cos(u), rr * np.sin(u), z + off * nz], axis=-1)


# ----------------------------------------------------------------------------- 2D pattern
def hexagram(cx, cy, Ro, rot=0.0):
    pts = []
    for k in range(12):
        a = rot + k * math.pi / 6
        rr = Ro if k % 2 == 0 else Ro * STAR_INNER_RATIO
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return Polygon(pts)


def star_lattice(N, w_frac, hole_frac, orient, v_range, u_pad, radius_at=None, w_min_mm=0.0):
    """Coaster-style mesh in (u, v): Chicago-star holes on a triangular lattice, each
    wrapped in a strut of width w (mitred, so the struts run parallel to the star
    edges like the coaster), neighbours' tip spikes overlapping into short joints.

    orient 'up':   stars point up, columns run up the ornament (N columns around).
    orient 'side': stars point sideways, rows run around (N stars per row).
    Returns (star_holes, outline_material, a, w, centres).
    """
    if orient == "side":
        a = 2 * math.pi / N
        du, dv, rot = a, a * math.sqrt(3) / 2, 0.0
    else:
        a = 2 * math.pi / (N * math.sqrt(3) / 2)
        du, dv, rot = a * math.sqrt(3) / 2, a, math.pi / 2
    Ro = hole_frac * a
    w = w_frac * a
    stars, outlines, centres = [], [], []
    v_lo, v_hi = v_range
    kmax = int(math.ceil(max(abs(v_lo), abs(v_hi)) / dv)) + 2
    jmin = int(math.floor(-u_pad / du)) - 1
    jmax = int(math.ceil((2 * math.pi + u_pad) / du)) + 1
    for j in range(jmin, jmax + 1):
        for k in range(-2 * kmax, 2 * kmax + 1):
            if orient == "side":
                cu = (j + 0.5 * (k % 2)) * du
                cv = k * dv
            else:
                cu = j * du
                cv = (k + 0.5 * (j % 2)) * dv
            if not (v_lo - a <= cv <= v_hi + a):
                continue
            st = hexagram(cu, cv, Ro, rot)
            # struts never thinner than w_min_mm, even where the stars get small
            ws = w if radius_at is None else max(w, w_min_mm / radius_at(cv))
            stars.append(st)
            outlines.append(st.buffer(ws, join_style="mitre", mitre_limit=10))
            centres.append((cu, cv))
    return unary_union(stars), unary_union(outlines), a, w, centres


# ----------------------------------------------------------------------------- overhang fill
def self_support_fill(open_px, beta_min_rows):
    """Shrink holes so no hole 'ceiling' is shallower than beta_min.

    open_px: bool [rows, cols], row 0 = bottom (low v). True = hole.
    beta_min_rows: per-row minimum ceiling angle (deg from horizontal).

    Going down from the top, a hole may widen by at most k = 1/tan(beta) px per side
    per row below the open part of the row above. Where a hole starts (nothing open
    above it) it is seeded with at most 2k px, centred. The result is the classic
    pointed 'gothic' roof on any ceiling that was too flat; steeper edges are
    untouched.
    """
    H, W = open_px.shape
    out = np.zeros_like(open_px)
    prev = np.zeros(W, bool)
    acc = 0.0                                     # fractional widening carried row to row
    for i in range(H - 1, -1, -1):
        row = open_px[i]
        b = beta_min_rows[i]
        if not row.any() or b <= 0.5 or b < 0.15:
            prev = row.copy(); out[i] = prev; acc = 0.0
            continue
        d = 1.0 / math.tan(math.radians(b))       # px of widening allowed per row
        if d > 400:
            prev = row.copy(); out[i] = prev; acc = 0.0
            continue
        acc += d
        k = int(math.floor(acc)); acc -= k
        D = maximum_filter1d(prev.astype(np.uint8), size=2 * k + 1, mode="wrap").astype(bool) if k else prev
        cur = row & D
        x = np.diff(np.concatenate([[0], row.astype(np.int8), [0]]))
        for s_, e_ in zip(np.flatnonzero(x == 1), np.flatnonzero(x == -1)):
            if not cur[s_:e_].any():               # top of a hole: seed it
                L = e_ - s_
                m = 1                              # roofs start from a point
                c0 = s_ + (L - m) // 2
                cur[c0:c0 + m] = True
        out[i] = cur
        prev = cur
    return out, int((open_px & ~out).sum())


# ----------------------------------------------------------------------------- meshing helpers
def manifold_from_tris(V, F):
    mesh = mf.Mesh(vert_properties=np.asarray(V, np.float32), tri_verts=np.asarray(F, np.uint32))
    m = mf.Manifold(mesh)
    if m.status() != mf.Error.NoError:
        raise RuntimeError(f"bad manifold: {m.status()}")
    return m


def hole_prism(poly_uv, prof, off_in, off_out):
    """Radial prism through the shell for one hole polygon given in (u, v)."""
    ring = np.asarray(poly_uv.exterior.coords)[:-1]
    if Polygon(ring).exterior.is_ccw is False:
        ring = ring[::-1]
    n = len(ring)
    tri = trimesh.creation.triangulate_polygon(Polygon(ring), engine="earcut")[1]
    # triangulate_polygon may reorder vertices; map back by nearest
    verts2d = trimesh.creation.triangulate_polygon(Polygon(ring), engine="earcut")[0]
    if len(verts2d) != n or not np.allclose(verts2d, ring):
        idx = np.argmin(((verts2d[:, None, :] - ring[None, :, :]) ** 2).sum(-1), axis=1)
        tri = idx[tri]
    outer = prof.map(ring[:, 0], ring[:, 1], off_out)
    inner = prof.map(ring[:, 0], ring[:, 1], off_in)
    V = np.vstack([outer, inner])
    F = [tri, tri[:, ::-1] + n]
    i = np.arange(n); j = (i + 1) % n
    F.append(np.stack([i, i + n, j], 1)); F.append(np.stack([j, i + n, j + n], 1))
    F = np.vstack(F)
    tm = trimesh.Trimesh(V, F, process=False)
    if tm.volume < 0:
        F = F[:, ::-1]
    return V, F


# ----------------------------------------------------------------------------- build
def build(args):
    R = args.diameter / 2
    prof = Profile(R, args.cone_slope, args.base_radius)
    t = args.thickness
    N = args.stars

    # the star field covers the part of the shell whose radius is >= min_scale * R
    v_lo = prof.v_of_scale(args.min_scale, upper=False)
    v_hi = prof.v_of_scale(args.min_scale, upper=True)
    u_pad = 2 * math.pi / N * 1.5
    stars, outlines, a, w_uv, centres = star_lattice(
        N, args.strut_frac, args.hole_frac, args.orient, (v_lo, v_hi), u_pad,
        radius_at=lambda v: float(prof.at(v)[0]), w_min_mm=args.min_strut)
    Ro = args.hole_frac * a

    # holes = star holes + gaps between the strut outlines; keep only holes that lie
    # entirely inside the star field, so its edge is a clean run of struts
    strip = box(-u_pad - a, v_lo, 2 * math.pi + u_pad + a, v_hi)
    big = box(-u_pad - 2 * a, v_lo - 2 * a, 2 * math.pi + u_pad + 2 * a, v_hi + 2 * a)
    cand = list(getattr(stars, "geoms", [stars]))
    gaps = big.difference(outlines)
    cand += list(getattr(gaps, "geoms", [gaps]))
    keep = [h for h in cand if strip.contains(h)]
    holes_exact = unary_union(keep)
    n_stars = sum(1 for h in getattr(stars, "geoms", [stars])
                  if strip.contains(h) and 0 <= h.centroid.x < 2 * math.pi)
    rows = sorted({round(c[1], 6) for c in centres if v_lo < c[1] < v_hi})

    # ---- raster for the self-supporting fill
    px = args.raster_mm / R
    W = int(math.ceil((2 * math.pi + 2 * u_pad) / px)) + 4
    Hh = int(math.ceil((v_hi - v_lo) / px)) + 4
    u0, v0 = -u_pad - 2 * px, v_lo - 2 * px
    img = Image.new("1", (W, Hh), 0)
    dr = ImageDraw.Draw(img)
    geoms = getattr(holes_exact, "geoms", [holes_exact])
    for g in geoms:
        pts = [((x - u0) / px, (y - v0) / px) for x, y in g.exterior.coords]
        dr.polygon(pts, fill=1)
        for ir in g.interiors:
            dr.polygon([((x - u0) / px, (y - v0) / px) for x, y in ir.coords], fill=0)
    open_px = np.array(img, dtype=np.uint8) > 0         # row index = v increasing
    row_v = v0 + (np.arange(Hh) + 0.5) * px
    slope = prof.at(row_v)[4]
    lim = math.radians(args.overhang_limit)
    sg = np.sin(np.radians(slope))
    beta_min = np.degrees(np.arccos(np.clip(math.cos(lim) / np.maximum(sg, 1e-6), 0, 1)))
    open_fixed, filled = self_support_fill(open_px, beta_min)

    # ---- vectorise holes
    pad = np.pad(open_fixed, 1).astype(float)
    contours = measure.find_contours(pad, 0.5)
    holes = []
    for c in contours:
        if len(c) < 4:
            continue
        uv = np.c_[u0 + (c[:, 1] - 1 + 0.5) * px, v0 + (c[:, 0] - 1 + 0.5) * px]
        p = Polygon(uv)
        if not p.is_valid:
            p = p.buffer(0)
        if p.area < (0.6 / R) ** 2:          # drop specks
            continue
        p = p.simplify(px * 1.5, preserve_topology=True)   # straighten pixel stairs
        cu = p.representative_point().x
        eps = 0.25 * a                     # contours are periodic copies; keep one
        if -eps <= cu < 2 * math.pi - eps:
            if p.geom_type == "MultiPolygon":
                holes.extend(list(p.geoms))
            else:
                holes.append(p)

    # ---- shell solid by revolution
    off_o, off_i = t / 2, -t / 2
    ro = prof.r + off_o * prof.nr; zo = prof.z + off_o * prof.nz
    ri = prof.r + off_i * prof.nr; zi = prof.z + off_i * prof.nz

    def clip_axis(r, z):
        k = np.argmax(r <= 0) if np.any(r <= 0) else len(r)
        if k < len(r):
            f = r[k - 1] / (r[k - 1] - r[k])
            zc = z[k - 1] + f * (z[k] - z[k - 1])
            return np.r_[r[:k], 0.0], np.r_[z[:k], zc]
        # extend straight to the axis along the last direction
        dr_, dz_ = r[-1] - r[-2], z[-1] - z[-2]
        tt = -r[-1] / dr_
        return np.r_[r, 0.0], np.r_[z, z[-1] + tt * dz_]

    ro, zo = clip_axis(ro, zo)
    ri, zi = clip_axis(ri, zi)
    z_apex_out, z_apex_in = zo[-1], zi[-1]
    poly = np.r_[np.c_[ro, zo], np.c_[ri, zi][::-1]]
    poly = orient_poly(Polygon(poly).buffer(0).simplify(0.004), 1)
    segs = args.segments
    shell = mf.Manifold.revolve(mf.CrossSection([np.asarray(poly.exterior.coords)[:-1]]), segs)
    z_bed = prof.z_bed
    shell = shell.trim_by_plane((0, 0, 1), z_bed)
    # floor disc for bed adhesion
    r_bed_out = float(np.interp(z_bed, zo[:len(zo) // 2][::1], ro[:len(ro) // 2]))
    floor = mf.Manifold.cylinder(args.floor, r_bed_out - 0.05, r_bed_out - 0.05, segs).translate((0, 0, z_bed))
    # cavity (for trimming the hanger)
    rm, zm = clip_axis(prof.r.copy(), prof.z.copy())
    cav_poly = Polygon(np.r_[[[0, z_bed - 1]], np.c_[rm, zm]]).buffer(0)   # inside of the mid-surface
    cav_poly = orient_poly(cav_poly.simplify(0.004), 1)
    cavity = mf.Manifold.revolve(mf.CrossSection([np.asarray(cav_poly.exterior.coords)[:-1]]), segs)

    # ---- hole prisms
    off_margin = t / 2 + 3.0              # caps are flat chords: clear the curved shell
    Vs, Fs, nv = [], [], 0
    for hpoly in holes:
        V, F = hole_prism(hpoly, prof, -off_margin, off_margin)
        Vs.append(V); Fs.append(F + nv); nv += len(V)
    cutter = manifold_from_tris(np.vstack(Vs), np.vstack(Fs))
    body = shell - cutter

    # ---- hanger: inverted-V peak with legs at hanger_angle
    ha = math.radians(args.hanger_angle)
    hw = args.hanger_width
    hole_h = args.hanger_hole
    z_ip = z_apex_out + hole_h                 # inner peak
    z_op = z_ip + hw / math.cos(ha)            # outer peak
    depth = 10.0
    X = (z_op - (z_apex_out - depth)) / math.tan(ha)
    outer_tri = Polygon([(0, z_op), (X, z_op - X * math.tan(ha)), (-X, z_op - X * math.tan(ha))])
    inner_tri = outer_tri.buffer(-hw, join_style="mitre", mitre_limit=10)
    frame = orient_poly(outer_tri.difference(inner_tri), 1)
    cs = mf.CrossSection([np.asarray(frame.exterior.coords)[:-1]] +
                         [np.asarray(r.coords)[:-1] for r in frame.interiors])
    hanger = mf.Manifold.extrude(cs, args.hanger_thickness).translate((0, 0, -args.hanger_thickness / 2))
    hanger = hanger.rotate((90, 0, 0))          # xy-plane -> xz-plane
    hanger = hanger - cavity
    # keep only the part above the bottom of the solid tip region / outer cone
    body = body + hanger + floor
    body = body.translate((0, 0, -z_bed))

    info = dict(R=R, stars=n_stars, filled_px=filled,
                holes=len(holes), star_radius_mm_equator=Ro * R, strut_mm_equator=w_uv * R,
                strut_mm_min=max(w_uv * args.min_scale * R, args.min_strut),
                height=z_op - z_bed, z_apex=z_apex_out - z_bed,
                v_lo=v_lo, v_hi=v_hi)
    debug = dict(open_px=open_px, open_fixed=open_fixed, u0=u0, v0=v0, px=px)
    return body, info, debug


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--diameter", type=float, default=76.0, help="ornament diameter, mm")
    ap.add_argument("--stars", type=int, default=12, help="stars around each row")
    ap.add_argument("--strut-frac", type=float, default=1 / 12, help="strut width / star spacing (coaster: 2 / 23.8)")
    ap.add_argument("--hole-frac", type=float, default=0.37, help="star radius / star spacing (coaster: 8.8 / 23.8)")
    ap.add_argument("--min-strut", type=float, default=1.2, help="thinnest strut anywhere, mm")
    ap.add_argument("--orient", choices=["up", "side"], default="side", help="stars point sideways (rows around; symmetric arches) or up")
    ap.add_argument("--thickness", type=float, default=1.8, help="shell (strut) thickness, mm")
    ap.add_argument("--cone-slope", type=float, default=46.0, help="top/bottom cone wall angle from horizontal, deg")
    ap.add_argument("--overhang-limit", type=float, default=47.0,
                    help="shallowest allowed overhang, deg from horizontal (45 + 2 margin)")
    ap.add_argument("--min-scale", type=float, default=0.30, help="stop star rows where radius < this x R")
    ap.add_argument("--base-radius", type=float, default=11.0, help="radius of the flat foot on the bed, mm")
    ap.add_argument("--floor", type=float, default=1.2, help="floor disc thickness, mm")
    ap.add_argument("--hanger-angle", type=float, default=65.0)
    ap.add_argument("--hanger-width", type=float, default=2.2)
    ap.add_argument("--hanger-thickness", type=float, default=2.6)
    ap.add_argument("--hanger-hole", type=float, default=3.8, help="hanger opening height above the apex, mm")
    ap.add_argument("--raster-mm", type=float, default=0.05)
    ap.add_argument("--segments", type=int, default=720)
    ap.add_argument("--out", default="chicago_star_ornament")
    args = ap.parse_args()

    body, info, _ = build(args)
    mesh = body.to_mesh()
    tm = trimesh.Trimesh(np.asarray(mesh.vert_properties)[:, :3], np.asarray(mesh.tri_verts), process=True)
    out = Path(args.out)
    tm.export(out.with_suffix(".stl"))
    tm.export(out.with_suffix(".3mf"))
    print({k: (round(v, 3) if isinstance(v, float) else v) for k, v in info.items()})
    print(f"watertight={tm.is_watertight} winding={tm.is_winding_consistent} "
          f"volume={tm.volume/1000:.2f} cm3 faces={len(tm.faces)} bounds={tm.bounds.round(2).tolist()}")


if __name__ == "__main__":
    main()
