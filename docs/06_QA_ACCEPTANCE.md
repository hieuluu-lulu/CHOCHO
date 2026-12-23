# 06 — QA AND ACCEPTANCE

## Build gates
Every phase must pass:
- `npm run typecheck`
- `npm run test`
- `npm run build`
- No uncaught browser console errors in the target flow.

## Functional acceptance
- [ ] Main menu starts a new game and loads a valid spawn.
- [x] Desktop WASD, mouse camera, sprint, jump and interact work. (Phase 02: movement, camera, sprint and jump; Phase 05: interact teases a dog, reads the notice board, or waves. Phase 05 ran on Chromium only)
- [x] Mobile joystick, camera drag and action buttons work simultaneously. (Phase 02: emulated devices only)
- [x] Player collision prevents walking through solid environment. (Phase 02: practice yard; Phase 03: the hamlet, flooded from the spawn in a unit test and walked in the browser)
- [x] Camera does not clip through walls excessively. (Phase 02: practice yard; Phase 03: hamlet looked at in screenshots at 38 stops, not measured)
- [x] Player can recover from out-of-bounds state. (Phase 02)
- [x] Dogs transition through intended states and do not pass through major buildings. (Phase 04: walls, terrace and props of the practice yard; Phase 03: Vàng and Mực live in the hamlet, every spot a dog can reach sees a waypoint)
- [x] A triggered chase starts, remains fair and ends correctly. (Phase 04: the dog's side — warning, chase, catching by proximity, tiring, losing sight. Phase 05: teasing, alert, countdown, the safe zone outside the gate and an outcome for every ending; played end to end with keyboard and touch in emulation. Fairness is tested as rules, not yet judged by a person playing)
- [x] A player-pursuit challenge can be completed without physical harm. (Phase 05: following Mực along eight paw-print markers; the dog is never caught, the finish is a place)
- [x] Mission state and collectibles persist after reload. (Phase 06: keepsakes, missions, best scores and the worn outfit; reloaded in Chromium and in the Pixel 7 and iPhone 15 emulations)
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
