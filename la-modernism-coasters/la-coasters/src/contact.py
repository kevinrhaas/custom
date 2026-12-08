"""One contact sheet: a row per building, face-on reference photo then options A, B, C."""
import os
from PIL import Image, ImageDraw, ImageFont
R = '/mnt/project-files/la-coasters/'
B = [('northrop-grumman', 'Northrop Grumman'), ('hollywood-riviera', 'Hollywood Riviera'),
     ('hall-of-records', 'LA County Hall of Records'), ('theme-building', 'Theme Building, LAX'),
     ('norwalk-civic-center', 'Norwalk Civic Center'), ('santa-monica-civic', 'Santa Monica Civic Auditorium'),
     ('stuart-building', 'The Stuart Building')]
S, G, HEAD, LAB = 380, 14, 90, 64
f0 = ImageFont.truetype('DejaVuSans-Bold.ttf', 34); f1 = ImageFont.truetype('DejaVuSans-Bold.ttf', 22)
f2 = ImageFont.truetype('DejaVuSans.ttf', 15)


def title_of(slug, opt):
    p = f'{R}{slug}/{slug}-{opt}_check.txt'
    return open(p).readline().split('  (')[0].strip() if os.path.exists(p) else '(missing)'


def tile(path, crop_square=True):
    if not os.path.exists(path):
        im = Image.new('RGB', (S, S), (235, 235, 235)); ImageDraw.Draw(im).text((20, S // 2), 'missing', fill=(120, 120, 120), font=f1)
        return im
    im = Image.open(path).convert('RGB')
    w, h = im.size; s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))
    return im.resize((S, S), Image.LANCZOS)



if __name__ == '__main__':
    W = 4 * S + 5 * G
    rows = len(B)
    sheet = Image.new('RGB', (W, HEAD + rows * (S + LAB + G)), 'white')
    d = ImageDraw.Draw(sheet)
    d.text((G, 18), 'LA landmark lattice coasters: pick one per building', fill=(20, 20, 20), font=f0)
    d.text((G, 60), '100 x 100 mm, 12 mm corners, 4 mm border, 2 mm struts, 4 mm TPU, 4 corner nubs. Left: face-on photo the lattice is traced from.', fill=(100, 100, 100), font=f2)
    for i, (slug, name) in enumerate(B):
        y = HEAD + i * (S + LAB + G)
        d.text((G, y + 4), name, fill=(20, 20, 20), font=f1)
        ims = [tile(f'{R}{slug}/reference.jpg')] + [tile(f'{R}{slug}/{slug}-{o}_top.png') for o in 'ABC']
        labs = ['face-on photo'] + [f'{o}: ' + title_of(slug, o).split(' - ')[-1] for o in 'ABC']
        for k, (im, lab) in enumerate(zip(ims, labs)):
            x = G + k * (S + G)
            sheet.paste(im, (x, y + LAB - 26 + 26))
            d.text((x + 2, y + 36), lab[:44], fill=(90, 90, 90) if k == 0 else (31, 111, 139), font=f2)
    sheet.save(R + 'contact-sheet.png')
    print(sheet.size)
