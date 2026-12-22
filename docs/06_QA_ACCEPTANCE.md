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
- [x] Player collision prevents walking through solid environment. (Phase 03: whole neighborhood, automated)
- [x] Camera does not clip through walls excessively. (Phase 03: never inside a solid in 20 simulated minutes)
- [x] Player can recover from out-of-bounds state. (Phase 03: the level is sealed; the safety respawn is tested separately)
- [ ] Dogs transition through intended states and do not pass through major buildings.
- [ ] A triggered chase starts, remains fair and ends correctly.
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
