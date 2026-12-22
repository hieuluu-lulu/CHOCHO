# Implementation Status

- Current phase: Phase 03 complete; Phase 04 not started
- Current build status: Passing
- Last updated: 2026-12-22

## Phase checklist
- [x] Phase 01 — Foundation
- [x] Phase 02 — Player controller
- [x] Phase 03 — Neighborhood
- [ ] Phase 04 — Dog AI
- [ ] Phase 05 — Chase gameplay
- [ ] Phase 06 — Missions/progression
- [ ] Phase 07 — UI/UX
- [ ] Phase 08 — Audio/polish
- [ ] Phase 09 — Content/optimization
- [ ] Phase 10 — Release

## Phase 03 tasks
- [x] Xóm Nhỏ: forecourt and village gate, a main alley and two side alleys joined at both ends, a courtyard, two blocks with a cut through each
- [x] Nine houses behind fenced yards with iron gates (five open, four closed), 19 terraced houses around the edge, a corner grocery
- [x] Kit: house with shop front, awning and laundry; railings, gates, brick wall; bicycle and shed; flame tree, shade tree, banana; pole with lamp and loudspeakers; notice board; street props
- [x] World signage painted at load time into one atlas (gate name, shop boards, alley plates, house numbers)
- [x] Collision for everything within reach; sealed boundary without invisible walls; nothing solid of a height that would let the player climb out
- [x] Route data: 15 junctions, 19 links, 5 loops, 2 shortcuts (the cut and the empty plot); every junction is also a spawn
- [x] Daylight whose shadows follow the player; weeds along edges and a meadow on the empty plot
- [x] Repeated props batched: level baked in 14 chunks, light surfaces once per level, fine detail without shadows
- [x] Debug switches `spawn` and `view` for starting anywhere and inspecting from a fixed camera
- [x] Practice yard removed (D-016)

## Visual pass (2026-12-22, between Phase 02 and Phase 03)
Requested by the owner; not a roadmap phase. Layout, collisions and controls of the practice yard are unchanged.
- [x] UI: Baloo 2 font, taped paper panels, pressable buttons, original icons, dog mascot, street backdrop for loading and error screens, keycap hints, restyled touch controls
- [x] Scene: limewashed walls on brick bases with tiled caps, wooden crates, stone bench, pots, stools, hedge planter, grass tufts and flowers, patchwork lawn, clouds
- [x] Surroundings: shuttered town houses with balconies and tiled or flat roofs, trees, banana plants, utility poles and wires
- [x] Surfaces: generated plaster, brick, roof-tile and wood textures; softer shadows and tone mapping
- [x] Player: chibi kid with a bowl cut, big eyes and a gap-toothed grin, football shirt number 10, shorts, sandals and leaf hat; cel-shaded with a silhouette contour; knees and elbows bend (second design, see D-031)
- [x] Static geometry baked per surface: 65 draw calls instead of 101

## Phase 02 tasks
- [x] Shared `InputManager` for keyboard, mouse, touch and on-screen controls; bindings in `src/data/controlsConfig.ts`
- [x] Camera-relative walk and sprint with acceleration, turn rate and normalized diagonals
- [x] Jump with coyote time and input buffer; ground, step and ceiling detection
- [x] Collision with rotated boxes and cylinders, sliding along walls
- [x] Third-person camera with smoothing, pitch limits and obstacle avoidance
- [x] Safe reset: R with a cooldown, pause menu, and automatically outside the play area
- [x] Mobile joystick, camera drag, and jump, sprint and interact buttons; pause button on all devices
- [x] Low-poly player with procedural idle, walk, run, jump, landing and wave
- [x] Practice yard for testing (temporary, see D-016) and `?debug` values

## Phase 01 tasks (accepted 2026-12-22)
- [x] Toolchain, responsive canvas, boot/loading/error screens, pause on hidden tab, WebGL recovery, fixed-step loop, asset manager

## Latest verification
Run on 2026-12-22 for Phase 03: macOS 26.5, Apple M4, Node 26.12.1.

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | Pass | 0 errors, strict mode |
| `npm run lint` | Pass | 0 errors, 0 warnings |
| `npm run format:check` | Pass | |
| `npm run test` | Pass | 181 tests in 11 files |
| `npm run build` | Pass | 472 kB for all files, gzipped one by one |
| `npm run test:e2e` | Pass | 40 passed; 20 skipped because desktop tests do not apply to mobile profiles and vice versa |

