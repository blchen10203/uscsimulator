# USC Simulator — Design

Date: 2026-11-29
Status: draft, awaiting approval

## Intent

A browser game where you walk a 1:1, stylised 3D copy of USC's University Park campus and USC Village. Built for fun and to share with USC students: the link gets dropped in group chats, opened mostly on phones, and has to make people say "that's Trousdale" within seconds.

Inspiration: stanfordsimulator.com (walkable stylised Stanford, Three.js, OSM data, live weather, multiplayer). We build our own; nothing is copied from it.

## Goals (v1)

- The whole University Park campus plus USC Village, walkable at real scale.
- Instantly recognisable: generated buildings everywhere, plus 6–10 hand-built landmarks.
- Runs well on a mid-range phone and loads fast on LTE.
- Live LA time of day (sun, sky, lights at night) and live LA weather.
- Simple character customisation.
- Code structured so multiplayer can be switched on later without a rewrite.
- Costs nothing to run.

## Non-goals (v1)

- Multiplayer servers, chat, tag, notes, accounts (v2; see "Multiplayer later").
- Building interiors, quests, NPCs, sound design beyond nothing/minimal.
- Exploring the Coliseum / Exposition Park (visible as backdrop only).
- Terrain: USC is effectively flat; the ground is a plane at y = 0.

## Anti-goals (failure even if it "works")

- It doesn't look like USC.
- It's slow or janky on phones, or takes ages to load.
- It uses USC logos, the interlocking SC, or other trademarks.
- It costs money to keep online.
- It's one giant file nobody can extend into multiplayer.

## Constraints

- Free services only. A custom domain (~$10/yr) is optional and the owner's call.
- No Blender or external 3D assets: landmarks are built in code from primitives.
- Map data licences: OpenStreetMap (ODbL) requires on-screen "© OpenStreetMap contributors"; LA County data per its open-data terms (credit it in an About line).
- Footer disclaimer: "Fan project. Not affiliated with or endorsed by the University of Southern California."

## Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| **A. Vanilla Three.js + Vite, offline data-bake script** | Smallest, fastest on phones, full control of look; we write our own player/camera/controls (a few hundred lines). | **Chosen** by the owner. |
| B. React Three Fiber | Nice if you know React; adds a layer and overhead for a game with almost no web UI. | Rejected. |
| C. Godot (or similar) exported to web | Free editor and physics, but big download and an editor/asset workflow the owner wants to avoid. | Rejected. |
| Google Photorealistic 3D Tiles | Instantly realistic, but needs billing, looks melted at street level, heavy on phones, ToS forbids this use. | Dropped. |

## Decided by the owner

- Approach A.
- v1 is solo; multiplayer comes later, built in but switched off ("option C").
- Scope: all of University Park campus **and** USC Village.
- Landmarks built in code, no Blender.

## Design (builder's proposals, accepted in conversation unless noted)

### Area

Bounded by Jefferson Blvd (north, plus the Village north of it), Figueroa St (east), Exposition Blvd (south), Vermont Ave (west). Approximate bbox: lat 34.0160–34.0285, lon −118.2920 to −118.2775 — builder confirms against the map. Coliseum and Exposition Park render as low-detail backdrop just outside the walkable edge. Invisible walls at the edge.

### Coordinates

Local metres, origin at Tommy Trojan (≈ 34.02058, −118.28543), x = east, z = south, y = up. Equirectangular projection is accurate enough at this size.

### Data pipeline (`tools/`, Node, run once, output committed)

1. Fetch from OpenStreetMap via Overpass: buildings (footprints, `name`, `height`/`building:levels`), footways/roads, grass/parks, trees, water/fountains.
2. Fetch LA County building outlines (with height) for the same bbox; use their heights where OSM has none.
3. Project to local metres, simplify polygons, drop slivers.
4. Write compact files to `public/data/` (e.g. `buildings.json`, `ground.json`, `trees.json`), gzip-friendly. Target total < 3 MB compressed.
5. A small hand-edited `areas.json`: named zones (Trousdale, McCarthy Quad, Village, etc.) for the minimap and on-screen area title.

