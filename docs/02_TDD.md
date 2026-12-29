# 02 — TECHNICAL DESIGN DOCUMENT (TDD)

## 1. Technology stack
- TypeScript, strict mode
- Vite
- Three.js (WebGL renderer; WebGPU not required)
- React + React DOM for menus and HUD overlays
- Rapier 3D for collision/physics if needed; simple capsule/controller logic may be used for player movement
- Vitest for unit tests; Playwright for browser smoke/e2e tests
- ESLint + Prettier
- GLTF/GLB assets loaded through GLTFLoader
- LocalStorage for settings and save data
- PeerJS for playing together, from window to window (D-287). It is fetched when it is first needed; there is no server

Pin compatible versions in package.json and commit the lockfile. Do not use floating CDN scripts in production.

## 2. Architecture
Separate simulation, rendering, UI and persistence.

```text
src/
  app/
    bootstrap.ts
    gameStore.ts
  game/
    Game.ts
    GameLoop.ts
    GameConfig.ts
    events/
    input/
    camera/
    world/
    entities/
      Player/
      Dog/
      NPC/
    systems/
      DogAISystem.ts
      InteractionSystem.ts
      MissionSystem.ts
      CollectibleSystem.ts
      AudioSystem.ts
      SaveSystem.ts
      NavigationSystem.ts
    physics/
    assets/
    debug/
  scenes/
    BootScene.ts
    NeighborhoodScene.ts
  ui/
    App.tsx
    screens/
    components/
    hooks/
    styles/
  data/
    dogs.ts
    missions.ts
    collectibles.ts
  net/            a room, whoever is in it and whoever keeps it; knows `shared/` and PeerJS and nothing of the game
  utils/
  studio/         a page of its own at /studio/: looks at the game, and nothing of the game knows it
shared/           what the windows of a room say to each other
tooling/          what only the development server does
tests/
```

### Playing together (D-165, D-166, D-287)
```text
 window A                         window that keeps the room    window B
 own player  --- 20 reports/s --> room by code  --- passed on --> RemoteTrack, 0.12 s late
 dogs it keeps ------------------> who keeps what ------------->  mirrored dogs
 river and ferry, if it keeps them                              mirrored boats
```
- `src/net/RoomClient.ts` holds the connection and comes back to its place after a break; `Company` is what the scene sees of it. `CompanyStage` draws the friends, `ReportWriter` tells of the player, `PackKeeper` and `RiverStage` take over or follow what is shared.
- The window that opens a room keeps it: `PeerRooms` is what `RoomClient` takes for its connection. It opens a `HostedRoom` under the number of the code, or calls the window that has one. `RoomHall` and `Room` are the rules, `peerSwitchboard.ts` is the only file that knows PeerJS, and the tests have a `Switchboard` of their own.
- When the keeper leaves, every other window finds its connection broken and asks for its place again. The first of them to get the number goes on with the room, and the rest come back in to it (`#resume`).
- The room names a keeper for each dog and for the river, which need not be the window that keeps the room, and another one as soon as that window pauses or leaves. It does not simulate anything.
- How often somebody is told of somebody else depends on how near they are and on how many there are (`crowd.ts`, D-288).
- Messages carry a protocol number (`PROTOCOL` in `shared/protocol.ts`). Raise it whenever `shared/` changes; an old page is told to reload.
- A report also counts how often the player has waved and says what of the story they have found themselves in this visit, a bit for each thing. Whoever is looking for the same thing marks it as found (D-208). Progress itself is never sent.
- The time of the day is told by whoever keeps the river, as an angle, so that midnight is no jump. A report says how dark the player's story wants the evening and whether they lie in bed: the darkest of all holds, and the night passes once everybody sleeps (D-218).
- What is sent is a name, the motion of the player, what friends see of their home, garden and puppy, and the lines they write to each other. Nothing is written down anywhere. A line is cleaned to plain text on both ends (`shared/plainLine.ts`, D-224).
- The house in the hamlet is one for all: it is that of whoever has the first place in the room (`Guest` in `HomeStage`), and the others look on (D-227, D-232).
- A game of ô ăn quan is told as its history, a digit for each move, by those who sit at the board; every window plays it through by itself (`shared/boardGame.ts`, merge rule in `Mandarin.ts`, D-241).

