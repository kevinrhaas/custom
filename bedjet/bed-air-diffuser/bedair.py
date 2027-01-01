"""
DIY "BedJet-style" air diffuser bar for a 4" inline duct fan.
Modular: center tee + straight segments + end caps, joined with
internal coupler sleeves and push-in staple clips. All units mm.
Every part fits a 220 x 220 x 220 mm bed and prints without supports.
"""
import os
import numpy as np
import trimesh
from manifold3d import Manifold

# ---------------- parameters ----------------
W = 2.4            # wall thickness of bar parts
D = 94.0           # bar depth (foot -> head direction)
H = 38.0           # bar height (how tall it sits on the mattress)
FIT = 0.2          # clearance per side for slip fits
SW = 1.6           # coupler / tongue wall thickness
HOLE = 4.3         # clip hole size (square)
LEG = 4.1          # clip leg size (square)
LEG_LEN = W + FIT + SW + 0.3
CLIP_IN = 8.0      # clip hole distance from each segment end
TEE_L = 200.0
SHORT_L = 125.0    # side-of-bed kit
LONG_L = 190.0     # king kit
OPEN_W = 150.0     # tee rear opening width (funnel tongue)
TONGUE_L = 14.0
FUNNEL_L = 80.0
SPIGOT_OD = 99.5   # 4" flex duct slides over this
SPIGOT_L = 45.0
BEAD_OD = 102.0
SEG = 128          # circle resolution

IN_D = D - 2 * W
IN_H = H - 2 * W


def box(x0, y0, z0, x1, y1, z1):
    return Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0])


def clip_holes(x):
    """Square holes through front and back walls at position x."""
    zc = H / 2
    back = box(x - HOLE / 2, -1, zc - HOLE / 2, x + HOLE / 2, W + 1, zc + HOLE / 2)
    front = box(x - HOLE / 2, D - W - 1, zc - HOLE / 2, x + HOLE / 2, D + 1, zc + HOLE / 2)
    return back + front


