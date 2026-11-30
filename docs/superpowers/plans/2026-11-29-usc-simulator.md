# USC Simulator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser game where you walk a 1:1 stylised 3D USC University Park campus + USC Village, solo in v1, with multiplayer plumbing built in but switched off.

**Architecture:** A one-time Node script fetches OpenStreetMap + LA County data and bakes it into small JSON files in `public/data/`. A Vite-bundled vanilla-JS Three.js game loads those files, builds merged meshes for ground/buildings and instanced trees, adds hand-coded landmark modules, and runs a third-person player with 2D footprint collision. Pure logic (projection, geometry, collision, sun, weather mapping, net state) lives in small modules with Vitest tests; rendering is verified by running the dev server.

**Tech Stack:** Node 20+, Vite, Three.js, Vitest, plain JavaScript (ES modules). Cloudflare Pages for hosting.

**Spec:** `docs/superpowers/specs/2026-11-29-usc-simulator-design.md`

## Global Constraints

- Free services only; no paid APIs, no API keys.
- No external 3D assets or Blender; every mesh is built in code.
- On-screen attribution always visible: `© OpenStreetMap contributors` and an About line crediting LA County.
- Footer disclaimer exact copy: `Fan project. Not affiliated with or endorsed by the University of Southern California.`
- No USC logos, interlocking SC, or other trademarks anywhere (outfits, textures, UI).
- Local coordinates: metres, origin Tommy Trojan (lat 34.02058, lon −118.28543), x = east, z = south, y = up; ground plane y = 0.
- Bbox: lat 34.0160–34.0285, lon −118.2920 to −118.2775 (confirm against map in Task 3; adjust only these numbers in `src/shared/config.js`).
- Baked data in `public/data/` < 3 MB gzip total; whole first load < 5 MB gzip.
- 60 fps desktop; 30+ fps mid-range phone (iPhone 12 / Pixel 6) on "low"; draw calls < 300; device pixel ratio capped at 1.5 on touch devices, 2 elsewhere.
- Weather: Open-Meteo, refresh every 15 min, failure → `clear`.
- Time: `America/Los_Angeles`.

## Review Focus

1. **Tab backgrounded then resumed** → huge frame delta must not teleport the player through walls: clamp `dt` to 0.1 s. Test in Task 6.
2. **Player squeezed between two touching buildings / spawning inside one** → always ends outside every footprint, never stuck. Test in Task 6.
3. **Weather API slow, blocked, or offline** → game still starts immediately; weather defaults to `clear` after a 5 s timeout. Test in Task 9.
4. **Corrupt or old-format character data in localStorage** → defaults load, no crash. Test in Task 12.
5. **Finger lifts or is cancelled outside the joystick zone (incoming call, rotate phone)** → joystick resets to zero, player stops. Test in Task 7.

---

## File Structure

```
package.json, vite.config.js, index.html, .gitignore, README.md
src/shared/config.js        bbox, origin, constants (shared by tools + game)
src/shared/project.js       lon/lat ↔ local metres
src/shared/geometry.js      ring area, centroid, simplify, point-in-polygon, principal axis
tools/fetch-data.mjs        download raw OSM + LA County into tools/cache/ (gitignored)
tools/bake.mjs              CLI: cache → public/data/*.json
tools/lib/osm.js            parse Overpass JSON into features
tools/lib/heights.js        merge LA County heights into OSM buildings
tools/areas.src.json        hand-made named zones in lon/lat
public/data/                baked output (committed)
src/main.js                 boot, scene, loop, wiring
src/world/load.js           fetch baked JSON
src/world/ground.js         ground polygons → merged meshes
src/world/buildings.js      footprints → extruded merged meshes
src/world/trees.js          instanced trees/lamps
src/world/landmarks/*.js    one module per landmark + index.js registry
src/world/bounds.js         edge walls
src/player/character.js     primitive character + walk animation + look
src/player/collision.js     grid index + circle-vs-footprint resolve
src/player/controls.js      keyboard/mouse input → intent
src/player/touch.js         virtual joystick + look drag
src/player/camera.js        third-person orbit camera
src/player/player.js        movement step using intent + collision
src/sky/sun.js              sun position from date
src/sky/lighting.js         sky/sun/ambient/night lights from sun
src/sky/weather.js          Open-Meteo fetch + code mapping
src/sky/effects.js          rain particles, fog, clouds
src/ui/*.js + src/ui/ui.css title, customise, hud, minimap, area title, settings
src/net/state.js            player state shape + encode/decode
src/net/net.js              offline no-op net
src/net/remotePlayers.js    interpolated remote characters
tests/**                    Vitest, mirrors src/ and tools/
```

---

### Task 1: Project scaffold + shared projection

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `.gitignore`, `src/main.js`, `src/shared/config.js`, `src/shared/project.js`
- Test: `tests/shared/project.test.js`

