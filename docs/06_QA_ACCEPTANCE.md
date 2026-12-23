# 06 — QA AND ACCEPTANCE

## Build gates
Every phase must pass:
- `npm run typecheck`
- `npm run test`
- `npm run build`
- No uncaught browser console errors in the target flow.

## Functional acceptance
- [x] Main menu starts a new game and loads a valid spawn. (Phase 07: "Chơi ngay", "Tiếp tục" and "Chơi mới" all enter at the spawn; played on Chromium and in the Pixel 7 and iPhone 15 emulations)
- [x] Desktop WASD, mouse camera, sprint, jump and interact work. (Phase 02: movement, camera, sprint and jump; Phase 05: interact teases a dog, reads the notice board, or waves. Phase 05 ran on Chromium only)
- [x] Mobile joystick, camera drag and action buttons work simultaneously. (Phase 02: emulated devices only)
- [x] Player collision prevents walking through solid environment. (Phase 02: practice yard; Phase 03: the hamlet, flooded from the spawn in a unit test and walked in the browser)
- [x] Camera does not clip through walls excessively. (Phase 02: practice yard; Phase 03: hamlet looked at in screenshots at 38 stops, not measured)
- [x] Player can recover from out-of-bounds state. (Phase 02)
- [x] Dogs transition through intended states and do not pass through major buildings. (Phase 04: walls, terrace and props of the practice yard; Phase 03: Vàng and Mực live in the hamlet, every spot a dog can reach sees a waypoint)
- [x] A triggered chase starts, remains fair and ends correctly. (Phase 04: the dog's side — warning, chase, catching by proximity, tiring, losing sight. Phase 05: teasing, alert, countdown, the safe zone outside the gate and an outcome for every ending; played end to end with keyboard and touch in emulation. Fairness is tested as rules, not yet judged by a person playing)
- [x] A player-pursuit challenge can be completed without physical harm. (Phase 05: following Mực along eight paw-print markers; the dog is never caught, the finish is a place)
- [x] Mission state and collectibles persist after reload. (Phase 06: keepsakes, missions, best scores and the worn outfit; reloaded in Chromium and in the Pixel 7 and iPhone 15 emulations. The story's flags since save version 2, reloaded in the same three)
- [x] Pause/resume and tab-hidden pause work. (Since Phase 01; Phase 07 adds the way back to the title, and the title itself only stops drawing while hidden)
- [x] Settings persist and affect runtime. (Phase 07: each setting's effect measured in the browser, and again after a reload)
- [x] Audio sliders work. (Phase 07: measured as the level at the output. Phase 08: the play's sounds and the village go through the effects slider, the tune through the music slider. The owner has listened to the game, not to the sliders)
- [x] No repeated audio spam, and nothing loud. (Phase 08: every repeating sound has a clock, tested over five simulated minutes; the loudest moment at the output is a bark, 0.51 of full scale at the starting volumes, and a limiter stands before it)
- [x] Animations blend. (Phase 08: every pair of the dogs' states and of the player's movements is held to a limit per step in tests; not watched in motion by a person)
- [x] No dead buttons or placeholder actions. (Phase 07: every control of the menus is pressed in a test with its effect asserted. "Tiếp tục" without a save is disabled and says why)

## Story acceptance (`docs/12_STORY_DESIGN.md` §14)
The prologue and Chapter 1 were checked with Phase 06, Chapters 2 to 5 and the ending with Phase 09 (2026-12-23). `tests/unit/storyChapters.test.ts` plays all of it in the hamlet up to the postcard.
- [x] The opening introduces the main character, Tí, Na, the list and the hour to be home. (The first talk, six lines; the main character is spoken to as "cậu" and has no lines)
- [x] All five chapters have a clear goal and a reward. (22 missions with the prologue and the ending, each with a line that says where to go and a pointer on the compass)
- [x] The story can be completed without repeatedly teasing dogs. (No mission of it asks for teasing at all, and a test holds every story mission to that)
- [x] At least four NPC or dog characters have dialogue or behaviour of their own. (Tí, Na, bác Tư, cô Hạnh, chú Bảy, bà Sáu and ông Lái speak; Vàng, Mực, Ú and Bông each behave by a profile of their own)
- [x] Dialogue is short, can be skipped and uses localization keys. (At most six lines of at most 120 characters; Q or "Bỏ qua" ends a talk and loses nothing; words are found by key in `viStory.ts`)
- [x] Story progress is saved after a reload. (Unit test with a fake storage; end-to-end with real reloads on the three profiles)
- [x] The free world stays open. (Nothing is locked by the story; after the ending the player walks on, which `activities.spec.ts` does on the three profiles)
- [ ] Warm, humorous, animal-respecting tone. (Written to be; not read by the owner or anybody else yet)

## Village life acceptance (2026-12-24, D-133 to D-142)
On a PC in Chromium only (D-132). "Played" means by a script through the running game, not by a person.
- [x] The way round the fields can be ridden in both directions without getting off. (Unit test on the real map; the first half of it and the eastern road also in the browser)
- [x] Nobody gets out of the world or stuck in it. (Unit tests flood the hamlet, the fields, the eastern land and the cồn; whoever is put back at the spawn on the cồn is back in the village)
- [x] The ferry crosses with player and bicycle, leaks the first time, never sinks, and comes back. (Unit test through the whole scene; one crossing with bailing in the browser)
- [x] Every pastime can be begun, done and left, with interact alone. (Unit tests of each; ferry in the browser; all six looked at in screenshots)
- [x] Three wayside dogs chase a bicycle from behind and lose. (Unit tests ride past each of them)
- [x] No animal can be hit, pushed or caught. (A test throws 90 sandals into a yard of 17 animals; none comes closer than 0.68 m. Hens, ducks and egrets make way at every speed of the player)
- [x] Nobody shares a face. (A test compares every pair; the portraits and heads were looked at in screenshots)
- [x] A save from before keeps its points and outfits. (Unit test)
- [ ] It is fun. (The owner has not played it yet)

## Device/browser matrix
What to cover: desktop Chrome, Edge, Firefox and Safari (current stable), Android Chrome on a mid-range device, iOS Safari on a recent iPhone; mouse, trackpad, touch, keyboard and orientation change.

What was covered with Phase 09 (2026-12-23, Windows 11, Core i5-12500H, Iris Xe), all of it by automated tests:

| Target | Run as | Result |
|---|---|---|
| Chromium 161, desktop | The whole end-to-end suite | Pass |
| Android Chrome | Chromium with Pixel 7 emulation (screen, touch), the whole suite | Pass in emulation. **No physical phone** |
| iOS Safari | Playwright's WebKit with iPhone 15 emulation, the whole suite | Pass in emulation, without sound (below). **No physical iPhone** |
| Chrome 159, Edge 159 (installed releases) | `npm run test:browsers`, the whole suite | Pass; two tests at the second attempt, on a busy machine |
| Firefox 162 | The same | Pass; three tests at the second attempt |
| Desktop Safari | The same in Playwright's WebKit | Pass but for capturing the mouse, which this WebKit does not grant; without sound. **Not the real Safari** |
| Keyboard, mouse with capture and by dragging | Desktop profiles | Pass; capture in Chromium and Firefox only |
| Touch: joystick, camera and buttons at once | Both phone profiles | Pass, with synthetic touches in WebKit |
| Orientation change, small screens down to 320×560 | Layout tests on both phone profiles | Pass |
| Trackpad | | Not tried |

Playwright's WebKit for Windows is built without Web Audio (D-130), so sound was not checked in WebKit in this phase; on macOS it passed in Phase 08, before the recordings were packed in a new way.

Since then the game is for the PC only (D-132): the phone rows stay as a record and are no longer a condition for a release. Before one, by hand: the whole story on a PC with the sound on, and a look at it in the real Safari if Macs matter.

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
