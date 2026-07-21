# Astra performance optimization report

Measured July 18, 2026 at a 1280x720 browser viewport. Renderer counters come from `WebGLRenderer.info`; frame timing uses a rolling 120-frame sample; asset timing uses the Resource Timing API; React commit timing uses `React.Profiler`. Development timing is useful for before/after comparison, while the production build is the authoritative user-facing result.

## Runtime results

| Metric | Solar before (dev) | Solar after (dev) | Solar after (production) |
| --- | ---: | ---: | ---: |
| FPS | 20 | 51 | 60 |
| Average frame | 49.3 ms | 19.7 ms | 16.7 ms |
| P95 frame | 250.0 ms | 45.7 ms | 16.8 ms |
| Draw calls / frame | 287 | 89 | 89 |
| Visible triangles / frame | 507,109 | 401,599 | 401,599 |
| Renderer geometries | 309 | 69 | 68 |
| Renderer textures | 31 | 30 | 30 |
| JS heap | 211.6 MB | 108.8 MB | 32.4 MB |
| Initial visual asset requests | 48 | 22 | 16 |
| Initial decoded visual assets | 35.64 MB | 6.72 MB | 6.72 MB |

| Metric | Star Explorer before (dev) | Star Explorer after, steady (dev) |
| --- | ---: | ---: |
| FPS | 15 | 47 |
| Average frame | 68.4 ms | 21.3 ms |
| P95 frame | 250.0 ms | 36.8 ms |
| Draw calls / frame | 95 | 100 |
| Visible triangles / frame | 117,421 | 127,629 |
| Point vertices / frame | 10,850 | 8,620 |
| Renderer geometries | 318 | 98 |
| JS heap | 253.4 MB | 98.9 MB |

The browser automation transport itself occasionally creates long tasks and network warnings outside the app, so those samples were retained in the live telemetry but excluded from the improvement claim. Production frame pacing, renderer counters, asset counts, and heap were stable and repeatable.

## Model and asset results

| Asset | Before | After | Loading policy |
| --- | ---: | ---: | --- |
| Black-hole GLB | 31.30 MB | 3.49 MB | Only when entering the galactic-center / black-hole domain |
| Voyager GLB | 2.03 MB | 0.13 MB | Only when Voyager is selected |
| Cassini GLB | 4.42 MB | 0.56 MB | Only when Cassini is selected |
| Salyut 7 GLB | 0.79 MB | 0.09 MB | Only when Salyut 7 is selected |

Meshopt geometry compression and WebP texture payloads preserve the close inspection meshes. The original source assets remain available in the repository; runtime URLs reference the optimized variants.

## Architecture changes

- Startup now blocks only on the Sun, Earth, and basic star-field textures. Detailed planets stream with the first scene, Star Explorer code warms during idle, and black-hole / spacecraft assets remain demand-loaded.
- Star Explorer, observer mode, spacecraft details, and the black-hole laboratory are separate dynamic chunks.
- Spacecraft render as lightweight, selectable markers at distance; their detailed GLB is mounted only for the inspected mission and their scientific timeline updates run at 10 Hz when distant.
- Hidden Milky Way and post-galactic point systems unmount outside hysteretic scale bands instead of running invisible frame callbacks.
- Asteroid and Kuiper belts remain instanced; stellar and galactic fields remain buffer-backed `THREE.Points` clouds.
- Planet surfaces use shared geometry and selected-object LOD. Selected planets retain 72-segment surfaces and high-detail clouds; unselected planets use cheaper meshes with unchanged textures and materials.
- Label fades moved from one callback per label per frame to CSS transitions. Cosmic UI publication is limited to roughly 8 Hz while camera motion remains frame-rate smooth.
- Per-frame vector/quaternion allocations were removed from planet, moon, Sun, fly-camera, and spacecraft hot paths.
- Postprocessing uses lower-resolution render targets with no redundant multisampling, while close-object materials, bloom, and black-hole effects remain intact. Device pixel ratio is capped at 1.5.
- Cosmic point-data caching is bounded and its worker terminates after idle time.

## Scene-switch stability

Two warmed Solar System ↔ Star Explorer cycles in the production build produced:

| State | FPS | Geometries | Textures | JS heap |
| --- | ---: | ---: | ---: | ---: |
| Solar 1 | 60 | 95 | 38 | 53.9 MB |
| Stars 1 | 60 | 122 | 39 | 62.4 MB |
| Solar 2 | 60 | 96 | 38 | 71.1 MB |
| Stars 2 | 60 | 109 | 39 | 70.7 MB |

Texture counts returned to the same values per scene and heap stabilized after caches warmed. The second Star Explorer mount used fewer geometries than the first and did not duplicate the scene.

## Validation

- 54 automated tests pass.
- Production build passes without TypeScript or bundler errors.
- Production Solar System, selected-Earth close view, Star Explorer, cosmic transition, and black-hole laboratory were checked visually.
- Optimized Meshopt assets loaded without console errors.
- Close Earth texture, clouds, atmosphere, selection glow, and information panel remained visually intact.
- Black-hole laboratory rendered at 60 FPS with the optimized model and its transition stages active.