**Interfaces:**
- Produces: `config.js` exports `ORIGIN = { lat: 34.02058, lon: -118.28543 }`, `BBOX = { south: 34.0160, north: 34.0285, west: -118.2920, east: -118.2775 }`, `USC_WEATHER = { lat: 34.0224, lon: -118.2851 }`.
- Produces: `project.js` exports `toLocal(lon, lat) → [x, z]` and `toLonLat(x, z) → [lon, lat]` (equirectangular, Earth radius 6378137 m, `x` east-positive, `z` south-positive).

- [ ] **Step 1:** `git init`; `npm init -y`; `npm i three`; `npm i -D vite vitest`. Scripts: `dev: vite`, `build: vite build`, `test: vitest run`, `bake: node tools/bake.mjs`, `fetch-data: node tools/fetch-data.mjs`. `"type": "module"`. `.gitignore`: `node_modules`, `dist`, `tools/cache`.
- [ ] **Step 2: Write failing tests**

```js
test('origin maps to 0,0', () => expect(toLocal(-118.28543, 34.02058)).toEqual([0, 0]));
test('north is negative z, east is positive x', () => {
  const [x, z] = toLocal(-118.28443, 34.02158);
  expect(x).toBeGreaterThan(90); expect(x).toBeLessThan(95);   // 0.001° lon ≈ 92.2 m here
  expect(z).toBeLessThan(-110); expect(z).toBeGreaterThan(-112); // 0.001° lat ≈ 111.3 m
});
test('round trip within 1 cm', () => {
  const [lon, lat] = toLonLat(...toLocal(-118.2800, 34.0270));
  expect(lon).toBeCloseTo(-118.2800, 7); expect(lat).toBeCloseTo(34.0270, 7);
});
```

- [ ] **Step 3:** Run `npx vitest run tests/shared/project.test.js` → FAIL (module missing).
- [ ] **Step 4:** Implement `config.js` and `project.js`. `index.html` has a full-screen `<canvas id="game">` and a `<div id="ui">`; `src/main.js` just renders a spinning cube for now.
- [ ] **Step 5:** Run tests → PASS. Run `npm run dev`, open the URL, see the cube.
- [ ] **Step 6:** Commit: `chore: scaffold Vite + Three.js project with shared projection`.

---

### Task 2: Shared geometry utilities

**Files:**
- Create: `src/shared/geometry.js`
- Test: `tests/shared/geometry.test.js`

**Interfaces:**
- Produces (rings are `[[x, z], ...]`, not closed — first point is not repeated):
  - `ringArea(ring) → number` (absolute, m²)
  - `ringCentroid(ring) → [x, z]`
  - `simplifyRing(ring, tolerance) → ring` (Douglas–Peucker; never returns < 3 points)
  - `pointInRing([x, z], ring) → boolean`
  - `principalAngle(ring) → radians` (angle of longest edge, in `[0, π)`)
  - `closestPointOnRing([x, z], ring) → { point: [x, z], dist: number }`

- [ ] **Step 1: Write failing tests**

```js
const sq = [[0,0],[10,0],[10,10],[0,10]];
test('area', () => expect(ringArea(sq)).toBe(100));
test('centroid', () => expect(ringCentroid(sq)).toEqual([5,5]));
test('pip inside/outside', () => { expect(pointInRing([5,5], sq)).toBe(true); expect(pointInRing([15,5], sq)).toBe(false); });
test('simplify drops collinear point', () => expect(simplifyRing([[0,0],[5,0.01],[10,0],[10,10],[0,10]], 0.1)).toHaveLength(4));
test('simplify never below 3 points', () => expect(simplifyRing([[0,0],[0.01,0],[0,0.01]], 5).length).toBeGreaterThanOrEqual(3));
test('principal angle of wide rect is 0', () => expect(principalAngle([[0,0],[20,0],[20,5],[0,5]])).toBeCloseTo(0));
test('closest point', () => expect(closestPointOnRing([5,-3], sq)).toEqual({ point: [5,0], dist: 3 }));
```

- [ ] **Step 2:** Run `npx vitest run tests/shared/geometry.test.js` → FAIL.
- [ ] **Step 3:** Implement the six functions in `geometry.js`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit: `feat: shared geometry helpers`.

---

### Task 3: Data fetch script

**Files:**
- Create: `tools/fetch-data.mjs`
- Output (gitignored): `tools/cache/osm.json`, `tools/cache/la-buildings.geojson`

**Interfaces:**
- Consumes: `BBOX` from `src/shared/config.js`.
- Produces: the two cache files above, consumed by Task 4.

