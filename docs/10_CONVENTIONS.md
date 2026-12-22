# 10 — FOLDER AND ASSET CONVENTIONS

## Source layout
Folders are created when a phase needs them; the full target tree is in `docs/02_TDD.md` §2.

| Path | Responsibility | May import from |
|---|---|---|
| `src/main.ts` | Entry point, calls `bootstrap()` | `app` |
| `src/app/` | Composition root and the status store shared with the UI | everything |
| `src/game/` | Lifecycle, loop, input, physics, entities, camera, rendering, assets, world, debug | `data`, `utils`, the `GameScene` types |
| `src/scenes/` | Scenes implementing `GameScene`, assembled from `game/world` | `game`, `data`, `utils` |
| `src/data/` | Tunable data (palette, controls, player, camera; later dogs, missions, collectibles) | nothing |
| `src/utils/` | Small helpers without game knowledge | nothing |
| `src/ui/` | React DOM overlay, strings and styles | `data`, `utils`, and the types in `game/GameStatus`, `game/input/VirtualControls` and `app/gameStore` |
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
- `CollisionWorld` holds static upright boxes and cylinders above a ground plane at y = 0.
- A level is built with `LevelBuilder`, chunk by chunk: `level.chunk('name')` returns a `WorldBuilder`. Keep a chunk to one area, about 25 m across, so it can be culled as a whole.
- `place(origin, prop => …)` builds one prop in its own coordinates, shapes and colliders together, then turns and moves both into place. Props nest: a house lot places a gate, which places its leaves. Kit functions take a `Placer`, so they work at any depth.
- `WorldBuilder.floor()` lays flat ground whose texture follows world coordinates. Floors of different kinds must not overlap.
- Reusable pieces live in `src/game/world/kit/`: walls and railings, gates, houses, shop, trees, street furniture, bicycle, props, village gate. Add to the kit instead of placing loose boxes. A level's own layout lives beside it, e.g. `src/game/world/xomNho/`.
- A shape's surface is `plain` or `trim` (vertex colour only), a tiled texture (`plaster`, `brick`, `roof`, `wood`, `paving`, `tiles`, `metal`) or `sign`. Wrap fine detail such as frames, railings and shop goods in `prop.asTrim(…)`: it looks the same and casts no shadow. Textures are projected at real-world scale by `applyBoxUv` or `applyRidgeUv` and multiplied with the vertex colour; use `PALETTE.white` to leave brick and roof tiles untinted.
- Shading follows the geometry's normals: boxes are crisp, turned shapes are smooth. Facet something on purpose by giving it flat normals, as `createFoliage` does.
- Prefer turned profiles, rounded boxes and layered detail over bare boxes and cylinders.
- Whatever the player can reach at body height needs a collider within 0.2 m. `tests/unit/xomNho.test.ts` samples every visible triangle and fails on anything that could be walked through.
- A solid ends either at 1.12 m or lower (it can be jumped onto) or at 2.35 m or higher (a barrier; use `BARRIER_HEIGHT`). Nothing in between: it would be a second step over the walls. Keep overhead things such as awnings above 2.75 m.
- The edge of a level is sealed with visible things, never with invisible walls. The same test file flood-fills the walkable ground to prove it.
- Junctions and links of a level's routes go into `src/data/`, as in `xomNho.ts`. Every junction is a spawn, and tests walk every link.
- World signage is defined in `src/data/signs.ts` and placed with `prop.sign(signs.<id>, width, height, at)`. Keep it Vietnamese and fictional.
- Characters are upright round bodies. Ledges up to `stepHeight` are walked up; ramps are not supported.
- Key bindings, look speed and joystick values are in `src/data/controlsConfig.ts`; movement and camera values in `playerConfig.ts` and `cameraConfig.ts`.
- Wall lips may protrude at most the player radius minus the camera clearance (0.12 m), or the camera moves in when walking along the wall.
- Use seeded randomness (`createRandom`) for anything scattered, so the world is the same on every visit.
- Character colours are in `src/data/playerColors.ts`. Characters are cel-shaded and get a contour around the silhouette: contours draw after the scenery without writing depth, bodies draw last, so no line crosses a joint.

## Debugging
- `?debug` shows live values: FPS, position, draw calls, triangles.
- `?debug&spawn=<junction>` starts at a junction from `src/data/xomNho.ts`, e.g. `courtSouth`.
- `?debug&view=x,y,z,yaw,pitch` looks from a fixed camera, angles in degrees: `view=0,88,-19,0,90` is a map from above.

## UI
- Styles are split by concern in `src/ui/styles/`: `base.css` (font, colour tokens, reset), `screens.css`, `widgets.css`, `hud.css`. `main.css` only imports them.
- The root font size stays at the browser default; touch controls are sized in px and rem and are covered by layout tests at three screen sizes.
- Icons come from `Icon.tsx` and are decorative: the button carries the accessible name.
- Animations must be safe to switch off; `prefers-reduced-motion` disables them globally.

## Assets
- Files live in `public/assets/<textures|models|audio>/`, lower-case kebab-case names. Paths are case-sensitive in production.
- Every file is declared in a typed manifest in `src/game/assets/manifest.ts`: `{ kind, path }`, with `path` relative to `public/assets/`.
- Load through `AssetManager.load(manifest, onProgress)`; do not call Three.js loaders elsewhere. Failures are an `AssetLoadError` that names the path, and calling `load` again fetches only what is missing.
- Supported kinds: `texture` (sRGB colour map) and `model` (glTF/GLB). Add a kind in `assetTypes.ts` and its loader in `createAssetLoaders.ts`.
- `AssetManager` owns loaded assets. Scenes borrow them and dispose only the geometries and materials they created.
- Models: 1 unit = 1 meter, Y up, forward is local −Z, origin on the ground at the center of the footprint.
- Record third-party files in `public/assets/ASSET_CREDITS.md` before committing them, and ship their licence text in `public/licenses/` when the licence requires it.
- Textures are generated by `npm run assets:generate`. The script is deterministic; edit it and regenerate rather than editing the PNG files.
