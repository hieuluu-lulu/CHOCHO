# 06 — QA AND ACCEPTANCE

## Build gates
Every phase must pass:
- `npm run typecheck`
- `npm run test`
- `npm run build`
- No uncaught browser console errors in the target flow.

## Functional acceptance
- [ ] Main menu starts a new game and loads a valid spawn.
- [ ] Desktop WASD, mouse camera, sprint, jump and interact work.
- [x] Mobile joystick, camera drag and action buttons work simultaneously. (Phase 02: emulated devices only)
- [x] Player collision prevents walking through solid environment. (Phase 02: practice yard; Phase 03: the hamlet, flooded from the spawn in a unit test and walked in the browser)
- [x] Camera does not clip through walls excessively. (Phase 02: practice yard; Phase 03: hamlet looked at in screenshots at 38 stops, not measured)
- [x] Player can recover from out-of-bounds state. (Phase 02)
- [x] Dogs transition through intended states and do not pass through major buildings. (Phase 04: walls, terrace and props of the practice yard; Phase 03: Vàng and Mực live in the hamlet, every spot a dog can reach sees a waypoint)
- [ ] A triggered chase starts, remains fair and ends correctly. (Phase 04: the dog's side works — warning, chase, catching by proximity, tiring, losing sight. What the player is told and wins or loses is Phase 05)
- [ ] A player-pursuit challenge can be completed without physical harm.
- [ ] Mission state and collectibles persist after reload.
- [ ] Pause/resume and tab-hidden pause work.
- [ ] Settings persist and affect runtime.
- [ ] Audio sliders work.
- [ ] No dead buttons or placeholder actions.

## Device/browser matrix
- Desktop Chrome and Edge (current stable).
- Desktop Firefox and Safari (current stable where available).
- Android Chrome on a mid-range device.
- iOS Safari on a recent iPhone.
- Test mouse, trackpad, touch, keyboard and orientation change.

## Performance checks
Record device/browser, resolution, quality preset, average FPS, worst observed hitch, initial download size and memory trend. Do not claim a target is met without measurement.

## Gameplay review
- Is the dog reaction readable before chase begins?
- Can a new player understand how to escape?
- Does the player have more than one route choice?
- Does dog navigation respect the environment?
- Is the comedy friendly and non-cruel?
- Is the first 60 seconds fun without reading instructions?

## Release blockers
Any crash, softlock, broken mobile control, dog pathing through major geometry, corrupted save, missing licensed asset attribution or harmful animal depiction blocks release.
