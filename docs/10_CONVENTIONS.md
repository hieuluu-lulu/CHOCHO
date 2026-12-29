# 10 — FOLDER AND ASSET CONVENTIONS

## Source layout
Folders are created when a phase needs them; the full target tree is in `docs/02_TDD.md` §2.

| Path | Responsibility | May import from |
|---|---|---|
| `src/main.ts` | Entry point, calls `bootstrap()` | `app` |
| `src/app/` | Composition root and the status store shared with the UI | everything |
| `src/game/` | Lifecycle, loop, input, physics, navigation, entities, systems, camera, rendering, assets, world, debug | `data`, `utils`, the `GameScene` types |
| `src/scenes/` | Scenes implementing `GameScene`, assembled from `game/world` | `game`, `data`, `utils` |
| `src/data/` | Tunable data (palette, controls, player, camera, dogs, encounters, bicycle, sandals, collectibles, missions, outfits) | nothing |
| `src/utils/` | Small helpers without game knowledge | nothing |
| `src/ui/` | React DOM overlay, strings and styles | `data`, `utils`, and the types in `game/GameStatus`, `game/GameplayHud`, `game/ProgressView`, `game/input/VirtualControls` and `app/gameStore` |
| `tests/unit/` | Vitest | |
| `tests/e2e/` | Playwright, against the production build | |
| `scripts/` | Asset generation | |

ESLint enforces the two important boundaries: the game never imports React, `ui` or `app`; the UI never imports Three.js or game internals.

## Runtime ownership
- `Game` owns the lifecycle and is the only publisher of `GameStatus`. The UI renders that status and calls back `resume`, `start` (retry) or reload.
- `InputManager` merges keyboard, mouse, touch and HUD into one `PlayerActions` object per simulation step. Adapters write to `ActionState`; nothing else listens to input events. The HUD only sees `VirtualControls`.
- Input is accepted only while the game runs. Pausing, or losing focus, drops everything that is held.
- `GameLoop` calls `update(dt)` with a fixed 1/60 s step and `render(alpha)` once per frame. Gameplay state changes only in `update`.
- Per-frame state never goes through the store or React.
- A hidden tab pauses the game and the player resumes explicitly. A lost WebGL context pauses it until the browser restores the context.

