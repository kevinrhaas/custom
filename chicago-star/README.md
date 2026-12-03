# Chicago Star

Six-pointed star designs inspired by the Chicago city flag — coasters, mesh art pieces, and decorative prints.

## Overview

Multiple design iterations of the iconic Chicago star, evolving from flat outlines to 3D mesh/grid-style coasters. Modeled in Blender with exported STL/3MF files ready for slicing.

## Files

### Source Models (Blender)

- `star.blend` / `star2.blend` / `star3.blend` — Star iterations (solid forms)
- `star3a.blend` / `star3a-simple-grid.blend` — Grid/mesh pattern variants
- `star6.blend` / `star7.blend` — Later design explorations
- `starmesh4.blend` / `starmesh5.blend` — Mesh-style star coasters
- `newstar2.blend` — Revised star design

### Print-Ready Files

- `star3-cut-coaster*.3mf` — Star coaster variants (multiple iterations) with slicer settings
- `starmesh4-mesh-with-rough-coaster.3mf` — Mesh-style star coaster
- `newstar2.3mf` — Revised star print project

### Exports (STL)

- `Star.stl` / `Cylinder.stl` / `Disc.stl` — Component meshes
- `star3.stl` / `star3-orcaexport.stl` — Star v3 exports
- `starmesh3.stl` / `starmesh4.stl` / `starmesh5.stl` — Mesh star exports
- `newstar2.stl` — Revised star export

### Snap-in disc coaster (Nov 2026)

Built from `coaster-star-4mmrim-2mmstrut-latest.stl` (2.12 mm struts, 4 mm rim) by `make_inset_coaster.py`.

- `chicago-star-coaster-shell.stl` — one watertight solid, 100 mm × 6 mm: 4 mm lattice, 1.5 mm disc pocket
  (Ø92) with a 0.25 mm snap lip. Already in print orientation: lattice down, pocket up, no supports.
- `chicago-star-coaster-disc.stl` — 1.5 mm colour disc, Ø91.8, chamfered edges; snaps past the lip (0.15 mm).
- `chicago-star-coaster-disc-loose.stl` — Ø91.6 fallback if the snap is too tight (0.05 mm).
- `chicago-star-coaster-glass-plate.stl` — "stained glass" version of the disc: the 1.5 mm disc plus a 4 mm
  piece filling every star hole (0.15 mm gap per side), so the shell drops over it with a flush top.
  Print as-is: pieces on the textured bed (their tops become the coaster face), disc on top. No supports:
  the longest unsupported reach is 1.8 mm. `-loose` has the smaller (Ø91.6) disc edge.
- `chicago-star-coaster-glass-plate-preview.png` — the plate, the assembled coaster, and a cut through one strut.
- `chicago-star-coaster-inset-preview.png` — top view and edge cross-section.

Regenerate: `python3 make_inset_coaster.py coaster-star-4mmrim-2mmstrut-latest.stl .`
(needs `trimesh manifold3d shapely rtree scipy`).

### Reference

- `outline.svg` — Chicago star vector outline
- `ChicagoStarMesh.pptx` — Design notes / presentation
- `FASTPANEL.jpeg` — Reference image

## Tools

- Blender
- OrcaSlicer (3MF export)
