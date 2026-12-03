"""Stuart Building, traced versions of options A and C (Kevin, 2026-12-03: "the struts are a bit
fatter towards the centre of the circle ... trace it more closely").

The block is traced from Kevin's photo by stuart_trace.py (-> stuart_traced_cell.json): the
openings keep their true shapes, so the grid bars flare out toward each stud (the centre of the
ring of arcs around it) and the stems between corner openings widen toward the bars. Webs are
the building's own widths, not the family's 2 mm, except that no web may go below 2.0 mm: where
the true web is thinner (C, pitch 23.5 mm: 1.6 mm), the openings are shrunk evenly just enough.
The bronze studs fall inside the flared solid, so they no longer show on a flat coaster.
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coasterlib as cl
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely import affinity

OUT = '/mnt/project-files/la-coasters/stuart-building/'
CELL = [Polygon(c) for c in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                                         'stuart_traced_cell.json')))]
MIN_WEB = 2.0


def min_web():
    tiles = [affinity.translate(p, i, j) for p in CELL for i in (-1, 0, 1) for j in (-1, 0, 1)]
    near = [p for p in tiles if p.intersects(box(0, 0, 1, 1))]
    return min(a.distance(b) for k, a in enumerate(near) for b in near[k + 1:] if a.distance(b) > 0)


STUD_D = 0.21     # bronze stud head diameter / pitch (measured on the photo)


def option(s, dx, dy, n=6, stud_holes=False):
    """Openings at pitch s mm with a stud at (dx, dy); the field minus them is solid.
    stud_holes: a round hole where each bronze stud sits (Kevin 2026-12-03), at the stud's size
    but never closer than 2 mm to an opening."""
    shrink = max(0.0, (MIN_WEB - min_web() * s) / 2)
    holes = []
    for i in range(-n, n):
        for j in range(-n, n):
            for p in CELL:
                q = affinity.translate(affinity.scale(p, s, s, origin=(0, 0)), i * s + dx, j * s + dy)
                holes.append(q.buffer(-shrink, 16) if shrink else q)
    if stud_holes:
        from shapely.geometry import Point
        d = min(Point(0, 0).distance(affinity.translate(p, i, j)) for p in CELL for i in (-1, 0) for j in (-1, 0))
        r = min(STUD_D * s / 2, d * s + shrink - MIN_WEB)
        for i in range(-n, n + 1):
            for j in range(-n, n + 1):
                x, y = i * s + dx, j * s + dy
                if abs(x) < 44 and abs(y) < 44:          # interior joints; the frame carries none
                    holes.append(Point(x, y).buffer(r, 48))
        option.stud_r = r
    field = box(-60, -60, 60, 60).difference(unary_union(holes))
    return field, shrink


OPTIONS = {
    'A2': dict(s=94 / 3, dx=94 / 6, dy=94 / 6, title='Stuart Building - grille, three blocks, traced',
               note="Traced from Kevin's photo: bars flare toward the studs; pitch 31.3 mm, a star at the centre"),
    'C2': dict(s=23.5, dx=0.0, dy=0.0, title='Stuart Building - grille, end panel, traced',
               note="Traced from Kevin's photo: bars flare toward the studs; the 4-block end panel, pitch 23.5 mm"),
    'A3': dict(s=94 / 3, dx=94 / 6, dy=94 / 6, holes=True,
               title='Stuart Building - grille, three blocks, traced, stud holes',
               note="As A2 with a round hole at every stud; pitch 31.3 mm"),
    'C3': dict(s=23.5, dx=0.0, dy=0.0, holes=True,
               title='Stuart Building - grille, end panel, traced, stud holes',
               note="As C2 with a round hole at every stud; pitch 23.5 mm"),
}

if __name__ == '__main__':
    for k in sys.argv[1:] or list(OPTIONS):
        o = OPTIONS[k]
        field, shrink = option(o['s'], o['dx'], o['dy'], stud_holes=o.get('holes', False))
        note = o['note'] + (f'; openings shrunk {shrink:.2f} mm for 2 mm webs' if shrink else '')
        if o.get('holes'):
            note += f'; stud holes {2 * option.stud_r:.1f} mm'
        print(k, 'true min web', round(min_web() * o['s'], 2), 'mm, shrink', round(shrink, 2))
        cl.build(OUT, f'stuart-building-{k}', o['title'], solids=field, note=note)
