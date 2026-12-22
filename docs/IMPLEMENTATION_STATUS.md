# Implementation Status

- Current phase: Phase 03 complete (the hamlet, with the dogs of Phase 04 living in it); Phase 05 is next
- Current build status: Passing
- Last updated: 2026-12-22

## Phase checklist
- [x] Phase 01 — Foundation
- [x] Phase 02 — Player controller
- [x] Phase 03 — Neighborhood (a countryside hamlet, D-045)
- [x] Phase 04 — Dog AI
- [ ] Phase 05 — Chase gameplay
- [ ] Phase 06 — Missions/progression
- [ ] Phase 07 — UI/UX
- [ ] Phase 08 — Audio/polish
- [ ] Phase 09 — Content/optimization
- [ ] Phase 10 — Release

## Phase 03 tasks (2026-12-22)
Built after Phase 04 (D-033). A first build as a town quarter was rejected by the owner: the map has to be a Vietnamese countryside village. The phase was redone as a hamlet (D-045); the town layout and its pieces are gone (D-054).
- [x] Layout of 44 × 60 m: dike road with the spawn, village gate in a bamboo hedge, main lane, cross lane, back lane and two side lanes of trodden earth, a path along the pond, a passage and a footpath as shortcuts
- [x] Eight house compounds with tiled or bamboo gates, yards, hedges, woven bamboo fences and low brick walls; a tạp hóa with its yard and bicycle parking; a tea stall by the gate
- [x] Landmarks: village gate, banyan with shrine and well in the shared yard, lotus pond with a jetty, the big house behind the pond, haystacks, areca palms
- [x] Surroundings: rice paddies with a scarecrow and egrets, a ditch, bamboo all round, poles and wires across the fields, five distant hamlets
- [x] Collision for everything that looks solid; every solid can either be jumped onto or keeps the player out (D-047); invisible barriers for water and the edge of the map (D-048)
- [x] Navigation boundaries: the play area, the area dogs keep to, 85 waypoints with derived links; Vàng lives in the yard beside the shop, Mực by the well
- [x] Warm daylight with one shadow map fitted to the hamlet; safe spawn on the road outside the gate (D-049)
- [x] `Area` and `AreaScene` (D-046); the practice yard stays as `?scene=practice`
- [x] Loading bar that fills for at least two seconds and then enters the game (D-051), asked for by the owner during the phase
- [x] All models and ground built in code; credits updated, no third-party asset added

## Phase 04 tasks (2026-12-22)
- [x] Dog actor split into brain, navigator and body, with no mesh in the simulation; `DogAISystem` runs all dogs of a scene
- [x] State machine with IDLE, WANDER, NOTICE_PLAYER, BARK_REACT, CHASE_PLAYER, FLEE_PLAYER, SEARCH, RETURN_HOME and COOLDOWN; every transition is listed in `DOG_TRANSITIONS` and carries a reason
- [x] Two data-driven profiles: Vàng (balanced, chases) and Mực (sprinter, runs away), with their own looks
- [x] Waypoint navigation around walls: 30 hand-placed waypoints in the yard, links derived from walkability, shortest way per plan, straight walk where nothing is in between, detours when stuck
- [x] Perception by distance and line of sight, staggered to one sight check per step; two radii so that a bark warns before a chase
- [x] Turn-rate and acceleration limits, slowing down for turns, braking to stop in front of the player
- [x] Deterministic seeds: one random sequence per dog
- [x] Dog models as skinned meshes with procedural animation for sitting, strolling, trotting, galloping, barking, baying, bowing, panting and looking around
- [x] Debug overlay in the world and dog values in the `?debug` panel
- [x] Automated tests for every transition, for navigation, and for whole scenarios in the yard
- [x] Respawn and reset release the player from every dog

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
Run on 2026-12-22 after Phase 03: Windows 11, Intel Core i5-12500H, Intel Iris Xe graphics, Node 22.20.0, npm 11.6.1. `package.json` asks for Node 22.22.2 or newer; npm warns about that and everything runs.

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | Pass | 0 errors, strict mode |
| `npm run lint` | Pass | 0 errors, 0 warnings |
| `npm run format:check` | Pass | |
| `npm run test` | Pass | 657 tests in 24 files after the review fixes (653 before them); 385 in 19 files before the phase |
| `npm run build` | Pass | The game's own script is 153 kB (58 kB gzipped; Phase 04 recorded 92 kB for it without saying how it was counted, so the two are not compared); Three.js 677 kB (170 kB), React 218 kB (68 kB), CSS 12 kB |
| `npm run test:e2e` | Pass | 51 passed; 30 skipped because desktop tests do not apply to mobile profiles and vice versa. Run twice: the first run had one WebKit failure, see below |

