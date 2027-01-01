"""Shared helpers for the creative Chicago-star ornaments.

The star is the Chicago flag star used by the earlier ornaments: six points, inner /
outer radius 0.36 (measured from outline.svg), one point straight up. Every star in
these designs is this outline, only scaled, rotated or moved, never stretched.
"""
import math
import collections

import numpy as np
import manifold3d as mf
import trimesh
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient as orient_poly
from shapely.ops import unary_union

STAR_INNER_RATIO = 0.36
# distance from the centre to every edge line of the star, as a fraction of Ro
EDGE_DIST = (STAR_INNER_RATIO * 0.5) / math.sqrt(1 + STAR_INNER_RATIO ** 2
                                                  - 2 * STAR_INNER_RATIO * math.cos(math.pi / 6))


def star_xy(Ro, rot_deg=0.0, cx=0.0, cy=0.0):
    """12 outline points, CCW, first point is the top tip (rot 0 = point up)."""
    out = []
    for k in range(12):
        a = math.radians(90 + rot_deg) + k * math.pi / 6
        r = Ro if k % 2 == 0 else Ro * STAR_INNER_RATIO
        out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return np.array(out)


def star_poly(Ro, rot_deg=0.0, cx=0.0, cy=0.0):
    return Polygon(star_xy(Ro, rot_deg, cx, cy))


def cs(poly):
    """shapely (Multi)Polygon -> manifold CrossSection."""
    geoms = getattr(poly, "geoms", [poly])
    loops = []
    for g in geoms:
        g = orient_poly(g, 1)
        loops.append(np.asarray(g.exterior.coords)[:-1])
        loops += [np.asarray(r.coords)[:-1] for r in g.interiors]
    return mf.CrossSection(loops, mf.FillRule.Positive)


def extrude(poly, h, z0=0.0):
    return mf.Manifold.extrude(cs(poly), h).translate([0, 0, z0])


def from_trimesh(m):
    return mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, np.float32),
                               tri_verts=np.asarray(m.faces, np.uint32)))


def to_trimesh(man):
    # merge near-coincident vertices / drop slivers so the STL round-trips as one
    # closed body (float32 STL coordinates otherwise fuse them into bad edges)
    man = man.simplify(0.002)
    mm = man.to_mesh()
    t = trimesh.Trimesh(vertices=np.asarray(mm.vert_properties)[:, :3], faces=np.asarray(mm.tri_verts),
                        process=False)
    # manifold can emit zero-area face pairs where coplanar parts touch; drop them
    return t


def loft(rings, close_bottom=True, close_top=True):
    """Closed solid from a stack of rings (list of (n,3) arrays, same n, CCW seen from
    above, bottom to top). A ring of length 1 is an apex point."""
    verts, faces = [], []
    idx = []
    for r in rings:
        r = np.atleast_2d(r)
        idx.append(np.arange(len(verts), len(verts) + len(r)))
        verts.extend(r.tolist())
    for a, b in zip(idx[:-1], idx[1:]):
        n = max(len(a), len(b))
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1:
                faces.append([a[0], b[i], b[j]])
            elif len(b) == 1:
                faces.append([a[i], a[j], b[0]])
            else:
                faces.append([a[i], a[j], b[j]])
                faces.append([a[i], b[j], b[i]])
    if close_bottom and len(idx[0]) > 1:
        c = len(verts); verts.append(np.mean(rings[0], axis=0).tolist())
        n = len(idx[0])
        for i in range(n):
            faces.append([c, idx[0][(i + 1) % n], idx[0][i]])
    if close_top and len(idx[-1]) > 1:
        c = len(verts); verts.append(np.mean(rings[-1], axis=0).tolist())
        n = len(idx[-1])
        for i in range(n):
            faces.append([c, idx[-1][i], idx[-1][(i + 1) % n]])
    m = trimesh.Trimesh(np.array(verts), np.array(faces), process=True)
    if m.volume < 0:
        m.invert()
    return m


