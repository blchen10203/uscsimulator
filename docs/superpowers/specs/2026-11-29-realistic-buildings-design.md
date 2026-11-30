# Realistic buildings: design

Date: 2026-11-29. Status: awaiting approval.

## Intent

Every building should look as close as possible to the real one, the way stanfordsimulator.com does it or better. The game keeps its stylised look (no photo textures, no Google 3D tiles). Today every building is a box in brick or sandstone, with one glass strip per floor and a generic hip roof on anything under 12 m. Real heights come from 2014 county data or a guess (the Village is set to a flat 18 m).

## How Stanford does it (reference)

Taken from stanfordsimulator.com's `world.json`:
- **LiDAR per building:** ground height, eave height, max height, roof type (flat, pitched or complex), ridge direction and pitch. They also bake roof meshes.
- **Style per building:** 417 styles cover 1,110 buildings. Each style has `walls {color, color_top, material}`, `base {height, color}`, `cornice {height, color}`, `windows {type: punched|arched|grid, width, height, spacing, sill, color, frame, ground_floor}`, `arcade {span, pier, spring, depth, where}` and `roof {shape, color, pitch, overhang, ridge_axis}`. The Main Quad gets around 20 named parts.
- A terrain model (not needed at USC, which is flat).

## Goals

1. Real roof shape and height for every building, measured from LiDAR.
2. A per-building style for USC: wall material and colour, base, cornice, window type and rhythm, arcades, roof colour.
3. A generator that draws these: real-looking windows with frames, arched windows, arcades, roof overhangs, cornice bands.
4. Polish beyond Stanford: sun shadows, and windows that light up one by one at night.

## Non-goals

- Terrain or ground height (the campus is flat).
- Interiors, photo textures, Google Photorealistic 3D Tiles.
- New hand-modelled landmarks (approach C). The existing landmarks stay as they are and still replace their buildings.
- Changes to trees, roads, the minimap, collision or multiplayer.

## Anti-goals (a failure even if it works)

- Phones drop below a playable frame rate. Low quality must stay at least as fast as today.
- Buildings float or sink, or heights come out wrong where today's are right.
- Night looks worse than today.
- Walking and collision change. Footprint rings are untouched.

## Approaches considered

- **A. Stanford's recipe plus polish (chosen):** LiDAR roofs, hand-written USC styles, a new facade generator, shadows and per-window night lights. This is the most accurate for all ~600 buildings.
- **B. The same without LiDAR:** roof shapes guessed from footprint and type. Cheaper, but many roofs come out wrong. Rejected because LiDAR access turned out to be easy.
- **C. Hand-model ~20 famous buildings:** great for those 20, but the rest stay boxes. Kept as a possible later layer on top of A.

## Data: LiDAR (verified by a spike)

- **Source:** USGS 3DEP public Entwine point clouds on S3, `https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_LosAngeles_1_B23/`. This is the 2023 flight, so it includes USC Village. The data is EPT, LAZ files in EPSG:3857, read in Node with the `laz-perf` npm package (dev dependency, bake tool only).
- **What the spike showed:** a 120 m box around Doheny decoded 823k points in about 4 s, roughly 60 points per m². The dataset does **not** label buildings (class 6). Points are class 1 (unlabelled), 2 (ground), 7 and 18 (noise), and 9 (water). Roof points are therefore class-1 points inside a building footprint. The 2016 flight is the same.
- **New script `tools/fetch-lidar.mjs`:** walks the EPT hierarchy for `BBOX` down to a depth that gives about 4 to 8 points per m² (builder picks the depth; the full campus should stay under a few hundred MB). It keeps classes 1, 2 and 6 and writes a compact binary cache, `tools/cache/lidar.bin` (x, z in local metres, y, class), which is gitignored like the other caches. It respects `--force`.
- **In `tools/bake.mjs`, per building:**
  - Ground = median z of class-2 points within 3 to 15 m outside the footprint.
  - Roof points = class-1 points inside the footprint shrunk by about 0.5 m (to avoid wall edges and overhanging trees), as heights above ground.
  - `eave` = 10th to 20th percentile, `top` = 98th percentile.
  - Roof type: **flat** if `top − eave` < about 1.2 m. **Hip or gable**: fit a plane to each side of the principal axis; a good fit gives the ridge direction and pitch, and points dropping at the short ends give hip, otherwise gable. Otherwise **complex**.
  - Too few points (under about 30), or a LiDAR height that disagrees wildly with OSM height: keep today's height and a style-based roof.
  - OSM `height` stays the first choice for total height. LiDAR replaces the LA County 2014 value and the 18 m Village guess.
