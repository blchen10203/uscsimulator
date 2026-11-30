# Realistic Buildings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Buildings with LiDAR-measured roofs, per-building USC styles, real-looking windows, arcades, sun shadows and per-window night lights.

**Architecture:** Offline: `fetch-lidar` caches USGS points; `bake` fits a roof per building and resolves a style, both written into `buildings.json`. Runtime: `buildings.js` builds walls with base/cornice bands, roofs and arcades into a few merged meshes; `facade.js` is a patched Lambert material that draws windows in the fragment shader from per-vertex attributes.

**Tech Stack:** three.js 0.187, Vite, Vitest, Node 20+ bake tools, `laz-perf` (dev dependency, bake only).

**Spec:** `docs/superpowers/specs/2026-11-29-realistic-buildings-design.md`

## Global Constraints

- Footprint rings and `h` (top height) keep their meaning: collision, minimap and landmarks use them unchanged.
- No new runtime dependency. `laz-perf` is a devDependency used only by `tools/`.
- LiDAR source: `https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_LosAngeles_1_B23/` (EPT, LAZ, EPSG:3857). Roof points = class 1 (and 6 if present) inside the footprint; ground = class 2.
- Height priority: OSM `height` → LiDAR top → LA County → levels × 3.5 → 8 m. The 18 m Village default only applies when there's no LiDAR.
- Buildings stay ≤ 4 draw calls in total. Low quality: no shadows, and no slower than today.
- Every choice the spec left open is noted in a one-line comment where it's made.

## Review Focus

1. A footprint with too few LiDAR points (small sheds, new buildings): the roof falls back to style, and the height falls back to today's chain.
2. Trees overhanging a building put high outliers in its points: the top uses the 98th percentile, not the maximum.
3. Concave or L-shaped footprints given a hip/gable fit: the roof must not stick out past the walls by more than the overhang.
4. Very short walls (< 2 m) or very low buildings (< 4 m): no windows, and the base/cornice bands don't overlap.
5. Night/day toggling and quality toggling at runtime: windows and shadows switch with no reload.

---

### Task 1: LiDAR fetch tool

**Files:**
- Create: `tools/lib/lidar.js`, `tools/fetch-lidar.mjs`
- Modify: `package.json` (devDependency `laz-perf`, script `"fetch-lidar": "node tools/fetch-lidar.mjs"`), `README.md` (Map data section: one line, plus the USGS credit)
- Test: `tests/tools/lidar.test.js`

**Interfaces:**
- Produces: `mercToLocal(mx: number, my: number) → [x, z]`, and `nodeIntersects(eptBounds: number[6], key: string, box: [x0,y0,x1,y1]) → boolean` (both in `tools/lib/lidar.js`). The cache file is `tools/cache/lidar.bin`: a Float32Array of records `[x, z, y, cls]` with y in metres above sea level. `readLidar(url) → Float32Array` is exported too.

- [ ] **Step 1: Failing tests:** `mercToLocal` of the mercator of `ORIGIN` → `[0, 0]` within 0.01, and a point 100 m east → x ≈ 100 within 0.5 (mercator scale corrected by cos lat). `nodeIntersects` is true for the root key `0-0-0-0` and false for a depth-1 node on the far side of the box.
- [ ] **Step 2:** `npx vitest run tests/tools/lidar.test.js`. Expect FAIL.
- [ ] **Step 3: Implement** both helpers. `fetch-lidar.mjs` follows the scratch spike (`createLazPerf`, `LASZip.open/getCount/getPoint`; point format ≥ 6 → class at byte 16, else `byte15 & 31`; X/Y/Z int32 at 0/4/8 scaled by header doubles at 131/155). It walks the hierarchy (a `-1` count means fetch the sub-hierarchy file) for `BBOX` grown by 20 m, down to a depth constant `DEPTH`. Pick `DEPTH` so the campus gives about 4–8 points/m², and note the choice in a comment. It keeps classes 1, 2 and 6, fetches 8 nodes at a time, logs progress, skips if cached unless `--force`, and drops points outside the bbox.
- [ ] **Step 4:** Tests pass. Run `npm run fetch-lidar`; it prints the point count and file size. Record the size in the commit message.
- [ ] **Step 5:** Commit `feat: fetch USGS LiDAR for the campus`.

### Task 2: Roof fit and bake integration

**Files:**
- Create: `tools/lib/roofs.js`
- Modify: `tools/bake.mjs`, `tools/lib/heights.js` (accepts an optional per-building LiDAR result), `tools/lib/osm.js` (add `kind: t.building` to each building)
- Test: `tests/tools/roofs.test.js`, `tests/tools/heights.test.js`, `tests/tools/osm.test.js`

**Interfaces:**
- Consumes: `readLidar` from Task 1.
- Produces: `fitRoof(ring, pts: Float32Array /*[x,z,y,cls]...*/) → null | { top, eave, shape: 'flat'|'hip'|'gable'|'complex', ridgeDeg?, pitchDeg? }`. Heights are relative to ground. Ridge degrees run clockwise from +x in the local x/z plane. `buildings.json` records gain `kind` and `roof` (when fitted) and keep `h`.