## World and collision
- Player forward is local negative Z. Yaw follows `Object3D.rotation.y`; yaw 0 looks along negative Z.
- `CollisionWorld` holds upright boxes and cylinders above the land, whose height a `Terrain` tells (`heightAt`; flat at y = 0 where nobody says otherwise). Only buffaloes and the like move in it (`addMover`). Never write 0 for the ground: ask `terrainHeight` or `groundHeight` (D-133).
- The land outside the hamlet is data: a `Way` is a line of nodes with heights, a `Rise` a hill or an island, a `Hollow` a lake. `createLandscape` draws what `Landscape` tells feet and wheels. Put buildings on it with `onLand`.
- Build areas with `WorldBuilder`. `place(origin, prop => …)` builds one prop in its own coordinates, shapes and colliders together, then turns and moves both into place. `build()` bakes each surface into one mesh.
- Reusable pieces live in `src/game/world/kit/`: walls, hedges and fences, gates, country houses, sheds, plants, bamboo, palms, farmyard and field props, pond, well, shrine, utilities. Add to the kit instead of placing loose boxes.
- The parts of the world and the ways between them are described in `docs/11_WORLD_MAP.md`; `buildMarket.ts` and `buildRiverside.ts` build the two along the old road, `src/game/world/countryside/` everything beyond, `barriers.ts` has the unseen walls and the fences that can be looked over.
- An area is an `Area` (`src/game/world/Area.ts`) built by one function, and `AreaScene` runs it. The hamlet is in `src/game/world/neighborhood/`: `layout.ts` holds the map and its lines, `compoundPlan.ts` the house compounds as data, one `build…` file per district, `ground.ts` the ground plan, `neighborhoodDogs.ts` the dogs' waypoints and homes. Put a number that two files need into `layout.ts`.
- A solid ends at 1.16 m or lower (a jump gets on top) or at 2.4 m or higher (it keeps the player out), never in between. Fences, hedges and low walls are 1 m.
- Use `prop.barrierBox` for what must stop a body without being seen: water, and the air above a low fence at the edge of the map. The camera and lines of sight ignore it.
- Nothing may leave a pocket that the player can get into and not out of, or a spot from which a dog sees no waypoint. `tests/unit/neighborhood.test.ts` floods the map from the spawn and checks both; run it after moving anything.
- A shape's surface is `plain` (vertex colour only) or `plaster`, `brick`, `roof`, `wood`. Textures are projected at real-world scale by `applyBoxUv` or `applyRidgeUv` and multiplied with the vertex colour; use `PALETTE.white` to leave brick and roof tiles untinted.
- Shading follows the geometry's normals: boxes are crisp, turned shapes are smooth. Facet something on purpose by giving it flat normals.
- Prefer turned profiles, skins (`loft`, `skin`), rounded boxes and layered detail over bare boxes and cylinders.
- `shaded(geometry, tone)` gives a shape light and dark, moss or soot of its own, multiplied with the colour of the part. The factors count in linear light: 0.5 is a slight shade and 0.2 a dark one. Use `mottle` for blotches and `blend` between tones; plaster and brick boxes as high as a wall are worn without being asked (D-160).
- Leaves, grass, straw and bark are pictures of the sheet, `CELLS` in `foliage/atlas.ts`: `Leaves.card` and `ribbon` for single ones, `addClump` for a bush or a part of a crown, `wrap` for a trunk. They go in with `prop.sheet`. After changing `scripts/generate-foliage.mjs`, run it and look at the sheet.
- Thatch is `addThatch`, clay walls `createEarthWalls`, an awning `addCanvas`, round tiles along eaves and ridges `addTileEnds` and `addRidgeTiles`.
- Decoration without colliders must stay outside the playable bounds below 2 m. `tests/unit/world.test.ts` checks the surroundings. The one exception is the leaves of a banana plant, which hang to about 1.6 m and are brushed through (D-056).
- Characters are upright round bodies. Ledges up to `stepHeight` are walked up. The land may slope; a solid has a level top.
- Key bindings, look speed and joystick values are in `src/data/controlsConfig.ts`; movement and camera values in `playerConfig.ts` and `cameraConfig.ts`.
- Wall lips may protrude at most the player radius minus the camera clearance (0.12 m), or the camera moves in when walking along the wall.
- Use seeded randomness (`createRandom`) for anything scattered, so the world is the same on every visit.
- `Area.pose(time, around)` is told where the player is: the hamlet keeps its shadows there and hides districts beyond the haze (D-081). Nothing may rely on a district far from the player being visible.
- Character colours are in `src/data/playerColors.ts`. Characters are cel-shaded and get a contour around the silhouette: contours draw after the scenery without writing depth, bodies draw last, so no line crosses a joint.

## Dogs
- A dog is four parts with one job each, in `src/game/entities/Dog/`: `DogBrain` decides (the state machine), `DogNavigator` finds the way, `DogBody` moves, and `Dog` ties them together. None of them has a mesh. `DogPackView` shows the dogs with `DogCharacter` and `DogAnimator` and only reads them.
- `DOG_TRANSITIONS` in `DogBrain.ts` lists every change of state there is. Add a transition there first; a test fails if the brain takes one that is not listed, or never takes one that is.
- Behaviour is data: add a dog as a profile in `src/data/dogs.ts` and a look in `src/data/dogLooks.ts`. Values shared by all dogs are in `DOG_AI_CONFIG`.
- A scene gives dogs their ground as data, as `src/game/world/practiceYardDogs.ts` and `src/game/world/neighborhood/neighborhoodDogs.ts` do: waypoints at every corner a dog has to turn, the area dogs keep to, and where each dog lives. Links between waypoints are derived, never listed. `tests/unit/practiceYardDogs.test.ts` shows what to check: every free spot can walk straight to a waypoint, and no single waypoint is the only way through.
- `NavigationSystem` and `DogAISystem` in `src/game/systems/` are shared by all dogs of a scene. Step the dogs after the player in `update`, and call `releasePlayer()` whenever the player is put back at the spawn.
- Dogs stay on the ground at y = 0. Anything higher than 0.12 m is a wall to them.
- Dog code must not allocate per step. Routes, senses and intents are reused objects.
- `?debug` draws the graph, the radii, the routes and the states into the world.