The end-to-end suite covers Chromium desktop, Chromium with Pixel 7 emulation and WebKit with iPhone 15 emulation, with four workers (D-044). The tests of the controls run in the hamlet, except the one that walks into the yard's walls; the tests of the dogs' behaviour stay in the practice yard (D-046); `tests/e2e/village.spec.ts` plays the hamlet. No console errors or warnings in any run. Firefox and desktop WebKit were not run in this phase.

The WebKit smoke test "pauses when hidden … resumes on request", which had timed out once in four runs after Phase 04, failed in the first full run of this phase and in 3 of 6 repeats. The cause was in the UI, not in the test (D-053). After the fix it passed 8 times out of 8.

### Review of PR #1 (Phases 03 and 04, 2026-12-22)
Three review passes read the branch: app, UI and tests; dog simulation and scenes; world, collision and the hamlet map. What they found and what was done, all rerun through the table above (typecheck, lint, format, 657 unit tests, build, 51 end-to-end tests passed and 30 skipped):

| Finding | Fix |
|---|---|
| The loading bar could jump from a part-filled bar into the game; 100 % was never painted | `LoadingPacer` sweeps up to finished work at a limited rate and holds the full bar for 0.15 s (D-051) |
| A player who stayed beside a dog's home set it off every few seconds, each run "caught" on its first step | A dog takes no notice again until the player has gone away (D-055) |
| One missed sight sample at the end of a dog's stare made it lose interest and blind for a second | Interest is lost only after 1.2 s without sight (D-055) |
| `DogNavigator` reported `arrived` for up to 0.3 s after its goal moved a little out of reach | It plans at once in that case |
| Closures were allocated per step in `DogAISystem` and per query in `NavigationSystem` | Plain loops |
| The strip behind the big house's kitchen was open to the back lane without a waypoint; the map comment drew the yard closed although a passage west of the house is intended | Strip hedged off, map comment and a test now state the passage (D-056) |
| A banana plant shut off the west end of the nook south of house F, and the flood test stepped across it | Plant and jar moved to the corner; the flood test now requires a clear way between cells |
| The five hamlets on the horizon were identical copies | Their bamboo is seeded per hamlet |
| A jar stood in front of the big house's kitchen door, a drying tray cut into a veranda, a comment was left over from the laundry line | Moved; removed |
| Two end-to-end checks asserted on a first sample or were loose (Vàng's warning, last loading value) | Wait for the condition; expect 100 |
| README and a test helper said the control tests run in the practice yard | Reworded |

Not changed: banana leaves hang to about 1.6 m without a collider, which is now a recorded exception (D-056); the `solid` option of the town house kit is used by its tests only.

### Phase 03 acceptance
| Criterion | Result | Evidence |
|---|---|---|
| One compact, interconnected area from modular pieces | Met | Every district is assembled from `src/game/world/kit/`; compounds are data in `compoundPlan.ts` |
| Lane loop and side paths | Met | `tests/unit/neighborhood.test.ts`: the waypoint graph stays connected when any one lane crossing is taken out; the passage and the pond path are shorter than the way round |
| Houses, gates, walls, kiosk, plants, poles, bicycle, props | Met, as their village forms (D-045) | Looked at in the browser in screenshots at 38 stops over two walks |
| Collision | Met | A flood fill from the spawn with the player's radius, step and jump: every named place is reached, nothing outside the map is, the pond is not, and there is no spot to get into and not out of |
| Navigation boundaries | Met | Out-of-bounds respawns (Phase 02); the flood never leaves the edge; dogs keep to their area, which ends at the gate; every spot a dog can reach has a waypoint in straight reach |
| Landmarks | Met | Village gate, banyan with shrine and well, lotus pond, big house, tea stall, shop |
| Warm daylight | Met | Screenshots; one shadow map over the hamlet |
| Safe spawn | Met | On the road outside the gate; after ten idle seconds both dogs are still at peace; respawning ends a chase (unit and end-to-end) |
| Original or licence-verified assets, credits recorded | Met | Everything is built in code; `public/assets/ASSET_CREDITS.md` |
| Explore several minutes without falling through, clipping through major structures or getting stuck | Met in simulation and in two scripted walks | 3.5 simulated minutes of random running and jumping stay inside the map, between the ground and one jump above the tallest thing to stand on. In the browser the player walked to 36 of 38 stops in a straight line; the two misses were stops with a hedge or a house in the straight line. Not played by hand for minutes |
| All checks pass | Met | Table above |

GDD §9 against the hamlet: main lane and two side lanes, met; 6–10 house fronts with varied gates and yards, met (8); grocery kiosk, met; shared yard, bicycle parking, trees, poles, low walls, met; 3–5 dog homes, **not met** (2, D-052); 8–12 collectibles and 3 challenge markers, Phase 05 and 06; two loops and a shortcut, met.

### Performance (hamlet, 9 s of movement up the main lane and into Vàng's yard, full Chromium)
Measured on the machine above, one run each. The display runs at 120 Hz, which caps the frame rate here.

| Setup | Average FPS | Worst frame | 95th percentile | Draw calls per frame |
|---|---|---|---|---|
| Desktop 1280×720 | 120.0 | 9.0 ms | 8.5 ms | 100 |
| Desktop 2560×1440 | 92.5 | 25.0 ms | 16.8 ms | 100 |
| Pixel 7 landscape emulation, CPU slowed 4× | 114.2 | 24.9 ms | 8.6 ms | 100 |

With `?debug` the overlay adds 12 draw calls. The panel counts 183,000 to 218,000 triangles per frame including the shadow pass, depending on where the player looks; the static geometry of the hamlet is kept below 110,000 triangles in at most 25 meshes by a unit test. JavaScript heap was 28–38 MB. These numbers are higher than the practice yard's from Phase 04 (86 / 32 / 77 FPS), which were measured in the same way on the same machine; the difference was not investigated, so the two sets should not be compared. Nothing was measured on a real phone.

### Phase 04 acceptance
| Criterion | Result | Evidence |
|---|---|---|
| Dogs demonstrate chase | Met | Vàng notices, barks for 1.1 s, chases, stops in front of the player and pants. Unit scenario in the yard; in the browser with the keyboard on Chromium and with the joystick on the Pixel 7 and iPhone 15 emulations |
| Dogs demonstrate flee | Met | Mực yelps, runs out of sight or to a safe distance, looks back, and is not caught by a walking player (three seeds). In the browser with the keyboard on Chromium only |
| Dogs return home | Met | Every way home in the scenario tests ends within 0.3 m of home; in 12 simulated minutes of random play no way home was blocked or timed out |
| Dogs do not oscillate | Met | A player hovering exactly at the detection, trigger, lose-sight or catch radius for two minutes, and 12 minutes of random play: no change of state repeats within 1.15 s |
| Dogs do not pass through major obstacles | Met | After every step of every yard test each dog is checked: on the ground, inside the walls, free of every solid, no jump in position, speed, acceleration and turn rate within its profile |
| Raised places are safe | Met | Vàng follows the player to the stairs, cannot climb them, runs around below the terrace, bays there until its chase time is up and goes home |
| Automated transition tests | Met | `tests/unit/DogBrain.test.ts`: every listed transition is taken and no other; `DogNavigator`, `navigation`, `DogBody`, `DogAISystem`, `DogViews` and `practiceYardDogs` tests cover the rest |
| Deterministic seeds | Met | The same seed gives the same log and positions; another seed does not; a dog behaves the same with or without the other dog |
| Debug overlay | Met | Unit tests, and looked at in the browser: graph, home ring, both radii, route and state label |
| All checks pass | Met | Table above |

The dogs were looked at in the running game in screenshots from behind, from the side and at a distance, in every state the scenarios above reach. They render as designed and the skinning works on the GPU.

### Performance (practice yard, 6 s of movement, full Chromium, no debug overlay)
Measured on the machine above; one run each, so differences of a few frames per second mean little. The frame rate is not capped at 60 here. "Before" is the last commit without dogs, built and measured the same way.

| Setup | Average FPS before | Average FPS with dogs | Worst frame with dogs | Draw calls |
|---|---|---|---|---|
| Desktop 1280×720 | 86.9 | 86.1 | 24.9 ms | 65 → 71 |
| Desktop 2560×1440 | 35.9 | 32.4 | 50.1 ms | 65 → 71 |
| Pixel 7 landscape emulation, CPU slowed 4× | 92.0 | 76.9 | 33.5 ms | 65 → 71 |

The integrated GPU is what limits 2560×1440, with and without dogs. The debug overlay adds up to 12 draw calls. The panel counts about 95,700 triangles including the shadow pass, against 85,000 recorded before the phase. JavaScript heap was 20–24 MB. The earlier measurement on an Apple M4 showed 60 FPS in all three setups; it has not been repeated with dogs.

### Phase 02 acceptance
| Criterion | Result | Evidence |
|---|---|---|
| Desktop movement works | Met | Walk, sprint, jump, look, walls, reset and leaving the area, on Chromium, Firefox and WebKit |
| Mobile movement works | Met in emulation | Joystick, camera drag and jump at the same time, on Chromium and WebKit |
| No stuck keys | Met | Blur, a real focus change to another tab, pause while a key is held, and the macOS Command key |
| No touch capture bugs | Met in emulation | Finger leaving the joystick, lifting elsewhere, system cancel, pause while held |
| All checks pass | Met | Table above |
| Diagonal normalization, blur clearing, jump gating and reset are tested | Met | `tests/unit/input.test.ts`, `tests/unit/PlayerController.test.ts` |

Four seeded runs of random play, five simulated minutes each, never put the player or the camera inside a solid and never got stuck. They ran again on the redecorated yard, and again with the dogs in it. This table was verified on macOS before Phase 04; the browsers it names beyond the three emulated profiles were not run again.

## Known limitations
- The hamlet has two dogs; GDD §9 asks for 3–5 dog homes (D-052).
- The owner has seen the first, rejected build only. The hamlet was checked in screenshots by the developer and has not been confirmed by the owner.
- The player can hop every fence into every yard (D-047). That is intended, and it makes yards a way out of a chase; whether it is too easy has not been playtested.
- The phase's "several minutes of exploring" was simulated and walked by script, not played by hand.
- Houses cannot be entered, and gates do not open or close: every gate stands open.
- The roofs and the bamboo hedge hide the player from the camera in a few corners between a house and a fence; the camera moves in there as it does along any wall.
- One shadow map covers the whole hamlet, so shadow edges are coarser than they were in the small yard.
- The player is told nothing about a chase: no alert, no result, no sound. A dog's state is visible only in its animation and in `?debug`. Feedback and outcomes are Phase 05, sound is Phase 08.
- A dog that chases ignores the player while it calms down and walks home, so the player can walk beside it. A dog that ran until it tired or was caught can be walked up to until it has been home, and after that for as long as the player stays within its detection radius and in its sight (D-055).
- A sprinting player can corner Mực against a wall; whether that is caught too easily has not been tuned or playtested.
- Dogs do not block the player. A player who walks into a dog pushes it aside, also out through the gate, from where it walks back.
- Dogs never climb or jump. A chasing dog below the terrace only bays.
- Only static geometry is known to the route planner. Anything else in a dog's way is handled by trying another waypoint after a second without progress.
- The look of the dogs was checked in screenshots, not in motion at full frame rate, and has not been confirmed by the owner. The jaw and tongue, the play bow and the lowered tail were not looked at up close.
- At 2560×1440 this laptop's integrated GPU reaches about 32 FPS, and about 36 without dogs.
- The end-to-end suite needs at most four workers on this laptop.
- `package-lock.json` shows 30 removed `libc` lines in the working tree. That came from an npm run on this machine, not from this phase, and should not be committed with it.
- Nothing has been tested on a physical phone. Feel, reach and heat need a real device.
- WebKit multi-touch is tested with synthetic pointer events, because Playwright offers no real ones.
- Mouse capture is verified in Chromium and Firefox. Playwright's WebKit does not grant it, so desktop Safari is only verified with the drag fallback. Edge is untested.
- Pausing on a hidden tab is still tested by overriding `document.hidden`; automated Chromium never reports a hidden page.
- Interact only waves until Phase 05 adds targets; it does not affect the dogs.
- Leaving the play area respawns the player without a message; feedback comes with the later UI phases.
- Ramps are not supported, only steps.
- The hamlet draws about 200,000 triangles per frame including the shadow pass. That has only been measured on desktop hardware and in emulation; a real phone may need the Low preset planned for Phase 09.
- Cel shading and the contour are used on the character only, not on the scenery.
- The character's look is a matter of taste and has been reworked once on the owner's feedback; it has not been confirmed yet.
- Look sensitivity and bindings are configurable in code only; the settings screen is Phase 07.

## Blockers
- None.

## Next phase readiness
Phases 01 to 04 pass their gates. Phase 05 (chase and interaction gameplay) is next and can start:

- `DogAISystem` reports every change of state with its reason, which is where a chase alert and the outcomes (caught, tired, lost-sight, shaken-off, player-safe) can be picked up. Nothing listens yet.
- The hamlet gives a chase its places: the dike road outside the gate is out of the dogs' area, fences can be hopped, and the passage, the footpath and the pond path are shortcuts.
- Interaction targets, prompts, route markers and feedback do not exist yet; interact only waves (D-017).