- [ ] **Step 1:** Implement `fetch-data.mjs`:
  - POST to `https://overpass-api.de/api/interpreter` with `[out:json][timeout:120];(way["building"](S,W,N,E);relation["building"](S,W,N,E);way["highway"](S,W,N,E);way["leisure"~"park|pitch|garden"](S,W,N,E);way["landuse"="grass"](S,W,N,E);way["area:highway"](S,W,N,E);way["place"="square"](S,W,N,E);way["amenity"="fountain"](S,W,N,E);node["natural"="tree"](S,W,N,E);node["amenity"="fountain"](S,W,N,E);node["highway"="street_lamp"](S,W,N,E);node["amenity"="bench"](S,W,N,E););out geom;` → `tools/cache/osm.json`.
  - LA County: find the "Countywide Building Outlines" feature service on the LA County GIS open-data hub (egis-lacounty.hub.arcgis.com); query with `geometry=W,S,E,N&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&outFields=*&f=geojson`, paging with `resultOffset` until no more features → `tools/cache/la-buildings.geojson`. Record the exact service URL in a comment at the top of the file.
  - Skip a download if its cache file exists, unless `--force`.
  - Send a generic `User-Agent: usc-simulator-data-bake` (no personal info).
- [ ] **Step 2:** Run `npm run fetch-data`. Expected: both files exist; `osm.json` has > 300 elements; LA geojson has > 200 features with a height attribute (note its field name and unit — feet expected — in the file comment).
- [ ] **Step 3:** Open the bbox corners in openstreetmap.org and confirm Jefferson/Figueroa/Exposition/Vermont and the whole Village are inside. If not, adjust `BBOX` in `config.js` only and re-run with `--force`.
- [ ] **Step 4:** Commit: `feat: data fetch script for OSM and LA County`.

---

### Task 4: Bake script

**Files:**
- Create: `tools/lib/osm.js`, `tools/lib/heights.js`, `tools/bake.mjs`, `tools/areas.src.json`
- Test: `tests/tools/osm.test.js`, `tests/tools/heights.test.js`, fixtures in `tests/tools/fixtures/`
- Output (committed): `public/data/buildings.json`, `public/data/ground.json`, `public/data/trees.json`, `public/data/areas.json`

**Interfaces:**
- Consumes: Task 1 `toLocal`; Task 2 `ringArea`, `simplifyRing`, `ringCentroid`, `pointInRing`.
- Produces (all coordinates rounded to 0.1 m):
  - `buildings.json`: `{ v: 1, buildings: [{ id: string, name: string|null, h: number /*m*/, ring: [[x,z],...] }] }`
  - `ground.json`: `{ v: 1, roads: [{ w: number, pts: [[x,z],...] }], paths: [{ w, pts }], grass: [ring], plazas: [ring], water: [ring] }`
  - `trees.json`: `{ v: 1, trees: [[x,z],...], lamps: [[x,z],...], benches: [[x,z,angle],...] }` (bench angle from OSM `direction` if present, else 0)
  - `areas.json`: `{ v: 1, areas: [{ name: string, sub: string, ring: [[x,z],...] }] }`
  - `osm.js`: `parseOsm(json) → { buildings, roads, paths, grass, plazas, water, trees, lamps, benches }` (buildings as `{ id, name, levels, height, ring }`, `ring` already local metres).
  - `heights.js`: `assignHeights(buildings, laFeatures) → buildings` with `h` set.

- [ ] **Step 1: Write failing tests** with small hand-written fixtures:

```js
test('building way becomes local ring without closing point', ...)      // fixture: 5-node closed way → ring length 4
test('multipolygon building uses outer ring only', ...)                 // shortcut: inner courtyards ignored
test('footway goes to paths with w=3, residential road to roads with w=10', ...)
test('tree nodes become [x,z] pairs', ...)
test('building with OSM height=20 keeps h=20', ...)
test('building with building:levels=4 and no LA match gets h=14', ...)  // 3.5 m per level
test('building with no height info and no LA match gets h=8', ...)
test('LA height (feet) used when LA centroid falls inside OSM footprint and OSM has no height', ...) // 60 ft → 18.3
test('slivers under 4 m² are dropped', ...)
```

- [ ] **Step 2:** Run `npx vitest run tests/tools` → FAIL.
- [ ] **Step 3:** Implement `parseOsm` (highway widths: `footway|path|pedestrian|cycleway|steps` → path 3 m; `service` → road 5 m; `residential|unclassified|tertiary` → 10 m; `secondary|primary|trunk` → 16 m) and `assignHeights` (priority: OSM `height` → LA height in feet × 0.3048 → `levels` × 3.5 → 8). Simplify rings with tolerance 0.3 m.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Write `tools/areas.src.json` by hand: lon/lat rings for at least Trousdale Parkway, McCarthy Quad, Alumni Park, Hahn Plaza, USC Village, Exposition Park edge, Jefferson Blvd. Each `{ name, sub, ring: [[lon,lat],...] }` (`sub` e.g. "Central Campus", "North Campus").
- [ ] **Step 6:** Implement `bake.mjs` to read the cache, run `parseOsm` + `assignHeights`, project areas, and write the four files.
- [ ] **Step 7:** Create `tools/gzsize.mjs <dir>`: prints each file's gzip size and the total in bytes (recursive, `node:zlib` + `node:fs`). Run `npm run bake`, then `node tools/gzsize.mjs public/data`. Expected: four files; total < 3,000,000.
- [ ] **Step 8:** Commit (including `public/data/`): `feat: bake OSM + LA County data into game JSON`.