- [ ] **Step 1: Failing tests** on synthetic clouds over a 20×10 m footprint, with ground points at y = 50 in a ring 5 m outside it:
  - flat slab at y = 62 → `{shape:'flat', top≈12, eave≈12}`
  - gable, ridge along x, eaves 8 m, pitch 30° → `shape 'gable'`, `ridgeDeg` ≈ 0 or 180 (±5), `pitchDeg` ≈ 30 (±3)
  - the same with hipped ends → `'hip'`
  - 5% of points raised 15 m (tree) → `top` still ≈ ridge height (±0.5)
  - 10 points → `null`
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3: Implement `fitRoof`.**
  - Bin points per building with a coarse grid index (cell 20 m) built once in bake. Don't scan every point for every building.
  - Ground = median class 2 within 3–15 m outside the footprint.
  - Roof points = class 1/6 inside the ring shrunk 0.5 m (`pointInRing`, plus a distance-to-edge check via `segDist2`-style math).
  - Flat if p98 − p15 < 1.2.
  - Otherwise: principal axis from the footprint. Least-squares fit of y against distance from the axis, separately for each side. Pitch from the slope, and accept if residual RMS < 0.4 m. Hip if points within 15% of the long-axis ends sit lower than the mid-section by more than 25% of the rise; otherwise gable. Anything else is complex.
  - Wire into bake. Re-run `npm run bake`. The log prints counts per shape.
- [ ] **Step 4:** Tests pass. Spot-check bake output: Bovard, Doheny and Mudd are `hip` or `complex` with tops in the 20–60 m range; Leavey and parking structures are `flat`.
- [ ] **Step 5:** Commit `feat: LiDAR roof heights and shapes`.

### Task 3: USC styles

**Files:**
- Create: `tools/styles.src.json`, `tools/lib/styles.js`
- Modify: `tools/bake.mjs` (writes `styles` into `buildings.json`, as `{ v: 2, styles: {key: Style}, buildings: [...{style: key}] }`), `src/world/load.js` (passes `styles` through)
- Test: `tests/tools/styles.test.js`

**Interfaces:**
- Produces: `Style = { wall, wallTop, base:{h,color}, cornice:{h,color}|null, windows:{type:'punched'|'arched'|'grid'|'band'|'none', w, h, spacing, sill, glass, frame, ground:'same'|'shop'|'arcade'}, arcade:{span,pier,spring,depth,where:'all'|'long'}|null, roof:{shape:'hip'|'gable'|'flat', color, pitch, overhang} }` (colours as `#rrggbb`, sizes in metres). `resolveStyle(building:{id,name,kind}, src) → key` returns an archetype name, or `id` when overrides exist. `buildStyles(buildings, src) → {styles, keys}`.

- [ ] **Step 1: Failing tests:** a name in `src.buildings` → its archetype. With overrides → a key equal to the id, whose style deep-merges the overrides over the archetype. `kind: 'house'` → `craftsmanHouse`. `kind: 'parking'` → `parkingStructure`. Unknown → `uscBrick`. Every archetype in the real `styles.src.json` has every `Style` field.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3: Write `styles.src.json`.**
  - Archetypes: `romanesque1920s`, `romanesqueNew`, `modernBrick1960s`, `concreteModern`, `glassModern`, `uscBrick`, `villageGothic`, `parkingStructure`, `stuccoApartment`, `craftsmanHouse`, `commercialStrip`, `civicBeaux` (Shrine, NHM, CA Science Center).
  - `buildings`: as many of the 197 named buildings as can be placed with confidence. Matching is by exact name or `/regex/`.
  - Implement `styles.js`, and wire it into bake.
- [ ] **Step 4:** Tests pass. Bake logs a count per archetype.
- [ ] **Step 5:** Commit `feat: per-building USC styles`.

### Task 4: Facade material (windows in the shader)

**Files:**
- Create: `src/world/facade.js`
- Test: `tests/world/facade.test.js`

**Interfaces:**
- Produces: `createFacadeMaterial() → THREE.MeshLambertMaterial`, with `material.userData.setNight(bool)` and `material.userData.uniforms`. The vertex attributes it reads are all set by Task 5:
  - `color` (wall colour, vertexColors)
  - `facade` vec4: `[u along wall in m, y above ground in m, wallSeed, enabled 0|1]`
  - `win` vec4: `[w, h, spacing, sill]`
  - `winKind` vec4: `[type 0 none,1 punched,2 arched,3 grid,4 band, groundFloorMode, floorH, bandTop]`
  - `glass` vec3, `frame` vec3

