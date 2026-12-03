"""Small understated maps for the cards, as inline SVG (vector in the PDF).
  regional: one fixed ~52 km square of the LA basin for every card (ocean, freeways), dot on the site
  local:    a 3 km square centred on each site (ocean, water, freeways, arterials, streets), dot on the site
Data: US Census TIGER/Line 2024 (public domain): CA primary/secondary roads, LA County all roads, LA County area
water, US coastline; sites geocoded with the US Census geocoder (map/geocode.json).
Run once to cache map/local_<slug>.json: python3 maps.py"""
import json, math, os, sys
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/map/'
LOCAL_HALF_KM = 1.5

def _proj(bbox, size):
    x0, y0, x1, y1 = bbox
    def f(lon, lat):
        return ((lon - x0) / (x1 - x0) * size, (y1 - lat) / (y1 - y0) * size)
    return f

def _paths(geom, f):
    """GeoJSON-like mapping -> SVG path data."""
    t = geom['type']; out = []
    def ring(cs, close):
        pts = [f(*c[:2]) for c in cs]
        return 'M' + 'L'.join(f'{x:.2f},{y:.2f}' for x, y in pts) + ('Z' if close else '')
    if t == 'LineString': out.append(ring(geom['coordinates'], False))
    elif t == 'MultiLineString': out += [ring(c, False) for c in geom['coordinates']]
    elif t == 'Polygon': out += [ring(c, True) for c in geom['coordinates']]
    elif t == 'MultiPolygon': out += [ring(c, True) for p in geom['coordinates'] for c in p]
    elif t == 'GeometryCollection':
        for g in geom['geometries']: out += _paths(g, f)
    return out

def svg(slug, mode, size_mm=21.0):
    S = 1000.0                                 # viewBox units
    geo = json.load(open(D + 'geocode.json'))[slug]
    if mode == 'regional':
        bm = json.load(open(D + 'basemap.json')); bbox = bm['bbox']
        layers = [('ocean', bm['ocean'], 'fill="#e4e4e4" stroke="none"'),
                  ('sec', bm['secondary'][0], 'fill="none" stroke="#cfcfcf" stroke-width="2.2"'),
                  ('prim', bm['primary'][0], 'fill="none" stroke="#9a9a9a" stroke-width="3.6"')]
        dot_r, ring_r = 26, 0
    else:
        lm = json.load(open(D + f'local_{slug}.json')); bbox = lm['bbox']
        layers = [('ocean', lm['ocean'], 'fill="#e4e4e4" stroke="none"'),
                  ('water', lm['water'], 'fill="#e4e4e4" stroke="none"'),
                  ('local', lm['local'], 'fill="none" stroke="#c2c2c2" stroke-width="4.5"'),
                  ('sec', lm['secondary'], 'fill="none" stroke="#a8a8a8" stroke-width="7"'),
                  ('prim', lm['primary'], 'fill="none" stroke="#8a8a8a" stroke-width="12"')]
        dot_r, ring_r = 26, 0
    f = _proj(bbox, S)
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S:.0f} {S:.0f}" width="{size_mm}mm" height="{size_mm}mm">',
             f'<defs><clipPath id="c-{mode}"><rect width="{S:.0f}" height="{S:.0f}"/></clipPath></defs>',
             f'<g clip-path="url(#c-{mode})" stroke-linecap="round" stroke-linejoin="round">']
    for name, g, style in layers:
        if not g: continue
        d = ''.join(_paths(g, f))
        if d: parts.append(f'<path {style} d="{d}"/>')
    x, y = f(geo['lon'], geo['lat'])
    parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{dot_r + 9}" fill="#fff"/><circle cx="{x:.1f}" cy="{y:.1f}" r="{dot_r}" fill="#000"/>')
    parts.append('</g>')
    parts.append(f'<rect x="0.5" y="0.5" width="{S - 1:.0f}" height="{S - 1:.0f}" fill="none" stroke="#bdbdbd" stroke-width="2"/>')
    parts.append('</svg>')
    return ''.join(parts)

def build_local():
    import shapefile, zipfile, io
    from shapely.geometry import box, shape, mapping, Point
    from shapely.ops import unary_union, polygonize
    def read(zipname):
        z = zipfile.ZipFile(D + zipname); base = [n[:-4] for n in z.namelist() if n.endswith('.shp')][0]
        return shapefile.Reader(shp=io.BytesIO(z.read(base + '.shp')), dbf=io.BytesIO(z.read(base + '.dbf')), shx=io.BytesIO(z.read(base + '.shx')))
    geo = json.load(open(D + 'geocode.json'))
    boxes = {}
    for k, g in geo.items():
        dlat = LOCAL_HALF_KM / 111.0; dlon = LOCAL_HALF_KM / (111.32 * math.cos(math.radians(g['lat'])))
        boxes[k] = box(g['lon'] - dlon, g['lat'] - dlat, g['lon'] + dlon, g['lat'] + dlat)
    acc = {k: dict(primary=[], secondary=[], local=[], water=[], coast=[]) for k in boxes}
    def feed(reader, cls):
        flds = [f[0] for f in reader.fields[1:]]
        mi = flds.index('MTFCC') if 'MTFCC' in flds else None
        for sr in reader.iterShapeRecords():
            b = sr.shape.bbox
            for k, B in boxes.items():
                x0, y0, x1, y1 = B.bounds
                if b[2] < x0 or b[0] > x1 or b[3] < y0 or b[1] > y1: continue
                gg = shape(sr.shape.__geo_interface__)
                gg = gg.intersection(B.buffer(0.002)) if gg.geom_type.endswith('Polygon') else gg.intersection(B.buffer(0.002))
                if gg.is_empty: continue
                if cls == 'roads':
                    m = sr.record[mi]
                    c = 'primary' if m == 'S1100' else 'secondary' if m == 'S1200' else 'local' if m in ('S1400', 'S1640') else None
                    if c: acc[k][c].append(gg)
                else:
                    acc[k][cls].append(gg)
    feed(read('tl_2024_06037_roads.zip'), 'roads')
    feed(read('tl_2024_06037_areawater.zip'), 'water')
    feed(read('tl_2024_us_coastline.zip'), 'coast')
    from shapely.geometry import shape as shp
    region_ocean = shp(json.load(open(D + 'basemap.json'))['ocean'])
    for k, a in acc.items():
        B = boxes[k]
        ocean = None
        if a['coast']:
            faces = polygonize(unary_union([B.boundary, unary_union(a['coast']).intersection(B)]))
            oc = [fc for fc in faces if region_ocean.contains(fc.representative_point())]
            ocean = unary_union(oc) if oc else None
        # the area-water layer includes the ocean shelf in LA County: keep only inland pieces
        water = unary_union(a['water']).intersection(B) if a['water'] else None
        if water is not None and not water.is_empty:
            water = water.difference(region_ocean.buffer(0.0005))
        m = lambda gs, tol=0.00002: mapping(unary_union(gs).simplify(tol)) if gs else None
        out = dict(bbox=B.bounds, primary=m(a['primary']), secondary=m(a['secondary']), local=m(a['local']),
                   water=mapping(water) if water is not None and not water.is_empty else None,
                   ocean=mapping(ocean) if ocean is not None and not ocean.is_empty else None)
        json.dump(out, open(D + f'local_{k}.json', 'w'))
        print(k, {kk: len(v) for kk, v in a.items()}, 'ocean' if ocean else '')

if __name__ == '__main__':
    build_local()