### Water and what is dug for it (D-197, D-202 to D-204)
- `terrain/Coast.ts` is where the land ends: the shore, how the sand falls, how deep the water is. The swell in `sea/swell.ts` exists in TypeScript and in GLSL; a change to one is a change to the other, and `sea.test.ts` checks that both use the same numbers.
- `terrain/Channel.ts` has the shape of everything that is dug: bed, bank and crest. `Landscape` lowers the ground there and leaves it alone under a way or a bridge, `createGround` cuts the grass open, `createBanks` lays the earth, `water/createInlandWater.ts` the water.
- To add a canal: put it into `COUNTRY_WATER` (`countryside/layout.ts`) with its `current`, then add a mouth to `MOUTHS` (`countryside/waterworks.ts`) wherever a way crosses it or it ends. `canals.test.ts` names what was forgotten.

### Trades and jobs (D-181 to D-191)
```text
GiftShop, FishTrade, RicePlanting,      the jobs: what is agreed, and for how much
TeaPicking, Delivery        --> Exchange    whose hand holds what, step by step
                            --> Purse       money, fish, gift; saved by ProgressSystem
Exchange --> ExchangeView (things), dealPoses (arms), the trade camera
```
- Prices, wages and times are in `src/data/work.ts`, where people trade in `workPlaces.ts` and `giftStalls.ts`. `Dealers` finds who stands at such a spot.
- A new trade is a list of steps for `Exchange` and the change to the `Purse` that belongs to each. Put money and goods of one deal into the same step (`taken`): breaking off runs the steps that are left at once, and a save in between must not hold the half of it.
- `WorkStage` holds the jobs of a scene, what is on the player's back and hip, and where the compass leads for them.

### The day, the night and the village asleep (D-215 to D-222)
`DayClock` (in `ProgressSystem`, saved) says what time it is. In a scene three stages go by it, in this order each step:
- `DayStage` lets it go on, or follows the window that keeps it; it tells of the parts of the day and knows whether it is a night on which people sleep.
- `SlumberStage` hands that on as `Hush`, together with where the camera looks, and shows Zs and dark windows. `FolkSystem`, `StorySystem`, `Football` and `FerryCrew` ask `Hush` before anybody comes or goes; `Dealers` says which stalls are deserted.
- `HomeStage` is the player's home: bed, wardrobe, shelf, the house that opens (`OpenHouse`), and what its lamp shines on.

The colours of a time are mixed from three (`daytime.ts`: day, dusk, night) by `DayClock.dusk`, in 200 steps from one to the next, so that nothing is recoloured in a frame in which nothing has changed.

### Home, garden, puppy and the board (D-226 to D-244)
```text
Furnishings, Garden, Puppy   what is owned and how far it has grown; on the clock of the village,
                             saved by ProgressSystem
Furnish, Gardening, Litter,  the pastimes: what the keys do at a spot
PuppyPlay, ProduceTrade
PuppyWalker + Trail          the puppy follows the crumbs that its owner lays, not a route
MandarinTable                the true board, and the one that is shown, a step at a time
BoardKeeper, opponent        Bin: where he sits, when he goes to bed, what he moves
```
- `HomeStage`, `PuppyStage` and `BoardStage` put these into a scene, with their views in `entities/Home`, `Garden`, `Puppy` and `Board`.
- What grows does so when a day turns, from what was done on that day: nothing counts seconds, so a game that was closed for a week goes on as it was left.
- `rules.ts` returns a move as a list of steps (so many stones from here to there). The board is played with it, the picture shows it, and Bin thinks with it.

