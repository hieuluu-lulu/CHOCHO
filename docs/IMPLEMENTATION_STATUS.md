# Implementation Status

- Current phase: Phase 08 complete (the sounds of the play and the village, dust, camera feedback, look-at and blending)
- Current build status: Passing
- Last updated: 2026-12-23

## Phase checklist
- [x] Phase 01 — Foundation
- [x] Phase 02 — Player controller
- [x] Phase 03 — Neighborhood (a countryside hamlet, D-045)
- [x] Phase 04 — Dog AI
- [x] Phase 05 — Chase gameplay
- [x] Phase 06 — Missions/progression
- [x] Phase 07 — UI/UX
- [x] Phase 08 — Audio/polish
- [ ] Phase 09 — Content/optimization
- [ ] Phase 10 — Release

## Phase 08 tasks (2026-12-23)
- [x] Sounds for the play, made in code (D-105): footsteps on stone, earth, grass and wood, jump and landing, the sandal's whoosh and slap, the bicycle's bell and its crash, a blip in each speaker's voice at every line of a talk
- [x] The dogs are heard: a growl when a guard dog notices, barks that never repeat at each dog's own pitch, a yelp from one that runs away, paws while it runs, panting after a run, sniffing on a trail and at a sandal (D-108). The voices are CC0 recordings of real dogs (D-116), after the owner found the synthesised ones odd
- [x] Sounds have a place: louder near, from the side they are on (D-107)
- [x] The village: wind and birds; both and the tune go quieter while a dog warns or a game runs (D-110)
- [x] Loudness in check: quiet cues are not started, at most 32 voices, a limiter before the output (D-111)
- [x] Footsteps at a pace of their own, by what is underfoot (D-109)
- [x] Dust from one pooled, instanced mesh: sprinting feet and running paws on bare earth, landings, a sandal's landing, a crash (D-112)
- [x] Camera feedback: a small jolt at a crash and when caught, a view that widens with speed; neither for whoever asked for less motion (D-113)
- [x] The player's head turns to the speaker and to the dog that matters; a question mark over a dog that has lost the player (D-114)
- [x] The bicycle clicks as it rolls, quicker the faster; it used to be silent
- [x] Every sound rendered on its own and the levels set by what that measured (D-115)
- [x] Blending: every pair of the player's movements is held to the limit the dogs' already had, which found a snap at the bicycle's saddle; getting on and off is eased now (D-114)
- [x] Tests: the sound director, the dust, the surfaces, the camera's jolt, the head, the mark over a dog, the feel of five minutes in the hamlet without a cue too often, the audio system with noise, panning, ducking and the voice limit, and in the browser on the three profiles

## Phase 07 tasks (2026-12-23)
- [x] Main menu over the village idling behind it (D-095): "Chơi ngay" or "Tiếp tục" with one press, "Chơi mới" after a question, the collection, the settings, the credits; a camera that sways over the gate and a dog that strolls through the picture
- [x] Pause menu: resume, back to the safe spawn, journal, settings, back to the title; the two that give up a running game ask first (D-099)
- [x] Settings (D-096): three volumes, camera sensitivity, inverted up and down, key hints on or off, joystick size on touch, quality (auto, low, medium, high), language (Vietnamese; English named as planned), erasing the progress. Each holds at once and is there after a reload
- [x] Quality levels with real effect (D-097): pixels drawn and shadows; "auto" lowers itself when frames come slowly
- [x] Sound (D-098): master, music and effects buses; sounds for buttons, pause, news and outcomes; a tune; all synthesised
- [x] Credits with the font's licence and the reminder about real dogs (since Phase 08 the beginning of the story instead of the licence, D-117); loading tips that rotate
- [x] Layouts for 1280×720, 915×412, 568×320, 360×640 and 320×560; touch targets of 44 px; safe areas
- [x] The hamlet is called Xóm Quẹo (D-094)
- [x] Tests: settings and their storage, the quality director, the audio system against a recording stand-in, the wiring of both, the title camera and the strolling dog, the idling world, every new screen, and end to end through title, settings, reload and back
- [x] Compass in the HUD's corner that points to where the mission leads (D-101), after the owner asked for the limitations to be fixed
- [x] English beside Vietnamese, every string (D-102)
- [x] "Tự động" raises the quality again after a while without trouble (D-103)
- [x] The end-to-end suite keeps the display awake itself (D-104)

## The story: prologue and Chapter 1 (2026-12-23, handoff v1.1, D-086)
The second half of Phase 06 as handoff v1.1 writes it. The owner's decisions on where the story met the game as built are D-086.
- [x] Handoff v1.1 in the repository: `docs/12_STORY_DESIGN.md`, rule `07-narrative.md`, the Phase 06 brief, and the lines it adds to `CLAUDE.md`, the GDD, the roadmap and the README
- [x] The story as data (D-088): three speakers, 17 lines in 8 talks, six chapters of which two have missions, four flags; the words by key in `viStory.ts`
- [x] Three people in the hamlet (D-087, D-092): Tí and Na at the crossroads by the shop, bác Tư behind his counter. They breathe, turn body and head to whoever comes near, wave at a hello, and carry a speech bubble while they have something new to say
- [x] The prologue: the friends tell of the list "Xóm Mình Có Gì Vui?" and of the hour to be home; a gust of wind takes its sheets
- [x] Chapter 1: the page before the gate of Vàng's yard is fetched (Vàng barks, or chases, as Vàng does: D-090), brought back to the friends, and bác Tư is met. Four missions, 220 points
- [x] Talks (D-089): one line at a time with the speaker's face in a mood (D-093), next and skip by key and by button, the listener stands still, a chase breaks it off, the camera comes round to the speaker
- [x] Chapters 2 to 5 named in the data and listed in the journal as still to come (D-091)
- [x] Save version 2 with the first real migration step; a save of version 1 is brought along unharmed
- [x] Touch: the interact button says "Nói", the talk has its own buttons and the game's are put away meanwhile
- [x] Tests: the story's data against its words, telling it (order, skip, break off, the page), people, talking as an interaction, the HUD, figures, the UI, the whole of Chapter 1 played in the hamlet with a reload, and end-to-end with keyboard and touch

