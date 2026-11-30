#!/usr/bin/env python3
"""Printability checks for the ornament mesh: manifold/watertight, and overhangs.

An overhang is a downward-facing triangle whose surface is shallower than the limit
(default 45 deg from horizontal), ignoring the faces resting on the bed.
Usage: python3 check_mesh.py chicago_star_ornament.stl [--limit 45]
"""
import argparse, math
import numpy as np
import trimesh

ap = argparse.ArgumentParser()
ap.add_argument("mesh")
ap.add_argument("--limit", type=float, default=45.0)
ap.add_argument("--tol", type=float, default=0.5, help="deg of tolerance for faceting")
a = ap.parse_args()
m = trimesh.load(a.mesh, force="mesh")
print(f"faces={len(m.faces)} watertight={m.is_watertight} winding_consistent={m.is_winding_consistent} "
      f"volume={m.is_volume} bodies={len(m.split(only_watertight=False))} euler={m.euler_number}")
print(f"size mm: {np.round(m.extents, 2).tolist()}  volume {m.volume/1000:.2f} cm3 (~{m.volume/1000*1.24:.1f} g PLA solid)")
n = m.face_normals
zmin = m.bounds[0][2]
on_bed = np.all(m.vertices[m.faces][:, :, 2] < zmin + 1e-3, axis=1)
lim = -math.cos(math.radians(a.limit - a.tol))
bad = (n[:, 2] < lim) & ~on_bed
area = m.area_faces
print(f"overhang faces shallower than {a.limit} deg: {bad.sum()} ({area[bad].sum():.3f} mm^2 of {area.sum():.0f} mm^2)")
if bad.any():
    c = m.triangles_center[bad]
    ang = np.degrees(np.arccos(np.clip(-n[bad, 2], -1, 1)))   # slope from horizontal
    worst = ang.min()
    print("  angle histogram (deg from horizontal):", np.histogram(ang, bins=[0, 10, 20, 30, 40, 43, 44, 44.5])[0].tolist())
    print(f"  worst face: {worst:.2f} deg from horizontal; z range {c[:,2].min():.1f}..{c[:,2].max():.1f}")

# Layer check: slice at 0.2 mm; any region that appears in a layer without
# overlapping the layer below starts in mid-air (needs support).
h = 0.2
zs = np.arange(zmin + h / 2, m.bounds[1][2], h)
secs = m.section_multiplane(plane_origin=[0, 0, 0], plane_normal=[0, 0, 1], heights=zs)
from shapely.ops import unary_union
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
                floating.append((round(z, 2), round(p.area, 3)))
    prev = polys.buffer(0.05)
import collections
print(f"layers={len(zs)} islands starting in mid-air: {len(floating)}", sorted(collections.Counter(floating).items())[:20])
