# Playtest checklist

Run on desktop and on a real phone (`npm run dev -- --host`, then open the Network URL on the phone on the same Wi-Fi, or the deployed `*.pages.dev` URL).

| Check | Desktop (2026-11-29, in-app browser) | Phone |
|---|---|---|
| Loads to the title screen; playable within ~10 s on mobile data | ✅ title screen, no console errors; whole build 250 KB gzip | ☐ not yet tested |
| Walk Tommy Trojan → Trousdale → Village | ✅ walking/running/collision work; Tommy's base blocks you | ☐ |
| Landmarks recognisable: Tommy Trojan, Bovard, Doheny + fountain, Mudd tower, Leavey, Village clock tower + fountain, Coliseum in the distance | ✅ checked each with screenshots | ☐ |
| `?time=23:00` night: dark sky, lit windows and lamps | ✅ | ☐ |
| `?weather=rain` and `?weather=fog` look right | ✅ rain streaks, fog closes in | ☐ |
| Live weather from Open-Meteo shows a temperature | ⚠️ not verified: Open-Meteo was unreachable from the dev machine; game correctly fell back to CLEAR | ☐ |
| Customise character: changes show live and survive a reload | ✅ saved to localStorage | ☐ |
| Minimap tracks you; area names fade in (e.g. Hahn Plaza) | ✅ | ☐ |
| Bike: E (desktop) / RIDE button (phone) | ✅ E toggles bike, 7 m/s | ☐ |
| Touch joystick + drag to look | n/a | ☐ not yet tested on a device |
| Rotate the phone mid-walk: player stops, canvas resizes | n/a | ☐ |
| Background the tab 30 s and return: no teleport through walls | ✅ covered by unit test (frame time clamped) | ☐ |
| Can't walk off the map edge | ✅ unit-tested; edge collider active | ☐ |
| Footer credits + disclaimer visible | ✅ | ☐ |
| Frame rate: 60 fps desktop, 30+ fps phone on Low | ⚠️ draw calls measured at 16 (budget 300), ~270k triangles; fps not measured (in-app browser pane was hidden, which pauses rendering) | ☐ |