---

### Task 5: World rendering (ground, buildings, trees)

**Files:**
- Create: `src/world/load.js`, `src/world/ground.js`, `src/world/buildings.js`, `src/world/trees.js`
- Modify: `src/main.js`
- Test: `tests/world/buildings.test.js`

**Interfaces:**
- Consumes: Task 4 JSON schemas.
- Produces:
  - `loadWorld() → Promise<{ buildings, ground, trees, areas }>` (fetches `/data/*.json`).
  - `buildBuildingsMesh(buildings, { skipIds: Set<string> }) → THREE.Group` (merged meshes, one per material).
  - `extrudeFootprint(ring, h) → THREE.BufferGeometry` (walls + flat top, y from 0 to `h`).
  - `buildGround(ground) → THREE.Group`; `buildTrees(trees) → THREE.Group` (InstancedMesh for trunks, canopies, lamps, benches).
  - `main.js` exposes `scene`, `renderer`, `camera` and a `onFrame(fn)` registration used by later tasks.

- [ ] **Step 1: Write failing tests**

```js
test('extruded 10x10 footprint spans y 0..h and x/z of ring', () => {
  const g = extrudeFootprint([[0,0],[10,0],[10,10],[0,10]], 12); g.computeBoundingBox();
  expect(g.boundingBox.min.toArray()).toEqual([0,0,0]); expect(g.boundingBox.max.toArray()).toEqual([10,12,10]);
});
test('skipIds removes those buildings', () => { /* 2 buildings, skip 1 → merged geometry vertex count equals one building's */ });
```

- [ ] **Step 2:** Run `npx vitest run tests/world` → FAIL.
- [ ] **Step 3:** Implement. Palette (builder may tune): brick `#a5543d`, sandstone `#d8c3a0`, terracotta roof `#b5603b`, path `#cdbfa8`, road `#4a4a4f`, grass `#6f9a4f`, plaza `#d9cbb2`, water `#5aa0c8`. Buildings with `h ≤ 12` get a terracotta hip-ish roof cap (a scaled, raised copy of the footprint top), taller ones a flat parapet. Choose brick vs sandstone deterministically from `id` hash (≈70/30). Ground layers offset y by 0.01–0.04 to avoid z-fighting. Use `BufferGeometryUtils.mergeGeometries` from `three/addons`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** In `main.js`, load the world, add all three groups, add a temporary orbit view (`OrbitControls`) and hemisphere + directional light. Run `npm run dev`; expect campus visible with Trousdale and the Village recognisable from above. Log `renderer.info.render.calls` — must be < 300.
- [ ] **Step 6:** Commit: `feat: render ground, buildings and trees from baked data`.

---

### Task 6: Player, collision, keyboard controls, camera

**Files:**
- Create: `src/player/character.js`, `src/player/collision.js`, `src/player/controls.js`, `src/player/camera.js`, `src/player/player.js`
- Modify: `src/main.js` (remove OrbitControls; spawn player at Tommy Trojan `[0, 6]`)
- Test: `tests/player/collision.test.js`, `tests/player/player.test.js`

**Interfaces:**
- Consumes: Task 2 `pointInRing`, `closestPointOnRing`; Task 5 `buildings` data and `onFrame`.
- Produces:
  - `createCollider(rings, cellSize = 20) → { resolve([x, z], radius) → [x, z] }` — grid-indexed; pushes a circle out of every footprint it overlaps or sits inside; iterates up to 4 passes.
  - `intent` shape: `{ moveX: -1..1, moveZ: -1..1, run: boolean, toggleRide: boolean }` (screen-relative; camera yaw applied in `player.js`).
  - `createKeyboardControls(target) → { intent, dispose() }` (WASD/arrows, Shift run, E toggleRide edge-triggered).
  - `createPlayer({ colliders, character, spawn = [0, 0] }) → { pos: [x, z], heading, anim: 'idle'|'walk'|'run'|'ride', step(dt, intent, cameraYaw) }`. `colliders` is an array of `{ resolve }` applied in order each step. Walk 1.6 m/s, run 4.0 m/s, radius 0.35 m. `dt` clamped to 0.1.
  - `createCharacter(look) → { object3d, setAnim(anim, t), setLook(look) }` where `look = { skin, hair, top, bottom, outfit }` (hex strings + preset id).
  - `createFollowCamera(camera, dom) → { update(target, dt), yaw }` — mouse drag orbits, wheel zooms (2–12 m), camera never goes below y = 0.5.

- [ ] **Step 1: Write failing tests**