- Output per building, added to `buildings.json`: `roof: {shape: 'flat'|'hip'|'gable'|'complex', eave, ridgeDeg?, pitchDeg?}`. `h` stays the top height so collision and the minimap don't change.

## Data: styles

- **New hand-written file `tools/styles.src.json`**, with fields modelled on Stanford's:
  - `archetypes`: about 8 to 12 named USC styles. Examples: `romanesque1920s` (red brick, cast-stone base, cornice and trim, arched windows, red tile hip roof: Bovard-era); `romanesqueNew` (2000s brick and cast stone, e.g. Ronald Tutor Campus Center, Wallis Annenberg Hall, the Village); `modernBrick1960s` (VKC, Waite Phillips, Taper); `concreteModern` (Seeley Mudd, Hedco); `glassModern`; `parkingStructure` (open bands, no glass); `stuccoApartment`; `craftsmanHouse` (gable, wood or stucco); `commercialStrip`.
  - `buildings`: per name or OSM id → `{archetype, overrides?}`, for as many of the 197 named buildings as I can place with confidence. Overrides cover a different wall colour, window type, arcade and so on.
  - Defaults for buildings not listed: an OSM `building=` tag map (`house` → `craftsmanHouse`, `apartments|residential|dormitory` → `stuccoApartment`, `parking` → `parkingStructure`, `retail|commercial` → `commercialStrip`, `university|college|school` → a USC brick style). Then a per-id hash varies colour slightly, as today.
- **Bake** resolves each building to a full style and writes the archetype table once plus each building's key and overrides into `buildings.json`, so the file grows only a little.
- **Roof shape from LiDAR wins over the style's roof shape.** The style still gives roof colour, overhang and material.

## Rendering

- **Walls:** extruded footprint walls, split into base (plinth), body and cornice bands, each with its own colour. Window-to-wall edges are not modelled as geometry.
- **Windows** (builder's call between two methods, with a budget):
  - Preferred: a facade shader. One `MeshLambertMaterial` patched with `onBeforeCompile`, with per-vertex attributes for distance along the wall, height, and a packed window style (type, size, spacing, sill, glass and frame colour). The fragment shader draws punched, arched or grid windows with frames, and lights a hashed subset at night through a single uniform. Geometry stays about the same as today and windows stay crisp at any distance.
  - Fallback: geometry windows, if the shader fights three.js lighting. Budget: building triangles ≤ about 1M on high, and far fewer on low.
- **Arcades:** real geometry (piers and arches with a recessed back wall) only on buildings whose style asks for one, and only on the sides that `where` names (`all`, `street`, or the longest side).
- **Roofs:**
  - flat: a slab at `h`, with a parapet lip if the style has a cornice.
  - hip or gable: built from the footprint's oriented bounding box along `ridgeDeg` at `pitchDeg`, from the eave up, with an overhang. Hip roofs on non-rectangular footprints fall back to today's shrink-to-centroid roof, at the measured pitch.
  - complex: flat at the eave with the building rising to `h` (builder's call; a stepped look is fine).
- **Draw calls:** buildings stay a few merged meshes (walls+roofs, arcades, maybe windows), never one per building.
- **Shadows:** sun `DirectionalLight` casts shadows on a box about 250 m across that follows `lighting.state.focus`, with a 2048 map on high, off on low quality. Buildings and landmarks cast and receive; ground receives; trees cast. This hooks into the existing settings `quality` switch.
- **Night:** replaces the `litWindows` mesh with a per-window lit state. `createLighting` gets a way to switch it (for example `buildingsGroup.userData.setNight(bool)`) and `main.js` is updated to match.

## Testing

- **Unit tests (Vitest):**
  - roof-fit on synthetic point clouds: a flat slab, a gable with a known ridge and pitch, a hip, noise, and too few points.
  - style resolution: name match, OSM-tag default, overrides.
  - generator: walls still face out for both windings, top height = `h`, `skipIds` still works, an arcade appears only where asked.
  - existing building tests are updated to match.
- **Visual check:** in the dev server at `?time=14:00` and `?time=21:00`, at Bovard/Doheny, on Trousdale, at the Village, and in the neighbourhood houses. Plus the dev fps / draw-call counter before and after, on high and low.

## Left to the builder

EPT depth, exact percentile and threshold numbers, the shader-vs-geometry choice within the budget, the exact archetype list and colours, and how far `complex` roofs go. Each choice goes in a one-line comment where it is made.

## Risks

- **Style accuracy is my knowledge of USC.** It is good for the core campus and weaker for small or off-campus buildings, which get honest defaults instead of guesses.
- **LiDAR fetch size and time** for the full bbox are not yet measured (the spike covered 120 m).
