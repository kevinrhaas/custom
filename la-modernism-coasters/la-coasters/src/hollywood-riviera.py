"""Hollywood Riviera (Kenneth N. Lind, 1958), 1745 N. Orange Dr. - the street-front brise soleil.

The screen is a row of precast vertical blades set perpendicular to the facade, one storey
tall between the slab edges. Straight on, the blades are seen nearly edge-on (thin strips
over the windows); at the usual three-quarter street angle their faceted side faces fill
the screen, and the dark gaps between neighbouring blades zigzag (straight facets) in
opposite phase, so each blade face reads as a column of stacked elongated hexagons /
hourglasses (the Conservancy's own description).

Spec, all in blade pitches P (measured, see ../hollywood-riviera/SOURCES.md):
  H  = 5.95 P   blade clear height, slab soffit to slab top   (near-frontal photo)
  B  = 0.85 P   slab-edge band between storeys                (near-frontal photo)
  a  = 0.12 P   half-amplitude of the zigzag dark gap between blades (rectified 3/4 photo;
                alternate gaps measured 0.15 P and 0.09 P, the 3/4 view exaggerates one side)
  zigzag vertices at 0, H/4, H/2, 3H/4, H (straight facets between); adjacent blades in
  opposite phase. Measured vertices: 0.25-0.27, 0.49-0.51, 0.71-0.73, 0.95-0.97 H.

The coaster draws the centreline of each dark gap between blades as a 2 mm bar, so every
opening is one blade face: a column of the hexagon / hourglass chain. The slab edges are drawn as solid bands (solids=)
because the horizontal slab is the other defining element of the facade.
"""
import os, sys
import numpy as np
from shapely.geometry import LineString, box

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coasterlib as cl

SLUG = 'hollywood-riviera'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), SLUG)

H = 5.95     # blade height / pitch
B = 0.85     # slab band / pitch
A = 0.12     # zigzag half-amplitude / pitch (gap centrelines)
FLOOR = H + B


def c_wave(v):
    """+1 at v = 0, H/2, H; -1 at H/4, 3H/4; straight between (v from the blade top)."""
    q = H / 4
    t = (v % (2 * q)) / q            # 0..2 over one half-storey
    return 1 - 2 * t if t <= 1 else -1 + 2 * (t - 1)


def pattern(cols=(-6, 6), storeys=(-2, 2)):
    """Unscaled pattern, P = 1. Origin: centre of a storey (y = 0) and centre of an opening
    whose blade face is wide at the storey's top, middle and bottom (x = 0).
    Returns (lines, slab_polygons)."""
    lines, slabs = [], []
    for s in range(storeys[0], storeys[1] + 1):
        y_top = H / 2 - s * FLOOR          # storey s=0 is centred; s=1 is the one below
        vs = np.linspace(0, H, 5)          # vertices only: facets are straight
        for k in range(cols[0], cols[1]):
            x0 = k + 0.5
            sign = 1 if k % 2 == 0 else -1   # line at +0.5 bulges out at v=0 (wide opening at x=0)
            pts = [(x0 + sign * A * c_wave(v), y_top - v) for v in vs]
            lines.append(LineString(pts))
        # slab band below this storey
        yb = y_top - H
        slabs.append(box(cols[0] - 1, yb - B, cols[1] + 1, yb))
        if s == storeys[0]:
            slabs.append(box(cols[0] - 1, y_top, cols[1] + 1, y_top + B))
    return lines, slabs


def option(scale, dy=0.0, fill_beyond=None):
    lines, slabs = pattern()
    L = [cl.T(g, scale, dy=dy) for g in lines]
    S = [cl.T(g, scale, dy=dy) for g in slabs]
    if fill_beyond is not None:        # slab / fascia band carried out to the rim
        S += [box(-60, fill_beyond, 60, 60), box(-60, -60, 60, -fill_beyond)]
    return L, S


OPTIONS = {
    # A: one storey, 7 openings across; slab bands above and below run into the rim
    'A': dict(scale=11.2, dy=0.0, fill_beyond=11.2 * H / 2,
              title='Hollywood Riviera - screen, one storey',
              note='blade pitch 11.2 mm, one storey (H = 5.95 P), slab bands to the rim'),
    # B: close on one hourglass pair at mid-storey
    'B': dict(scale=22.0, dy=0.0, fill_beyond=None,
              title='Hollywood Riviera - hourglass pair, close',
              note='blade pitch 22 mm, mid-storey: one full hexagon and the two waists'),
    # C: zoomed out, centred on the slab edge between the two storeys
    'C': dict(scale=8.9, dy=-8.9 * (H / 2 + B / 2), fill_beyond=None,
              title='Hollywood Riviera - two storeys at the slab',
              note='blade pitch 8.9 mm, slab band (0.85 P) centred between both storeys'),
}


def build_all():
    res = {}
    for k, o in OPTIONS.items():
        L, S = option(o['scale'], o['dy'], o['fill_beyond'])
        face, rep = cl.build(OUT, f'{SLUG}-{k}', o['title'], lines=L, solids=S, note=o['note'])
        res[k] = rep
    return res


# ---- reference photo: rectification of the 3/4 view (Yardi Matrix photo 1474927) -------
# Lower storey of the photo, in source pixels. Horizontal: 1-D projective fit to the eight
# measured gap centres (residual <= 0.5 px): x = (17.924 u + 460.87) / (0.012215 u + 1), u in
# pitches from the centre of the opening used as x = 0 (gaps at u = -3.5 .. 3.5).
# Vertical: blade-top line y = 371 + 0.124 (x - 402); blade-bottom line y = 454 + 0.114 (x - 402).
SRC = dict(h=(17.924, 460.87, 0.012215), top=(402, 371, 0.124), bot=(402, 454, 0.114))


def rectify(img, half_p, px):
    """Facade-plane view of the photo: square of +-half_p pitches about the storey centre."""
    import cv2
    S = px / (2 * half_p)
    jj, ii = np.meshgrid(np.arange(px), np.arange(px))
    u = (jj - px / 2) / S
    v = (ii - px / 2) / S + H / 2                 # from the blade top
    ha, hb, hc = SRC['h']
    x = (ha * u + hb) / (hc * u + 1)
    tx, ty, ts = SRC['top']; bx, by, bs = SRC['bot']
    yt = ty + ts * (x - tx); yb = by + bs * (x - bx)
    y = yt + v / H * (yb - yt)
    return cv2.remap(img, x.astype(np.float32), y.astype(np.float32), cv2.INTER_CUBIC), S


def make_reference(photo, half_p=92 / 11.2 / 2, px=900):
    import cv2
    img = cv2.imread(photo)
    ref, S = rectify(img, half_p, px)
    cv2.imwrite(os.path.join(OUT, 'reference.jpg'), ref, [cv2.IMWRITE_JPEG_QUALITY, 92])
    ov = ref.copy()
    lines, slabs = pattern()
    P = lambda x, y: (int(round(px / 2 + x * S)), int(round(px / 2 - y * S)))
    for g in slabs:
        x0, y0, x1, y1 = g.bounds
        for yy in (y0, y1):
            cv2.line(ov, P(-50, yy), P(50, yy), (0, 200, 255), 2, cv2.LINE_AA)
    for g in lines:
        c = list(g.coords)
        for a, b in zip(c, c[1:]):
            cv2.line(ov, P(*a), P(*b), (255, 0, 255), 3, cv2.LINE_AA)
    cv2.imwrite(os.path.join(OUT, 'reference_overlay.png'), ov)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if len(sys.argv) > 1:
        make_reference(sys.argv[1])
    build_all()