```js
const a = [[0,0],[10,0],[10,10],[0,10]], b = [[10,0],[20,0],[20,10],[10,10]];
test('outside stays put', () => expect(createCollider([a]).resolve([-5,5], 0.35)).toEqual([-5,5]));
test('overlap pushed to radius distance', () => { const [x] = createCollider([a]).resolve([-0.1,5], 0.35); expect(x).toBeCloseTo(-0.35); });
test('inside a footprint is pushed out', () => { const p = createCollider([a]).resolve([5,1], 0.35); expect(pointInRing(p, a)).toBe(false); });
test('seam between touching buildings ends outside both', () => {        // Review Focus #2
  const p = createCollider([a,b]).resolve([10,0.2], 0.35);
  expect(pointInRing(p,a) || pointInRing(p,b)).toBe(false);
});
test('huge dt is clamped', () => {                                       // Review Focus #1
  const pl = createPlayer({ colliders: [createCollider([])], character: null });
  pl.step(5, { moveX:0, moveZ:-1, run:true, toggleRide:false }, 0);
  expect(Math.hypot(...pl.pos)).toBeLessThanOrEqual(0.4 + 1e-9);         // 4.0 m/s × 0.1 s
});
```

- [ ] **Step 2:** Run `npx vitest run tests/player` → FAIL.
- [ ] **Step 3:** Implement the five modules. Character: capsule-ish body from cylinder + spheres, arms/legs as boxes swinging with `sin(t)`; `character` may be `null` in tests.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** `npm run dev`: walk from Tommy Trojan down Trousdale to the Village; can't walk through buildings; camera orbits with drag. Commit: `feat: third-person player with footprint collision`.

---

### Task 7: Touch controls

**Files:**
- Create: `src/player/touch.js`
- Modify: `src/main.js` (enable when `matchMedia('(pointer: coarse)').matches`)
- Test: `tests/player/touch.test.js`

**Interfaces:**
- Consumes: Task 6 `intent` shape and camera `yaw`.
- Produces: `joystickVector(start: [x,y], current: [x,y], radiusPx = 60) → { x, y, run }` (clamped to unit length; `run` when magnitude > 0.9); `createTouchControls(dom, intent, followCamera) → { dispose() }` — left half = joystick, right half = look drag; a "ride" button bottom-right sets `toggleRide`.

- [ ] **Step 1: Write failing tests**

```js
test('centre is zero', () => expect(joystickVector([100,100],[100,100])).toEqual({ x:0, y:0, run:false }));
test('clamped to unit and run at full tilt', () => { const v = joystickVector([0,0],[300,0]); expect(v.x).toBeCloseTo(1); expect(v.run).toBe(true); });
test('pointercancel resets intent', () => {                              // Review Focus #5
  // jsdom: dispatch pointerdown (pointerType 'touch') + pointermove on left half, then pointercancel; expect intent.moveX === 0 && intent.moveZ === 0
});
```

(Set `// @vitest-environment jsdom` in this file; `npm i -D jsdom`.)
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement with Pointer Events (not Touch Events); track by `pointerId`; reset on `pointerup`, `pointercancel` and `lostpointercapture` for the joystick pointer; `touch-action: none` on the canvas. **Step 4:** Run → PASS.
- [ ] **Step 5:** `npm run dev -- --host`, open on a phone on the same Wi-Fi: walk, look, rotate the phone mid-walk (player stops cleanly, canvas resizes). Commit: `feat: touch joystick and look controls`.

---

### Task 8: Sun, lighting, time of day

**Files:**
- Create: `src/sky/sun.js`, `src/sky/lighting.js`
- Modify: `src/main.js`
- Test: `tests/sky/sun.test.js`

**Interfaces:**
- Produces: `sunPosition(date: Date, lat, lon) → { elevation, azimuth }` (radians; azimuth from north, clockwise). `laTime(date) → { hours, minutes }` via `Intl.DateTimeFormat` with `America/Los_Angeles`. `createLighting(scene) → { update(date) }` sets sky gradient, sun direction/colour/intensity, hemisphere light, and toggles night lights (lamp glow + emissive windows on buildings) when elevation < −0.05 rad.
- Dev toggle (only when `import.meta.env.DEV`): URL `?time=22:30` overrides the clock.

- [ ] **Step 1: Write failing tests**