Re-running the script must be repeatable; raw downloads cached in `tools/cache/` (gitignored).

### World rendering

- **Ground:** flat plane, with walkways, roads, grass and plazas drawn as coloured polygons (one merged mesh per kind).
- **Generated buildings:** footprints extruded to height; USC-ish palette (warm brick reds, sandstone, terracotta roofs on low buildings, flat parapet roofs on tall ones). Merged by material/area chunk to keep draw calls low. Buildings that have a hand-built landmark are skipped.
- **Trees, lamps, benches:** instanced meshes.
- **Landmarks** (each its own module in `src/landmarks/`, built from boxes/cylinders/arches/roof shapes, positioned by real coordinates): Tommy Trojan, Doheny Library, Bovard Auditorium, Mudd Hall (tower), Leavey Library, Village clock tower and plaza, the Trousdale/Von KleinSmid fountain area, Coliseum peristyle (backdrop). Order of importance as listed; ship with at least the first five.
- **Style:** low-poly, soft flat shading, gentle fog. Consistency beats detail.

### Player

- Third-person character built from primitives, with simple walk/run animation (limb swing).
- Desktop: WASD/arrows, Shift to run, mouse drag to orbit camera, scroll to zoom.
- Phone: left-thumb virtual joystick, right-side drag to look.
- Collision: 2D against building footprints (flat world, so no physics engine).
- Bike/scooter (E to toggle, faster): nice-to-have, built last.

### Live time and weather

- Time from `America/Los_Angeles`; sun direction/colour, sky gradient, ambient light, and window/street lights at night follow it.
- Weather from Open-Meteo (no key) at USC coords, refreshed every 15 min: clear / cloudy / fog / rain (particles). On failure, default to clear.
- HUD: time, condition, temperature (°F).

### UI

- Title screen: name, Play, Customise character, over a slow camera fly-by of campus.
- Customisation: skin, hair, top and bottom colours, a few outfit presets (no logos). Saved in `localStorage`.
- In-game: minimap (top-down footprints + player arrow), area name when entering a zone, settings (graphics quality low/high), attribution + disclaimer.

### Multiplayer-ready (switched off)

- A `net` module with one interface and an offline no-op implementation: `connect()`, `sendState(state)`, `onPlayers(cb)`.
- Player state is a small plain object: `{ id, x, z, heading, anim, look }`, sent at a fixed ~10 Hz by the game loop even in v1 (to the no-op).
- A remote-player renderer that draws other characters from that state with interpolation — present but fed nothing.
- v2 plan (not built now): Cloudflare Worker + Durable Object room over WebSocket, name tags, "N on campus" counter, name moderation.

### Performance budget

- First load < 5 MB compressed total; playable within ~10 s on LTE.
- 60 fps desktop; 30+ fps on a mid-range phone (e.g. iPhone 12 / Pixel 6) at "low".
- Draw calls under ~300; cap device pixel ratio on phones.

### Hosting

- Static site on Cloudflare Pages (free), `*.pages.dev` address. Owner creates the free Cloudflare account.
- Deploys: the project is a git repo pushed to GitHub and connected to Pages, so every push deploys. Fallback: `wrangler pages deploy dist` from the owner's machine. (Builder's call.)
- Optional: Cloudflare Web Analytics (free, no cookies).

### Testing

- Unit tests for the data pipeline (projection, polygon cleanup, output shape) and the `net` state serialisation.
- Manual playtest checklist on a real phone and desktop: loads, walk Trousdale → Village, landmarks recognisable, night and rain look right, frame rate acceptable.

## Builder's calls (owner can override)

- Working title "USC Simulator", with the not-affiliated disclaimer.
- Exact bbox, landmark list order, colour palette.
- Flat ground, 2D collision, no physics engine.
- Whether to use a tiny dependency (e.g. for sun position) or write the formula.
- Deploy via GitHub-connected Cloudflare Pages, with `wrangler` as fallback.
- A dev-only toggle to force night / rain for playtesting.

## Left to the builder

File layout beyond what's named here, chunking strategy, shader/material details, camera feel tuning, animation details, how polygons are simplified.
