# Implementation Status

- Current phase: Phase 02 complete, plus a visual pass; Phase 03 not started
- Current build status: Passing
- Last updated: 2026-12-22

## Phase checklist
- [x] Phase 01 — Foundation
- [x] Phase 02 — Player controller
- [ ] Phase 03 — Neighborhood
- [ ] Phase 04 — Dog AI
- [ ] Phase 05 — Chase gameplay
- [ ] Phase 06 — Missions/progression
- [ ] Phase 07 — UI/UX
- [ ] Phase 08 — Audio/polish
- [ ] Phase 09 — Content/optimization
- [ ] Phase 10 — Release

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
Run on 2026-12-22 after the visual pass: macOS 26.5, Apple M4, Node 26.12.1.

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | Pass | 0 errors, strict mode |
| `npm run lint` | Pass | 0 errors, 0 warnings |
| `npm run format:check` | Pass | |
| `npm run test` | Pass | 126 tests in 10 files |
| `npm run build` | Pass | 428 kB for all files, gzipped one by one |
| `npm run test:e2e` | Pass | 40 passed; 20 skipped because desktop tests do not apply to mobile profiles and vice versa |

The end-to-end suite covers Chromium desktop, Chromium with Pixel 7 emulation and WebKit with iPhone 15 emulation. The desktop and smoke tests were also run once on Firefox and desktop WebKit, outside the committed configuration: 25 passed. No console errors or warnings in any run.

### Phase 02 acceptance
| Criterion | Result | Evidence |
|---|---|---|
| Desktop movement works | Met | Walk, sprint, jump, look, walls, reset and leaving the area, on Chromium, Firefox and WebKit |
| Mobile movement works | Met in emulation | Joystick, camera drag and jump at the same time, on Chromium and WebKit |
| No stuck keys | Met | Blur, a real focus change to another tab, pause while a key is held, and the macOS Command key |
| No touch capture bugs | Met in emulation | Finger leaving the joystick, lifting elsewhere, system cancel, pause while held |
| All checks pass | Met | Table above |
| Diagonal normalization, blur clearing, jump gating and reset are tested | Met | `tests/unit/input.test.ts`, `tests/unit/PlayerController.test.ts` |

Four seeded runs of random play, five simulated minutes each, never put the player or the camera inside a solid and never got stuck. They ran again on the redecorated yard.

### Performance (practice yard after the visual pass, 6 s of movement, full Chromium)
| Setup | Average FPS | Worst frame | Draw calls | Triangles |
|---|---|---|---|---|
| Desktop 1280×720 | 60 | 16.8 ms | 65 | 85,000 |
| Desktop 2560×1440 | 60 | 16.8 ms | 65 | 85,000 |
| Pixel 7 landscape emulation, CPU slowed 4× | 60 | 16.8 ms | 65 | 85,000 |

FPS is capped by the 60 Hz display rate. The mobile row slows only the CPU; the GPU is still an Apple M4, so it says nothing about a phone's GPU. JavaScript heap was 17–19 MB. Triangle counts include the shadow pass.

## Known limitations
- Nothing has been tested on a physical phone. Feel, reach and heat need a real device.
- WebKit multi-touch is tested with synthetic pointer events, because Playwright offers no real ones.
- Mouse capture is verified in Chromium and Firefox. Playwright's WebKit does not grant it, so desktop Safari is only verified with the drag fallback. Edge is untested.
- Pausing on a hidden tab is still tested by overriding `document.hidden`; automated Chromium never reports a hidden page.
- Interact only waves until Phase 05 adds targets.
- Leaving the play area respawns the player without a message; feedback comes with the later UI phases.
- Ramps are not supported, only steps.
- The scene now draws about 85,000 triangles per frame, more than twice what it did before the visual pass. That has only been measured on desktop hardware; a real phone may need the Low preset planned for Phase 09.
- Cel shading and the contour are used on the character only, not on the scenery.
- The character's look is a matter of taste and has been reworked once on the owner's feedback; it has not been confirmed yet.
- The loading screen is visible for a fraction of a second on a fast connection, so its artwork is rarely seen.
- Look sensitivity and bindings are configurable in code only; the settings screen is Phase 07.

## Blockers
- None.

## Next phase readiness
Phase 03 can start. `CollisionWorld`, `WorldBuilder`, the kit in `src/game/world/kit/`, the surface materials, the sky and the ground are independent of the practice yard, so `NeighborhoodScene` can reuse them and replace `PracticeScene`. The houses in the kit are backdrop only; Phase 03 has to give them colliders where the player can reach them.