```js
const deg = r => r * 180 / Math.PI;
test('summer solstice near solar noon is ~79°', () =>
  expect(deg(sunPosition(new Date('2026-06-21T19:53:00Z'), 34.0206, -118.2854).elevation)).toBeCloseTo(79.4, 0));
test('local midnight is well below horizon', () =>
  expect(deg(sunPosition(new Date('2026-06-21T07:00:00Z'), 34.0206, -118.2854).elevation)).toBeLessThan(-20));
test('morning sun is in the east', () => {
  const az = deg(sunPosition(new Date('2026-03-20T15:00:00Z'), 34.0206, -118.2854).azimuth);
  expect(az).toBeGreaterThan(80); expect(az).toBeLessThan(120);
});
test('laTime converts UTC to LA', () => expect(laTime(new Date('2026-11-29T20:15:00Z'))).toEqual({ hours: 12, minutes: 15 }));
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `sunPosition` with the NOAA simplified formula (declination + equation of time + hour angle); no dependency. **Step 4:** Run → PASS.
- [ ] **Step 5:** `npm run dev` with `?time=12:00`, `?time=18:30`, `?time=23:00`: day, golden hour, night with lit lamps/windows. Commit: `feat: live LA time of day lighting`.

---

### Task 9: Weather + HUD

**Files:**
- Create: `src/sky/weather.js`, `src/sky/effects.js`, `src/ui/hud.js`, `src/ui/ui.css`
- Modify: `src/main.js`
- Test: `tests/sky/weather.test.js`

**Interfaces:**
- Consumes: `USC_WEATHER` coords.
- Produces: `codeToCondition(wmoCode) → 'clear'|'cloudy'|'fog'|'rain'`; `fetchWeather({ fetchImpl = fetch, timeoutMs = 5000 }) → Promise<{ condition, tempF: number|null }>` (never rejects; `tempF` rounded to an integer; failure → `{ condition: 'clear', tempF: null }`); `createWeatherEffects(scene, camera) → { set(condition), update(dt) }`; `createHud(root) → { setTime({hours, minutes}), setWeather({condition, tempF}) }` rendering e.g. `6:38 PM` and `RAIN · 62°F` (omit temp when null).
- URL: `https://api.open-meteo.com/v1/forecast?latitude=34.0224&longitude=-118.2851&current=weather_code,temperature_2m,cloud_cover&temperature_unit=fahrenheit`. Refresh every 15 min. Dev toggle `?weather=rain|fog|cloudy|clear`.

- [ ] **Step 1: Write failing tests**

```js
test.each([[0,'clear'],[1,'clear'],[2,'cloudy'],[3,'cloudy'],[45,'fog'],[48,'fog'],[61,'rain'],[81,'rain'],[95,'rain'],[71,'cloudy']])
  ('code %i → %s', (c, want) => expect(codeToCondition(c)).toBe(want));
test('network error → clear', async () =>                                // Review Focus #3
  expect(await fetchWeather({ fetchImpl: () => Promise.reject(new Error('x')) })).toEqual({ condition: 'clear', tempF: null }));
test('hang → clear after timeout', async () =>
  expect(await fetchWeather({ fetchImpl: () => new Promise(() => {}), timeoutMs: 20 })).toEqual({ condition: 'clear', tempF: null }));
test('parses current block', async () => {
  const res = { ok: true, json: async () => ({ current: { weather_code: 61, temperature_2m: 61.6 } }) };
  expect(await fetchWeather({ fetchImpl: async () => res })).toEqual({ condition: 'rain', tempF: 62 });
});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. Rain = one `THREE.Points` or instanced line streaks following the camera (≤ 3k on high, 1k on low); fog = `scene.fog` density by condition; cloudy = dimmer sun + greyer sky. Start the game without awaiting weather. **Step 4:** Run → PASS.
- [ ] **Step 5:** `npm run dev` with each `?weather=` value; confirm HUD text and visuals. Commit: `feat: live weather and HUD`.

---

### Task 10: Landmark framework + first five landmarks

**Files:**
- Create: `src/world/landmarks/index.js`, `tommyTrojan.js`, `doheny.js`, `bovard.js`, `mudd.js`, `leavey.js`
- Modify: `src/main.js` (pass landmark `replaces` ids to `buildBuildingsMesh` `skipIds`)
- Test: `tests/world/landmarks.test.js`

**Interfaces:**
- Consumes: Task 2 `ringCentroid`, `principalAngle`; Task 5 `buildings` data and `buildBuildingsMesh({ skipIds })`; Task 6 `createCollider` (landmark footprints still collide — keep the replaced buildings' rings in the collider).
- Produces: each landmark module default-exports `{ id: string, match: RegExp /* against building name */ | null, at: [lon, lat] | null, build(ctx) → THREE.Group }` where `ctx = { ring, centroid, angle, height }` from the matched building (or derived from `at` when `match` is null). `placeLandmarks(buildings, landmarks) → { group: THREE.Group, replacedIds: Set<string> }` — finds the matched building, positions the group at its centroid rotated by `angle`, and scales the model's footprint to the building's bounding size.
- Matches (verify names in `buildings.json`; adjust regex if OSM spelling differs): Doheny `/Doheny Memorial Library/i`, Bovard `/Bovard/i`, Mudd `/Mudd Hall/i`, Leavey `/Leavey Library/i`; Tommy Trojan `match: null, at: [-118.28543, 34.02058]`.

- [ ] **Step 1: Write failing tests**

```js
test('matched building is replaced and group sits at its centroid', () => {
  const b = [{ id:'w1', name:'Doheny Memorial Library', h: 20, ring: [[0,0],[40,0],[40,20],[0,20]] }];
  const { group, replacedIds } = placeLandmarks(b, [fakeLandmark(/Doheny/)]);
  expect([...replacedIds]).toEqual(['w1']); expect(group.children[0].position.x).toBeCloseTo(20); expect(group.children[0].position.z).toBeCloseTo(10);
});
test('missing match is skipped with a console warning, not a crash', ...);
test('point landmark is placed at its local coords', ...);   // Tommy Trojan at [0,0]
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `placeLandmarks`, then the five models from primitives, using reference photos for proportions:
  - **Tommy Trojan:** stepped granite base, cylinder pedestal, a figure (torso, helmet with crest, raised sword, shield) in bronze `#7a5a2e`.
  - **Doheny:** brick/stone Italian-Romanesque block, arched entry with three tall arches, octagonal tile-roofed tower, red tile roof, window rows.
  - **Bovard:** brick hall with tall central clock tower, pointed top, arched windows.
  - **Mudd Hall:** cloister arcade + tall slender tower with pyramid roof.
  - **Leavey:** long low modern brick block with a glass entry band.
  Keep each model ≤ ~5 draw calls by merging by material.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** `npm run dev`: walk to each; each is recognisable at walking distance; no generic box overlaps it. Commit: `feat: landmark framework with first five landmarks`.

