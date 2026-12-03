"""Trace the Stuart Building grille block from Kevin's photo (2026-12-03, the panel beside the
reflecting pool; stuart-building/reference_kevin_photo.png) -> stuart_traced_cell.json.

1. 29 bronze stud heads located (Hough + dark-blob centroid), homography fitted to the stud grid
   (rms 1.0 px), the panel face resampled at 120 px per module.
2. All 18 whole blocks (stud to stud) averaged into one block.
3. Studs stand proud of the face, so the stud grid sits slightly off the concrete pattern in the
   photo; the pattern is re-centred by the shift that makes it most mirror-symmetric (0.05, 0.033).
4. Front face = brightness > 115; the 8 mirror/rotation copies are averaged (cancels the side
   reveals the oblique camera sees on one side of each opening) and thresholded at half.
5. Openings (star + four corner openings) saved in block units, stud at (0,0).
Needs: opencv-python-headless, shapely. Usage: python3 stuart_trace.py PHOTO
"""
import sys, json, numpy as np, cv2
from shapely.geometry import Polygon

PHOTO = sys.argv[1] if len(sys.argv) > 1 else '../stuart-building/reference_kevin_photo.png'
STUDS = [[186.5,164.5],[245.5,166.5],[305.5,167.5],[184.5,224.5],[245.5,225.5],[304.5,225.5],[184.5,282.5],
         [243.5,284.5],[303.5,285.5],[183.5,342.5],[243.5,343.5],[303.5,344.5],[182.5,401.5],[243.5,403.5],
         [182.5,460.5],[242.5,461.5],[303.5,462.5],[181.5,519.5],[242.5,521.5],[302.5,522.5],[181.5,580.5],
         [242.5,581.5],[302.5,581.5],[181.5,639.5],[241.5,640.5],[301.5,639.5],[181.5,699.5],[240.5,699.5],
         [299.5,701.5]]   # Hough estimates, refined below
S, N, SHIFT, THR = 120, 600, (30, 20), 115


def rectify(im):
    ref = []
    for x, y in STUDS:
        x0, y0 = int(x) - 8, int(y) - 8
        d = np.clip(150 - im[y0:y0 + 17, x0:x0 + 17], 0, None)
        yy, xx = np.mgrid[0:17, 0:17]
        ref.append((x0 + (d * xx).sum() / d.sum(), y0 + (d * yy).sum() / d.sum()))
    P = np.array(ref)
    G = np.array([[round((x - 183) / 60), round((y - 165) / 59.4)] for x, y in P], float)
    H, _ = cv2.findHomography((G + 1.5) * S, P)
    rect = cv2.warpPerspective(im, np.linalg.inv(H), (5 * S, int(12.2 * S)), flags=cv2.INTER_CUBIC)
    return rect


def block(rect):
    cells = [rect[int((j + 1.5) * S):int((j + 1.5) * S) + S, int((i + 1.5) * S):int((i + 1.5) * S) + S]
             for i in range(2) for j in range(9)]
    A = cv2.resize(np.mean(cells, 0), (N, N), interpolation=cv2.INTER_CUBIC)
    A = np.roll(np.roll(A, -SHIFT[1], 0), -SHIFT[0], 1)
    m = (A > THR).astype(np.float32)
    f = np.mean([m, m[:, ::-1], m[::-1], m[::-1, ::-1], m.T, m.T[:, ::-1], m.T[::-1], m.T[::-1, ::-1]], 0)
    return A, (cv2.GaussianBlur(f, (0, 0), 2) > 0.5).astype(np.uint8)


def openings(mask):
    cs, _ = cv2.findContours(1 - mask, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        p = Polygon((c[:, 0, :] + 0.5) / N)
        if min(np.hypot(p.centroid.x - a, p.centroid.y - b) for a in (0, 1) for b in (0, 1)) < 0.12:
            continue          # dark stud heads are solid bronze, not openings
        out.append(chaikin(p.buffer(0.004).buffer(-0.004).simplify(0.0015)))
    return out


def chaikin(p, it=2):
    """Corner-cutting smoothing: removes pixel stair-steps, keeps the traced shape."""
    c = np.array(p.exterior.coords)[:-1]
    for _ in range(it):
        n = np.roll(c, -1, 0)
        c = np.stack([0.75 * c + 0.25 * n, 0.25 * c + 0.75 * n], 1).reshape(-1, 2)
    return Polygon(c)


if __name__ == '__main__':
    im = cv2.imread(PHOTO, 0).astype(np.float32)
    rect = rectify(im)
    A, mask = block(rect)
    polys = openings(mask)
    json.dump([list(map(list, p.exterior.coords)) for p in polys], open('stuart_traced_cell.json', 'w'))
    cv2.imwrite('/tmp/stuart_block_avg.png', np.clip(A, 0, 255).astype(np.uint8))
    print(len(polys), 'openings traced')
