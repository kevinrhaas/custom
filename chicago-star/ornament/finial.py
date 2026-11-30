"""Thread hole through a bauble's own peak, shared by all three baubles.

No spire, no hanger: the hole is cut straight through the tip of the 45 deg cap.
It runs horizontally just under the apex, so the string goes in one side of the
tip, through the top of the hollow inside, and out the other side. The material
above the hole is the solid point of the cap (above the cavity apex), which
carries the load; the cap walls on both sides of the hole hold it up.

The hole is a teardrop with its point up (45 deg roof), so it prints cleanly with
no support. Its point sits a little above the cavity apex, inside the solid tip,
so the roof of the hole is one clean 45 deg ceiling.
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


def peak_hole(z_apex_out, z_apex_in, hole_d=2.6, into_tip=0.6, length=40.0):
    """Return (hole_cutter, info) for a horizontal teardrop hole (along y) through the peak.

    z_apex_out / z_apex_in: apex heights of the cap's outer surface and of the cavity.
    The roof point of the hole sits `into_tip` mm above the cavity apex.
    Subtract hole_cutter from the body.
    """
    r = hole_d / 2
    z_roof = z_apex_in + into_tip
    zc = z_roof - r * math.sqrt(2)
    td = teardrop(0.0, zc, hole_d)
    cutter = mf.Manifold.extrude(_cs(td), length).translate((0, 0, -length / 2)).rotate((90, 0, 0))
    info = dict(hole_center_z=zc, solid_above_hole_mm=z_apex_out - z_roof)
    return cutter, info