---

### Task 11: Remaining landmarks + world edge

**Files:**
- Create: `src/world/landmarks/villageClockTower.js`, `fountain.js`, `coliseum.js`, `src/world/bounds.js`
- Modify: `src/world/landmarks/index.js`, `src/main.js`
- Test: `tests/world/bounds.test.js`

**Interfaces:**
- Consumes: Task 10 landmark module shape; Task 6 `createCollider`.
- Produces: `boundsRing() → [[x,z],...]` (the BBOX projected, inset 5 m); `createBoundsCollider(ring) → { resolve([x,z], r) → [x,z] }` keeping the player inside.
- Village clock tower + plaza: match the Village building named like `/Village/i` nearest the plaza or use `at` from OSM; fountain area on Trousdale near Doheny (`amenity=fountain` from `ground.water` / OSM); Coliseum: `at: [-118.2879, 34.0141]`, low-detail peristyle (arch row + torch) outside the walkable bounds.

- [ ] **Step 1: Write failing tests**

```js
test('point inside bounds unchanged', ...);
test('point outside bounds is pulled back inside', () => { const r = boundsRing(); const p = createBoundsCollider(r).resolve([99999, 0], 0.35); expect(pointInRing(p, r)).toBe(true); });
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement the three landmarks and bounds; run bounds resolve after building collision in `player.step`. **Step 4:** Run → PASS.
- [ ] **Step 5:** `npm run dev`: walk to each edge (can't leave), see the Coliseum from Exposition. Commit: `feat: Village, fountain, Coliseum backdrop and world edge`.

---

### Task 12: UI — title, customisation, minimap, area title, settings, attribution

**Files:**
- Create: `src/ui/title.js`, `src/ui/customise.js`, `src/ui/minimap.js`, `src/ui/areaTitle.js`, `src/ui/settings.js`, `src/ui/footer.js`
- Modify: `src/ui/ui.css`, `src/main.js`
- Test: `tests/ui/customise.test.js`, `tests/ui/areas.test.js`

**Interfaces:**
- Consumes: Task 6 `look` shape and `character.setLook`; Task 4 `areas.json`; Task 5 buildings.
- Produces:
  - `loadLook(storage = localStorage) → look`; `saveLook(look, storage)`. Key `usc-sim.look.v1`. `DEFAULT_LOOK = { skin: '#c68a5e', hair: '#2b1d14', top: '#990000', bottom: '#2f3440', outfit: 'hoodie' }`; presets `'hoodie' | 'tee' | 'jacket' | 'dress'`. Invalid/missing fields fall back per-field to defaults.
  - `areaAt([x,z], areas) → { name, sub } | null`.
  - `createMinimap(root, buildings, areas) → { update(pos, heading) }` — 160 px circular canvas, footprints pre-rendered once to an offscreen canvas, player arrow centred, north-up.
  - `createSettings(root) → { quality: 'low'|'high', onChange(cb) }` stored at `usc-sim.settings.v1`; default `low` on coarse pointer, `high` otherwise. Low = DPR cap (per Global Constraints), shadows off, fewer rain particles.
  - Title screen: "USC SIMULATOR", **Play**, **Customise character**, over a slow camera orbit around Tommy Trojan; Play starts the player.
  - Footer: `© OpenStreetMap contributors · Building data: LA County` and the exact disclaimer from Global Constraints, always visible, small.

- [ ] **Step 1: Write failing tests**

```js
const mem = (v) => ({ getItem: () => v, setItem() {} });
test('missing → defaults', () => expect(loadLook(mem(null))).toEqual(DEFAULT_LOOK));
test('corrupt JSON → defaults', () => expect(loadLook(mem('{not json'))).toEqual(DEFAULT_LOOK));   // Review Focus #4
test('bad field falls back, good field kept', () =>
  expect(loadLook(mem(JSON.stringify({ top: '#00ff00', skin: 42, outfit: 'cape' })))).toEqual({ ...DEFAULT_LOOK, top: '#00ff00' }));
