"""Parametric STL generator, dimensions in mm. Requires numpy, shapely, trimesh.
Run: python sheet_pan_riser_generator.py
"""
from pathlib import Path
import math
import numpy as np
import trimesh
from shapely.geometry import Polygon
from shapely.ops import triangulate

RADIUS = 35.4
ARM = 65.0
# d = inward offset from the theoretical outer rim; z=0 = top of lower rim.
# H is upper pan underside support elevation above lower rim.
def section(H):
    assert H >= 20
    return [(13.3,-12), (10.1,0), (0.5,0), (0.5,3), (5,8),
            (5,H+6), (10.7,H+6), (12.2,H+4.5), (12.2,H),
            (26,H), (16,H-10), (16,8), (17.7,-12)]

def make(H):
    sec=section(H); n=len(sec)
    poly=Polygon(sec)
    assert poly.is_valid and poly.area>0
    # Each station carries the same radial cross-section. Straight legs meet
    # the 90-degree rounded corner tangentially, without seams.
    def station(d,z,k):
        if k == 0: return (d,ARM,z+12)
        if k == 66: return (ARM,d,z+12)
        a=math.pi+(k-1)*math.pi/128
        return (RADIUS+(RADIUS-d)*math.cos(a), RADIUS+(RADIUS-d)*math.sin(a),z+12)
    vertices=np.array([station(d,z,k) for k in range(67) for d,z in sec])
    faces=[]
    for k in range(66):
        for i in range(n):
            j=(i+1)%n; a=k*n+i; b=k*n+j; c=(k+1)*n+j; e=(k+1)*n+i
            faces.extend([(a,b,c),(a,c,e)])
    lookup={p:i for i,p in enumerate(sec)}
    caps=[t for t in triangulate(poly) if poly.covers(t)]
    assert abs(sum(t.area for t in caps)-poly.area)<1e-6
    for t in caps:
        a,b,c=[lookup[tuple(p)] for p in list(t.exterior.coords)[:3]]
        faces.extend([(a,b,c),(66*n+a,66*n+c,66*n+b)])
    m=trimesh.Trimesh(vertices=vertices,faces=faces,process=True)
    m.fix_normals()
    assert m.is_watertight and m.is_winding_consistent and m.is_volume and len(m.split())==1
    return m

if __name__=='__main__':
    out=Path(__file__).resolve().parent
    for h in [20,40,80,120]:
        m=make(h)
        name='sheet_pan_corner_fit_test.stl' if h==20 else f'sheet_pan_corner_{h}mm.stl'
        p=out/name; m.export(p)
        check=trimesh.load_mesh(p)
        assert check.is_watertight and check.is_volume
        print(name, 'bounds', np.round(check.extents,2), 'volume cm3', round(check.volume/1000,2), 'faces', len(check.faces))
