"""Hollywood Riviera - variants of option C with Kevin's additions (2026-12-03):
"some more of the major horizontal and add offset major verticals in line respectful with the
original building", five variations, some at C's zoom and some closer.

Kept from the measured screen (hollywood-riviera.py): blade pitch P, storey H = 5.95 P, slab
band B = 0.85 P, zigzag gaps (a = 0.12 P, vertices at quarter heights, neighbours in opposite
phase). Major horizontals = the real slab bands; crops are placed so two slab bands show where
the zoom allows. Major verticals are Kevin's addition (the street screen has none): solid posts
the same width as the slab band (B), each standing on a blade-gap line so it keeps the screen's
rhythm, one storey tall between slabs, every N blades, shifted N/2 blades from one storey to the
next (the "offset").
"""
import os, sys, importlib.util
import numpy as np
from shapely.geometry import LineString, box
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coasterlib as cl
_spec = importlib.util.spec_from_file_location('hr', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hollywood-riviera.py'))
hr = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(hr)
H, B, A, FLOOR = hr.H, hr.B, hr.A, hr.FLOOR
OUT = hr.OUT


def pattern(N, cols=(-12, 12), storeys=(-3, 3)):
    """P = 1; storey 0 centred on y = 0. Returns (gap lines, solids)."""
    lines, solids = [], []
    for s in range(storeys[0], storeys[1] + 1):
        y_top = H / 2 - s * FLOOR
        off = (s * (N // 2)) % N
        for k in range(cols[0], cols[1]):
            x0 = k + 0.5
            if (k - off) % N == 0:                       # a post replaces this gap line
                solids.append(box(x0 - B / 2, y_top - H - 0.01, x0 + B / 2, y_top + 0.01))
                continue
            sign = 1 if k % 2 == 0 else -1
            lines.append(LineString([(x0 + sign * A * hr.c_wave(v), y_top - v) for v in np.linspace(0, H, 5)]))
        solids.append(box(cols[0] - 1, y_top - H - B, cols[1] + 1, y_top - H))
    return lines, solids


def option(P, N, centre, dx):
    """centre: 'slab' (a slab band on the middle) or 'storey' (a storey on the middle, slab above and below)."""
    dy = -P * (H / 2 + B / 2) if centre == 'slab' else 0.0
    L, S = pattern(N)
    return [cl.T(g, P, dx=dx * P, dy=dy) for g in L], [cl.T(g, P, dx=dx * P, dy=dy) for g in S]


def best_dx(P, N, centre):
    """Horizontal placement: try half-pitch steps across one post period, keep the one whose
    smallest opening is largest (no slivers at the side borders), ties -> most symmetric."""
    best = None
    for dx in np.arange(0, N, 0.5):
        L, S = option(P, N, centre, dx)
        face, _ = cl.lattice_2d(lines=L, solids=S)
        r = cl.checks(face)
        key = (r['ok'], round(r['min_opening_inscribed_r'] or 0, 2))
        if best is None or key > best[0]:
            best = (key, dx)
    return best[1]


VARIANTS = {
    # dx: -0.5 puts a post on the centre line, -1.5 puts the centre midway between offset posts;
    # chosen per zoom so no post lands on the side border (that would read as a thick border)
    'D': dict(P=8.9, N=4, centre='slab', dx=-0.5,   title='Hollywood Riviera - slab and offset posts',
              note='C zoom (P 8.9 mm): slab centred, posts every 4 blades, shifted 2 between storeys'),
    'E': dict(P=8.9, N=4, centre='storey', dx=-0.5, title='Hollywood Riviera - storey between two slabs, posts',
              note='C zoom (P 8.9 mm): a full storey between two slab bands, posts every 4 blades, offset 2'),
    'F': dict(P=10.0, N=4, centre='storey', dx=-1.5, title='Hollywood Riviera - two slabs, posts, closer',
              note='P 10 mm: a full storey between two slab bands, posts every 4 blades, offset 2'),
    'G': dict(P=11.5, N=4, centre='slab', dx=-1.5, title='Hollywood Riviera - slab and posts, close',
              note='P 11.5 mm: slab centred, posts every 4 blades, offset 2'),
    'H': dict(P=13.0, N=4, centre='slab', dx=-0.5, title='Hollywood Riviera - slab and posts, closest',
              note='P 13 mm: slab centred, posts every 4 blades, offset 2'),
}

if __name__ == '__main__':
    for k in sys.argv[1:] or list(VARIANTS):
        v = VARIANTS[k]
        dx = v['dx']
        L, S = option(v['P'], v['N'], v['centre'], dx)
        cl.build(OUT, f'{hr.SLUG}-{k}', v['title'], lines=L, solids=S, note=v['note'] + f'; shift {dx} P')
