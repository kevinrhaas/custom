"""The Stuart Building (Stuart Company plant, Pasadena; Edward Durell Stone, 1956-58).

Lattice: the white precast concrete screen ("grille") that wraps the building. Measured on the
face-on end panel in Marvin Rand's photograph (SAH Archipedia, CA-01-037-0097_003), rectified
with a homography fitted to 16 bronze studs (rms residual 1.0 px at 150 px per module).

Measured spec, in units of the module pitch s (stud to stud):
  * square grid, pitch s horizontally and vertically (raw stud pitch 60.0 x 59.3 px, i.e. square
    to within the photo's keystone); straight grid bars through every stud, bar width 0.15 s
  * a circle centred on every stud (grid node), centreline radius r = 0.515 s, ring width
    0.065 s; neighbouring circles just overlap on the grid bar, so each block shows a concave
    four-point star in its centre and a quarter-disc opening in each corner
  * a bronze stud on every node, diameter 0.21 s
  * the end panel is exactly 4 modules wide between its frame bars, which sit on grid lines
Every bar is drawn as a 2.0 mm centreline (family rule); studs are the only solids.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coasterlib as cl
from shapely.geometry import LineString, Point
from shapely.ops import unary_union

R_CIRCLE = 0.515   # circle centreline radius / pitch
STUD_D   = 0.21    # stud diameter / pitch
OUT = '/mnt/project-files/la-coasters/stuart-building/'


def pattern(n=8):
    """Unscaled pattern, pitch 1, a node at (0,0): (grid+circle centrelines, node list)."""
    lines, nodes = [], []
    for k in range(-n, n + 1):
        lines.append(LineString([(k, -n), (k, n)]))
        lines.append(LineString([(-n, k), (n, k)]))
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            nodes.append((i, j))
            lines.append(Point(i, j).buffer(R_CIRCLE, 64).exterior)
    return unary_union(lines), nodes


def option(s, dx=0.0, dy=0.0, studs=True):
    """Pattern at pitch s mm, shifted so a node sits at (dx, dy)."""
    L, nodes = pattern()
    L = cl.T(L, scale=s, dx=dx, dy=dy)
    S = None
    if studs:
        # studs sit on interior nodes only; the panel's frame bars carry none (see the photo),
        # so nodes on or past the border line get no stud
        S = unary_union([Point(i * s + dx, j * s + dy).buffer(STUD_D * s / 2, 48) for i, j in nodes
                         if abs(i * s + dx) < 44 and abs(j * s + dy) < 44])
    return L, S


OPTIONS = {
    # A: three blocks across, a star at the centre, grid lines on the border (frame) like the panel edges
    'A': dict(s=94 / 3, dx=94 / 6, dy=94 / 6, title='Stuart Building - grille, three blocks',
              note='Stone\'s concrete grille: circles on a stud grid, pitch 31.3 mm, a star block at the centre'),
    # B: close-up on one stud: the full circle-and-cross around it and four complete stars
    'B': dict(s=47.0, dx=0.0, dy=0.0, title='Stuart Building - grille, one stud close',
              note='zoomed on one bronze stud: its ring and cross, four whole star openings, pitch 47 mm'),
    # C: the four-block end panel, frame to frame
    'C': dict(s=23.5, dx=0.0, dy=0.0, title='Stuart Building - grille, end panel',
              note='the 4-block-wide end panel between its frame bars, pitch 23.5 mm'),
}

if __name__ == '__main__':
    which = sys.argv[1:] or list(OPTIONS)
    for k in which:
        o = OPTIONS[k]
        L, S = option(o['s'], o['dx'], o['dy'])
        cl.build(OUT, f'stuart-building-{k}', o['title'], lines=L, solids=S, note=o['note'])
