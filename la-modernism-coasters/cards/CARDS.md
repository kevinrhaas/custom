# LA lattice coaster cards

Monograph layout, 100 x 100 mm, black and white, Nimbus Sans (a Helvetica design). Photo frame 100 x 70 mm, cropped so the lattice fills most of it.
Print files: final/<version>/card-<slug>.pdf (exactly 100 x 100 mm, no bleed), PNG previews and cards-sheet.png alongside.

Addresses: LA Conservancy "Place Details" (addresses.json).

| Card | Built | Architect | Photo | Credit / rights |
|---|---|---|---|---|
| Northrop Grumman Space Park | 1967 | Albert C. Martin & Associates | photos/northrop-grumman/cand1.jpg (https://www.laconservancy.org/wp-content/uploads/2022/10/NorthropGrummanPlaza_ARG.jpg) | Photo courtesy Architectural Resources Group (via Los Angeles Conservancy). All rights reserved; not openly licensed. Credit given as 'Photo courtesy Architectural Resources Group'. Ask ARG / the Conservancy for permission. |
| Hollywood Riviera | 1958 | Kenneth N. Lind | photos/hollywood-riviera/cand1.jpg (https://www.laconservancy.org/wp-content/uploads/2022/10/HollywoodRiviera_ARG-scaled.jpg) | Photo courtesy Architectural Resources Group (via Los Angeles Conservancy). All rights reserved; courtesy image on the Conservancy site, no open licence stated |
| Los Angeles County Hall of Records | 1962 | Richard Neutra and Robert Alexander | photos/hall-of-records/cand1.jpg (https://neutra.org/wp-content/uploads/2023/05/County-of-Los-Angeles-Hall-of-Records-47.jpg) | Julius Shulman. © J. Paul Getty Trust. Getty Research Institute, Los Angeles (2004.R.10). © J. Paul Getty Trust; Getty permits publication of its digitized Shulman images without further permission if credited (libguides.getty.edu/julius-shulman/using). Not CC. |
| Theme Building | 1961 | Pereira & Luckman | photos/theme-building/cand2.jpg (https://www.laconservancy.org/wp-content/uploads/2022/10/ThemeBuilding_ARG-scaled.jpg) | Photo courtesy Architectural Resources Group (via LA Conservancy). All rights reserved (no licence stated); permission needed |
| Norwalk Civic Center | 1965–69 | Kistner, Wright & Wright; William Allen | photos/norwalk-civic-center/cand4.jpg (https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiszW-py7Bz8Tncw3V1s-Pg6pouXduR60S1HN269cd38TP7PjtysYB3cbj4DZZb8mZKknHYGVBd3F9JCAY5HBJqJd7gyEQuXl4eMUrGwWYBoOolo9GxcR_veHydrEHuRWRCBq50mogROrI/s0/front.jpg) | Tiffney Sanford, Los Angeles Library Tour blog (2010). All rights reserved |
| Santa Monica Civic Auditorium | 1958 | Welton Becket & Associates | photos/santa-monica-civic/cand1.jpg (https://smconservancy.org/wp-content/uploads/2023/10/gri_2004_r_10_b258_f09_012-copy-1.jpg) | Julius Shulman, 1958. © J. Paul Getty Trust. Getty Research Institute, Los Angeles (2004.R.10). Copyright J. Paul Getty Trust; Getty's Shulman FAQ says digitized Shulman images may be published free without permission, with the credit line above (third-party rights caveat). Copy here is the Santa Monica Conservancy's web upload of GRI file 2004.R.10 b258 f09 012; a master may be available from the Getty Library Catalog. |
| The Stuart Building | 1958 | Edward Durell Stone | photos/stuart-building/cand1.jpg (https://hdl.huntington.org/digital/iiif/p15150coll5/15718/full/full/0/default.jpg) | Maynard L. Parker, photographer. Courtesy of The Huntington Library, San Marino, California (Lawns at Stuart Pharmaceuticals, May 1961, photCL MLP 2458). Huntington Library rights and permissions apply (https://www.huntington.org/library-rights-permissions); not openly licensed |

Rights: none of these photos is openly licensed for reproduction except where stated. Shulman images (Getty) may be published with the credit line; the ARG/Conservancy, Huntington and blog photos need permission before cards are sold or published. Fine for private prints.

Notes: Northrop Grumman is the 1967 TRW Space Park E2 building (Conservancy lists it as "Northrop Grumman"). Theme Building designers are disputed (Pereira & Luckman per the Conservancy; Paul R. Williams, Welton Becket, Gin Wong also credited elsewhere). Norwalk: City Hall 1965 by Kistner, Wright & Wright; courthouse and library 1968-69 by William Allen. Stuart: built 1956-58 (NRHP 1958). Hollywood Riviera has only one usable photo (palms in front, flat light).

## Versions (Kevin, 2026-12-03)

Text block: building name (bold), the street address small and grey right under it, then set apart: year (bold) and architect.
- final/no-map/: no map. `python3 src/render_all.py`
- final/regional-right/: 14 mm map lower right. `python3 src/render_all.py --map=regional`
- final/regional-left/: 18 mm map at left, text to its right (name 10.5 pt so every name fits one line). `--map=regional --side=left`
The map is the same 52 km square of the LA basin on every card (ocean, freeways, black dot on the site), vector in the PDF.
Map data: US Census TIGER/Line 2024 (public domain); sites geocoded with the US Census geocoder (map/geocode.json).
A per-site 3 km street map also exists (`--map=local`, cache via `python3 src/maps.py`); Kevin skipped it.