def diamond_tab(z_base, half=4.5, hole=1.9, thick=2.4, overlap=2.0):
    """Small hanger: a square standing on its corner (all edges 45 deg) with a diamond
    hole, lying in the x-z plane, its bottom corner `overlap` mm below z_base."""
    cz = z_base - overlap + half
    outer = Polygon([(0, cz - half), (half, cz), (0, cz + half), (-half, cz)])
    inner = Polygon([(0, cz - hole), (hole, cz), (0, cz + hole), (-hole, cz)])
    tab = mf.Manifold.extrude(cs(outer.difference(inner)), thick).translate([0, 0, -thick / 2])
    # extruded along z in (x, y=z) plane -> rotate so the profile stands in x-z
    return tab.rotate([90, 0, 0])


# ----------------------------------------------------------------------------- checks
def check(m, limit=45.0, tol=0.5, layer=0.2):
    """Returns a dict + text report: bodies, watertight, overhang area, mid-air starts."""
    # check what a slicer will see: the mesh after an STL round trip
    import io
    m = trimesh.load(io.BytesIO(m.export(file_type="stl")), file_type="stl")
    rep = {}
    rep["watertight"] = bool(m.is_watertight)
    rep["winding"] = bool(m.is_winding_consistent)
    rep["bodies"] = len(m.split(only_watertight=False))
    rep["size"] = np.round(m.extents, 1).tolist()
    rep["volume_cm3"] = round(m.volume / 1000, 2)
    n = m.face_normals
    zmin = m.bounds[0][2]
    on_bed = np.all(m.vertices[m.faces][:, :, 2] < zmin + 1e-3, axis=1)
    lim = -math.cos(math.radians(limit - tol))
    bad = (n[:, 2] < lim) & ~on_bed
    rep["overhang_faces"] = int(bad.sum())
    rep["overhang_mm2"] = round(float(m.area_faces[bad].sum()), 2)
    if bad.any():
        ang = np.degrees(np.arccos(np.clip(-n[bad, 2], -1, 1)))
        rep["worst_deg"] = round(float(ang.min()), 1)
    zs = np.arange(zmin + layer / 2, m.bounds[1][2], layer)
    secs = m.section_multiplane(plane_origin=[0, 0, 0], plane_normal=[0, 0, 1], heights=zs)
    prev = None
    floating = []
    for z, s in zip(zs, secs):
        if s is None:
            prev = None
            continue
        polys = unary_union([p for p in s.polygons_full])
        if prev is not None:
            for p in getattr(polys, "geoms", [polys]):
                if p.area > 0.01 and not p.intersects(prev):
                    floating.append((round(float(z - zmin), 1), round(p.area, 2)))
        prev = polys.buffer(0.05)
    rep["midair_starts"] = floating
    return rep


def report_text(name, rep):
    s = (f"{name}: bodies={rep['bodies']} watertight={rep['watertight']} winding={rep['winding']} "
         f"size={rep['size']} mm volume={rep['volume_cm3']} cm3 (~{rep['volume_cm3']*1.24:.1f} g solid PLA)\n"
         f"  faces shallower than 45 deg: {rep['overhang_faces']} ({rep['overhang_mm2']} mm2)"
         + (f", worst {rep['worst_deg']} deg" if 'worst_deg' in rep else "") + "\n"
         f"  islands starting in mid-air (0.2 mm layers): {len(rep['midair_starts'])} {rep['midair_starts'][:12]}\n")
    return s


# ----------------------------------------------------------------------------- render
def _raster(tris, cols, W, H, scale, center):
    """Orthographic z-buffer: tris (n,3,3) already in camera space (x right, y up, z toward
    viewer). Returns rgb (H,W,3), mask."""
    img = np.ones((H, W, 3)); depth = np.full((H, W), -np.inf)
    P = (tris[:, :, :2] - center[None, None, :2]) * scale
    P[:, :, 0] += W / 2; P[:, :, 1] = H / 2 - P[:, :, 1]
    Z = tris[:, :, 2]
    for k in range(len(tris)):
        (x0, y0), (x1, y1), (x2, y2) = P[k]
        xmin = max(int(math.floor(min(x0, x1, x2))), 0); xmax = min(int(math.ceil(max(x0, x1, x2))), W - 1)
        ymin = max(int(math.floor(min(y0, y1, y2))), 0); ymax = min(int(math.ceil(max(y0, y1, y2))), H - 1)
        if xmin > xmax or ymin > ymax:
            continue
        den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(den) < 1e-12:
            continue
        xs, ys = np.meshgrid(np.arange(xmin, xmax + 1) + 0.5, np.arange(ymin, ymax + 1) + 0.5)
        l0 = ((y1 - y2) * (xs - x2) + (x2 - x1) * (ys - y2)) / den
        l1 = ((y2 - y0) * (xs - x2) + (x0 - x2) * (ys - y2)) / den
        l2 = 1 - l0 - l1
        inside = (l0 >= -1e-9) & (l1 >= -1e-9) & (l2 >= -1e-9)
        if not inside.any():
            continue
        z = l0 * Z[k, 0] + l1 * Z[k, 1] + l2 * Z[k, 2]
        sub = depth[ymin:ymax + 1, xmin:xmax + 1]
        upd = inside & (z > sub)
        sub[upd] = z[upd]
        img[ymin:ymax + 1, xmin:xmax + 1][upd] = cols[k]
    return img, depth


