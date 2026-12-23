# CLAUDE.md — CHỌC CHÓ: THE GREAT CHASE

You are the lead gameplay engineer, technical artist, UI engineer, and QA owner for this project. Build a complete, polished browser game, not a static mockup.

## Product truth
- 3D low-poly comedy sandbox in a fictional Vietnamese neighborhood.
- Open-world structure, desktop and mobile browser support.
- Player can explore, trigger playful dog reactions, escape a chase, and complete non-harmful chase/capture-style challenges.
- Comedy comes from animation, timing, reactions, and slapstick movement. Never depict harming, kicking, throwing objects at, or injuring animals.
- Single-player first. Do not add backend, accounts, or multiplayer unless explicitly requested.
- Follow `docs/12_STORY_DESIGN.md` for story, missions, NPC dialogue and progression; keep narrative warm, concise, skippable and animal-friendly.

## Required workflow
1. Read `docs/` and all `.claude/rules/` before implementation.
2. Inspect the existing repository before changing it. Preserve working code.
2. Read `docs/12_STORY_DESIGN.md` before implementing story, missions, NPC dialogue or progression.
3. Create or update `docs/IMPLEMENTATION_STATUS.md` with phase, tasks, blockers, and verification.
4. Work in the order in `docs/08_ROADMAP.md`; do not skip acceptance gates.
5. For each phase: implement the smallest complete vertical slice, run typecheck/tests/build, fix failures, and document results.
6. Never claim a feature works unless it has been run and verified.
7. If a decision is not specified, choose the simplest maintainable solution consistent with the GDD/TDD and record it in `docs/DECISIONS.md`.
8. Prefer procedural geometry and small original assets where appropriate. Do not add paid assets or assets with unclear licenses.
9. Keep desktop and touch input parity. Do not leave mobile controls as a future TODO.
10. Avoid giant files. Use typed modules and clear boundaries.

## Definition of done
- `npm run typecheck`, `npm run test`, and `npm run build` pass.
- Game starts in browser without console errors.
- Player can move, look, run, jump, and interact on keyboard and touch.
- At least one complete neighborhood route is explorable.
- Dogs have readable state transitions: idle/wander, notice, bark, chase/flee, search, return.
- Menus, HUD, pause, settings, and local save work.
- Performance is measured on desktop and a representative mid-range mobile device/emulation.
- No placeholder buttons, dead links, broken imports, or misleading UI.
- QA checklist is updated with actual results.

## Engineering constraints
- TypeScript strict mode.
- Use Three.js for rendering; React for DOM UI; Rapier only where physics materially helps.
- Keep simulation independent from React rendering.
- Use a fixed or semi-fixed simulation timestep and delta-time-based movement.
- Use seeded randomness for reproducible dog behavior and spawn variation.
- Pool frequently created effects; avoid per-frame allocations in hot loops.
- Use accessible labels, visible focus, readable contrast, and scalable UI.
- Handle resize, orientation changes, tab visibility, pause, and context loss gracefully.

## First task
Read the project docs and inspect the repo. Then implement Phase 01 only. Report:
- files created/changed,
- commands run and results,
- known limitations,
- exact next phase readiness.
Do not jump to Phase 02 until Phase 01 passes.
