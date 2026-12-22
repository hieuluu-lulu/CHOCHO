# Architecture and Product Decisions

| ID | Decision | Reason | Status |
|---|---|---|---|
| D-001 | Three.js + TypeScript + Vite | Browser-native 3D with maintainable tooling | Approved |
| D-002 | React for DOM UI, not game loop | Clear separation of UI and simulation | Approved |
| D-003 | Single-player/local save for initial release | Keeps scope and hosting simple | Approved |
| D-004 | Low-poly Vietnamese neighborhood | Distinctive, lightweight visual identity | Approved |
| D-005 | Dog pursuit is playful and non-harmful | Preserves comedy without animal cruelty | Approved |
| D-006 | Hand-authored waypoint graph first | Predictable dog navigation for compact map | Approved |
| D-007 | Pin TypeScript 6.0.x instead of 7.x | `typescript-eslint` 8.77 supports TypeScript below 6.1 only | Accepted (Phase 01) |
| D-008 | Small typed store with `useSyncExternalStore`, no state library | The UI needs one status value; no extra dependency | Accepted (Phase 01) |
| D-009 | The canvas lives in `index.html`, outside the React tree | React can never remount or own the render surface | Accepted (Phase 01) |
| D-010 | Require WebGL 2 | Three.js no longer supports WebGL 1 | Accepted (Phase 01) |
| D-011 | After a hidden tab the game stays paused until the player resumes | The player is not dropped back into a running chase | Accepted (Phase 01) |
| D-012 | Added `src/game/rendering/`, `src/ui/strings/` and `scenes/GameScene.ts` to the TDD layout | Keeps rendering setup, UI copy and the scene contract separate | Accepted (Phase 01) |
| D-013 | Rapier is not installed yet | Phase 01 has no physics; decide with the Phase 02 controller | Superseded by D-015 |
| D-014 | Smoke tests run on Chromium desktop, Chromium mobile and WebKit mobile emulation | Desktop and mobile are both first-class targets | Accepted (Phase 01) |
| D-015 | Own kinematic character controller on static boxes and cylinders, no Rapier | The neighborhood is flat with static walls and props; this avoids about 2 MB of WASM and stays deterministic and unit-testable. Revisit if dynamic bodies or ramps are needed | Accepted (Phase 02) |
| D-016 | `PracticeScene`, a small walled yard, replaces the Phase 01 `BootScene` | Movement and camera need walls, steps and corners to be tested; Phase 03 replaces it with the neighborhood | Accepted (Phase 02) |
| D-017 | Interact makes the player wave until there are interaction targets (Phase 05) | The key and button must have a real effect, not be placeholders | Accepted (Phase 02) |
| D-018 | On touch, sprint is a toggle and any drag outside the controls turns the camera | Leaves the right thumb free for camera and jump | Accepted (Phase 02) |
| D-019 | Losing pointer lock pauses the game | The browser consumes the Escape press that ends pointer lock | Accepted (Phase 02) |
| D-020 | Leaving the play area respawns at once; R has a 3 s cooldown; the pause menu respawn has none | Follows GDD section 6 and gives touch players the same function | Accepted (Phase 02) |
| D-021 | `?debug` shows live simulation values, also in production builds | End-to-end tests read them; it exposes nothing sensitive | Accepted (Phase 02) |
| D-022 | Playwright uses the full Chromium instead of the headless shell | The shell renders on the CPU and has no pointer lock | Accepted (Phase 02) |
| D-023 | UI font Baloo 2, self-hosted from the pinned `@fontsource-variable/baloo-2` package: Latin and Vietnamese subsets only, preloaded, licence shipped in `public/licenses/` | Rounded display face with complete Vietnamese coverage under the SIL OFL; no CDN | Accepted (visual pass) |
| D-024 | UI look: taped paper notices, chunky pressable buttons, original SVG icons, a dog mascot, and a street backdrop for screens that have no 3D view to show | Follows the art bible's noticeboard direction | Accepted (visual pass) |
| D-025 | A visual pass between Phase 02 and Phase 03, at the owner's request: environment kit (walls, props, houses, plants, utilities) and a resculpted player. Yard layout, collisions and phase scope are unchanged | The look was asked for now; Phase 03 builds the neighborhood from this kit | Accepted (visual pass) |
| D-026 | `WorldBuilder` replaces `SolidBuilder`: a prop is built in its own coordinates with shapes and colliders together, then baked into one mesh per surface | 65 draw calls instead of 101, with far more detail | Accepted (visual pass) |
| D-027 | Surfaces are flat colour or one of four generated textures (plaster, brick, roof tiles, wood), projected at real-world scale and tinted by vertex colour | Removes the look of plain assembled blocks without third-party assets | Accepted (visual pass) |
| D-028 | Shading follows each geometry's normals instead of global flat shading; foliage is faceted on purpose. Neutral tone mapping; PCF shadows softened with `shadow.radius` | Smooth where things are round, crisp where they are cut. `PCFSoftShadowMap` no longer exists in this Three.js | Accepted (visual pass) |
| D-029 | The player is nine smooth rigid pieces meeting in ball joints, with an inverted-hull contour and procedural animation | Bends without gaps, without the cost of a skinned mesh | Accepted (visual pass); look revised by D-031 |
| D-030 | Decoration without collision stays outside the playable bounds below 2 m; a unit test enforces it | A test caught banana leaves reaching through the yard wall | Accepted (visual pass) |
| D-031 | Player redesigned in chibi proportions (about 2.3 heads tall): big head with a bowl cut, large eyes and a gap-toothed grin, football shirt with a 10 on the back, shorts, orange honeycomb sandals, leaf hat pushed back. Cel shading with three tones; the contour is drawn only around the silhouette | The owner rejected the first sculpt as ugly: mushroom hat on a thin body, stick limbs, a line at every joint, muddy skin in shade | Accepted (visual pass) |
| D-032 | Player colours live in `src/data/playerColors.ts`, separate from the world palette; blue and white were chosen against the warm walls, paving and grass | The character must stand apart from the scenery at gameplay distance | Accepted (visual pass) |
| D-033 | Xóm Nhỏ is three north-south alleys joined at both ends, with the courtyard at the top of the middle one, a forecourt outside the gate, and two blocks that each have one cut through: a narrow passage in the west, an empty plot in the east | Gives the two loops and the shortcut the GDD asks for, in about 190 m of alley that can be walked in two to three minutes | Accepted (Phase 03) |
| D-034 | The edge of the level is made of things that are really there: terraces, the south wall, and a tall hedge behind the forecourt. No invisible walls | A boundary the player can see needs no explanation | Accepted (Phase 03) |
| D-035 | No solid may end between 1.12 m and 2.35 m: things are either low enough to jump onto or barriers. Fences, walls and gates are 2.4 m | A jump lifts the feet 1.11 m, so nothing can be climbed in two steps and no barrier is ever cleared. It also rules out getting locked into a closed yard. Enforced by a test | Accepted (Phase 03) |
| D-036 | The layout's junctions and links live in `src/data/xomNho.ts` and are verified by walking them with the real player controller | Proves the routes exist and stay open as the level changes. It is layout data, not dog navigation | Accepted (Phase 03) |
| D-037 | World signage is painted at load time into one canvas atlas with the UI font, as an asset kind of its own. It stays Vietnamese in every UI language; all names and numbers are fictional | Text gives the place its identity for one texture and one draw call, with no font or image files added | Accepted (Phase 03) |
| D-038 | Levels are baked in chunks. `plain`, `trim` and `plaster` get a mesh per chunk and are culled; the light surfaces get one mesh for the whole level. `trim` is flat colour for fine detail and casts no shadow | Keeps the neighborhood at 73 to 107 draw calls and halves the shadow pass | Accepted (Phase 03) |
| D-039 | The sun's shadow map covers a 44 m square that follows the player in whole texels | One 2048 map cannot cover the neighborhood sharply; snapping stops the shadows from shimmering | Accepted (Phase 03) |
| D-040 | `NeighborhoodScene` replaces `PracticeScene` and builds any `Level`; `?debug&spawn=` and `?debug&view=` start anywhere and look from a fixed camera | The safety net is tested on a tiny level; the switches make inspection and QA of a large level practical | Accepted (Phase 03) |
| D-041 | No spatial index for collision yet | 273 colliders cost about 45 µs per simulated step in the test runs. Revisit when dogs query the world as well | Accepted (Phase 03) |
