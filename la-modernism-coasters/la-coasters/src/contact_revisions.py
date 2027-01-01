"""Sheet for the 2026-12-03 revisions: Norwalk hollow boxes at 3 zooms, Stuart A and C traced."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from contact import tile, title_of, R, S, G, f0, f1, f2
from PIL import Image, ImageDraw
ROWS = [('Norwalk Civic Center: boxes hollow, three zooms', 'norwalk-civic-center',
         [('reference.jpg', 'face-on photo'), ('B', 'B (before)'), ('D', ''), ('E', ''), ('F', '')]),
        ("The Stuart Building: traced from Kevin's photo", 'stuart-building',
         [('reference_traced_overlay.png', 'trace over your photo'), ('A2', 'A2: three blocks, traced'),
          ('A3', 'A3: three blocks, stud holes'), ('C2', 'C2: end panel, traced'), ('C3', 'C3: end panel, stud holes')]),
        ('Hollywood Riviera: more slabs, offset posts', 'hollywood-riviera',
         [('C', 'C (before)'), ('D', 'D: slab + posts, C zoom'), ('E', 'E: storey + 2 slabs, C zoom'),
          ('F', 'F: 2 slabs + posts, closer'), ('G', 'G: slab + posts, close'), ('H', 'H: slab + posts, closest')])]
COLS = 6; LAB = 64
W = COLS * S + (COLS + 1) * G
sheet = Image.new('RGB', (W, 90 + len(ROWS) * (S + LAB + G)), 'white')
d = ImageDraw.Draw(sheet)
d.text((G, 18), 'LA lattice coasters: revisions', fill=(20, 20, 20), font=f0)
d.text((G, 60), 'Same family: 100 mm, 12 mm corners, 4 mm border, 4 mm TPU, 4 corner nubs. Webs never under 2 mm.', fill=(100, 100, 100), font=f2)
for r, (name, slug, items) in enumerate(ROWS):
    y = 90 + r * (S + LAB + G)
    d.text((G, y + 4), name, fill=(20, 20, 20), font=f1)
    for k, (key, lab) in enumerate(items):
        x = G + k * (S + G)
        if '.' in key:
            im = tile(f'{R}{slug}/{key}')
            if key.startswith('reference_traced'):   # right half = with trace lines
                full = Image.open(f'{R}{slug}/{key}').convert('RGB'); w, h = full.size
                im = full.crop((w // 2, 0, w, w // 2)).resize((S, S))
        else:
            im = tile(f'{R}{slug}/{slug}-{key}_top.png')
            lab = lab or f'{key}: ' + title_of(slug, key).split(' - ')[-1]
        sheet.paste(im, (x, y + LAB))
        d.text((x + 2, y + 36), lab[:44], fill=(90, 90, 90) if '.' in key else (31, 111, 139), font=f2)
sheet.save(R + 'contact-sheet-revisions.png')
print(sheet.size)