- [ ] **Step 1: Failing test:** the material compiles its patch. Call `onBeforeCompile` with a fake shader `{vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader, uniforms:{}}`. Assert both shaders contain `attribute vec4 facade` / `varying vec4 vFacade`, and `uniforms.uNight` exists. `setNight(true)` sets `uNight.value = 1`.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3: Implement.**
  - Floor index = `floor((y - firstFloorOffset)/floorH)`. Window cell = `floor(u/spacing)`.
  - Inside the window rect (arched: rect plus a semicircle top), output glass colour. Within 0.12 m of the window edge, output frame colour. Above `bandTop` (the cornice), output no windows.
  - At night, if `hash(cell, floor, wallSeed) < 0.45`, add emissive warm `#ffd58a` (outgoing light `+=`).
  - Patch at `#include <color_fragment>` for diffuse, and `<emissivemap_fragment>` for the night glow.
  - Use `fwidth`-based smoothing so windows don't shimmer at distance.
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** Commit `feat: facade shader with windows and night lights`.

### Task 5: Building generator

**Files:**
- Modify: `src/world/buildings.js` (rewrite of `buildBuildingsMesh`; `extrudeFootprint` and `PALETTE` kept for landmarks and tests), `src/world/tris.js` (optional extra attributes per vertex: `Tris` gains `attrs = {}` and `tri(..., extra)` pushes the per-vertex values for named attributes), `src/main.js`
- Test: `tests/world/buildings.test.js`

**Interfaces:**
- Consumes: `createFacadeMaterial` (Task 4), `Style` and `roof` (Tasks 2–3).
- Produces: `buildBuildingsMesh(buildings, { styles, skipIds, windows = true }) → THREE.Group` with `userData.setNight(bool)`. Children are `walls` (facade material), `roofs` (vertex colour Lambert) and `arcades` (vertex colour Lambert, may be empty). All children have `castShadow`/`receiveShadow` set.

- [ ] **Step 1: Failing tests** (keep the existing four, adapted):
  - The top of a flat-roof building = `h`. A gable building's highest vertex = `h` ± 0.05, and no roof vertex sits farther than `overhang` + 0.05 outside the footprint's bounding box.
  - Walls face outward for both windings (existing test, now on the `walls` child).
  - An `arcade` style adds vertices to the `arcades` child; a style without one adds none.
  - A building 3 m tall gets `winKind.x = 0` (no windows).
  - With no `roof` and no `styles`, it still builds (fallback `uscBrick`-like defaults), so old data never crashes.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3: Implement.**
  - **Walls:** per edge, three bands (base 0..base.h in base colour; body; cornice h−cornice.h..h in cornice colour, protruding 0.15 m). Wall `color` is lerped to `wallTop` by height.
  - **Roofs by `roof.shape`, falling back to `style.roof.shape`:**
    - flat: slab plus 0.6 m parapet when there is a cornice.
    - gable/hip on near-rectangles (footprint area ≥ 85% of its oriented bounding box along `ridgeDeg`): a box roof from the eave at `h − rise`, so the top stays `h`.
    - otherwise: today's shrink-to-centroid hip, using pitch.
    - complex: flat at `h`.
  - **Eave** = `roof.eave` if given, else `h` minus the roof rise.
  - **Arcades:** piers and arches along the chosen edges, set inside the footprint by `depth`. The back wall is drawn at the inset; the outer face shows piers.
  - **`main.js`:** pass `world.styles`; replace the `litWindows` hookup with `setNight`.
- [ ] **Step 4:** `npx vitest run` passes in full.
- [ ] **Step 5:** Commit `feat: styled buildings with roofs and arcades`.

### Task 6: Shadows and night hookup

**Files:**
- Modify: `src/sky/lighting.js` (option `setNight` replaces `litWindows`; `setShadows(on)`), `src/main.js` (`renderer.shadowMap.enabled`, type `PCFSoftShadowMap`; landmarks and trees cast, ground receives; `applyQuality` calls `lighting.setShadows(quality === 'high')`)
- Test: `tests/sky/lighting.test.js` (new)

**Interfaces:**
- Produces: `createLighting(scene, { lampMaterial, setNight })` returns `{ update, state, setShadows(on:boolean) }`. `sun.shadow.camera` is an ortho box of ±125 m, `mapSize` 2048, and is re-centred on `state.focus` each `update`.

- [ ] **Step 1: Failing tests:** `update(night date)` calls `setNight(true)` and `update(noon)` calls `setNight(false)`. `setShadows(false)` → `sun.castShadow === false`.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3: Implement.** Snap the shadow camera centre to 2 m steps so shadows don't crawl as you walk. Set the bias to stop acne on walls: `normalBias` ~0.05 (tune by eye, and comment it).
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** Commit `feat: sun shadows and per-window night lights`.

### Task 7: Visual and performance check

- [ ] Dev server at `/?time=14:00&weather=clear` and `/?time=21:00`. Screenshot Bovard/Doheny, Trousdale, the Village, and the neighbourhood houses. Check for no floating or sunken roofs and no z-fighting on the bands.
- [ ] Compare the dev fps and draw-call counter with `main` on high and low. Low must not be slower than before.
- [ ] Fix what turns up, run `npx vitest run` and `npm run build`, then commit `fix: building polish from visual pass`.