### The river (D-173 to D-179)
`src/game/river/` knows nothing of what is drawn. `RiverRoute` is a round, `Passage` a way gone once, `Boat` one boat on either; `Harbour` finds ways, `Lookout` says who waits, `RiverTraffic` sends the boats and moves them. `BoatLift` and `Ferry` in `src/game/pastimes/` are what the player does with them. Where wharves and rounds are is data (`riverLayout.ts`, `riverBerths.ts`).

## 3. Runtime lifecycle
1. Boot UI and show loading progress.
2. Create renderer, scene, camera, lights and asset manager.
3. Load essential assets and build neighborhood.
4. Spawn player and dog actors.
5. Start simulation only after critical assets are ready.
6. Pause simulation when page is hidden or pause menu is open.
7. On resize/orientation change, update camera and renderer.
8. On dispose, release listeners, geometries, materials, textures and audio nodes.

## 4. Game loop
- Use `requestAnimationFrame`.
- Use a fixed simulation step (e.g. 1/60 s) with accumulator and a capped number of catch-up steps.
- Render interpolation between simulation states if needed.
- Clamp large frame deltas after tab resume.
- Do not update gameplay state inside React render.
- Keep per-frame allocation low; reuse vectors, quaternions and temporary objects.

## 5. Coordinate conventions
- Right-handed Three.js world.
- Y is up; ground is XZ.
- Player forward is local negative Z unless a consistent alternative is documented.
- Distances in meters; define a project scale (e.g. 1 unit = 1 meter).
- All GLB assets must be normalized to agreed scale, origin and forward axis.

## 6. Input abstraction
Create an `InputManager` that emits normalized actions:
`moveX`, `moveY`, `lookX`, `lookY`, `sprint`, `jumpPressed`, `interactPressed`, `pausePressed`.
Desktop and mobile adapters feed the same action state.
- Keyboard state must clear on blur/visibility change.
- Pointer lock is optional; provide fallback mouse drag.
- Touch joystick must use pointer events and handle multi-touch.
- Prevent page scrolling only within game control surfaces.
- Buttons need minimum 44x44 CSS px touch targets.

## 7. Player controller
- Capsule collider or equivalent.
- Camera-relative movement projected onto ground plane.
- Acceleration/deceleration and turn smoothing.
- Ground detection, step handling, jump impulse and gravity.
- Camera spring arm with raycast collision avoidance.
- Tunable config in `data/playerConfig.ts`.
- Expose safe spawn/reset and out-of-bounds detection.
- Unit tests for acceleration, normalized diagonal input, jump gating and reset.

## 8. Dog AI
Use a finite-state machine with typed states and explicit transition conditions.

```ts
type DogState =
  | "IDLE" | "WANDER" | "NOTICE_PLAYER" | "BARK_REACT"
  | "CHASE_PLAYER" | "TUG" | "FLEE_PLAYER" | "SEARCH"
  | "INSPECT_SANDAL" | "RETURN_HOME" | "COOLDOWN";
```

Dog config:
```ts
interface DogProfile {
  id: string;
  displayName: string;
  walkSpeed: number;
  runSpeed: number;
  acceleration: number;
  turnRate: number;
  detectionRadius: number;
  loseSightRadius: number;
  reactionDelay: number;
  chaseDuration: number;
  fleeDuration: number;
  homeRadius: number;
  personality: "balanced" | "sprinter" | "sleepy" | "curious";
}
```

AI requirements:
- Perception checks should be staggered or run at a lower frequency than rendering.
- Use distance and optional line-of-sight checks.
- Use waypoint graph / navmesh for obstacle-aware movement.
- Steering must respect acceleration and turn rate.
- Add hysteresis to avoid rapid state oscillation.
- Dog state and target must be inspectable in debug mode.
- Use deterministic random seed per dog for reproducible tests.

## 9. Navigation
For the first neighborhood, use a hand-authored waypoint graph with connected nodes and obstacle boundaries. A full navmesh can be introduced only if needed. Dogs must not pass through solid walls. Define fallback behavior if a route is blocked: select an alternate waypoint, then enter SEARCH/RETURN_HOME if none exists.

