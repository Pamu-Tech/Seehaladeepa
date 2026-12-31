# Rendering and visual quality
Target cinematic stylised realism with recognisable Sri Lankan landscapes. Reference screenshots supplied by owner inform the following effects; not a claim that the reference implementation is available or that every effect is supported on Web. Use linear colour, PBR, consistent exposure and physically plausible material values. Avoid generic primitives in final art, excessive bloom and plastic skin.

| Technique | Use | Browser implementation / fallback |
|---|---|---|
| Procedural noise | soil, rock, vegetation variation | bake noise into textures or cheap shader |
| Normal mapping | carvings, bricks, bark | tangent-space maps, correct import settings |
| Roughness maps | stone, wood, metal | Unity smoothness = 1 − roughness; glTF packing checked |
| Ambient occlusion | contact depth | baked AO; optional SSAO |
| Soft directional shadows | sun | limited cascades, baked static shadows |
| Subsurface scattering | skin, leaves | approximate transmission/rim; advanced effect native only if needed |
| Planar reflections | tanks and ponds | probes or cubemap fallback; selective planar pass |
| Water caustics | shallow water | animated projected texture |
| Fresnel rim lighting | water and material edges | physically plausible view-angle reflectance |
| Volumetric fog | forest mist | height fog / cards fallback |
| Emissive bloom | lamps and fire | thresholded bloom optional |
| ACES filmic tone mapping | consistent cinematic exposure | renderer-supported ACES approximation; compare reference captures |

Use baked GI, reflection probes, LODs, instancing, occlusion/frustum culling, texture atlases, compressed textures, mesh compression where supported, region streaming and pooled effects. Depth of field only for optional cutscenes. Wind and weather authored per scene; no dynamic day/night requirement for MVP. Avoid mandatory ray tracing. Test shader variants in actual Web build, not just editor. Three.js alternative: glTF loader, PBR materials, WebGL2 baseline, optional WebGPU after capability checks; do not assume Unity shader graphs translate. Maintain reference captures and material test scene.

## Proposed budgets (measure and revise)
Desktop baseline integrated graphics test plus owner's RTX 3050 class device; target 30 fps minimum sustained at low 720p, 60 fps target on capable hardware; report p95 frame time, memory, download bytes and loading time. Initial playable region transfer target ≤40 MB compressed, initial shell ≤2 MB excluding game, low preset ≤1 GB observed browser memory where measurable. These are planning targets, not results. Low: baked lights, low texture resolution, no planar/SSAO; medium: limited dynamic shadows and bloom; high: improved textures and selected effects; ultra native-only until verified. Dynamic resolution optional. Provide progress, cancel/retry and non-3D fallback. Test 15-minute traversal and repeated region transitions for leaks. Never claim AAA parity.