def vents(L, rows):
    """Horizontal slots in the front wall (faces the head of the bed)."""
    slot_len, pitch, margin = 22.0, 27.0, 20.0
    span = L - 2 * margin
    n = int((span + (pitch - slot_len)) // pitch)
    used = n * slot_len + (n - 1) * (pitch - slot_len)
    x0 = (L - used) / 2
    if rows == 2:
        bands = [(H / 2 - 6.5 - 4.5, H / 2 - 6.5 + 4.5), (H / 2 + 6.5 - 4.5, H / 2 + 6.5 + 4.5)]
    else:
        bands = [(H / 2 - 5, H / 2 + 5)]
    cut = None
    for i in range(n):
        xs = x0 + i * pitch
        for z0, z1 in bands:
            b = box(xs, D - W - 1, z0, xs + slot_len, D + 1, z1)
            cut = b if cut is None else cut + b
    return cut


def segment(L, rows):
    body = box(0, 0, 0, L, D, H) - box(-1, W, W, L + 1, D - W, H - W)
    body = body - clip_holes(CLIP_IN) - clip_holes(L - CLIP_IN) - vents(L, rows)
    return body


def tee():
    t = segment(TEE_L, 2)
    x0 = (TEE_L - OPEN_W) / 2
    t = t - box(x0, -1, W, x0 + OPEN_W, W + 1, H - W)          # rear opening
    for x in (60.0, TEE_L - 60.0):                              # pins into funnel tongue
        y = W + 6.0
        t = t - box(x - HOLE / 2, y - HOLE / 2, H - W - 1, x + HOLE / 2, y + HOLE / 2, H + 1)
    return t


def rect_tube(L, ow, oh, wall):
    """Tube running along X, centered in the bar cross-section."""
    y0, z0 = (D - ow) / 2, (H - oh) / 2
    outer = box(0, y0, z0, L, y0 + ow, z0 + oh)
    inner = box(-1, y0 + wall, z0 + wall, L + 1, y0 + ow - wall, z0 + oh - wall)
    return outer - inner


def coupler():
    L = 2 * CLIP_IN + 16
    c = rect_tube(L, IN_D - 2 * FIT, IN_H - 2 * FIT, SW)
    c = c - clip_holes(L / 2 - CLIP_IN) - clip_holes(L / 2 + CLIP_IN)
    return c


def end_cap():
    plate = box(-3, 0, 0, 0, D, H)
    plug = rect_tube(TONGUE_L, IN_D - 2 * FIT, IN_H - 2 * FIT, SW)
    return plate + plug - clip_holes(CLIP_IN)


def staple():
    """Clip that bridges a joint: legs go through both segments into the coupler."""
    bridge = box(-12, -3.5, 0, 12, 3.5, 2.0)
    legs = None
    for x in (-CLIP_IN, CLIP_IN):
        l = box(x - LEG / 2, -LEG / 2, 2.0, x + LEG / 2, LEG / 2, 2.0 + LEG_LEN)
        legs = l if legs is None else legs + l
    return bridge + legs


def pin():
    return box(-4, -4, 0, 4, 4, 2.0) + box(-LEG / 2, -LEG / 2, 2.0, LEG / 2, LEG / 2, 2.0 + LEG_LEN)


def disc(d, y, zc, xc, thick=0.01):
    """Thin cylinder whose axis runs along Y (for hull lofting)."""
    c = Manifold.cylinder(thick, d / 2, d / 2, SEG)            # along Z
    c = c.rotate([-90, 0, 0])                                  # now along +Y
    return c.translate([xc, y, zc])


def funnel():
    """Inlet: 4" round hose spigot -> flat tongue that plugs into the tee.
    World frame: mouth plane at y=0, tongue goes +y into the tee, spigot toward -y."""
    xc = TEE_L / 2
    zc_round = 0.0                     # round end drops below mattress level (hangs off foot)
    tw, th = OPEN_W - 2 * FIT, IN_H - 2 * FIT
    # tongue (inserts into tee)
    t_out = box(xc - tw / 2, -0.01, H / 2 - th / 2, xc + tw / 2, TONGUE_L, H / 2 + th / 2)
    t_in_w, t_in_h = tw - 2 * SW, th - 2 * SW
    t_in = box(xc - t_in_w / 2, -1, H / 2 - t_in_h / 2, xc + t_in_w / 2, TONGUE_L + 1, H / 2 + t_in_h / 2)
    # body loft: rectangle (shoulders on tee back wall) -> circle
    bw = OPEN_W + 4.0
    r_out = box(xc - bw / 2, -0.01, 0, xc + bw / 2, 0, H)
    c_out = disc(SPIGOT_OD, -FUNNEL_L, zc_round, xc)
    body_out = Manifold.batch_hull([r_out, c_out])
    r_in = box(xc - t_in_w / 2, 0.0, H / 2 - t_in_h / 2, xc + t_in_w / 2, 0.02, H / 2 + t_in_h / 2)
    c_in = disc(SPIGOT_OD - 2 * W, -FUNNEL_L - 0.02, zc_round, xc, 0.02)
    body_in = Manifold.batch_hull([r_in, c_in])
    # extend inner cavity slightly past both ends so it opens cleanly
    body_in = body_in + box(xc - t_in_w / 2, -0.5, H / 2 - t_in_h / 2, xc + t_in_w / 2, 1, H / 2 + t_in_h / 2)
    # spigot with retaining bead for hose clamp
    sp = Manifold.cylinder(SPIGOT_L, SPIGOT_OD / 2, SPIGOT_OD / 2, SEG)
    bead_z = SPIGOT_L - 12.0
    r0, r1 = SPIGOT_OD / 2, BEAD_OD / 2
    bead = (Manifold.cylinder(r1 - r0, r0, r1, SEG).translate([0, 0, bead_z - (r1 - r0)])
            + Manifold.cylinder(1.0, r1, r1, SEG).translate([0, 0, bead_z])
            + Manifold.cylinder(r1 - r0, r1, r0, SEG).translate([0, 0, bead_z + 1.0]))
    sp = sp + bead
    sp_in = Manifold.cylinder(SPIGOT_L + 2, SPIGOT_OD / 2 - W, SPIGOT_OD / 2 - W, SEG).translate([0, 0, -1])
    # spigot axis: local +z -> world -y
    sp = sp.rotate([90, 0, 0]).translate([xc, -FUNNEL_L, zc_round])
    sp_in = sp_in.rotate([90, 0, 0]).translate([xc, -FUNNEL_L + 0.5, zc_round])
    f = (t_out - t_in) + (body_out - body_in) + sp - sp_in - body_in - t_in
    # pin holes in tongue top wall (match tee)
    for x in (60.0, TEE_L - 60.0):
        y = W + 6.0
        f = f - box(x - HOLE / 2, y - HOLE / 2, H / 2, x + HOLE / 2, y + HOLE / 2, H + 1)
    return f


# ---------------- export ----------------
def to_trimesh(m):
    mesh = m.to_mesh()
    v = np.asarray(mesh.vert_properties)[:, :3]
    f = np.asarray(mesh.tri_verts)
    return trimesh.Trimesh(vertices=v, faces=f, process=False)


def on_bed(tm):
    tm.apply_translation(-tm.bounds[0])
    return tm


def stand_on_end(tm):           # X axis -> build Z (bar parts)
    tm.apply_transform(trimesh.transformations.rotation_matrix(-np.pi / 2, [0, 1, 0]))
    return on_bed(tm)


def mouth_down(tm):             # funnel: world +y (tongue tip) -> bed
    tm.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [1, 0, 0]))
    return on_bed(tm)


if __name__ == "__main__":
    out = "/mnt/user-data/outputs/bed-air-diffuser"
    os.makedirs(out, exist_ok=True)
    parts = {
        "inlet_funnel.stl": (funnel(), mouth_down),
        "center_tee.stl": (tee(), stand_on_end),
        "segment_125mm_side-kit.stl": (segment(SHORT_L, 2), stand_on_end),
        "segment_190mm_king-kit.stl": (segment(LONG_L, 1), stand_on_end),
        "end_cap.stl": (end_cap(), stand_on_end),
        "coupler_sleeve.stl": (coupler(), stand_on_end),
        "staple_clip.stl": (staple(), on_bed),
        "pin_clip.stl": (pin(), on_bed),
    }
    for name, (m, orient) in parts.items():
        tm = orient(to_trimesh(m))
        tm.export(os.path.join(out, name))
        print(f"{name:32s} watertight={tm.is_watertight}  size={np.round(tm.extents,1)}  vol={tm.volume/1000:.1f} cm3")
