import json, os, uuid, zipfile, io, numpy as np, copy
from PIL import Image
from valance_planter import *
from rend import render

SRC = '/home/claude/wave'
OUT = '/home/claude/planter/out/potD_parabola_AD5M-Pro_PETG_0.6.3mf'
PRESET = '0.3mm @Flashforge AD5M Pro 0.6 Nozzle - Valance Pot D'
STRIDE = 261.6

# ---------------- geometry (print orientation) ----------------
potD   = to_print_pot(pot_parabola(PD))                       # back wall faces +Y (rear)
h_std  = to_print_hanger(hanger(PD, 0.30, 2))
h_snug = to_print_hanger(hanger(PD, 0.20, 1))
h_loose= to_print_hanger(hanger(PD, 0.40, 3))
strip  = to_print_pot(pot_parabola(PD) ^ box(-30, 30, 40.5, 51, -1, 101))

HANGER_OVR = {'wall_loops': '6', 'sparse_infill_density': '40%', 'seam_position': 'aligned'}
objects = [  # name, manifold, plate, (x,y) offset on plate, per-object overrides
  ('Hanger_STANDARD_fit0.30_2notches', h_std,  1, (0, 0),    HANGER_OVR),
  ('FitCheck_PotD_back_strip',         strip,  2, (-45, 0),  {'brim_type': 'outer_only', 'brim_width': '4'}),
  ('Hanger_SNUG_fit0.20_1notch',       h_snug, 2, (5, 0),    HANGER_OVR),
  ('Hanger_LOOSE_fit0.40_3notches',    h_loose,2, (40, 0),   HANGER_OVR),
  ('PotD_parabola_120x90x50',          potD,   3, (0, 0),    {'brim_type': 'brim_ears', 'brim_width': '5'}),
]
PLATE_NAMES = {1: '1 Hanger', 2: '2 Fit check (optional, print with plate 1)', 3: '3 Pot D parabola'}
def plate_origin(n):            # Bambu grid: 2 columns for 3-4 plates
    i = n - 1; return (STRIDE * (i % 2), -STRIDE * (i // 2))

def mesh_xml(m, oid, uid):
    me = m.to_mesh(); v = np.array(me.vert_properties)[:, :3].astype(float); t = np.array(me.tri_verts)
    lo, hi = v.min(0), v.max(0); c = (lo + hi) / 2; v = v - c
    out = io.StringIO()
    out.write('<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" '
              'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" '
              'xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" '
              'xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n'
              ' <metadata name="BambuStudio:3mfVersion">1</metadata>\n <resources>\n'
              f'  <object id="{oid}" p:UUID="{uid}" type="model">\n   <mesh>\n    <vertices>\n')
    for x, y, z in v: out.write(f'     <vertex x="{x:.6f}" y="{y:.6f}" z="{z:.6f}"/>\n')
    out.write('    </vertices>\n    <triangles>\n')
    for a, b, c2 in t: out.write(f'     <triangle v1="{a}" v2="{b}" v3="{c2}"/>\n')
    out.write('    </triangles>\n   </mesh>\n  </object>\n </resources>\n <build/>\n</model>\n')
    return out.getvalue(), (hi - lo)

# ---------------- settings ----------------
proj = json.load(open(f'{SRC}/Metadata/project_settings.config'))
proc = json.load(open(f'{SRC}/Metadata/process_settings_1.config'))
changes = {
    'seam_position': 'back',          # seams land on the flat back, hidden against the valance
    'sparse_infill_density': '10%',
    'top_shell_layers': '6',          # 1.8 mm skin under the water in the cavity floor
    'top_shell_thickness': '1.8',
    'top_surface_pattern': 'concentric',
}
for d in (proj, proc):
    d.update(changes); d['print_settings_id'] = PRESET
proc['name'] = PRESET
dsts = proj['different_settings_to_system']
keys = set(dsts[0].split(';')) | set(changes); dsts[0] = ';'.join(sorted(keys))
proj['notes'] = 'Valance planter Pot D - PETG, 0.6 nozzle. Plate order: 1 hanger + 2 fit check, then 3 pot.'

# ---------------- assemble archive ----------------
files = {}; rels = []; top_objs = []; build = []; cfg_objs = []; plates = {1: [], 2: [], 3: []}; assemble = []
for k, (name, m, plate, (ox, oy), ovr) in enumerate(objects):
    inner, wrap = 2 * k + 1, 2 * k + 2
    path = f'3D/Objects/{name}_{inner}.model'
    xml, size = mesh_xml(m, inner, str(uuid.uuid4()))
    files[path] = xml
    rels.append(f' <Relationship Target="/{path}" Id="rel-{k+1}" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>')
    top_objs.append(f'  <object id="{wrap}" p:UUID="{uuid.uuid4()}" type="model">\n   <components>\n'
                    f'    <component p:path="/{path}" objectid="{inner}" p:UUID="{uuid.uuid4()}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>\n'
                    '   </components>\n  </object>')
    px, py = plate_origin(plate); tz = size[2] / 2
    build.append(f'  <item objectid="{wrap}" p:UUID="{uuid.uuid4()}" transform="1 0 0 0 1 0 0 0 1 {px+ox:.4f} {py+oy:.4f} {tz:.4f}" printable="1"/>')
    meta = ''.join(f'    <metadata key="{a}" value="{b}"/>\n' for a, b in ovr.items())
    cfg_objs.append(f'  <object id="{wrap}">\n    <metadata key="name" value="{name}"/>\n    <metadata key="extruder" value="1"/>\n{meta}'
                    f'    <part id="{inner}" subtype="normal_part">\n      <metadata key="name" value="{name}"/>\n'
                    '      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>\n'
                    f'      <metadata key="source_file" value="{name}.stl"/>\n'
                    '      <mesh_stat edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>\n'
                    '    </part>\n  </object>')
    plates[plate].append((wrap, m, ox, oy))
    assemble.append(f'   <assemble_item object_id="{wrap}" instance_id="0" transform="1 0 0 0 1 0 0 0 1 {px+ox:.4f} {py+oy:.4f} {tz:.4f}" offset="0 0 0" />')

files['3D/3dmodel.model'] = ('<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" '
  'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" '
  'xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n'
  ' <metadata name="Application">BambuStudio-2.3.2</metadata>\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n'
  ' <metadata name="Title">Valance Planter Pot D - Parabola</metadata>\n <metadata name="Designer">Kevin / Polecat</metadata>\n'
  ' <resources>\n' + '\n'.join(top_objs) + '\n </resources>\n <build p:UUID="' + str(uuid.uuid4()) + '">\n' + '\n'.join(build) + '\n </build>\n</model>\n')
files['3D/_rels/3dmodel.model.rels'] = ('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
  + '\n'.join(rels) + '\n</Relationships>')

plate_xml = []
for n in (1, 2, 3):
    items = plates[n]
    sc = [(m.translate((ox - (m.bounding_box()[0]+m.bounding_box()[3])/2, oy - (m.bounding_box()[1]+m.bounding_box()[4])/2, 0)), '#26A69A') for _, m, ox, oy in items]
    img = Image.fromarray((render(sc, 30, -60, 512) * 255).astype('uint8'))
    for nm, im in [(f'plate_{n}.png', img), (f'plate_{n}_small.png', img.resize((128, 128))), (f'plate_no_light_{n}.png', img)]:
        b = io.BytesIO(); im.save(b, 'PNG'); files[f'Metadata/{nm}'] = b.getvalue()
    inst = ''.join(f'    <model_instance>\n      <metadata key="object_id" value="{w}"/>\n      <metadata key="instance_id" value="0"/>\n'
                   f'      <metadata key="identify_id" value="{100*n+i}"/>\n    </model_instance>\n' for i, (w, *_ ) in enumerate(items))
    plate_xml.append(f'  <plate>\n    <metadata key="plater_id" value="{n}"/>\n    <metadata key="plater_name" value="{PLATE_NAMES[n]}"/>\n'
                     '    <metadata key="locked" value="false"/>\n    <metadata key="filament_map_mode" value="Auto For Flush"/>\n'
                     '    <metadata key="filament_maps" value="1"/>\n'
                     f'    <metadata key="thumbnail_file" value="Metadata/plate_{n}.png"/>\n'
                     f'    <metadata key="thumbnail_no_light_file" value="Metadata/plate_no_light_{n}.png"/>\n{inst}  </plate>')
files['Metadata/model_settings.config'] = ('<?xml version="1.0" encoding="UTF-8"?>\n<config>\n' + '\n'.join(cfg_objs) + '\n'
    + '\n'.join(plate_xml) + '\n  <assemble>\n' + '\n'.join(assemble) + '\n  </assemble>\n</config>\n')
files['Metadata/project_settings.config'] = json.dumps(proj, indent=4)
files['Metadata/process_settings_1.config'] = json.dumps(proc, indent=4)
files['Metadata/slice_info.config'] = open(f'{SRC}/Metadata/slice_info.config').read()
files['[Content_Types].xml'] = open(f'{SRC}/[Content_Types].xml').read()
files['_rels/.rels'] = ('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
  ' <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n'
  ' <Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>\n'
  ' <Relationship Target="/Metadata/plate_1.png" Id="rel-4" Type="http://schemas.bambulab.com/package/2021/cover-thumbnail-middle"/>\n'
  ' <Relationship Target="/Metadata/plate_1_small.png" Id="rel-5" Type="http://schemas.bambulab.com/package/2021/cover-thumbnail-small"/>\n'
  '</Relationships>')
order = ['[Content_Types].xml', '_rels/.rels', '3D/3dmodel.model', '3D/_rels/3dmodel.model.rels']
with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
    for k in order + [k for k in files if k not in order]:
        z.writestr(k, files[k])
print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')
# also refresh STLs
write_stl(potD, 'out/pot_D_parabola.stl'); write_stl(h_std, 'out/hanger_print_on_side.stl')
write_stl(h_snug, 'out/hanger_SNUG_fit0.20.stl'); write_stl(h_loose, 'out/hanger_LOOSE_fit0.40.stl')
write_stl(strip, 'out/fit_test_back_strip_potD.stl')
