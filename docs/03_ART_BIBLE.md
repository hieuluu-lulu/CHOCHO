# 03 — ART BIBLE

## Art direction
A cheerful, stylized low-poly Vietnamese neighborhood. Warm daylight, saturated but controlled colors, chunky readable shapes, simple materials, soft shadows and playful proportions.

## Visual pillars
> Owner's direction, 2026-12-22 (D-045): the setting is a Vietnamese countryside village. Recognizably Vietnamese now means: a village gate, bamboo hedges, rice paddies, a banyan with a well and a shrine, a lotus pond, tile-roofed houses with verandas and red couplets, hibiscus hedges, woven bamboo fences, haystacks, areca palms, clay jars, earth lanes. The town items in the first pillar apply only where a village has them: bicycles, utility wires, a small grocery kiosk, banana trees.

- Recognizably Vietnamese: metal gates, tiled roofs, narrow alleys, red/grey brick, concrete walls, plastic stools, small grocery kiosks, utility wires, potted plants, banana trees and bicycles.
- Low-poly, not primitive-looking: use designed silhouettes, bevelled edges where possible, layered shapes, coherent proportions and intentional color blocking.
- Comedy through cloth, not through pain: a dog that catches the player tears a scrap off their shorts and shows it off, and the shorts are patched in red gingham (D-162). Never a wound, never skin or underwear.
- Comedy through faces: everybody shows what they feel, and it can be read at a glance. Brows say most, then the mouth, then the eyes; a drop of sweat, a tear or puffed cheeks as in a comic strip, never pain (D-303).
- Comedy through poses: dogs have expressive ears, tails, head tilts and readable anticipation; player has exaggerated but believable run/jump poses.
- Nothing may look put together from blocks (D-155 to D-160): plants, animals and earthen things are smooth skins, leaves and straw are drawn, and whatever stands outdoors shows weather, moss at the foot and dust in the hollows.
- Keep the scene uncluttered enough for chase navigation.

## Palette (guidance)
- Warm plaster: `#D9C49A`
- Sunlit cream: `#F2D9A6`
- Brick: `#A94F3B`
- Roof terracotta: `#8E4635`
- Leaf green: `#668B4B`
- Deep foliage: `#355C3D`
- Concrete: `#8C8B82`
- Gate charcoal: `#3B4145`
- Accent turquoise: `#4D9A91`
- UI ink: `#263238`
- UI paper: `#F5E9D2`
- Warning orange: `#E58B36`

## Character proportions
- Player: slightly oversized head/hands/feet, compact body, clear silhouette from camera distance.
- Dogs: head and body proportions vary by profile; paws and ears remain readable at gameplay scale.
- Keep collision capsule separate from visual mesh.
- Avoid uncanny realistic animal anatomy; aim for friendly cartoon stylization.

## Asset creation
- Prefer original procedural props or properly licensed CC0/royalty-free GLB assets.
- Record source, creator, license, attribution requirement and modification in `public/assets/ASSET_CREDITS.md`.
- Never scrape or bundle assets without license verification.
- No brand logos or identifiable private addresses.

## Environment kit
Modular kit: wall segment, corner wall, metal gate, doorway, roof, house shell, window, awning, curb, pavement, dirt path, drain, pole, wire, tree, planter, stool, bicycle, kiosk counter, signboard, fence and bench.

## Lighting
- Default: late-morning warm daylight.
- One primary directional light + hemisphere/ambient fill.
- Soft baked/contact shadows where possible.
- Avoid expensive multiple shadow-casting lights.
- Optional sunset variant after core lighting and performance are stable.

## Animation
- Player: idle, walk, run, jump, land, stumble, interact.
- Dog: idle, sit, sniff, walk, trot, bark, run, skid/turn, look-back, flee, return.
- Use animation blending; avoid abrupt pose snapping.
- Procedural secondary motion for ears/tail only if inexpensive.

## UI art
Friendly neighborhood noticeboard aesthetic: paper-like panels, rounded cards, dark readable text, warm accent colors. HUD must remain minimal and not obscure the world.
