# CHỌC CHÓ: THE GREAT CHASE
**Game Design & Engineering Handoff — v1.0**

A humorous, low-poly, third-person 3D browser sandbox set in a fictional Vietnamese countryside village. The player explores, interacts with dogs, gets chased, chases after dogs in playful challenges, and completes neighborhood activities.

## Product decisions
- Visual style: 3D low-poly, colorful, readable silhouettes.
- World: Open neighborhood map, expandable by zones.
- Platforms: Desktop and mobile browsers from the beginning.
- Tone: Comedy, nostalgia, playful chaos; never animal cruelty.
- Initial release: Single-player, client-side simulation, local save.
- Engine: Three.js + TypeScript + Vite; React for menus/HUD; Rapier for physics where useful.

## Quick start
Requires Node.js 22.22+, 24.15+ or 26+.
```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm run format:check
npm run test
npm run build
npm run preview
```
`npm run assets:generate` regenerates the procedural textures in `public/assets/textures/`.

Browser smoke tests build and serve the production bundle themselves:
```bash
npx playwright install chromium webkit   # once per Playwright version
npm run test:e2e
```

## Controls
| Action | Keyboard and mouse | Touch |
|---|---|---|
| Move | WASD or arrow keys | Left joystick |
| Look | Click to capture the mouse, or drag | Drag anywhere else |
| Sprint | Shift (hold) | Chạy (toggle) |
| Jump | Space | Nhảy |
| Interact | E: teases a dog in reach, reads the notice board, otherwise waves | The button says which: Chọc, Đọc, Đóng or Chào |
| Back to safe spawn | R, or the pause menu | Pause menu |
| Pause | Esc, or the pause button | Pause button |

## How to play
The notice board beside the village gate says it in five lines. Walk up to a dog and press interact to tease it. Vàng growls and then chases: get out through the gate, onto something high, or out of its sight before it reaches you, for 100 points and 5 more for every second of the chase. Mực runs away instead: follow it past all eight golden paw prints in 40 seconds for 150 points and 5 more for every second left. Being caught only startles you. Playing with the same dog again adds points only when you beat your record.

Ten childhood keepsakes lie in the yards and lanes, and eight places are waiting to be discovered. The line at the top of the screen names the current mission. The journal (pause menu, Sổ tay) shows missions, keepsakes with a hint for each one missing, records and outfits; missions unlock four outfits.

Progress is saved in this browser only, as ids and numbers. "Xóa tiến trình" at the end of the journal erases it.

The game opens in the hamlet, on the dike road in front of the village gate. `?scene=practice` opens the small walled yard that the tests of the dogs' behaviour and of walking into walls use.

Add `?debug` to the URL for live values such as FPS, position, draw calls and the state of each dog. It also draws what the dogs know into the world: their waypoints, the radii at which they notice and react, and the route they are on.

## Documentation
- `docs/01_GDD.md` — game vision, loops, mechanics, world, progression.
- `docs/02_TDD.md` — architecture, systems, data contracts, performance.
- `docs/03_ART_BIBLE.md` — art direction and asset rules.
- `docs/04_UI_UX.md` — screen and input specifications.
- `docs/05_AUDIO_DESIGN.md` — audio direction and event map.
- `docs/06_QA_ACCEPTANCE.md` — test strategy and acceptance criteria.
- `docs/07_DEPLOYMENT.md` — web deployment and release checklist.
- `docs/08_ROADMAP.md` — 10 implementation phases and gates.
- `docs/09_CLAUDE_EXECUTION.md` — operating instructions and prompts.
- `docs/10_CONVENTIONS.md` — folder, ownership and asset conventions.
- `CLAUDE.md` — root instructions for Claude Code.
- `.claude/rules/` — mandatory engineering and design rules.
- `.claude/phases/` — phase-by-phase execution prompts.

## Scope guardrails
Do not attempt a huge seamless city in the first milestone. Build one compact, interconnected neighborhood with convincing traversal, a polished player controller, and two complete dog behavior loops. Expand only after the vertical slice passes acceptance.
