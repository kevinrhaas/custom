"""Render the seven Monograph cards (100 x 100 mm PDF + PNG) and a sheet of all seven.
Usage: python3 render_all.py [--preview]   (--preview: PNG only, lower res, into test/)"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cards
from PIL import Image, ImageDraw
C = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
ADDR = json.load(open(C + 'addresses.json'))
# slug, photo, crop (cx, cy, zoom), name, built, architect
CARDS = [
    ('northrop-grumman', 'cand1.jpg', (0.52, 0.52, 1.9), 'Northrop Grumman Space Park', '1967', 'Albert C. Martin & Associates'),
    ('hollywood-riviera', 'cand1.jpg', (0.47, 0.40, 1.7), 'Hollywood Riviera', '1958', 'Kenneth N. Lind'),
    ('hall-of-records', 'cand1.jpg', (0.50, 0.62, 1.12), 'Los Angeles County Hall of Records', '1962', 'Richard Neutra and Robert Alexander'),
    ('theme-building', 'cand2.jpg', (0.50, 0.62, 1.35), 'Theme Building', '1961', 'Pereira & Luckman'),
    ('norwalk-civic-center', 'cand4.jpg', (0.50, 0.38, 1.3), 'Norwalk Civic Center', '1965–69', 'Kistner, Wright & Wright; William Allen'),
    ('santa-monica-civic', 'cand1.jpg', (0.64, 0.42, 1.3), 'Santa Monica Civic Auditorium', '1958', 'Welton Becket & Associates'),
    ('stuart-building', 'cand1.jpg', (0.72, 0.30, 2.0), 'The Stuart Building', '1958', 'Edward Durell Stone'),
]
ONLY = [a for a in sys.argv[1:] if not a.startswith('--')]

if __name__ == '__main__':
    prev = '--preview' in sys.argv
    mapmode = next((a.split('=')[1] for a in sys.argv if a.startswith('--map=')), None)   # regional | local
    side = next((a.split('=')[1] for a in sys.argv if a.startswith('--side=')), 'right')  # right | left
    concept = 'mono2'
    out = C + ('test/' if prev else 'final/') + (f'{mapmode}-{side}/' if mapmode else 'no-map/')
    os.makedirs(out, exist_ok=True)
    pngs = []
    for slug, photo, crop, name, built, arch in CARDS:
        if ONLY and slug not in ONLY:
            pngs.append(out + f'card-{slug}.png'); continue
        info = dict(name=name, built=built, architect=arch, address=ADDR[slug])
        if mapmode:
            import maps
            info['map'] = maps.svg(slug, mapmode, 14)
            info['map_side'] = side
        cards.render(concept, C + f'photos/{slug}/{photo}', crop, info, out + f'card-{slug}',
                     pdf=not prev, px=600 if prev else 1200)
        pngs.append(out + f'card-{slug}.png')
    # sheet
    T, G = 600, 30
    sheet = Image.new('RGB', (4 * T + 5 * G, 2 * T + 3 * G), (232, 232, 232))
    for i, p in enumerate(pngs):
        if os.path.exists(p):
            im = Image.open(p).convert('RGB').resize((T, T), Image.LANCZOS)
            sheet.paste(im, (G + (i % 4) * (T + G), G + (i // 4) * (T + G)))
    sheet.save(out + 'cards-sheet.png'); print(out + 'cards-sheet.png')
