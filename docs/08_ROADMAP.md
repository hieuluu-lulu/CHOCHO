# 08 — ROADMAP: 10 PHASES

## Phase 01 — Foundation and playable shell
**Goal:** reliable project skeleton and boot flow.
- Vite + TypeScript strict + React + Three.js.
- Lint, format, typecheck, Vitest, Playwright smoke setup.
- Game canvas, loading/error UI, resize handling, pause lifecycle.
- Asset manager and documented folder conventions.
**Acceptance:** app boots, renders a test scene, passes checks, no console errors.

## Phase 02 — Player controller and camera
**Goal:** satisfying third-person movement on desktop and mobile.
- Input abstraction for keyboard/mouse and touch.
- Camera-relative walk/run, acceleration, jump, collision, safe reset.
- Camera follow, smoothing and wall avoidance.
- Mobile joystick and buttons.
**Acceptance:** full movement loop works on desktop and touch; no major camera clipping or input lockups.

## Phase 03 — Neighborhood vertical slice
**Goal:** one compact, explorable Vietnamese alley.
- Modular environment kit, collision, lighting, fog, landmarks.
- Interconnected routes, shortcuts, boundaries and safe spawn.
- Optimize repeated props.
**Acceptance:** player can explore a complete loop for several minutes without falling through or getting stuck.

## Phase 04 — Dog characters and AI
**Goal:** two distinct dogs with believable behavior.
- Dog actor, animation controller, profiles and FSM.
- Wander, notice, bark, chase, flee, search, return and cooldown.
- Waypoint navigation around obstacles.
- Debug overlay for AI state.
**Acceptance:** deterministic test scenarios pass; dogs do not clip through major walls or oscillate uncontrollably.

## Phase 05 — Chase and interaction gameplay
**Goal:** complete two-way chase play.
- Context interactions and readable prompts.
- Triggered player escape chase.
- Playful player-pursuit challenge using route markers.
- Chase end/fail/success feedback and cooldown.
**Acceptance:** both loops are playable from start to finish and are fair, readable and non-harmful.

## Phase 06 — Missions, collectibles and progression
**Goal:** reasons to explore and replay.
- Data-driven mission system.
- Collectibles, discovery points, challenge results.
- Cosmetic unlock framework and local save schema.
- Anti-repeat score farming.
**Acceptance:** mission and collectible progress persist after reload; reset save works safely.

## Phase 07 — UI/UX and presentation
**Goal:** complete user-facing game flow.
- Main menu, HUD, pause, settings, collection and results.
- Responsive desktop/mobile layouts.
- Vietnamese copy and control hints.
- Accessibility and reduced-motion support.
**Acceptance:** no dead controls; all settings have real effects and persist.

## Phase 08 — Audio, animation and polish
**Goal:** improve feel and comedic identity.
- Footstep surface variation, dog audio, ambience and UI cues.
- Animation blending, look-at, tail/ear secondary motion if affordable.
- Particles, dust puffs, comic reaction cues and camera feedback.
**Acceptance:** all audio levels configurable; no repetitive or excessively loud cues; polish does not break performance.

## Phase 09 — Content expansion and optimization
**Goal:** launch-sized content and performance.
- Expand initial zone into 3 sub-areas.
- Add 4 dog profiles, 5–7 activities, 15+ collectibles.
- Quality presets, instancing, compression, profiling.
- Cross-browser and device QA.
**Acceptance:** measured performance documented; mobile controls and memory stable; all content is complete.

## Phase 10 — Release candidate and deployment
**Goal:** publish a stable web game.
- Final QA, license audit, credits, metadata and deploy pipeline.
- Cloudflare Pages or GitHub Pages configuration.
- Smoke test production URL and rollback notes.
- Update README and release notes.
**Acceptance:** production build passes; live site works on desktop and mobile; no release blockers.

## Rule
Do not implement all ten phases in one unreviewed code dump. Finish and verify one phase at a time. Claude may identify dependencies and propose changes, but must not silently skip gates.

- Implement story chapter/mission progression, short dialogue data and story save fields from `docs/12_STORY_DESIGN.md`.

- Integrate the five story chapters, supporting cast and optional side stories.
