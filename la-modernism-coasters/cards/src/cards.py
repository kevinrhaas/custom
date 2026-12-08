"""Black-and-white 100 x 100 mm cards for the LA landmark lattice coasters.

Each card: one photo (grayscale, cropped to the layout's fixed frame), the building's name,
built date and architect, set in Nimbus Sans (a Helvetica design). Rendered with Chromium:
a print PDF at exactly 100 x 100 mm and a PNG preview.

Usage (as a module): render(concept, photo, crop, info, out_base)
  concept: one of LAYOUTS
  photo:   path to the source image
  crop:    (cx, cy, zoom) - frame centre as a fraction of the photo and zoom (1 = largest frame
           of the layout's aspect that fits the photo)
  info:    dict(name=..., built=..., architect=...)
"""
import base64, io, os
from PIL import Image, ImageOps, ImageEnhance

FONT_DIR = '/usr/share/fonts/opentype/urw-base35/'
FONTS = f"""
@font-face {{ font-family: 'Card'; src: url('file://{FONT_DIR}NimbusSans-Regular.otf'); font-weight: 400; }}
@font-face {{ font-family: 'Card'; src: url('file://{FONT_DIR}NimbusSans-Bold.otf'); font-weight: 700; }}
"""

# photo frame (width mm, height mm) for each layout
LAYOUTS = {
    'monograph': (100, 70),
    'fullbleed': (100, 100),
    'swiss': (86, 62),
    'numeral': (100, 100 - 38),
    'monograph-map': (100, 70),
    'mono2': (100, 70),
}


def photo_uri(path, aspect, crop, px_w):
    im = Image.open(path)
    im = ImageOps.exif_transpose(im).convert('L')
    W, H = im.size
    cx, cy, zoom = crop
    # largest frame of this aspect, then zoom in
    fw = min(W, H * aspect)
    fw /= zoom
    fh = fw / aspect
    x0 = min(max(cx * W - fw / 2, 0), W - fw)
    y0 = min(max(cy * H - fh / 2, 0), H - fh)
    im = im.crop((int(x0), int(y0), int(x0 + fw), int(y0 + fh)))
    im = im.resize((px_w, int(px_w / aspect)), Image.LANCZOS)
    im = ImageOps.autocontrast(im, cutoff=0.5)
    im = ImageEnhance.Contrast(im).enhance(1.08)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=92)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode(), (fw, fh)


