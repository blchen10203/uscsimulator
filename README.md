# USC Simulator

A walkable, 1:1, stylised 3D USC University Park campus and USC Village in the browser. Walk Trousdale, ride a bike down to the Village, see Tommy Trojan, Doheny, Bovard, Mudd Hall and Leavey, in real LA time and real LA weather.

Fan project. Not affiliated with or endorsed by the University of Southern California.

## Run it

```
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run build      # production build in dist/
npm run preview    # serve dist/ at http://localhost:4173
```

Dev-only URL switches (ignored in production builds): `?time=22:30` (LA time), `?weather=rain|fog|cloudy|clear`. Dev builds also show an fps / draw-call counter.

## Map data

The baked files in `public/data/` are committed, so you only need this to refresh them:

```
npm run fetch-data   # downloads OpenStreetMap + LA County outlines into tools/cache/ (add --force to re-download)
npm run fetch-lidar  # downloads USGS LiDAR points (~280 MB) into tools/cache/ for roof heights and shapes
npm run bake         # writes public/data/*.json
node tools/gzsize.mjs public/data
```

- Campus bounds live in `src/shared/config.js` (`BBOX`); local coordinates are metres from Tommy Trojan (x east, z south).
- Hand-drawn zones (Trousdale corridor, USC Village) are in `tools/areas.src.json`; named parks, quads and plazas come from OpenStreetMap.
- Landmarks are code in `src/world/landmarks/`, one file each, registered in `index.js`.

## Deploy (free, Cloudflare Pages)

1. Push this repo to GitHub.
2. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → pick the repo.
3. Build command `npm run build`, output directory `dist`. Every push to the main branch deploys.

If Cloudflare sets the repo up as a **Worker** instead (deploy command `npx wrangler deploy`), that works too: `wrangler.jsonc` tells it to serve `dist/` as static files. Keep the build command `npm run build`.

Without GitHub: `npx wrangler pages deploy dist` after `npm run build`.

## Multiplayer later

`src/net/net.js` is the seam: v1 uses an offline no-op. A WebSocket version with the same `connect / sendState / onPlayers / close` methods (for example a Cloudflare Worker + Durable Object room) switches it on; the game already sends its state at 10 Hz and draws interpolated remote players.

## Credits

- Map data © OpenStreetMap contributors (ODbL).
- Building heights and roofs: USGS 3DEP LiDAR (CA_LosAngeles_1_B23, 2023); LA County LARIAC building outlines (2014).
- Weather: Open-Meteo.
- Built with three.js and Vite.
