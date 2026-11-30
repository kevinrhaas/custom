"""Thread-hole peak (finial) shared by the round and wrapped baubles.

A hollow 45 deg cone cannot simply be made solid at the top: the inside ceiling would
have to be flatter than 45 deg. So the peak becomes a steeper spire (default 70 deg)
that rises out of the cap cone. The cavity ceiling keeps closing at the cap angle, so
it meets in a point inside the spire, and above that point the spire is solid. A
horizontal teardrop hole (point up, 45 deg roof) goes through that solid part for the
string, so it prints cleanly without supports.
"""

import math

import numpy as np
import manifold3d as mf
from shapely.geometry import Polygon, Point
from shapely.geometry.polygon import orient as orient_poly


def _cs(poly):
    poly = orient_poly(poly, 1)
    return mf.CrossSection([np.asarray(poly.exterior.coords)[:-1]] +
                           [np.asarray(r.coords)[:-1] for r in poly.interiors])


def teardrop(cx, cz, d):
    """Circle of diameter d with a 45 deg pointed roof, in the (x, z) plane."""
    r = d / 2
    circle = Point(cx, cz).buffer(r, 64)
    tip = (cx, cz + r * math.sqrt(2))                 # 45 deg tangents meet here
    roof = Polygon([(cx - r / math.sqrt(2), cz + r / math.sqrt(2)), tip,
                    (cx + r / math.sqrt(2), cz + r / math.sqrt(2)), (cx, cz)])
    return circle.union(roof)


def thread_peak(z_apex_out, z_apex_in, cap_slope_deg, base_radius=6.0, spire_deg=70.0,
                hole_d=2.6, wall=1.6, tip_flat=0.8, segments=180):
    """Return (peak_solid, hole_cutter, info).

    z_apex_out: apex height of the cap's OUTER surface; z_apex_in: apex of its inner
    (cavity) surface. The spire starts where the outer cap radius equals base_radius.
    Union peak_solid with the body, then subtract hole_cutter.
    """
    gc = math.radians(cap_slope_deg)
    gs = math.radians(spire_deg)
    z0 = z_apex_out - base_radius * math.tan(gc)      # spire base on the outer cap
    h_tip = (base_radius - tip_flat) * math.tan(gs)
    spire = Polygon([(0, z0 - 2), (base_radius + 0.02, z0 - 2), (base_radius + 0.02, z0),
                     (tip_flat, z0 + h_tip), (0, z0 + h_tip)])
    solid = mf.Manifold.revolve(_cs(spire), segments)
    # keep the cavity: everything under the cap's inner surface stays hollow
    L = 200.0
    zi = z_apex_in + 0.08     # a hair above the real cavity ceiling, buried in the cap wall,
    #                           so the spire's underside never coincides with the cap's faces
    cav = Polygon([(0, zi), (L, zi - L * math.tan(gc)), (0, zi - L * math.tan(gc))])
    solid = solid - mf.Manifold.revolve(_cs(cav), segments)
    # hole: as low as possible while leaving `wall` of solid above the cavity apex
    zc = z_apex_in + wall + hole_d / 2
    r_here = base_radius - (zc - z0) / math.tan(gs)
    if r_here - hole_d / 2 < wall:
        raise ValueError("spire too thin for the hole; raise base_radius")
    td = teardrop(0.0, zc, hole_d)
    cutter = mf.Manifold.extrude(_cs(td), 4 * base_radius).translate((0, 0, -2 * base_radius)) \
        .rotate((90, 0, 0))                           # hole runs along y
    info = dict(spire_base_z=z0, spire_top_z=z0 + h_tip, hole_center_z=zc,
                side_wall_mm=r_here - hole_d / 2,
                roof_mm=(z0 + h_tip) - (zc + hole_d / 2 * math.sqrt(2)))
    return solid, cutter, info