The end-to-end suite covers Chromium desktop, Chromium with Pixel 7 emulation and WebKit with iPhone 15 emulation. The desktop and smoke tests were also run once on Firefox and desktop WebKit, outside the committed configuration: 25 passed. No console errors or warnings in any run.

### Phase 03 acceptance
| Criterion | Result | Evidence |
|---|---|---|
| Explore for several minutes without falling through or getting stuck | Met | Four seeded random walks of five simulated minutes each: never inside a solid, never below the ground, never out of the level, more than 30 areas visited |
| No clipping through major structures | Met | Every visible triangle within reach of the player, at body height, has a collider within 0.2 m (`tests/unit/xomNho.test.ts`). The check found and fixed two overhangs |
| A complete loop can be explored | Met | Every one of the 19 route links is walked by the real player controller; the links form 5 loops |
| Boundaries | Met | Flood fill of the walkable ground from the spawn never comes within 1 m of the bounds; no solid ends between 1.12 m and 2.35 m, so nothing can be climbed over |
| Safe spawn | Met | Start on the forecourt with room for the camera; safety respawn tested on a small open level |
| All checks pass | Met | Table above |

In the browser, the keyboard test walks from the forecourt through the gate and up the main alley to the courtyard's tree on Chromium, Firefox and WebKit.

### Performance (Xóm Nhỏ, 5 s of movement, full Chromium, 60 Hz display)
| Setup | Average FPS | Worst frame | Draw calls | Triangles |
|---|---|---|---|---|
| Desktop 1280×720, forecourt (whole neighborhood ahead) | 60 | 16.8 ms | 107 | 186,000 |
| Desktop 1280×720, courtyard | 60 | 16.8 ms | 73 | 122,000 |
| Desktop 2560×1440, forecourt | 60 | 16.8 ms | 107 | 186,000 |
| Pixel 7 landscape emulation, CPU slowed 4×, forecourt | 60 | 16.8 ms | 107 | 186,000 |

FPS is capped by the display. The mobile row slows only the CPU; the GPU is still an Apple M4, so it says nothing about a phone's GPU. Triangle counts include the shadow pass. JavaScript heap 20–24 MB. The level has 273 colliders and is built in about 0.1 s; a simulated step, including collision, costs about 45 µs in the test runs, so no spatial index was added.

## Known limitations
- Nothing has been tested on a physical phone. The forecourt view draws 186,000 triangles per frame; that is fine on this desktop GPU and unverified on a mid-range phone. Chunks cull what is behind the camera, but from the gate the whole neighborhood is ahead. A Low preset is planned for Phase 09.
- WebKit multi-touch is tested with synthetic pointer events, because Playwright offers no real ones. Mouse capture is verified in Chromium and Firefox only; desktop Safari with the drag fallback. Edge is untested.
- Pausing on a hidden tab is still tested by overriding `document.hidden`.
- Gates are fixed open or closed; opening them is an interaction for Phase 05. Interact only waves.
- Houses cannot be entered. Yards behind closed gates are decoration.
- No dogs, collectibles or challenge markers yet: Phases 04 to 06. Five yards have open gates and are meant as dog homes.
- The route data describes the layout and is used by tests. It is not a navigation system; Phase 04 decides whether to build on it.
- Ramps are not supported, only steps; the whole neighborhood is level ground.
- Overhead things such as awnings are kept above 2.75 m by convention, not by a test.
- The signs are painted with the UI font when the game loads. If the font fails to load they fall back to the system font.
- The character's look has been reworked once on the owner's feedback and has not been confirmed.

## Blockers
- None.

## Next phase readiness
Phase 04 can start. `CollisionWorld` answers the queries dogs need (`resolveCircle`, `overlapsCircle`, `castSphere`); `src/data/xomNho.ts` has the junctions and links of the alleys; the open yards of houses 3, 7, 11, 12 and 19 are natural dog homes. Dogs need their own colour set next to `playerColors.ts` and should reuse the cel shading and contour of the player.