- A dog that lies in wait for bicycles has an `ambush` in its profile and stands in `countryDogs.ts`, with waypoints and a `NavigationSystem` of its own: `DogPlacement.nav` (D-139). Its chase has to be one from behind that a bicycle wins; `tests/unit/waysideDogs.test.ts` rides past each of them.

## Pastimes and animals
- A pastime is something to do in the village besides teasing dogs: a class in `src/game/pastimes/` that implements `Pastime` and is simulation only, a view in `src/game/entities/Pastimes/`, its numbers and id in `src/data/pastimes.ts`, its words in `viPastimes.ts` and `enPastimes.ts`, and where it is in `neighborhoodPastimes.ts`. `PastimeStage` in `src/scenes/` puts them together and turns their events into sounds, movements and lessons (D-137).
- One runs at a time (`PastimeSystem`), interact is its button, and walking away ends it. A second thing to do is `other`, on the key of the sandals (D-159). None can be lost, none pays for repeating it. While one carries the player (`carries`) there is no walking, riding or throwing.
- Animals that go about by themselves are placed in `neighborhoodAnimals.ts` and moved by `FaunaSystem`. They make way for the player and are never a target. A new kind needs a size in `ANIMAL_CONFIG.size`, so that whatever is thrown passes beside it.
- An animal is modelled like the dogs, not put together from cylinders: `smoothHull` draws a skin over the cross sections of a trunk or a head, `smoothLimb` over the stations of a leg or a tail (`animalShapes.ts`), and the coat is painted by where a point is on the whole animal (`catCoats.ts`), so that no joint shows (D-256). Look at a new one from all sides, in every pose, before it goes into the village.
- What a pastime needs the player to sit on is a `Seat`; what is held in a hand goes through `Hands`. A pastime at the pagoda is never a joke (D-151).
- People without a name are *folk* (D-145): a `FolkGroup` in `marketFolk.ts`, `fieldFolk.ts`, `pagodaFolk.ts`, `isletFolk.ts` and so on, listed in `neighborhoodFolk.ts`. Each has a task from `src/data/folk.ts` or a route. A group is what is drawn together, so keep it to people who are seen together, forty at most. A new task needs a pose in `folkPoses.ts`. `tests/unit/Folk.test.ts` walks every route and fails on one that leads through something solid. A task that leaves hands and feet free goes into `NIMBLE` in `Folk.ts`: such people make way for the bell (D-154).
- What a field holds is a `CropId` per plot; a new crop is a line in `src/data/crops.ts`.
- Water with fish that can be seen is a line in `neighborhoodWaters.ts`.

## Chase games and interaction
- `EncounterSystem` in `src/game/systems/` owns the three kinds of game (`escape`, `pursuit`, `run`) and the cooldowns. It judges how well a run went and asks a `ChallengeLedger` what that pays; the score belongs to `ProgressSystem`. It never moves a dog: it listens to `DogAISystem`'s transitions and asks a dog for one of four things, `tease`, `leadAlong`, `callOff` and, when the player reaches a safe zone, `releasePlayer`. A fifth, `inspect`, is asked by the `SandalSystem`. A chase is a game only from its warning bark on, and nothing starts for a player who stands in a safe zone. A new way for a game to end is a new `EncounterOutcome` in `src/game/GameplayHud.ts`, with its text in `vi.ts`; TypeScript then points at every place that has to know it.
- `InteractionSystem` decides what interact means where the player stands. A new kind of target goes there, with its action in `InteractionAction`. It measures reach from where things are now, and after `reset()` it offers no dog until the dogs have looked again: what a dog sensed is one step old, and older than a respawn.
- What an area adds is data on its `Area`: `encounters` (safe zones, a route of markers per dog id, and `runs` against the clock with a post, markers, a time limit and perhaps a bicycle to lend) and `notices`. A new run also needs an id in `RUN_IDS`, for its record, and its words under `play.runs`; `tests/unit/runs.test.ts` checks that its markers are on open ground and that the time is fair. The hamlet's are in `neighborhoodPlay.ts`; `tests/unit/neighborhoodPlay.test.ts` checks that every marker can be stood on and that a dog can run from each to the next.
- Points, ranges and times are in `src/data/encounters.ts`.
- Order within a step: the talk (which takes interact and skip while somebody speaks), player (on foot or on the bicycle), lessons, interactions, interact and throw, dogs, encounters, sandals, exploration, story, news, HUD report. Put the player back at the spawn through `AreaScene`'s one way of doing it, which gives up the game before the dogs let go.
- `HudReporter` publishes a new `GameplayHud` only when a value in it changed. Do not put anything into it that changes every step.
- Nothing in a game touches the dog, and nothing is thrown at one: games end at places and by distance (D-059, D-062). A sandal is thrown to land beside a dog (D-076).

