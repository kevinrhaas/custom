"""Clip TIGER 2024 primary roads + coastline to the cards' map box and save basemap.json (lon/lat lines + ocean polygon)."""
import shapefile, zipfile, io, json, os
from shapely.geometry import LineString, box, Point, mapping, shape
from shapely.ops import unary_union, polygonize, linemerge
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/map/'
# square map box (about 52 km a side), centred on the seven sites
CLON, CLAT, HALF_KM = -118.29, 33.995, 26.0
import math
dlat = HALF_KM / 111.0; dlon = HALF_KM / (111.32 * math.cos(math.radians(CLAT)))
BB = box(CLON - dlon, CLAT - dlat, CLON + dlon, CLAT + dlat)

def read(zipname):
    z = zipfile.ZipFile(D + zipname); base = [n[:-4] for n in z.namelist() if n.endswith('.shp')][0]
    return shapefile.Reader(shp=io.BytesIO(z.read(base + '.shp')), dbf=io.BytesIO(z.read(base + '.dbf')), shx=io.BytesIO(z.read(base + '.shx')))

roads = {'S1100': [], 'S1200': []}
r = read('tl_2024_06_prisecroads.zip')
fi = [f[0] for f in r.fields[1:]].index('MTFCC')
big = BB.buffer(0.05)
for sr in r.iterShapeRecords():
    m = sr.record[fi]
    if m not in roads: continue
    b = sr.shape.bbox
    if b[2] < big.bounds[0] or b[0] > big.bounds[2] or b[3] < big.bounds[1] or b[1] > big.bounds[3]: continue
    g = shape(sr.shape.__geo_interface__).intersection(BB)
    if not g.is_empty: roads[m].append(g)
coast = []
c = read('tl_2024_us_coastline.zip')
for s in c.iterShapes():
    b = s.bbox
    if b[2] < big.bounds[0] or b[0] > big.bounds[2] or b[3] < big.bounds[1] or b[1] > big.bounds[3]: continue
    coast.append(shape(s.__geo_interface__))
coast_u = unary_union(coast).intersection(BB.buffer(0.02))
# ocean = the face of (box boundary + coastline) that holds a point in Santa Monica Bay
faces = list(polygonize(unary_union([BB.boundary, coast_u.intersection(BB.buffer(1e-9))])))
bay = Point(-118.52, 33.90)
ocean = unary_union([f for f in faces if f.contains(bay)])
out = dict(bbox=BB.bounds, ocean=mapping(ocean.simplify(0.0003)),
           primary=[mapping(unary_union(roads['S1100']).simplify(0.0004))],
           secondary=[mapping(unary_union(roads['S1200']).simplify(0.0004))])
json.dump(out, open(D + 'basemap.json', 'w'))
print('bbox', BB.bounds, 'ocean area', ocean.area, 'faces', len(faces), 'prim', len(roads['S1100']), 'sec', len(roads['S1200']), os.path.getsize(D + 'basemap.json'))