## A wider world (2026-12-23, owner request after the bicycle)
Not a roadmap phase (D-080); the roadmap has "expand initial zone into 3 sub-areas" in Phase 09. The owner found the map small once it could be cycled across. See `docs/11_WORLD_MAP.md`.
- [x] The dike road runs on both ways, 170 m from the river to the poles east of the market; about 7,000 m² can be walked, against 2,900 m² before
- [x] East: the market behind its arch (ten stalls with seven kinds of goods, a tea stall, Chú Bảy's bicycle repair stall, a big tree) and behind it the walled yard of the communal house (gate, hall on a platform under a hipped roof with upturned corners, incense burner, festival flag, banyan, stele), with gardens to either side
- [x] West: the meadow by the river (a football field with two bamboo goals and a ball inside a loop of path, a fisherman's hut with his jetty, rack and boats, haystacks and palms), and at the end of the road the landing with the ferry
- [x] Paddies between the parts, behind a fence along the road; the ditch along the whole south side; a signpost at the village gate
- [x] Two more dogs, named after the v1.1 story (D-083): Ú at the market, who warns longest and chases; Bông by the river, who leads once round the field
- [x] Five more places to discover (13 in all), two more records and two more missions
- [x] Collision for everything; every part fenced towards the paddies; unseen barriers at the river, the ditch and both ends of the road
- [x] Waypoints for open ground from a grid (D-082); the dogs' territories do not touch
- [x] Shadows that follow the player, districts hidden beyond the haze, dogs out of view not drawn (D-081)
- [x] Tests: the whole world walked and jumped from the spawn for leaks and traps, the dogs' ground in each part, the new kit pieces, and whole games with Ú and Bông

## Bicycle and sandals (2026-12-23, owner request after Phase 06)
Not a roadmap phase (D-075). The owner found teasing a dog by waving at it too plain and asked for a bicycle to ride and sandals to throw.
- [x] A child's bicycle in front of the gate: got onto with interact, steered like walking but with a turning circle, 9 m/s at a sprint against 6 on foot; it cannot jump, and the jump button gets the rider off (D-077)
- [x] The bell: interact from the saddle sets off a dog within 7 m that sees the rider; dogs run faster after a bicycle, and away from one
- [x] Crashing into a wall at speed startles the rider for 0.7 s; being caught stops the bicycle dead. Nobody is hurt
- [x] Two sandals to throw, with F or the Ném button: aimed short of the nearest dog that sees the thrower, or beside the dog that is chasing, or straight ahead. The feet are bare for as long as the sandals are out
- [x] Never at a dog (D-076): a sandal lands beside one and is kept 0.7 m clear of every dog while it flies
- [x] What a sandal does: Vàng at peace barks and gives chase; Vàng in a chase turns off to sniff at it, which wins the chase (`escaped-distracted`); Mực fetches it, runs its round with it and drops it at the finish (D-078)
- [x] Sandals are picked up by walking over them and come back by themselves after 14 s
- [x] Tenth dog state `INSPECT_SANDAL`, listed and tested like the others
- [x] Two missions and four lessons that teach the new verbs; no change to the save format (D-079)
- [x] HUD: a throw button with the number left and saddle labels on touch; the keys in the corner where there is a keyboard; three more rules on the notice board
- [x] Models built in code: the bicycle with rolling wheels, turning fork and cranks, a rider's pose with feet on the pedals and hands on the grips, the flying sandal
- [x] Tests: bicycle, ride, sandals (with a fuzz of the never-at-a-dog rule), dog brain, whole games in the hamlet, and end-to-end rides and sandal games with keyboard and touch

## Phase 06 tasks (2026-12-23)
- [x] Seven missions as data (D-068): the controls, places, keepsakes, getting away from Vàng, following Mực, and two that unlock later; the HUD names the current one
- [x] Ten keepsakes modelled in code, picked up by walking into them, and eight places to discover (D-069)
- [x] Score rules (D-067): the total is derived from what was found, completed and won best, so repeating anything pays nothing
- [x] Challenge results: score of the run, points added, new record or the record that still stands
- [x] Cosmetic framework with four outfits unlocked by missions (D-073)
- [x] Versioned LocalStorage save with migration steps, recovery of damaged saves, protection of saves from a later version, and play without storage (D-070, D-071)
- [x] Journal (Sổ tay) from the pause menu: missions, keepsakes with hints, places, records, outfits, and erasing the progress after a confirmation (D-074)
- [x] Same on touch; panels and journal checked at 568×320, 667×375 and 320×560
- [x] Tests: save, migration and recovery, progress and anti-farming, finds in the hamlet, news and lessons, and end-to-end tests with real reloads

## Phase 05 tasks (2026-12-23)
- [x] Contextual interaction (D-058): the nearest target in reach decides what interact does; a prompt names it, with the key on desktop and on the button itself on touch; with nothing in reach the player still waves
- [x] Teasing a dog: within 6 m and in its sight; it barks its warning and then gives chase or bolts
- [x] Chase alert: a warning banner while a dog growls, a banner with a countdown while it chases, an exclamation mark over the dog in the world
- [x] Getting away (D-057, D-060): won when the dog is out of breath (the timeout), gives up looking (lost sight), is left behind outside its territory, or when the player reaches the dike road outside the gate (safe zone); lost when the dog gets there first
- [x] Following Mực (D-059): eight paw-print markers round the hamlet in 40 s; the dog leads, waits for a player who falls behind, and is never caught
- [x] Outcomes: a result panel for each of the nine ways a game ends, with the points or the reason there are none
- [x] Cooldowns and anti-farming (D-061): a dog pays once a minute and cannot be teased for 10 s after an encounter
- [x] Being caught is a fright (D-062): the player flails for 0.9 s; no contact, no harm
- [x] Notice board by the gate with the rules in five lines (D-064), readable and closable with interact
- [x] Score badge in the HUD; `GameplayHud` as the second contract between game and UI (D-063)
- [x] Same play on touch: the interact button changes to Chọc, Đọc or Đóng, and the panels fit portrait and landscape phones
- [x] Tests: unit tests for the rules, the dog's new transitions, the HUD and whole games played in the hamlet; end-to-end tests that play both games with the keyboard and with touch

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
Run on 2026-12-23 after Phase 08: macOS 26.5, Apple M4, Node 26.12.1, npm 11.20.0. Phase 05 and its reviews were verified on another machine (Windows 11, Core i5-12500H, Iris Xe).

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | Pass | 0 errors, strict mode |
| `npm run lint` | Pass | 0 errors, 0 warnings |
| `npm run format:check` | Pass | |
| `npm run test` | Pass | 1213 tests in 42 files; 1143 in 40 files before Phase 08 |
| `npm run build` | Pass | The game's own script is 345 kB (122 kB gzipped; 329 kB before); Three.js 678 kB (170 kB), React 218 kB (68 kB), CSS 35 kB. The dogs' 14 recordings are 253 kB |
| The end-to-end suite, against the build above | Pass | 113 passed, 55 skipped because desktop tests do not apply to mobile profiles and vice versa. 3.9 minutes, run as two halves of two workers side by side. With six workers following Mực by touch once ran out of time; it passed 8 times out of 8 with four |

Found while Phase 08 was built, and fixed. By a screenshot: "Giới thiệu" opened at its end on a phone held sideways, because the button there has the focus; it opens at its top now, and `menu.spec.ts` checks that. By rendering every sound on its own: a bark was quieter than a button's tick, and a jump, a thrown sandal and a dog's breath were a quarter as loud as a footstep, because noise through a filter keeps a part of its level only; the levels were set again by what the render measured (D-115). By a new test of the player's blending: getting on and off the bicycle moved every joint a quarter of the way in its first step. By the first measurement in the browser: the legs' swing gave eight footsteps a second at a sprint, a rattle; steps have a pace of their own now (D-109). By the owner, who listened: there was no bark to be heard, and once there was, it sounded odd. Recording the game's own output showed why for the first: a bark left at 0.10 to 0.14 of full scale under steps and a tune at 0.23, pressed down by a compressor that began too early and measured from the camera instead of the player. For the second the synthesised voices were replaced by recordings of real dogs (D-116). By looking: a question mark that spins is a question mark a third of the time, so it faces the camera and sways. By asking what was still silent: the bicycle, which now clicks as it rolls. By a test: dust that was timed by the frames drawn stood still in a test that draws none, and has a clock of its own.

Found while Phase 07 was built, and fixed. By the layout tests: on a 320 px wide phone two of the four quality choices were narrower than a thumb, and on the iPhone profile the language select was 34 px high; the choices now wrap and the select is drawn at 44 px. The joystick, made resizable, had grown into the buttons on the smallest upright screen. By looking: the title's menu covered the village on a phone held sideways; the settings opened scrolled to their end because the focus was on the last button; the tune's notes died away so fast that the meter read silence between them. By the end-to-end tests about themselves: a test measured buttons while their sheet was still growing in; a test of the mouse read the camera before the captured mouse had finished moving.

One failure was the machine's, not the game's: Playwright's WebKit refuses mouse clicks while the Mac's display sleeps, on any page, so every WebKit test that clicks timed out once the display had gone off. The suite now keeps the display awake itself (D-104).

Found while the limitations were fixed: the compass's distance hung below the dial, where the mission's panel lies on an upright phone, and now sits on the dial's lower rim; north's letter and the mission's pointer lay over each other whenever the way led north, and the pointer now rides outside the rim. The automatic quality waited two seconds after every three it measured, not only after a change, which made every decision take two thirds longer than written.

Found while the story was built, and fixed: the first run of the new end-to-end tests failed on both phone profiles because the test pressed the talk's buttons with a mouse click, at which the game rightly switched to its keyboard layout. The buttons now answer the touch itself, like the game's other buttons, and the test taps them with a finger. A test of the lanes counted Tí and Na as something left standing in the way; people are now exempt there, and a test of their own checks that dogs get past them. One long test of the whole chapter needed more than five seconds when the browser tests ran beside it, and has a longer limit. The stylesheet's new import was added before its file existed, which a running `npm run dev` remembers as an error until it is restarted.

Found by the tests while the world was widened, and fixed before anything was looked at: a corridor between a tree and a stall, the space behind every stall's table, a gap beside the stele and a corner behind a tree, in each of which a dog could stand without a waypoint in sight; Ú's first home, four metres from the safe road; a signpost in the straight line from the spawn to the notice board. The first measurement showed 155 draw calls at the spawn, over the budget, which D-081 brought down.

Found by the tests while the bicycle and the sandals were built, and fixed: interact and jump pressed in the same step got the rider off and straight back on; the bicycle first stood where riding straight ahead hit a pillar of the gate, and now points through it. Two end-to-end tests of the notice board were changed because the way back from the board now passes the bicycle, whose prompt may show.

After Phase 06: The first full end-to-end run failed twice, in one test on both mobile profiles: the score badge, wider now that it counts keepsakes, lay over the notice board's text at 568×320. On a phone held sideways the badge now hides while the board is read. The full suite passed after that.

The end-to-end suite covers Chromium desktop, Chromium with Pixel 7 emulation and WebKit with iPhone 15 emulation, with four workers (D-044). The tests of the controls run in the hamlet, except the one that walks into the yard's walls; the tests of the dogs' behaviour stay in the practice yard (D-046); `tests/e2e/village.spec.ts` walks the hamlet and `tests/e2e/chase.spec.ts` plays both chase games in it; `tests/e2e/progress.spec.ts` finds, reloads, dresses and erases. No console errors or warnings in any run. Firefox and desktop WebKit were not run in this phase.

The WebKit smoke test "pauses when hidden … resumes on request", which had timed out once in four runs after Phase 04, failed in the first full run of Phase 03 and in 3 of 6 repeats. The cause was in the UI, not in the test (D-053). After the fix it passed 8 times out of 8, and it passed in every run of Phase 05.

### Phase 08 acceptance
| Acceptance | Result | Evidence |
|---|---|---|
| Sound levels work | Met | The three sliders set three gains that everything passes (Phase 07, measured at the output in `menu.spec.ts`); the play's sounds go through the effects bus, the village's too, the tune through the music bus. `tests/unit/audio.test.ts` plays a cue at each setting against a recording stand-in |
| Animations blend | Met | Every pair of the dogs' ten states and every pair of the player's five movements is played through its change with no joint moving more than a set angle in a step (`DogAnimator.test.ts`, `world.test.ts`); the second of these is new and found the snap at the saddle. Not watched in motion by a person |
| No repeated audio spam | Met | `SoundDirector` gives every repeating cue a clock; a seeded five minutes of running, jumping, teasing and throwing in the hamlet never has more than 24 sounds in a second, and barks keep their distance (`feel.test.ts`). In the browser: 11 sounds in 2.5 s of walking, 18 in 2.5 s of Vàng barking and giving chase, at most 7 voices at once of the 32 allowed, none dropped |
| Performance within the measured target | Met on desktop | Table below: 60 FPS, and the draw calls are those of Phase 07 plus one for dust. Not measured on a phone |
| Ambience, footsteps, barks, panting, UI feedback, light music | Met | 23 synthesised cues and the wind (D-105), and 14 recordings of dogs (D-116), which all three browser profiles decode (`feel.spec.ts`). The owner first heard no bark and then found the synthesised one odd; the recordings have not been judged yet |
| Bark variation with a cooldown | Met | Six barks of a big dog and five of a small one, never the same twice running, each dog at its own pitch; 0.3 s between any two barks of a dog (D-108) |
| Ambience and music duck during a chase | Met | In `chase.spec.ts` on the three profiles the village's gain is under 0.7 while Vàng chases and over 0.9 again after the outcome; measured 0.45 |
| Dog sounds can be placed | Met | Loudness by the distance to the player, side by where the camera sees it (D-107), tested by their numbers |
| No excessive shake, no loud audio | Met | The camera moves 7 cm at the most and not at all for whoever asked for less motion (`feel.spec.ts` runs with that preference set); the loudest moment recorded at the output is a bark at 0.51 of full scale at the starting volumes and 0.74 with every slider at its top, and a limiter stands before the output (D-111) |
| Modest particles, comic reaction cues, look-at | Met | One draw call of dust (D-112); "!" and "?" over a dog and the player's head turning (D-114) |

Looked at in screenshots: dust behind a sprint on the dike road and at a landing, the player caught by Vàng, and the three marks over a dog side by side, the question mark from three angles. Not looked at: anything in motion, the head turning, the view widening, the jolt. Heard by the owner: a synthesised bark. Not heard by anybody yet: the recordings in the game.

### How loud each sound is (Phase 08, each cue rendered alone, full gain, before the volumes)
| Sounds | Peak, of full scale |
|---|---|
| Barks of the big dog, of the small dog | 0.54, 0.50 |
| Growl | 0.38 |
| Crash, yelp, bell, landing | 0.25, 0.25, 0.21, 0.20 |
| The UI's sounds (Phase 07) | 0.20 to 0.24 |
| Whoosh, panting, slap | 0.14, 0.14, 0.13 |
| Steps on stone, earth, wood, grass | 0.12, 0.12, 0.11, 0.09 |
| Jump, the blip of a talk | 0.10, 0.10 |
| Sniffing, paws, birds, the freewheel | 0.07, 0.06, 0.05, 0.05 |

Recorded at the output of the built game in Chromium, with the tune playing, while the player walks up to Vàng, teases it and is caught (peaks, of full scale):

| | Steps and tune | Growl | Barks | Panting |
|---|---|---|---|---|
| Starting volumes (80, 60, 80), first version of this phase | 0.23 | 0.17 | 0.10 to 0.14 | not measured |
| Starting volumes, now | 0.32 | 0.32 | 0.46 to 0.51 | 0.14 to 0.21 |
| Every slider at 100 | 0.71 | 0.69 | 0.73 to 0.74 | 0.31 to 0.53 |

### Performance (Phase 08, production build, full Chromium, 1280×720)
Apple M4 with a 60 Hz cap. Draw calls counted at the WebGL context, without the debug overlay.

| Where | Quality | Average FPS | Worst frame | Draw calls, most | Draw calls, usual |
|---|---|---|---|---|---|
| Title, five seconds | high | 60.0 | 16.8 ms | 137 | 135 |
| Spawn | high | 60.0 | 16.8 ms | 125 | 125 |
| Up the lane at a sprint | high | 60.0 | 16.8 ms | 126 | 117 |
| Vàng chases and catches, in the lane | high | 60.0 | 16.8 ms | 105 | 102 |
| Title, five seconds | low | 60.0 | 16.8 ms | 90 | 88 |
| Spawn | low | 60.0 | 16.8 ms | 80 | 80 |
| Up the lane at a sprint | low | 60.0 | 16.8 ms | 81 | 71 |
| Vàng chases and catches, in the lane | low | 60.0 | 16.8 ms | 70 | 59 |

Measured with the recordings in. The same as after Phase 07 but for one call more wherever dust is in the air. JavaScript heap was 69 to 71 MB (65 MB before). With the debug overlay on, which draws what the dogs know, the spawn is 139 calls; that is the overlay. What a phone's audio thread makes of a dozen oscillators at once was not measured: nothing was run on a real phone.

### Phase 07 acceptance
| Acceptance | Result | Evidence |
|---|---|---|
| Full flow from title to gameplay to pause, settings and results and back | Met | `tests/e2e/menu.spec.ts` on the three profiles: title, credits, collection, play, pause, settings, resume, reload, title, new game. Results are the outcome toasts of Phase 05, played in `chase.spec.ts` |
| No dead controls | Met | Every button and input of the new screens is pressed in `tests/unit/App.test.tsx` with its effect asserted. One thing cannot be pressed on purpose and says why: "Tiếp tục" without a save |
| All settings have real effects | Met | In the browser: quality `low` draws 45 calls fewer and one device pixel per CSS pixel; music at 0 measures silence at the output and at 100 measures more than at 60; sensitivity at 200% turns the camera twice as far for the same drag and "inverted" the other way up; hints off removes the key lists; joystick "Lớn" makes its base 149 px |
| Settings persist | Met | Stored under their own key; after a real reload the game draws and sounds as set, and the settings screen shows what was set |
| Vietnamese copy and control hints | Met | All strings in `vi.ts`, `viMenu.ts`, `viProgress.ts`, `viStory.ts`; hints in the HUD and in the pause menu. English in `en*.ts`: `tests/unit/strings.test.ts` holds it to the same keys and placeholders, and `menu.spec.ts` plays in it |
| Responsive layouts, touch targets, safe areas | Met | Title, settings, journal and pause measured at 568×320, 667×375 and 320×560 on both phone profiles: nothing off the screen, nothing under 44 px |
| Reduced motion | Met in CSS | The new animations are switched off under `prefers-reduced-motion`; not looked at with the preference set |
| HUD as the UI spec lists it | Met | Objective, score, prompt, banner and touch controls since Phase 05 and 06; the compass in the top left corner (D-101), tested as logic (`Guide.test.ts`), as a widget, and in the browser, where it counts 25 m to the friends and falls silent on arrival |

Looked at in screenshots: the title at 1280×720, 568×320, 360×640 and 320×560 with the dog in the picture, the settings on the same four, the credits, the collection from the title, the pause menu, and the compass at 1280×720, 568×320 and 360×640. In English: the HUD at 568×320 and the pause menu at 320×560, where two of its buttons take two lines and fit. Not looked at: the title on 915×412, the confirm dialogs, the other screens in English, anything in motion, anything on a real phone. Not heard by anybody: every sound and the tune. The owner has seen none of it.

### Performance (Phase 07, production build, full Chromium, 1280×720)
Apple M4 with a 60 Hz cap. Draw calls counted at the WebGL context.

| Where | Quality | Average FPS | Worst frame | Draw calls, most | Draw calls, usual |
|---|---|---|---|---|---|
| Title, six seconds | high | 60.0 | 16.8 ms | 137 | 135 |
| Spawn | high | 60.0 | 16.8 ms | 125 | 125 |
| Up the lane | high | 60.0 | 16.8 ms | 125 | 113 |
| Title, six seconds | low | 60.0 | 16.8 ms | 90 | 88 |
| Spawn | low | 60.0 | 16.8 ms | 80 | 80 |
| Up the lane | low | 60.0 | 16.8 ms | 80 | 67 |

Medium draws what high draws, at fewer pixels and with a coarser shadow map; on this machine both run at the cap, so what medium saves was not measured. JavaScript heap was 65 MB (63 MB before). "Auto" was never seen to lower the level on this machine; that it does is a unit test with made-up frame times. Nothing was measured on a real phone.

### The story: what was checked
| Acceptance (Phase 06 brief, story part) | Result | Evidence |
|---|---|---|
| Data-driven chapters and missions, later chapters data-ready | Met | `src/data/story.ts`, `storyFlags.ts`, four missions with the goal `flags`; `tests/unit/Story.test.ts` checks lines against words, talks that begin and end, chapters against missions; chapters 2 to 5 have titles and no missions |
| Short dialogue that can be skipped | Met | At most six lines of at most 120 characters, by test. Skipping settles what the talk settles, by unit test and end to end with Q and with "Bỏ qua" |
| Prologue and Chapter 1 can be played | Met | `Story.test.ts` plays them in the scene as the game runs it: hello, six lines, wind, page, back to the friends, bác Tư, 220 points, and the same after a reload. `tests/e2e/story.spec.ts` plays the talks with keyboard and with touch |
| The story asks for no teasing | Met | `ProgressSystem.test.ts`: no mission of a chapter is a challenge or one of the lessons `ring`, `lure`, `throw`. In the played test nobody presses interact near a dog |
| Progress survives a reload | Met | Flags in save version 2; real reloads in Chromium and in the Pixel 7 and iPhone 15 emulations |
| Migration tests pass | Met | `tests/unit/save.test.ts`: a save exactly as version 1 wrote it comes along with everything in it and no story; it is written back as version 2; a damaged version 1 save is made no worse |
| Reset works | Met | `ProgressSystem.test.ts`: flags and chapters are gone after a reset; the erase flow of `progress.spec.ts` still passes |
| No personal data is stored | Met | The save's test still holds: ids and numbers only. The story adds four ids |
| All checks pass | Met | Table above |

Looked at in the running game, in screenshots at 1280×720 and three phone sizes (568×320, 915×412, 360×640): Tí and Na by the shop, the speech bubbles over them and in front of bác Tư, the first line with Tí's happy face and one with his surprised face, the sheets in the wind, bác Tư behind his counter from the lane and from both sides, his first line, the journal with its chapters, and the box on the three phones. What they showed and was changed: the camera stood behind the listener, who hid the speaker, and now comes round over a shoulder; a string of sachets hung across bác Tư's face, and the two nearest him are short now; his speech bubble was inside the shop's roof and is under the awning now; the bubbles turned and showed their edge, and now face the camera. Not looked at: the page itself up close and with Vàng at its gate, the faces for worried, annoyed and curious, the bubbles from further than 10 m, anything in motion, and anything on a real phone. The owner has seen none of it.

### Performance (the story, production build, full Chromium, 1280×720)
Apple M4 with a 60 Hz cap. Draw calls counted at the WebGL context, without the debug overlay.

| Where | Average FPS | Worst frame | Draw calls, most | Draw calls, usual |
|---|---|---|---|---|
| Spawn | 60.0 | 16.8 ms | 133 | 125 |
| Up the lane to the shop | 60.0 | 16.8 ms | 125 | 111 |
| Talking to Tí, camera coming round | 60.0 | 16.8 ms | 99 | 96 |
| The sheets in the wind | 60.0 | 16.8 ms | 101 | 101 |
| Crossroads with all three people, looking round | 60.0 | 16.8 ms | 100 | 97 |

The spawn costs 14 draw calls less than before the story (147 at most, 139 usually), although three people were added: the player is one skinned mesh now instead of some seventeen parts (D-087). JavaScript heap was 63 MB (58 MB before). Triangles were not counted again; each person adds about 20,000 a frame with the contour, and 10,000 more in the shadow pass. Nothing was measured on a real phone, on the slower laptop, or at 2560×1440.

### A wider world: what was checked
| Claim | Result | Evidence |
|---|---|---|
| Every place can be walked to from the spawn | Met | `tests/unit/neighborhood.test.ts`: 49 named places in the three parts and on the road, the platform of the hall and both jetties |
| Nobody leaves the world, stands on water or gets stuck | Met | The same test floods the world on a 0.4 m grid, walking and jumping: every spot reached lies inside one of the parts or on the road, nothing above 1.16 m is stood on, and every spot has a way back |
| No dog loses its way or leaves its part | Met | From each dog's home, every spot it can walk to has a waypoint within 9 m in a straight line; the graphs of market and meadow are each connected and linked to nothing else; no spot reached lies on the road |
| Chases and rounds work in the new parts | Met | In the scene as the game runs it: Ú warns for more than 1.2 s, chases, and is got away from on the road; Bông leads its nine markers and waits; the road ends on the landing and at the poles |
| It still fits the budget | Met | Table below |
| All checks pass | Met | Table above |

Looked at in the running game, in 11 screenshots: the signpost at the gate, the road between the paddies, the arch, the west row of stalls with Ú and one stall up close, the gate and yard of the communal house, the hall from the side, the meadow with a goal, the hut and Bông, the fisherman's jetty with a boat. Not looked at: the east row of stalls and the repair stall, the gardens, the landing with the ferry, the hall from the front, and anything on a phone.

### Performance (the wider world, production build, full Chromium, 1280×720)
Apple M4 with a 60 Hz cap. A run on foot from the spawn east into the market and west into the meadow, turning the camera full circle at each stop.

| Where | Average FPS | Worst frame | Draw calls, most | Draw calls, usual |
|---|---|---|---|---|
| Spawn | 60.0 | 16.8 ms | 147 | 139 |
| Road east and the market | 60.0 | 16.8 ms | 117 | 91–100 |
| Road west and the meadow | 60.0 | 16.8 ms | 141 | 71–109 |

The spawn is the most expensive view there is: the gate, the parked bicycle and two districts of the hamlet at once. It leaves three draw calls under the budget of 150; a route's markers or thrown sandals there would use them. The panel counts 300,000 to 350,000 triangles a frame including the shadow pass, against about 245,000 before. JavaScript heap was 58 MB (42 MB before). Nothing was measured on a real phone, on the slower laptop, or at 2560×1440.

### Bicycle and sandals: what was checked
| Claim | Result | Evidence |
|---|---|---|
| A sandal never touches a dog | Met | `tests/unit/Sandals.test.ts`: four simulated minutes of throws at two dogs that are teased, chase and flee; no sandal in the air is ever closer to a dog than its radius plus 0.7 m. A second test throws one straight over a sitting dog and sees it pushed aside |
| A sandal sets off a dog, lures a chasing one, and is carried off by Mực | Met | Unit tests in an open field for each, and whole games in the hamlet; end to end with keyboard and touch: one sandal starts Vàng's chase, the other ends it |
| The bicycle can be ridden, left and found again | Met | Unit tests of the bicycle alone and with the player; in the hamlet a ride up the lane is faster than a sprint; end to end on all three profiles |
| The bicycle never gets into anything solid or out of the map | Met | Three minutes of random riding among walls in a unit test and 2.5 minutes in the real hamlet: never inside a solid, never out of bounds, never thrown off |
| Every new transition of a dog is listed and taken | Met | `DogBrain.test.ts`: the fuzz takes exactly the 37 listed transitions; focused tests for each way into and out of `INSPECT_SANDAL` |
| Keyboard and touch can do the same | Met | F and the Ném button, Space and Xuống xe, E and Chuông or Lên xe; the saddle's buttons are checked for size and overlap at 568×320 |
| All checks pass | Met | Table above |

Looked at in the running game: the parked bicycle with its ring, the rider from behind, in a turn and ringing the bell, a crash, the sandal in the air and on the ground, bare feet after both throws, the result of a lure, and the buttons on a Pixel 7 emulation in and out of the saddle. Not looked at: Mực with a sandal in its mouth, and the sniffing pose up close.

### Performance (bicycle and sandals, 7 s ride up the lane with two throws and the bell, production build, full Chromium)
Apple M4 with a 60 Hz cap, one run each.

| Setup | Average FPS | Worst frame | 95th percentile | Draw calls per frame |
|---|---|---|---|---|
| Desktop 1280×720 | 60.0 | 16.8 ms | 16.7 ms | 129 |
| Desktop 2560×1440 | 60.0 | 16.8 ms | 16.7 ms | 129 |
| Pixel 7 landscape size, CPU slowed 4× | 60.0 | 16.8 ms | 16.8 ms | 130 |

Ten draw calls more than after Phase 06 (119); the budget is 150. JavaScript heap was 41–44 MB. No console errors or warnings. Nothing was measured on a real phone.

### Phase 06 acceptance
| Criterion | Result | Evidence |
|---|---|---|
| Progress survives a reload | Met | `tests/e2e/progress.spec.ts`: a keepsake is picked up, the page is reloaded, and score, keepsake and journal are as before; an outfit stays on. Chromium desktop, Pixel 7 and iPhone 15 emulation |
| Completed missions, collectibles and best scores persist | Met | `tests/unit/ProgressSystem.test.ts`: everything is back on the next visit and is neither paid nor announced again |
| Migration tests pass | Met, with made-up steps | `tests/unit/save.test.ts`: the oldest save goes through every step in order, a later one only through those it lacks, and a step that fails counts as a damaged save. The format is at version 1, so there is no real older save yet |
| Corrupt-save recovery | Met | What is valid is kept, the original is set aside and the player is told; the game starts from a broken save in the browser |
| Reset works | Met | Cancelling keeps everything; confirming empties score, keepsakes and journal, also after a reload |
| No personal data | Met | The save's type holds only known ids and scores, plus the version and the time of saving; a unit test fixes the list of its fields. The game never asks for or reads anything about the player |
| Repeated triggering cannot farm points | Met | Finds count once; a challenge pays only what it adds to its record, in one visit and across reloads |
| All checks pass | Met | Table above |

Looked at in screenshots of the running game: all ten keepsakes and five outfits, a keepsake in a yard before and after it is taken, the HUD, pause menu and journal on desktop, on the Pixel 7 emulation and at 568×320.

### Performance (hamlet with keepsakes, 9 s of running, production build, full Chromium)
Apple M4 with a 60 Hz cap, one run each; not comparable with the figures from the Windows laptop below.

| Setup | Average FPS | Worst frame | 95th percentile | Draw calls per frame |
|---|---|---|---|---|
| Desktop 1280×720 | 60.0 | 16.8 ms | 16.8 ms | 119 |
| Desktop 2560×1440 | 60.0 | 16.8 ms | 16.7 ms | 119 |
| Pixel 7 landscape emulation, CPU slowed 4× | 60.0 | 16.8 ms | 16.7 ms | 119 |

With `?debug` up to 131 draw calls were seen, overlay included. JavaScript heap was 41–42 MB. No console errors or warnings. Nothing was measured on a real phone, or on the slower laptop since Phase 05.

### Review of PR #2 (Phase 05, 2026-12-23)
Three review passes read the branch: the simulation; scene wiring, world data and rendering; UI, end-to-end tests and docs. Two of them fuzzed the games (about 90 simulated minutes of random play in the real hamlet and 2 hours in an open field) and one measured the HUD's layout at 30 screen sizes. No dog got stuck in a state, no game ended twice and no dog paid twice within a minute. What they found and what was done, all rerun through the table above:

| Finding | Fix |
|---|---|
| After a respawn from the pause menu, interact in the very next step teased Vàng from the spawn, 21 m away, and the chase ended at once as won: 100 points for nothing | Reach is measured from where player and dog are now; a respawn clears the target until the dogs have looked again; nothing starts for a player in a safe zone (D-065) |
| A chase that began during Mực's game and found the player again after it started a game of its own in mid-chase, with a fresh countdown and full pay | A chase is a game only from its warning on (D-065) |
| A warning that began during another game was never shown when that game ended first | The warning is remembered whatever runs and shown when nothing does |
| On a 568×320 phone the notice lost two of its five rules and could not be scrolled; on small portrait phones the controls lay over the last rules | The card scrolls and keeps clear of the controls; smaller type in landscape, where all five rules now fit at 568×320 (D-066) |
| The warning said "back off" also after a tease, when the chase comes anyway | Its second line then says to run (D-065) |
| The score was named with `aria-label` on a paragraph, which ARIA does not allow | A visually hidden sentence (D-066) |
| The startled pose stayed for its 0.9 s when the player reset to the spawn; a jump pressed just before being caught still came during the stumble | Both are cancelled |
| The warning title had a contrast of 4.2:1 on narrow screens; a five-digit score touched the banner at 568×320; the outcome could lie under the notice; the touch prompt touched the pause button on screens under 300 px high | Darker orange (5.6:1); narrower banner; outcome drawn above; prompt closer to its button |
| Five tests could not fail for the reason they named, or did not do what their comment said; three outcomes were rendered by no test | Rewritten; all nine outcomes are rendered |
| The conventions said the games ask a dog for three things; there are four | Corrected |

Not changed: on a mouse-driven window narrower than about 560 px the control hint wraps onto the prompt for its ten seconds; every paw print collected has a screen reader re-read the whole banner; whether iOS VoiceOver keeps quiet about the countdown was not tested on a device.

### Phase 05 acceptance
| Criterion | Result | Evidence |
|---|---|---|
| Contextual interaction targets | Met | `tests/unit/Interaction.test.ts`: the nearest target wins, a dog must see the player, a busy dog is no target, a notice opens, closes, times out and closes when walked away from. In the browser: prompt "E Chọc Vàng" and "E Đọc bảng tin", and the touch button's label |
| Dog trigger interaction | Met | Teasing sets off Vàng (chase) and Mực (flight) from every state in which it is allowed and from none other; `DOG_TRANSITIONS` lists the four new transitions and the fuzz test still takes exactly the listed ones |
| Chase alert | Met | Warning banner, chase banner with the seconds left, exclamation mark over the dog; unit-tested in the HUD and seen in screenshots on desktop and three phone shapes |
| Getting away: timeout, safe zone, lost sight | Met | One unit test per outcome in an open field (`EncounterSystem.test.ts`), and in the hamlet: tease Vàng and run out through the gate for 100 points |
| Following a dog through route markers | Met | In the hamlet's simulation a sprinting player finishes Mực's round in about 13.5 s of the 40 s, steered by the waypoints and again by eight-direction keyboard input; the dog stays within about 6.6 m, which is the 6.5 m at which it stops to wait plus its braking. Marker order, timeout, leaving and giving up are tested |
| Success, failure and result feedback | Met | Nine outcomes, each with its own text; points or the seconds until the dog pays again |
| Cooldown | Met | 10 s before a dog can be teased again, 60 s before it pays again |
| No attack or harmful capture | Met | D-062; the caught pose was looked at in screenshots: the dog stands in front of the player |
| No score farming by repeated triggers | Met | Unit test: three wins in a row against one dog pay once; in the hamlet a second escape inside the minute pays nothing; Mực does not offer its round again while it owes no points |
| Both loops can be started and completed reliably | Met | `tests/e2e/chase.spec.ts` plays both from start to finish: with the keyboard on Chromium, and with joystick and buttons on the Pixel 7 and iPhone 15 emulations. Run twice in a row before the layout changes (20 passed) and in the full suite after them and after the review fixes |
| All state transitions and UI feedback are verified | Met | Dog transitions: `DogBrain.test.ts`. Game transitions: `EncounterSystem.test.ts`. What the HUD shows for each: `Interaction.test.ts` (reporter) and `App.test.tsx` (panels) |
| All checks pass | Met | Table above |

The play was looked at in the running game in 14 screenshots on desktop and 14 on the Pixel 7 emulation, plus the warning, chase and outcome on a small landscape phone (iPhone SE) and a portrait phone. Three things were changed after looking: the notice board moved from behind a utility pole to the other side of the gate; on a phone held sideways the banner and the outcome went back to the top edge, where they had covered the player; and a warning keeps its second line there.

### Performance (hamlet with the chase games, same walk as below, full Chromium)
The walk goes into Vàng's yard, so a chase with its banner, alert and outcome runs during the measurement. One run each.

| Setup | Average FPS | Worst frame | 95th percentile | Draw calls per frame |
|---|---|---|---|---|
| Desktop 1280×720 | 120.0 | 8.7 ms | 8.5 ms | 102 |
| Desktop 2560×1440 | 97.8 | 25.2 ms | 16.8 ms | 102 |
| Pixel 7 landscape emulation, CPU slowed 4× | 119.7 | 16.8 ms | 8.5 ms | 102 |

Two draw calls more than before the phase; a route adds one per marker still ahead, nine at most. JavaScript heap was 30–40 MB. Nothing was measured on a real phone.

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

GDD §9 against the hamlet: main lane and two side lanes, met; 6–10 house fronts with varied gates and yards, met (8); grocery kiosk, met; shared yard, bicycle parking, trees, poles, low walls, met; 3–5 dog homes, **not met** (2, D-052); 8–12 collectibles, met with Phase 06 (10); 3 challenge markers, **not met** (two challenges); two loops and a shortcut, met.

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
- The compass points to one spot at a time and knows nothing of walls: the way there is the player's to find. It does not point at keepsakes, on purpose (D-101), and there is no minimap.
- The English was written by the developer and read by nobody else. Signs in the world (TẠP HÓA, CHỢ, SÔNG) stay Vietnamese, as do all names.
- Changing the language reloads the page (D-102). A game with a dog that is running at that moment is lost; everything else is saved.
- The sounds were made and mixed by measurement, not by ear. The owner has judged a synthesised bark (D-116); nobody has said anything yet about the recordings, the steps, the bell, the wind, the birds or the tune.
- There are two dogs' voices for four dogs: Vàng, Mực and Bông share one at three pitches, Ú has the other. The growl is a phone recording of 0.6 s and the roughest of the files.
- A sound has a side and a distance, not a front and a back: a dog behind the camera sounds like one in front of it (D-107).
- There is one tune of four bars, ten seconds long. It goes quieter in a chase; it does not change.
- Only the player, the dogs, the bicycle and the sandals are heard. People make no sound but the blip at the start of a line, and nothing in the village does: no hens, no radio, no loudspeaker.
- Sounds have no captions (D-100). What a dog is about to do is always shown as well, by the mark over it and the banner; steps, the bell and the village are heard only.
- Dust rises from bare earth, at a landing, a crash and a sandal's landing only, and is the same at every quality level. Paving and grass raise none.
- The question mark is shown over the dog of the running game only; a second dog that searches has none.
- The camera's jolt, the widening view and the head turning were tuned by numbers and tests, not watched by a person. They are off, the head apart, under `prefers-reduced-motion`; there is no switch for them in the settings.
- Sound starts at the first press, as browsers demand, so the title is silent until something is pressed.
- "Auto" quality tries a higher level again after a while (D-103). On a machine that cannot do better, that is a few seconds of slow frames once every five minutes at the worst. It was only ever watched with made-up frame times.
- The quality levels do not change how far the world is drawn, how much grass there is or the people's triangles. A slow phone may need more than they give.
- The joystick's dead zone cannot be set, only its size; keys cannot be remapped.
- The title's camera takes nothing in its way into account. The hamlet's shot was chosen by eye; a utility pole stands in its right edge.
- Behind the title the player and the strolling dog vanish and the camera jumps when play is pressed: there is no transition.
- The dog in the title is Bông's look on a walk along the road. It is scenery: it does not sense the player and is not there once the game is on.
- Two tabs open at once do not know of each other's settings either: the one that changes last wins.
- Running the end-to-end suite on a Mac keeps its display on until the run ends (D-104).
- The story stops after Chapter 1. Chapters 2 to 5, the ending, Cô Hạnh, Chú Bảy as a person and every side story of the document are not built; the journal says "Sắp có" for the chapters.
- The main character never speaks and cannot be named; the friends say "cậu". The document's nickname and customisation are not built.
- Nothing measures the hour to be home. The friends speak of the loudspeaker; there is no clock, no loudspeaker and no evening.
- Whether Vàng barks or chases when the page is fetched depends on where Vàng is in its yard. A player who walks up from the east side of the lane may pick the page up and hear nothing, and then the "lesson in getting away" of the document does not happen.
- The document's slapstick after Vàng's bark (a bicycle falling over, a chair rolling into the lane, a neighbour calling) is not there: Vàng barks or chases, and Tí tells it taller afterwards.
- Vàng growls at whoever stands at the counter while it looks out of its gate. The talk with bác Tư goes on under the warning; only a chase breaks it off.
- Seen from the south end of the shop, the lowest sachet of a short string still touches the top of bác Tư's hair.
- People stand where they stand. They do not walk, sit, or react to a chase passing them, and the faces of the figures in the world do not change; mood is in the portrait.
- The speech bubble over somebody's head is small from more than about 15 m, and nothing on the screen points to the friends but the mission's line "Vào xóm gặp Tí và Na cạnh tạp hóa".
- The words were written by the developer. No Vietnamese reader other than the developer has read them, and the owner has not; tone is the owner's to judge.
- Talks have no voice: a line begins with a blip at the speaker's pitch and appears at once, without a typewriter effect.
- A person costs about 10,000 triangles and two draw calls, the player included. With all three in view by the shop that is 30,000 triangles more than before; it was measured on desktop only.
- The spawn view uses 133 of the 150 draw calls in the budget, and the world draws up to 350,000 triangles a frame, some 90,000 more with the three people in view. A mid-range phone will need the Low preset of Phase 09; nothing was measured on one.
- The market square is large and bare between its stalls: nobody sells or buys there yet. The only people in the world are Tí, Na and bác Tư.
- The paddies between the parts cannot be entered; a fence along the road keeps the player on it.
- Bông is white on green grass and reads well; Ú is sandy on red brick and small. Neither was looked at in motion.
- Vàng keeps its name where the v1.1 story says Vện; that is the owner's decision (D-086).
- The owner has seen the first, rejected build only. The hamlet was checked in screenshots by the developer and has not been confirmed by the owner.
- The player can hop every fence into every yard (D-047). That is intended, and it makes yards a way out of a chase; whether it is too easy has not been playtested.
- The phase's "several minutes of exploring" was simulated and walked by script, not played by hand.
- Houses cannot be entered, and gates do not open or close: every gate stands open.
- The roofs and the bamboo hedge hide the player from the camera in a few corners between a house and a fence; the camera moves in there as it does along any wall.
- One shadow map covers the whole hamlet, so shadow edges are coarser than they were in the small yard.
- One game runs at a time. A second dog that reacts during a game behaves as in Phase 04 and counts for nothing.
- Only Mực has a route, and it is always the same round. Vàng's game is always getting away.
- A dog can be teased only while it sees the player; behind a wall there is no prompt, and nothing says why.
- On the smallest portrait phones (320×560) the notice shows three of its five rules at a time and the rest by scrolling; nothing but the cut line says that there is more.
- Screen readers were not tried. The countdown is marked not to be read out every second and the score has a spoken sentence, but neither was heard on a device.
- There is one bicycle. The three in the shop's yard and the one in the village yard are scenery, and nothing says so but the missing ring on the ground.
- A parked bicycle blocks nobody and can be walked through (D-077).
- The bicycle cannot jump, so it cannot follow Mực's round where that needs no jump either way; it was not checked whether the whole round can be ridden.
- A sandal that lands near Mực while Mực cannot see the thrower is fetched, and dropped again at once if Mực has no round to run.
- How the bicycle steers, how fast dogs run after it and how far a sandal flies were tuned by scripts and screenshots, not by a person playing; nothing was tried on a real phone.
- Nothing is bought with the score; outfits come from missions.
- Two tabs open at once do not know of each other: the one that saves last wins.
- Progress lives in one browser. It cannot be exported, and clearing the site's data deletes it.
- Outfits change colours only.
- Score values, mission order and where the keepsakes lie have not been playtested by a person.
- The practice yard has no safe zone, no route and no notice. Dogs can be teased there and Vàng's chase is scored; Mực just runs.
- The camera does not turn with the player. Along the back lane a player who does not turn it sees the fence and not the next paw print; the banner still counts the markers.
- Paw prints are small from far away; the ring on the ground marks only the next one.
- Whether 40 s, 6 m and the two cooldowns feel right has not been playtested by a person. A scripted sprinting player needs about a third of the time.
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
- Waving has no effect on anybody; it is what interact does with nothing in reach.
- Leaving the play area respawns the player without a message; feedback comes with the later UI phases.
- Ramps are not supported, only steps.
- The hamlet draws about 200,000 triangles per frame including the shadow pass. That has only been measured on desktop hardware and in emulation; a real phone may need the Low preset planned for Phase 09.
- Cel shading and the contour are used on the character only, not on the scenery.
- The character's look is a matter of taste and has been reworked once on the owner's feedback; it has not been confirmed yet.
- Keys cannot be remapped (D-100).

## Blockers
- None.

## Next phase readiness
Phases 01 to 08 pass their gates. Nothing of the game has been played by a person other than through scripts and screenshots, and of its sounds the owner has judged the synthesised barks only, which are gone: before Phase 09 is the moment for the owner to play ten minutes with the sound on, because how it sounds is the one thing no test here can say. What comes next:

- **Phase 09 (content and optimization)**, which is next in the roadmap. The wider world of D-080 is its content in part already. The quality levels change pixels and shadows only (D-097); a phone will want less grass, fewer triangles in the people and a shorter view, and nothing has been measured on one.
- **More of the story.** Chapter 2 (Na's shortcuts, Mực leading to a hidden yard) needs nothing new but its talks, two shortcuts to mark and a mission; Chapter 3 is Bông's round, which exists. The world has the places for the rest: the yard of the communal house, Chú Bảy's stall, the ball on the field.
- If a sound does not please: a synthesised one is a few lines in `src/game/audio/soundCues.ts`, and a recorded one a file in `public/assets/audio/` with its loudness in `recordings.ts`. A new file needs a licence and a line in `ASSET_CREDITS.md` (rule 03).