def html(concept, img, info):
    n, b, a = info['name'], info['built'], info['architect']
    base = f"""<!doctype html><html><head><meta charset="utf-8"><style>{FONTS}
    @page {{ size: 100mm 100mm; margin: 0 }}
    html, body {{ margin: 0; padding: 0; }}
    .card {{ width: 100mm; height: 100mm; position: relative; overflow: hidden; background: #fff; color: #000;
             font-family: 'Card', 'Helvetica Neue', Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; }}
    .card img {{ display: block; position: absolute; }}
    """
    if concept == 'monograph':
        css = """
        .card img { left: 0; top: 0; width: 100mm; height: 70mm; }
        .name { position: absolute; left: 7mm; top: 76mm; font-weight: 700; font-size: 12.5pt; letter-spacing: -0.01em; }
        .meta { position: absolute; left: 7mm; top: 83.2mm; font-size: 7.5pt; letter-spacing: 0.01em; }
        .addr { position: absolute; left: 7mm; top: 87.6mm; font-size: 7.5pt; letter-spacing: 0.01em; }
        """
        body = f'<img src="{img}"><div class="name">{n}</div><div class="meta">{b}&ensp;&ensp;{a}</div>'
        if info.get('address'):
            body += f'<div class="addr">{info["address"]}</div>'
    elif concept == 'mono2':
        # Monograph, revised text (Kevin 2026-12-03): name, then the address small and grey right under it,
        # then (set apart) year in bold + architect. info['map'] (inline SVG) + info['map_side'] right|left.
        side = info.get('map_side') if info.get('map') else None
        tl, tw, nsize = (7, 86, 12.5) if side != 'left' else (28.5, 64.5, 10.5)
        css = f"""
        .card img {{ left: 0; top: 0; width: 100mm; height: 70mm; }}
        .txt {{ position: absolute; left: {tl}mm; top: 75.6mm; width: {tw}mm; }}
        .name {{ font-weight: 700; font-size: {nsize}pt; letter-spacing: -0.01em; line-height: 1.1; white-space: nowrap; }}
        .addr {{ font-size: 6.4pt; letter-spacing: 0.02em; color: #6b6b6b; margin-top: 1.1mm; }}
        .meta {{ font-size: 8pt; letter-spacing: 0.005em; margin-top: 4.2mm; }}
        .meta b {{ font-weight: 700; margin-right: 2.2mm; }}
        .map {{ position: absolute; width: 14mm; height: 14mm; }}
        .map svg {{ display: block; width: 100%; height: 100%; }}
        .map.right {{ right: 7mm; bottom: 5mm; }}
        .map.left {{ left: 7mm; top: 76mm; width: 18mm; height: 18mm; }}
        """
        body = (f'<img src="{img}"><div class="txt"><div class="name">{n}</div>'
                f'<div class="addr">{info.get("address", "")}</div><div class="meta"><b>{b}</b>{a}</div></div>')
        if side:
            body += f'<div class="map {side}">{info["map"]}</div>'
    elif concept == 'monograph-map':
        # Monograph plus a small square map at the right of the text block (info['map'] = inline SVG)
        css = """
        .card img { left: 0; top: 0; width: 100mm; height: 70mm; }
        .txt { position: absolute; left: 7mm; top: 75.4mm; width: 86mm; }
        .meta, .addr { width: 64mm; }
        .name { font-weight: 700; font-size: 12.5pt; letter-spacing: -0.01em; line-height: 1.12; margin: 0 0 2.4mm 0; white-space: nowrap; }
        .meta, .addr { font-size: 7.5pt; letter-spacing: 0.01em; line-height: 1.55; }
        .map { position: absolute; right: 7mm; bottom: 5mm; width: 14mm; height: 14mm; }
        .map svg { display: block; width: 14mm; height: 14mm; }
        """
        body = (f'<img src="{img}"><div class="txt"><div class="name">{n}</div><div class="meta">{b}&ensp;&ensp;{a}</div>'
                f'<div class="addr">{info.get("address", "")}</div></div><div class="map">{info["map"]}</div>')
    elif concept == 'fullbleed':
        css = """
        .card { background: #000; }
        .card img { left: 0; top: 0; width: 100mm; height: 100mm; }
        .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 17mm; background: #000; color: #fff; }
        .name { position: absolute; left: 6mm; top: 3.6mm; font-weight: 700; font-size: 10.5pt; }
        .meta { position: absolute; left: 6mm; top: 9.6mm; font-size: 6.8pt; color: #fff; }
        .year { position: absolute; right: 6mm; top: 3.6mm; font-weight: 700; font-size: 10.5pt; }
        """
        body = (f'<img src="{img}"><div class="bar"><div class="name">{n}</div>'
                f'<div class="meta">{a}</div><div class="year">{b}</div></div>')
    elif concept == 'swiss':
        css = """
        .card img { left: 7mm; top: 7mm; width: 86mm; height: 62mm; }
        .name { position: absolute; left: 7mm; top: 75mm; width: 52mm; font-weight: 700; font-size: 10pt; line-height: 1.15; }
        .year { position: absolute; left: 62mm; top: 75mm; font-weight: 700; font-size: 10pt; }
        .arch { position: absolute; left: 62mm; top: 80.2mm; width: 31mm; font-size: 6.8pt; line-height: 1.3; }
        """
        body = (f'<img src="{img}"><div class="name">{n}</div><div class="year">{b}</div>'
                f'<div class="arch">{a}</div>')
    elif concept == 'numeral':
        css = """
        .card img { left: 0; top: 0; width: 100mm; height: 62mm; }
        .year { position: absolute; left: 5.2mm; bottom: 3.4mm; font-weight: 700; font-size: 46pt; line-height: 1; letter-spacing: -0.035em; }
        .name { position: absolute; left: 7mm; top: 66.5mm; width: 86mm; font-weight: 700; font-size: 8.5pt; }
        .arch { position: absolute; right: 7mm; bottom: 5.2mm; width: 34mm; text-align: right; font-size: 6.8pt; line-height: 1.3; }
        """
        body = (f'<img src="{img}"><div class="name">{n}</div><div class="year">{b}</div>'
                f'<div class="arch">{a}</div>')
    else:
        raise ValueError(concept)
    return base + css + '</style></head><body><div class="card">' + body + '</div></body></html>'


def render(concept, photo, crop, info, out_base, pdf=True, px=1200):
    from playwright.sync_api import sync_playwright
    w, h = LAYOUTS[concept]
    img, _ = photo_uri(photo, w / h, crop, int(px * 3 * w / 100))
    doc = html(concept, img, info)
    out_base = os.path.abspath(out_base)
    tmp = out_base + '.html'
    open(tmp, 'w').write(doc)
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path='/opt/pw-browsers/chromium', args=['--no-sandbox', '--allow-file-access-from-files'])
        pg = br.new_page(viewport={'width': 378, 'height': 378}, device_scale_factor=px / 378)
        pg.goto('file://' + tmp)
        pg.wait_for_timeout(200)
        pg.locator('.card').screenshot(path=out_base + '.png')
        if pdf:
            pg.pdf(path=out_base + '.pdf', width='100mm', height='100mm', print_background=True)
        br.close()
    os.remove(tmp)