test('areaAt finds containing area', ...); test('areaAt returns null outside all', ...);
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. Area title fades in for 2.5 s when `areaAt` changes. **Step 4:** Run → PASS.
- [ ] **Step 5:** `npm run dev`: title → customise (changes show live on a preview character and persist across reload) → play; minimap tracks; walking onto Trousdale shows its title; footer visible on desktop and phone. Commit: `feat: title, customisation, minimap, settings and attribution`.

---

### Task 13: Multiplayer seam (switched off)

**Files:**
- Create: `src/net/state.js`, `src/net/net.js`, `src/net/remotePlayers.js`
- Modify: `src/main.js`
- Test: `tests/net/state.test.js`, `tests/net/remotePlayers.test.js`

**Interfaces:**
- Consumes: Task 6 player `{ pos, heading, anim }`; Task 12 `look`; Task 6 `createCharacter`.
- Produces:
  - `makeState(id, player, look) → { id, x, z, heading, anim, look }` (x/z rounded to 0.01, heading to 0.001).
  - `encodeState(s) → string`, `decodeState(str) → state | null` (null on malformed or missing fields).
  - `createOfflineNet() → { connect() → Promise<void>, sendState(state) → void, onPlayers(cb: (states[]) → void) → void, close() }` — all no-ops; `onPlayers` never fires.
  - `createSendTicker(hz = 10) → { shouldSend(dt) → boolean }`.
  - `createRemotePlayers(scene, createCharacter) → { apply(states[], now), update(now) }` — interpolates each remote 100 ms behind latest; removes players absent for 5 s.
  - Player id: random UUID (`crypto.randomUUID()`) stored at `usc-sim.id.v1`.
  - `main.js`: every frame, if `ticker.shouldSend(dt)`, `net.sendState(makeState(...))`; `net.onPlayers(states => remotes.apply(states, now))`.

- [ ] **Step 1: Write failing tests**

```js
test('encode/decode round trip', ...);
test('decode rejects garbage', () => { expect(decodeState('nope')).toBeNull(); expect(decodeState('{"id":1}')).toBeNull(); });
test('ticker sends 10 times per second', () => { const t = createSendTicker(10); let n = 0; for (let i = 0; i < 60; i++) if (t.shouldSend(1/60)) n++; expect(n).toBe(10); });
test('remote interpolates halfway', ...);         // two states 100 ms apart, update at midpoint+100 ms → position halfway
test('remote removed after 5 s silence', ...);
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit: `feat: multiplayer-ready net seam (offline)`.

---

### Task 14: Bike / scooter (nice-to-have)

**Files:**
- Modify: `src/player/player.js`, `src/player/character.js`
- Test: `tests/player/player.test.js`

**Interfaces:**
- Consumes: `intent.toggleRide`.
- Produces: `player.anim === 'ride'` while riding; ride speed 7 m/s; collision radius 0.6 m while riding; a primitive bike mesh shown under the character.

- [ ] **Step 1: Write failing tests:** `toggleRide` once → `anim === 'ride'` and a 0.1 s forward step moves 0.7 m; toggle again → walking.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** `npm run dev`, press E / tap ride, bike down Trousdale. Commit: `feat: bike riding`.

---

### Task 15: Performance pass, deploy setup, playtest

**Files:**
- Create: `README.md`, `docs/playtest.md`
- Modify: whatever the measurements implicate

- [ ] **Step 1:** `npm test` → all PASS.
- [ ] **Step 2:** `npm run build`, then `node tools/gzsize.mjs dist`; total must be < 5,000,000 bytes. If over, shrink the largest asset first.
- [ ] **Step 3:** In dev, log `renderer.info.render.calls` while standing on Trousdale facing the Village on `high`: must be < 300. On a real phone (`npm run dev -- --host`) on `low`: 30+ fps (show an fps counter in dev only).
- [ ] **Step 4:** Write `README.md`: what it is, `npm i`, `npm run fetch-data`, `npm run bake`, `npm run dev`, `npm test`; deploy: push to GitHub, Cloudflare Pages → Connect to Git, build command `npm run build`, output `dist`; fallback `npx wrangler pages deploy dist`. Credits + disclaimer.
- [ ] **Step 5:** Write `docs/playtest.md` checklist: loads in ~10 s on phone LTE; Tommy Trojan → Trousdale → Village; each landmark recognisable; `?time=23:00` night looks right; `?weather=rain` looks right; rotate phone mid-walk; background the tab 30 s and return; edges hold; footer visible. Run through it on desktop and phone; record results in the file.
- [ ] **Step 6:** Commit: `chore: performance pass, README and playtest checklist`.
- [ ] **Step 7 (owner):** Create the GitHub repo + free Cloudflare account and connect Pages (the agent cannot sign in for the owner).
