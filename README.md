# Custom 3D Print Projects

A collection of original, custom-designed 3D-printable models — spanning decorative art, functional household parts, and organizational tools. All models are designed for FDM printing.

## Live site

The public landing page (field tools, Chicago research, and the printed-object catalogue — `site/index.html`, `site/css/home.css`, `site/js/home.js`; the 4D Chicago reel and walkthrough in `site/media/` were filmed frame by frame from the dev build at chicago.polecat.live/4d/dev/ (dev@34dd87e2, 2026-10-30; the combined cut plus one longer film per year, 1812, 1835 and 1904) through the app's own `window.__chicago4d` camera API, as its `tools/portal_clips.mjs` does) and the interactive apps are published via GitHub Pages from the [`site/`](site/) folder:

- **[FM1 Ambient Studio](https://custom.polecat.live/fm1/)** · [Chicago 4D score and effects](https://custom.polecat.live/fm1/#chicago) · [Hardware guide](site/fm1/README.md)
- **Landing:** `https://kevinrhaas.github.io/custom/`
- **Hosta guide:** `https://kevinrhaas.github.io/custom/hosta/`
- **Porchfest Planner:** `https://kevinrhaas.github.io/custom/porchfest/`
- **Stay Finder:** `https://kevinrhaas.github.io/custom/stay/`
- **Chicago Atlas / 4D Chicago:** moved on 2026-09-23 to its own repo, [kevinrhaas/chicago](https://github.com/kevinrhaas/chicago), at **https://chicago.polecat.live/** (the walkthrough is `/4d/`). The old `/chicago/…` addresses here forward there, keeping the rest of the link. Its history up to the move stays in this repo.
- **Chicago Mayor Match:** `https://kevinrhaas.github.io/custom/chicago-mayor-match/`
- **Chicago Voter:** `https://kevinrhaas.github.io/custom/chicago-voter/`
- **Zion + Bryce Field Guide:** `https://kevinrhaas.github.io/custom/zion-bryce/`
- **Wau-Bun:** `https://kevinrhaas.github.io/custom/wau-bun/`
- **Family Album (invite-only, unlisted):** `https://custom.polecat.live/memories/`

The published site is only the `site/` folder (curated web content) — the CAD source in the project folders stays in the repo but out of the deploy. See [`site/`](site/) and `.github/workflows/deploy.yml`. Not part of the Polecat app fleet, but it follows the platform's static-first / aurora-backdrop / light-dark conventions. The Hosta app is generated from `hosta/hosta_gangway_guide_v3.html` by `hosta/build_app.py`.

## Projects

| Project | Description |
|---------|-------------|
| [alligator-chess](alligator-chess/) | “Tomorrowland Alligators” — six support-free, mid-century modern alligator chess pieces with pure-Python STL source |
| [bedjet](bedjet/) | DIY "BedJet-style" modular air diffuser bar for a 4" inline duct fan — Python/trimesh generator, support-free parts |
| [glessner-house](glessner-house/) | Glessner House 1:250 model print plates |
| [la-modernism-coasters](la-modernism-coasters/) | LA landmark lattice TPU coasters — one per LA Conservancy building, three options each, plus the companion card set |
| [sheet-pan-risers](sheet-pan-risers/) | Parametric sheet-pan riser STL generator (Python/trimesh) |
| [valence-planter](valence-planter/) | Valance wave planter pots with 3MF build script |
| [bamboo-vase](bamboo-vase/) | Parametric "Wave Ring" fluted vase for lucky bamboo — six variants + centering collar, pure-Python STL generator |
| [chicago-star](chicago-star/) | Chicago flag six-pointed star coasters and mesh art pieces, modeled in Blender |
| [garage](garage/) | Custom garage door header trim pieces, modeled in Blender |
| [gridfinity-rationell](gridfinity-rationell/) | Gridfinity adapter for IKEA Rationell drawer organizers |
| [ordovician-sandstone](ordovician-sandstone/) | Parametric sandstone strata lamp shade generator — organic geology-inspired cylindrical forms with a Python/OpenSCAD pipeline |
| [peachtree-city-bowl](peachtree-city-bowl/) | Parametric wavy-rim decorative bowl designed in OpenSCAD |
| [stand](stand/) | Parametric three-rail adjustable display stand with removable axle and locking pins |
| [chicago-mayor-match](chicago-mayor-match/) | Chicago Mayor Match — an adaptive scenario survey for the Feb. 23, 2027 city election that ranks the whole mayoral field live as you answer (a re-ranking leaderboard, a "where you stand" issue map, your runoff pick) and fills in clerk, treasurer, 30th Ward alderperson and the citywide ballot questions, every candidate researched and cited. Builds `site/chicago-mayor-match/js/data.js` |
| [chicago-voter](chicago-voter/) | Chicago Voter · Ballot Match — an adaptive scenario survey that fills in every race on a Nov. 3, 2026 Ward 30 ballot (Senate to the water district, the first elected school board president, six public questions, sixty judges), each pick showing the answer behind it and every candidate researched and cited. Builds `site/chicago-voter/js/data.js` |
| [porchfest](porchfest/) | Uptown Porchfest 2026 walking-route planner — 91 bands rated across ten dimensions, an orienteering solver over the real street grid, self-contained map, and shareable plans. Builds `site/porchfest/app/` |
| [pentaho](pentaho/) | Pentaho logo 3D prints, modeled in Blender from SVG source |
| [stay](stay/) | Stay Finder — 168 houses, estates and inn buyouts across Tampa Bay, the Gulf beaches, the Nature Coast and inland ranch country for Dec 19–27, 2026, ranked for a party of nine wanting five or six rooms and three kings, and mapped on a coastline built from US Census TIGERweb. Builds `site/stay/` |
| [zion-bryce](zion-bryce/) | Zion + Bryce Field Guide — a nine-day, offline-ready September 2026 canyon-loop planner with researched daily run sheets, live forecast-assisted Zion day swaps, time-zone cues, trail comparisons, checklists, calendar export, and private on-device notes. Builds `site/zion-bryce/` |
| [memories](memories/) | Family Album — an invite-only album for Kevin and Lee over a shared Google Drive folder: chapters, decades, search, slideshow, save-a-copy, six skins, grandparent-friendly type and targets. Lives at `site/memories/`; admin page mints invite links |
| [wau-bun](site/wau-bun/) | Juliette Kinzie's 1856 frontier memoir as an interactive telling — a character-presence chart of every person against every scene, a scene-by-scene reader carrying four readings of every scene — summary, modernized text, a modern horror-suspense retelling, and the original 1856 text — and the full cast. All three parts are complete — 158 scenes across chapters I–XXXVIII, 225 people |

## File Formats

- **`.blend` / `.blend1`** — Blender source files
- **`.scad`** — OpenSCAD parametric source files
- **`.stl`** — Mesh files for slicing
- **`.3mf`** — 3MF project files (may include slicer settings)
- **`.svg`** — Vector source artwork
- **`.py`** — Python generator scripts

## Tools Used

- [Blender](https://www.blender.org/) — 3D modeling
- [OpenSCAD](https://openscad.org/) — Parametric/programmatic CAD
- [Python 3](https://www.python.org/) — Code generation pipelines
- [OrcaSlicer](https://github.com/SoftFever/OrcaSlicer) / [Bambu Studio](https://bambulab.com/en/download/studio) — Slicing & print profiles