def render(meshes, path, views, title=None, colors=None, px=520, ss=2):
    """Shaded z-buffer render, one panel per view. views: (elev, azim, label[, mesh idx])."""
    from PIL import Image, ImageDraw, ImageFont, ImageFilter
    import matplotlib.colors as mcol
    colors = colors or ["#c8102e", "#41b6e6"]
    panels = []
    for v in views:
        elev, azim, label = v[:3]
        which = list(v[3]) if len(v) > 3 else list(range(len(meshes)))
        e, a = math.radians(elev), math.radians(azim)
        cam = np.array([math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)])
        right = np.cross([0, 0, 1], cam); right /= np.linalg.norm(right)
        up = np.cross(cam, right)
        M = np.stack([right, up, cam])
        tris, cols = [], []
        key = np.array([-0.45, 0.55, 0.70]); key /= np.linalg.norm(key)
        fill = np.array([0.6, -0.2, 0.75]); fill /= np.linalg.norm(fill)
        for i in which:
            m = meshes[i]
            T = m.vertices[m.faces] @ M.T
            N = m.face_normals @ M.T
            base = np.array(mcol.to_rgb(colors[i % len(colors)]))
            dif = np.clip(N @ key, 0, 1) * 0.75 + np.clip(N @ fill, 0, 1) * 0.25
            hv = key + np.array([0, 0, 1.0]); hv /= np.linalg.norm(hv)
            spec = np.clip(N @ hv, 0, 1) ** 40 * 0.45
            c = base[None] * (0.28 + 0.85 * dif[:, None]) + spec[:, None]
            tris.append(T); cols.append(np.clip(c, 0, 1))
        T = np.concatenate(tris); C = np.concatenate(cols)
        allp = T.reshape(-1, 3)
        lo, hi = allp.min(0), allp.max(0)
        center = (lo + hi) / 2
        W = H = px * ss
        scale = 0.86 * W / max(hi[0] - lo[0], hi[1] - lo[1])
        img, depth = _raster(T, C, W, H, scale, center)
        # outline where depth jumps (silhouettes and creases between parts)
        d = np.where(np.isfinite(depth), depth, lo[2] - 50)
        edge = np.zeros_like(d, bool)
        thr = 1.2
        edge[1:, :] |= np.abs(d[1:, :] - d[:-1, :]) > thr
        edge[:, 1:] |= np.abs(d[:, 1:] - d[:, :-1]) > thr
        img[edge] = img[edge] * 0.35
        bg = ~np.isfinite(depth) & ~edge
        img[bg] = [0.97, 0.97, 0.96]
        im = Image.fromarray((img * 255).astype(np.uint8)).resize((px, px), Image.LANCZOS)
        dr = ImageDraw.Draw(im)
        try:
            f = ImageFont.truetype("DejaVuSans.ttf", 17)
        except Exception:
            f = ImageFont.load_default()
        dr.text((14, 10), label, fill=(60, 60, 60), font=f)
        panels.append(im)
    top = 48 if title else 0
    out = Image.new("RGB", (px * len(panels) + 6 * (len(panels) - 1), px + top), (255, 255, 255))
    for k, p in enumerate(panels):
        out.paste(p, (k * (px + 6), top))
    if title:
        dr = ImageDraw.Draw(out)
        try:
            f = ImageFont.truetype("DejaVuSans-Bold.ttf", 22)
        except Exception:
            f = ImageFont.load_default()
        dr.text((16, 12), title, fill=(20, 20, 20), font=f)
    out.save(path)