## 10. Interaction and mission systems
- Interactables implement a shared interface with `id`, `position`, `interactionRadius`, `canInteract`, `interact`.
- Interaction prompt selects the nearest valid target with line-of-sight/priority.
- Mission definitions are data-driven.
- Mission state: locked, available, active, completed, failed.
- Events update mission progress; avoid direct coupling between dog AI and UI.
- Repeatedly triggering one dog cannot farm unlimited score.

## 11. Event model
Use a typed event bus or store actions. Example events:
- `player:entered-zone`
- `interaction:used`
- `dog:noticed-player`
- `dog:chase-started`
- `dog:chase-ended`
- `dog:flee-started`
- `collectible:collected`
- `mission:completed`
- `player:respawned`

Events are for domain communication, not a substitute for clear ownership.

## 12. Rendering and assets
- GLB for character/environment models.
- Use instancing for repeated props (fences, plants, street lamps) when appropriate.
- Share materials and geometries.
- Use baked lighting or simple hemisphere/directional lights for performance.
- Shadows: limited shadow casters, configurable quality; disable or reduce on low quality.
- Use fog and color grading sparingly for depth.
- Add LOD or simpler impostors for distant repeated objects if needed.
- Avoid excessive transparent materials and real-time lights.

## 13. Save schema
```ts
interface SaveDataV1 {
  version: 1;
  updatedAt: number;
  settings: {
    masterVolume: number;
    musicVolume: number;
    sfxVolume: number;
    sensitivity: number;
    graphicsQuality: "low" | "medium" | "high";
    language: "vi" | "en";
  };
  progress: {
    lastSpawnId: string;
    discoveredCollectibleIds: string[];
    completedMissionIds: string[];
    bestScores: Record<string, number>;
    unlockedCosmeticIds: string[];
  };
}
```
This is the first version, for the shape of it. The current one is version 6 in `src/game/save/saveSchema.ts`; since then `progress` has a `purse` with money, fish, the gift that is being carried and the jobs that have been begun (D-190).

Validate parsed data, handle corrupted JSON, migrate by version, and provide reset-save UI with confirmation. Do not store personal data.

## 14. Performance budgets
Targets (measure, do not assume):
- Desktop: aim for stable 60 FPS on a typical integrated/discrete GPU.
- Mobile: aim for stable 30–60 FPS depending on device.
- Initial compressed download target: under 25 MB for vertical slice; optimize further.
- Draw calls: target under 150 in the initial zone; use instancing and batching.
- Texture sizes: mostly 512–1024; avoid oversized textures.
- GLB: Draco/Meshopt compression if pipeline supports it.
- Provide quality presets: Low, Medium, High.
- Dynamic resolution or reduced render scale on low-end devices if necessary.

## 15. Error handling and observability
- Loading failures show retry and safe fallback.
- WebGL unavailable message with browser guidance.
- Catch asset errors and report asset path.
- Development debug panel: FPS, player coordinates, active dog states, current mission, collision toggle.
- No noisy logs in production.
- Add error boundary around React UI.

## 16. Security and privacy
- No secrets in client bundle.
- No accounts or personal data in initial version.
- Rooms: the window that keeps one reads every message by its type and size, limits how many each window sends, and gives each place a token of its own; what comes from it is read just as strictly; a code is no secret, so whoever has it can come in.
- Validate local save before use.
- If leaderboard/backend is later added, design rate limits, moderation, privacy notice and server-side validation separately.

## 17. Testing
- Unit: movement math, AI transitions, mission progress, save migration.
- Integration: player interaction starts chase, chase timeout ends, dog returns home, collectible saves.
- E2E: load game, start, move, interact, pause, resume, change setting, reload and restore save.
- Manual: touch controls, landscape/portrait behavior, audio, performance, browser compatibility.