## Bicycle and sandals
- `RideSystem` owns the area's bicycle and who is on it. While riding, `Bicycle` moves and `PlayerController.carry` takes the player along, so that everything else still asks the player where they are. An area names where its bicycle stands (`Area.bicycle`), or has none.
- The bicycle's measures that its rider needs (saddle, grips, pedals) are in `bicycleShape.ts`; the model and the rider's pose both read them. `PlayerAnimator` puts feet on pedals and hands on grips by solving each limb; the cranks are not interpolated, so that feet and pedals agree.
- `SandalSystem` owns the sandals. The rule that matters is in `#fly`: a sandal in the air is kept `clearance` away from every dog and every other animal (`Bystander`), and whoever stands beside an animal throws the other way. `tests/unit/Sandals.test.ts` throws at running dogs and into a yard full of animals, and fails if one comes closer. Do not add anything that is thrown without that guarantee.
- What a dog does about a sandal is a state of its brain (`INSPECT_SANDAL`), entered through `Dog.inspect`. A sandal's effect is decided where it lands, not where it was aimed.
- A new thing to do with the bicycle or the sandals that the player should discover is a lesson id in `src/data/missions.ts` and a line per device in `viProgress.ts`.

## Title, settings, quality and sound
- The game's phases are in `GameStatus`. After loading comes `title`: `Game.play()` enters the game and `Game.toTitle()` leaves it, and the scene is told by `present('title' | 'play')`. Behind the title an `AreaScene` runs `#idle` instead of a step of play: whatever must not count there (finding, learning, scoring, the HUD) is simply not in it. How an area looks behind the title is data on it (`Area.title`, a `TitleShot`).
- A setting is a field of `GameSettings` in `src/data/settings.ts` with a default, a row in `SettingsScreen.tsx`, a string in `viMenu.ts` and, unless the UI itself reads it, a line in `src/app/wirePreferences.ts` that applies it. `SettingsStore` reads leniently, so a new field needs no migration: a stored value that is missing or makes no sense is its default. Settings are not part of the save (D-096).
- A level of quality is a `QualityPreset`. `Game.setQuality` applies the pixel ratio itself and hands the rest to the scene (`GameScene.setQuality`, which `AreaScene` passes on to its `Area` and to whoever draws people, dogs and things). To make a level cheaper, add a field to the preset and apply it there; `tests/unit/quality.test.ts` holds the levels to showing no less than the one below, and the haze to ending before the world does; `QualityDirector` only chooses levels.
- A sound that is not a dog's voice is a few voices in `src/game/audio/soundCues.ts`, each a `Tone` or a `Hiss` (noise through a filter), played with `AudioSystem.play`. Menu buttons tick by themselves (`wireSounds`); a button says otherwise with `data-sound="confirm"`, `"back"` or `"none"`. A sound that cannot be synthesised, as a dog's voice cannot (D-116), is a recording: cut to a 16-bit WAV file, 24 kHz, one channel, faded at both ends, with its peak at 0.9, then packed into `public/assets/audio/` by `node scripts/compress-recordings.mjs <folder>` (D-126); its name and loudness in `recordings.ts`; its source, licence and cut in `ASSET_CREDITS.md`. `tests/unit/recordings.test.ts` holds the files to all of that. A voice of somebody who speaks or chants is a recording as well, never synthesised. A long one may have 16 kHz and goes into a batch of its own (`BATCHES`), so that the dogs do not wait for it. AAC and Ogg are not decoded by every browser. `tests/unit/audio.test.ts` keeps every note short and its level at 0.25 or below, 0.3 for a hiss. The level written is not the loudness heard: a filter keeps a part of the noise only. Render a new cue on its own and read its peak (D-115): 0.5 is a bark's, 0.2 for something that happens once, 0.1 for a step, 0.05 for what repeats many times a second.
- Sound that belongs to the screen (an outcome, news, pausing) is triggered from what the game publishes (`wireSounds` listens to the HUD and the status), not from React components.
- Sound that belongs to the world, and everything else that is felt and not scored (dust, the camera's jolt, the widening view, where the player looks), is in `src/scenes/FeelStage.ts`. It runs after each step, reads the systems and changes none of them. Something that happens once calls a method of it from the scene (`crashed`, `rang`, `dogChanged`); something that lasts is read in its `step`. Every sound goes through `SoundDirector`: `near` for the player's own, `at` for one with a place, and a `key` with `every` for anything that could repeat, so that it cannot come faster than that. A recording that goes on and on is asked for with `held: true` about ten times a second for as long as it is wanted, and fades by itself when nobody asks (D-152). Nothing there may use `Math.random` or the render clock: it has a seed, and tests replay it.
- What a caught player goes through is split in three: `DogBrain` decides how long a dog holds on (`TUG`, `DOG_AI_CONFIG.tugDuration`) and whether it has a scrap (`hasTrophy`); `src/scenes/BiteStage.ts` turns, holds and launches the player and draws the cloth; `FeelStage` makes it heard. Poses are in `tugPoses.ts` and in the moods `tugging`, `proud` and `parading` of `DogAnimator`. What a dog carries hangs on `DogCharacter.mouth`, what the player wears on a bone with `Figure.attach`.
- A new ground to walk on is a `Surface` in `createGround.ts`, told from the plan in `surfaceOf`, with a step cue in `FeelStage`'s `STEPS`.
- A new dog needs a `voice` in its profile: whether it has a big or a small dog's barks, the pitch they are played at, which stays between 0.85 and 1.2 so that it is still a dog, and how loud it is.
- Every string exists twice: in `vi*.ts` and in `en*.ts` under `src/ui/strings/`. `en` has the type of `vi`, so a missing key does not compile; `tests/unit/strings.test.ts` also holds both to the same placeholders. Components read `strings` when they are loaded: the language is that of the visit, and changing it reloads the page (D-102). Names of people, dogs and the hamlet are not translated.
- Where a mission leads is decided in `GuideSystem` by the kind of its goal; a new kind of goal needs a case there, or the compass shows no pointer for it. What the compass shows is its own contract, `CompassView`, with a store of its own: nothing that changes while the camera turns goes into `GameplayHud`.
- In the end-to-end tests the game is entered through the title with `startGame` or `pressPlay`, and a reload goes through `reloadGame`. Measure a layout only after its sheet has come to rest: panels grow a little as they come in.
- Playwright's WebKit takes no mouse clicks while a Mac's display sleeps. The suite's global setup (`tests/e2e/keepAwake.ts`) keeps it awake for the length of the run.

## Story and people
- The story is data: who speaks and the chapters (`STORY_CHAPTERS`: lists of missions) in `src/data/story.ts`, the talks in `src/data/dialogues.ts` (`DIALOGUES`: who can be asked, `after` which flags or `since` which mission has opened, its lines, which flags it settles, what happens in the world when it ends). Of somebody's talks the first that still settles something is told, then the last that holds: chatter goes behind what it comments on. The words are in `src/ui/strings/viStory.ts`, found by a line's `textKey`. `tests/unit/Story.test.ts` fails on a line without words, words without a line, a line over 120 characters and a talk that never ends.
- What has happened is a flag in `src/data/storyFlags.ts`, kept by `ProgressSystem`. A new beat of the story is a flag, a talk that grants it and a mission that waits for it. Never rename a flag, a line or a chapter: flags are in saves, and all three are keys of the strings.
- No mission of the story may ask for teasing, startling or chasing off a dog (D-086, D-119). `tests/unit/ProgressSystem.test.ts` holds every mission in `STORY_CHAPTERS` to that: no game but a run or following Bông, and none of the lessons `ring`, `lure` and `throw`. `tests/unit/storyChapters.test.ts` plays the whole story to the postcard.
- `StorySystem` tells the story: which talk somebody has by how far it has got, the line being said, the page to be found. It decides nothing about dogs. `StoryStage` in `src/scenes/` puts it into a scene together with `VillagersView` and `StoryView`; `AreaScene` asks it who listens, and breaks a talk off when a dog gives chase or the player is put back at the spawn.
- Where people stand and what lies about is on the `Area` as `story`; the hamlet's is in `neighborhoodStory.ts`. A thing that lies about (`StoryThings`) names the flag that finding it sets, and is there while its mission is open. Somebody in the open is `solid` and gets a collision cylinder; somebody behind a counter is not.
- A person is a `Figure` built from a `FigureLook` in `src/data/figureLooks.ts`: one skinned mesh and its contour (D-087). A new person is a look and a speaker id; a new piece of clothing or hair is an option of the look, built in `figureModel.ts` and skinned to one bone. Skinned meshes are not culled by the renderer: whoever shows them culls them (`ViewCuller`).
- Everybody has a face of their own: a `FaceLook` in `src/data/faceLooks.ts`, from which both the figure (`figureFace.ts`, `figureSkull.ts`) and the portrait (`PortraitFace.tsx`) are made (D-135). A test fails if two share one. What does not move (nose, ears, beard, spectacles) is in `figureFace.ts`; brows, eyes, cheeks and mouth are painted by `FeaturePainter` in `Figure/face/` (D-303).
- An expression is a row in `src/data/expressions.ts`, as what differs from `calm`. New ones go to the end, since friends are told their number: raise `EXPRESSION_COUNT` in `shared/village.ts` and `PROTOCOL` with it, and name it in `src/studio/assets/faces.ts`. Call `feel(expression, seconds)` on a `Figure`, or `feel(index, expression, time, away)` on a `FigureCrew`; never set the shape of a face by hand. Whoever shows people decides from the simulation what they feel, in a function without state of its own like `feelingOf`.

- An evening of the story (`EVENING`, `FESTIVAL` in `src/data/story.ts`) begins with a flag, ends some time after another one, and says how dark it gets: `dusk` is 0 by day, 1 in the evening and 2 at night. Whatever has a colour of its own under the sky takes it from `daytime.ts` (`daytimeColors`, `colorAt`), with one for each of the three. Such an evening is a `hold` on the clock and no time of its own; a mission that `awaits` a flag like `morning-after-list` begins once the sun is up again (D-216).
- People may stand somewhere else for an evening: `gathering` in the area's story. They go there only while the player is more than `STORY_CONFIG.unseen` away from both places, and `VillagerBodies` moves what one bumps into. At night they are in their `beds`. Ask `Villager.placement` where somebody is, never the area's list.
- Light at night is painted: `CandleLight` has the glow in the air and the pool on the ground. Do not add a lamp to the scene for it (D-210).
- A thing of the story with a `note` hands over that notice when it is found. All things but arrows count for friends who are looking for them too (`isShared`, D-208). `FIND_COUNT` in `shared/village.ts` is how many there are: raise it, and `PROTOCOL`, with every new one.

## Day, night and home
- The time is `DayClock` on the `ProgressSystem`. Ask it for the `part` of the day or `dusk`; never keep a time of your own. `DayStage` lets it go on and says whether the village is `asleep`: at night, unless somebody's story holds the clock or everybody is at the river.
- Whoever comes or goes with the night asks `Hush`: `asleep` for whether, and `sees(x, z)` for whether the player would see it. Nobody vanishes before the player's eyes: whoever is out walks home (`Homecoming` for the crowd, `VillagerRounds` for the people of the story), along `HomeRoads`, to a door that `DoorWatch` opens. When they set off is in `src/data/evening.ts`, and so is when the landings close. A solid that belongs to somebody who is away is sunk far below the ground, not removed.
- Whoever is outdoors asks `Hush` for `storm` as well: nobody new stays in the rain. People of the crowd need nothing (`Sheltering`); a team of a pastime goes through `Homegoers`, is `Drenchable`, and is shown wet and startled by `DrenchedCrew`. A roof under which strangers may stand is listed in `PUBLIC_ROOFS` (`homeRoads.ts`); eaves are found by themselves. Whether something is overhead is `isCovered`, and what rain falls on is `CollisionWorld.skyHeight`.
- A new person of the story needs a bed (`NEIGHBORHOOD_BEDS`) that can be walked up to and that no dog who gives chase lives at, a line in `ROUNDS` (`src/data/rounds.ts`) if they are out by day, and a talk with `abed: true` of two lines: the first is also said before any news. A test fails without them.
- Whoever is new in the village and has their feet on the ground is a `Passerby` and joins with `FolkSystem.join()`, or they will not hear the bicycle bell (D-306). `tests/unit/bell.test.ts` rides over every road and names whoever is hit.
- A pastime with somebody at the other end is out of reach while `exchange.isDeserted(spot)`; one without anybody (fishing, the kite, the bell) is open all night.
- A lamp is a `prop.glow`, and a lit window or a pool on the ground its like, wherever the thing itself is built; `NightLights` draws them all, and no light source is added (D-210, D-217). Windows of houses go dark while the village sleeps, the player's own does not.
- What stands in the rooms at home is in `homePlan.ts`, measured from the house. A house that one goes into is an `OpenHouse`: it knows its rooms, its light, and what of it is drawn from how far. Only the player's own is baked apart as a whole; of a friend's house that is done with the rooms, and the outside belongs to its block, which saves six draw calls a house. Its walls and its roof are there for the camera too (D-248).
- A friend's house is a plan in `neighbourPlan.ts`: its size, its rooms, its furniture and who else lives there. `neighbourRooms.ts` builds it and `neighbourHomes.ts` finds the beds and the stools. `tests/unit/neighbours.test.ts` walks to every bed and fails on furniture in a doorway.
- A house of a hamlet is a line in `hamlets.ts`; it gets its door and its beds by itself.
- What can be bought for the home is a line in `src/data/furnishings.ts`, a model in `furnishingModels.ts` and its words; what grows in the garden a line in `src/data/garden.ts`, its models in `entities/Garden` and its words. Both are told to friends as one number, by their order there, whose limits are in `shared/village.ts`: only ever add to the end of a spot's things or of the crops, and raise `PROTOCOL` (D-227, D-232).
- What grows or gets hungry counts days, not seconds, and changes when a day turns. Nothing withers, runs away or falls ill (rule 07, D-229, D-233).
- The puppy is no dog of the village: `DogAISystem`, missions and hidden missions do not know of it. A new trick is a line in `src/data/puppy.ts` and a pose in `entities/Puppy` (D-234, D-236).
- `{name}` in a line is the player's name, twelve letters at most: `Story.test.ts` measures lines with the longest one.

## Games at a board
- The rules are pure functions over a plain board and return what is moved as a list of steps (`mandarin/rules.ts`). The pastime, the picture and whoever plays for the village all use the same ones. `mandarinRules.test.ts` plays two hundred games at random and counts the stones after every move.
- Among friends send the history, not the board, and let every window work it out (D-241). A digit of it is never given another meaning without a new `PROTOCOL`.
- Whoever of the village plays along is there by day and goes to bed like everybody else: ask `Hush` (D-240).

## Hidden missions
- They are data in `src/data/secrets.ts`: what is done (`deed`), where, for how long or how often, and how close a friend has to be who does the same. The riddle and the name are in the `Progress` strings, the places on the `Area` as `secrets`. Only ever add to the end of the list: the ids are in saves.
- `SecretSystem` judges `Doings`, a plain description of what somebody is up to; `SecretStage` fills one in for the player and one for every friend from their reports. A new kind of deed is a field there, a case in `isDoing`, and a field of the report if friends have to see it.
- None may need a dog to be teased, startled or chased, and at least twelve must be possible alone: that is what `old-list-long` asks for.

## Progress and saving
- `ProgressSystem` (`src/game/systems/`) is created once in `bootstrap` and outlives the scene. It stores facts; the score, the state of missions and unlocked outfits follow from them. Never add points directly: add a fact that counts once, or a challenge with a best score (D-067).
- What there is to find and do is data: `collectibles.ts`, `missions.ts` and `outfits.ts` in `src/data/`. Where it lies is on the `Area` as `finds`; the hamlet's is in `neighborhoodFinds.ts`. `tests/unit/exploration.test.ts` checks that every keepsake and place is there once and can be reached.
- Ids of keepsakes, places, missions, lessons, challenges and outfits are written into saves. Never rename or reuse one. An id the game does not know is ignored on loading.
- To change the save format: append a step to `SAVE_MIGRATIONS` in `src/game/save/saveSchema.ts`, which raises the version by itself, and add a test with a real save of the version before, as `tests/unit/save.test.ts` has for version 1. Never change a step that was released. The format is at version 6 (D-088, D-190, D-209, D-215, D-228).
- Only `SaveStore` touches LocalStorage, and it lets no storage error out. Save ids and numbers, nothing about the person who plays.
- `restart()` on `Game` and `GameScene` starts the running scene over after the progress was erased. A system that remembers anything about the visit has to be reset there.

## UI
- Styles are split by concern in `src/ui/styles/`: `base.css` (font, colour tokens, reset), `screens.css`, `widgets.css`, `hud.css`, `play.css` (score, objective, banners, news, outcome, prompt, key hints, notice), `journal.css`, `story.css` (the dialogue box, chapters in the journal), `menu.css` (the title, the settings, the credits). `main.css` only imports them; add the file before the import, or a running dev server keeps the error until it is restarted.
- The root font size stays at the browser default; touch controls are sized in px and rem and are covered by layout tests at three screen sizes.
- Icons come from `Icon.tsx` and are decorative: the button carries the accessible name. Text for screen readers only goes into a `.visually-hidden` span; `aria-label` does not name a paragraph.
- The HUD lets pointers through to the canvas except on its controls. The notice card is the one panel that takes them too, because it scrolls when a screen is too small for its text. On touch it gets `notice-card--touch` and keeps clear of the joystick, the buttons and the prompt; `tests/e2e/chase.spec.ts` checks that at 568×320 and 320×560.
- Animations must be safe to switch off; `prefers-reduced-motion` disables them globally.

## Assets
- Files live in `public/assets/<textures|models|audio>/`, lower-case kebab-case names. Paths are case-sensitive in production.
- Every file is declared in a typed manifest in `src/game/assets/manifest.ts`: `{ kind, path }`, with `path` relative to `public/assets/`.
- Load through `AssetManager.load(manifest, onProgress)`; do not call Three.js loaders elsewhere. Failures are an `AssetLoadError` that names the path, and calling `load` again fetches only what is missing.
- Supported kinds: `texture` (sRGB colour map) and `model` (glTF/GLB). Add a kind in `assetTypes.ts` and its loader in `createAssetLoaders.ts`.
- `AssetManager` owns loaded assets. Scenes borrow them and dispose only the geometries and materials they created.
- Models: 1 unit = 1 meter, Y up, forward is local −Z, origin on the ground at the center of the footprint.
- Record third-party files in `public/assets/ASSET_CREDITS.md` before committing them, and ship their licence text in `public/licenses/` when the licence requires it.
- Textures are generated by `npm run assets:generate`, as PNGs with a palette: at most 256 colours each. The script is deterministic; edit it and regenerate rather than editing the PNG files.
