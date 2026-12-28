# Historical character bible and real-world geography
## Character profiles
For every person, record stable ID, names/aliases, birth/death range, mission age range, roles, family, documented actions, source passages, conflicting accounts, clothing and material evidence, appearance references and rights, language context, dialogue status, model/rig/voice revision and review. Do not infer personality, ethnicity or physical traits from names or stereotypes. Separate documented actions from fictional dialogue. A: reliable photos/video; B: historical portraits with provenance; C: indirect descriptions or disputed depictions; D: artistic reconstruction. Assign per feature, not blanket certainty. D. S. Senanayake is a candidate A; Sri Vikrama Rajasinha candidate B; Parakramabahu I candidate C (statue attribution disputed); Vijaya, Kuveni, Sinhabahu candidate D. These are research starting points, not approved profiles. No fabricated portrait presented as authentic. Modern people require rights and respectful depiction. Use source-backed age variants across missions.

## Geography
Use WGS84 EPSG:4326 for canonical coordinates (longitude, latitude in GeoJSON), appropriate projected CRS in metres for terrain processing (e.g. UTM zone 44N where suitable, verify per region), local engine origin and explicit axis/scale transform. Store source CRS, vertical datum, resolution, date, uncertainty radius, geometry, source/licence, modern vs historical name, era validity and reviewer. Use QGIS to clip/reproject DEM, inspect elevation and export heightmaps with metadata; Blender to refine terrain, Unity or Three.js to place assets using local coordinates. Test round-trip coordinate transform and landmark alignment against independent control points. Do not invent exact coordinates. Modern roads, coastlines and buildings are not ancient evidence. Keep period layers separate; label compressed playable distances. Use origin rebasing if needed, not entire island at full detail.

| Candidate region | Research task |
|---|---|
| Fa-Hien Lena | cave survey, elevation, prehistoric ecology and excavation evidence |
| Anuradhapura / Mihintale | surveyed monument positions and construction phases; avoid anachronisms |
| Sigiriya | rock, gardens, archaeological plans, uncertain palace reconstruction |
| Polonnaruwa | monuments, inscriptions, reservoirs and period layout |
| Dambadeniya / Yapahuwa / Gampola / Kotte | archaeological boundaries and changing capitals |
| Jaffna / Mantai / Tissamaharama / Ritigala | regional histories, trade, landscape and site reports |
| Kandy / Uva Wellassa | period maps, terrain and colonial records |

No coordinates in this list have been verified for game use. Obtain Survey Department/archaeological maps, DEM (SRTM or Copernicus), OSM data with attribution and licence obligations, field photography with permission. Google Maps/Earth for reference only unless explicit terms allow intended reuse. Do not scrape imagery or meshes. Record verified/approximate/disputed/unknown separately for modern location and historical event association. Do not publish sensitive archaeological locations where disclosure risks damage. Review native vegetation, wildlife, soil, climate, water and settlement patterns for each era. Reuse terrain with dated building layers. Provide map-based travel between regions; exact real-world master distances retained even when gameplay compressed. See 09 for sources.
