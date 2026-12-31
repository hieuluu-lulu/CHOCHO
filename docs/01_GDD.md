# 01 — GAME DESIGN DOCUMENT (GDD)

## 1. High concept
**CHỌC CHÓ: THE GREAT CHASE** is a lighthearted third-person 3D browser sandbox about exploring a lively Vietnamese neighborhood and getting caught up in ridiculous dog-related chases. The player can approach homes, trigger a dog's attention, escape when a dog chases, or pursue a playful dog in challenge activities. The experience celebrates neighborhood atmosphere and childhood mischief without encouraging cruelty to animals.

## 2. Design pillars
1. **Instantly readable comedy:** clear silhouettes, expressive dogs, exaggerated but friendly animation and sound.
2. **A neighborhood worth exploring:** interconnected alleys, courtyards, small shops, houses, shortcuts and secrets.
3. **Two-way chase play:** sometimes the player is chased; sometimes the player follows a dog in a timed, non-contact challenge.
4. **Easy to start, room to master:** simple movement, optional challenges, collectible discoveries and route mastery.
5. **Browser-first accessibility:** fast loading, responsive controls and stable performance on desktop and mobile.

## 3. Audience and session
- Casual players, nostalgia-seeking Vietnamese audiences, and players who enjoy funny sandbox games.
- Target session: 5–15 minutes.
- No age gate or account required for the initial release.
- UI language: Vietnamese first; structure strings for future English localization.

## 4. Core loop
Explore neighborhood → notice a dog / point of interest → choose an interaction → trigger a funny reaction or chase → evade or complete a playful pursuit objective → earn score/stamps/collectibles → unlock another route, cosmetic, or challenge → explore again.

## 5. Player verbs
- Walk, jog, sprint, jump, turn camera, interact, inspect, collect, mount/use a bicycle only if implemented after core traversal is stable.
- Interact with gates, signs, collectibles, challenge markers and safe environmental props.
- No attack action. No weapon system.

## 6. Controls
### Desktop
- WASD: movement
- Mouse: camera look while pointer is captured; Escape releases pointer / opens pause
- Shift: sprint
- Space: jump
- E: interact
- F: optional quick emote (later)
- R: reset to safe spawn if stuck (with confirmation or cooldown)
### Mobile
- Left virtual joystick: movement
- Right-side drag region: camera
- Buttons: sprint, jump, interact
- Pause button always visible
- Controls must avoid browser back/scroll gestures and respect safe areas.

## 7. Player movement
- Third-person camera follows with smoothing and collision avoidance.
- Movement is camera-relative, acceleration-based, and grounded by default.
- Sprint consumes stamina only if the stamina feature is introduced; do not make basic movement frustrating.
- Jump has forgiving coyote time and input buffering (tunable).
- Player cannot pass through walls, fences, houses or large props.
- Provide a safe reset if the player falls outside the playable area.

## 8. Dog behavior and gameplay
Each dog is an autonomous character with personality parameters, home territory, awareness radius, preferred distance, movement speed, reaction delay and temperament.

### Dog states
- `IDLE`: resting, sitting, looking around.
- `WANDER`: moves within a bounded home/roam area.
- `NOTICE_PLAYER`: detects the player or a sound/interaction.
- `BARK_REACT`: bark, look, posture and short anticipation.
- `CHASE_PLAYER`: follows the player when a chase is triggered.
- `TUG`: has caught the player by the seat of their shorts and tugs until a scrap of cloth comes off; nobody is hurt (D-162).
- `FLEE_PLAYER`: retreats from the player during a playful pursuit challenge.
- `SEARCH`: investigates last known position after losing sight.
- `RETURN_HOME`: returns to territory and calms down.
- `COOLDOWN`: temporarily ignores repeated triggers.
State transitions must be explicit and debug-visible.

### Dog personality examples
- Local dog: balanced speed, moderate detection, loyal territory.
- Tiny sprinter: fast turns, short chase duration, easily distracted.
- Big sleepy dog: slow acceleration, long reaction, strong presence but comic movement.
- Curious retriever: approaches player first, then may initiate a playful chase.
These are behavior profiles, not breed stereotypes or real-world training claims.

### Chase rules
- A chase starts only through a readable trigger: proximity, interaction, or challenge marker.
- Dogs do not teleport or instantly turn 180 degrees; use acceleration and turn-rate limits.
- Use navigation/pathfinding or waypoint steering around major obstacles. Do not let dogs run through buildings.
- Chase ends when distance threshold, timeout, safe-zone entry, or line-of-sight/search rules are met.
- On contact, use a brief comic stumble / reset or challenge fail state; no injury depiction.
- Dog returns to its home/roam area after cooldown.

### Player-chases-dog challenge
- The dog detects the player and flees along a bounded route.
- Objective is to reach a checkpoint, tag a floating marker near the dog, or stay close for a duration—not tackle or physically harm the animal.
- Dog uses route choices and occasional pauses to create a fair challenge.
- Challenge ends on success, timeout, or leaving the area.

## 9. World design
### Initial zone: Xóm Quẹo
> Owner's direction, 2026-12-22 (D-045): Xóm Quẹo is a countryside hamlet (làng quê) among rice paddies, not a town quarter. Read "alley" below as an earth lane and "neighborhood" as the hamlet; the list itself still applies.

A compact, interconnected neighborhood with:
- Main alley and two side alleys.
- 6–10 house fronts with varied gates and yards.
- Small grocery kiosk / tạp hóa.
- Shared courtyard, bicycle parking, trees, utility poles and low walls.
- 3–5 dog homes/roam zones.
- 8–12 collectibles and 3 challenge markers.
- At least two loops and one shortcut so traversal is not a dead-end corridor.

### Expansion zones (post vertical slice)
1. Khu Tập Thể — courtyards, stairs, shared spaces.
2. Chợ Quê — stalls, crowds represented by low-cost ambient NPCs.
3. Đồng Quê — dirt paths, pond edge, rice fields and wider chase routes.
4. Khu Nhà Vườn — larger lots, hedges, more complex dog territories.

Use fictional signage and fictional addresses. Avoid depicting identifiable private residences.

## 10. Missions and activities
Initial launch target:
- Tutorial: learn move, camera, interact, sprint and jump.
- Discovery: find 5 neighborhood keepsakes.
- Chase survival: escape a triggered chase for a set duration.
- Playful pursuit: follow a fleeing dog through 3 route markers.
- Route challenge: reach a destination within a time limit.
- Free roam: no mission pressure.

## 11. Scoring and progression
- Exploration points for discovering named locations.
- Challenge score for completion time, clean route and optional collectibles.
- Chase score based on survival time and skillful obstacle navigation.
- Combo is awarded for completing multiple distinct activities, not for repeatedly provoking the same dog.
- Unlock cosmetic outfits, emotes, bicycle skins, stickers and neighborhood postcards.
- No pay-to-win, loot boxes, gambling, or monetized random rewards.

### Money and odd jobs (D-181 to D-186)
Money is pretend đồng that a child earns with odd jobs and spends on a gift for the feast. It is no score, buys no advantage and is never needed for the main story.

| Job | Where | What it pays |
|---|---|---|
| Sell the catch | Fish sellers at the landing, in the market and on the cồn | 8,000 to 25,000 đ a fish, up to eight in the creel |
| Plant rice | The roped-off plot behind the hamlet; the farmer beside it pays | 35,000 đ a plot |
| Pick tea | Basket from the stall CÂN CHÈ at the tea hill, back to the scales with it | 3,000 đ a handful, 14 to a basket |
| Deliver a parcel | From GỬI HÀNG by the village gate to one of eleven people | 10,000 đ and 90 đ a meter; half as much again in time and undented |
| Raise hens, ducks and pigs (D-363) | Behind one's own house; eggs go to the greens sellers, grown animals to o Lành, who has them raised on | 3,000 to 4,000 đ an egg, 32,000 to 130,000 đ a grown animal; 10,000 to 42,000 đ a day for a full yard |

Gifts at the two stalls BÁNH TRÁI: flowers 30,000 đ, sweets 45,000 đ, fruit 60,000 đ. Every trade is acted out by both people, from hand to hand. A dog's bite dents the parcel and a late one brings no tip; both are always paid for.

### A day at the sea (D-197 to D-201)
The beach is for bathing, not for fishing, and nobody is chased there. One wades in, swims from where it is too deep to stand (run makes it a crawl), hangs in a swim ring that is lent for nothing, and jumps from the jetty. In a ring one drifts and rides the waves. Crabs run off before one's feet. A line of floats is as far as anybody goes. Vườn cò in the north is the other quiet place: whoever walks may watch the egrets, whoever runs sees them fly.

### Home, day and night (D-212 to D-222)
The player has a name of their own and a home behind the village gate, where their mother and their father live: a living room, a kitchen, a room of their own and one for the parents, all to walk about in under one roof (D-247, D-248). A day takes 18 minutes: the sun goes down, lamps come on, fireflies and crickets come out, and the loudspeaker calls to dinner. One goes home, hangs up the hat, gets into bed, and it is morning; by day it is a nap until the evening. In the wardrobe hang the outfits that were earned, and what was found stands on the shelf.

The evening comes gradually (D-250). First those in the fields set off, then the market, at last whoever still has guests, and all of them walk home along the lanes to a door that opens for them. Tí and Na, who go home for lunch as well, the traders and father do the same, and can be spoken to on the way.

At night the village sleeps. Stalls are shut, the landings are closed and the boats tied up, birds sit in their trees, dogs lie before their houses, and over the beds rise Zs. Nothing is forbidden: one may fish, fly a kite or ride about under the moon, and go in and wake a friend if there is something to tell. The story goes on at any hour. Friends in a room live through the same day, and it is morning when all of them have gone to bed.

### Where people live (D-257 to D-259)
Everybody has a house. Tí, Na, bác Tư, cô Hạnh, chú Bảy and bà Sáu each live in one that can be gone into at any hour, with the things of their trade or their games, and with a family that cooks, eats together at noon and in the evening, and goes to bed. The people of the market and the fields live in xóm Đồng and in three hamlets south of the dike road.

### Village friends (D-224 to D-244)
Five things to come back for, alone or with friends. None is needed for the story, none is a score, and nothing is ever lost by staying away.
- **Talk.** Friends in a room write each other short lines, which hang over the head of whoever says them, and make six gestures: wave, clap, cheer, a child's greeting with crossed arms, laugh, dance.
- **A home to furnish.** Sixteen things for five spots in the room, from a calendar for 20,000 đ to a television for 180,000 đ, bought with what the odd jobs pay. Friends come in and see it.
- **A garden.** Six beds in the front yard. Water spinach, tomatoes and pumpkins grow over one, two and three nights if they were watered by day, and are sold at the market. A bed that was forgotten waits.
- **A puppy.** One of a litter of four, with a name from a list or whatever its owner likes to call it. It comes along on foot, in the basket of the bicycle and in the boat, eats once a day, grows up within a week and learns six tricks. A hungry one learns nothing new, and that is all that happens to it.
- **Ô ăn quan.** The old game with pebbles, on a chalk board under the banyan of the đình, against a friend or against Bin, who plays a little easier for whoever has lost.

### Everyday life (D-296 to D-302)
- **Being told off.** Crops are somebody's living. Whoever tramples them, chases hens or makes a nuisance of themselves is shouted at by whoever sees it, then from closer by, and the third time mother hears of it. Saying sorry settles it. Nobody is hit, caught or fined.
- **A field of one's own.** Six patches each of vegetables, rice and tea, dug, planted, looked after once a day and sold at the market.
- **Dinner.** Playing makes hungry. With an empty belly one only walks, until one has eaten at home with mother.
- **Buffaloes and cows.** Waved at with a red cloth, one of them comes. Run, climb or jump into the water, or fly into the grass. The animal is never touched.
- **Leaves of the banyan.** With the second broom of the pagoda one helps the novice sweep the court.
- **Chance.** A hat on the wind, oranges on the loose, a tàu hũ seller, a thunderstorm with a rainbow after it. One at a time, every few minutes, and none has to be answered.
- **A storm.** Black clouds, lightning, thunder and a minute of rain, by day only. Everybody drops what they are doing and runs for a roof, and comes back when it is over; whoever has something to tell the player waits under an umbrella. Friends have the same storm.
- **Kindness.** Cats to be stroked and hens to be fed.

## 12. NPCs and world life
410 people without a name fill the market, the fields and the lanes, and walk home in the evening. Cats doze on verandas, cows and buffaloes graze, hens and ducks go about; none of them is ever a target (D-136, D-255). Ambient residents may walk short loops, sit, sweep, or chat. Keep them non-interactive initially and use simple low-cost animation. A resident may react with a comic gesture when a chase passes, but must not encourage harming animals.

## 13. UI and screens
- Main menu: Play, Continue, Settings, Credits.
- In-game HUD: minimap/compass, current objective, score, interaction prompt, chase alert.
- Pause: Resume, Restart activity, Settings, Main menu.
- Collection book: keepsakes and discovered dogs.
- Challenge result: time, score, stamps and replay.
- Settings: audio, sensitivity, graphics quality, camera invert, language, control hints.

## 14. Audio and feedback
- Distinct dog barks, paws, panting, collar jingle, neighborhood ambience, bicycle bell, footsteps and UI sounds.
- Audio must be original, licensed, or generated; no ripped copyrighted recordings.
- Do not make barks painfully loud. Provide separate master/music/SFX sliders.

## 15. Safety and tone
- The game is fictional comedy, not a guide to provoking real animals.
- No animal injury, cruelty, blood, weapons or violent capture.
- Avoid instructive real-world advice about teasing or handling unfamiliar dogs.
- Include a brief playful disclaimer in credits/loading tips: “Trong game thôi nhé — ngoài đời hãy để các bạn chó yên bình!”

## 16. MVP / launch scope
**Vertical slice:** one polished neighborhood, one player character, 2 dog profiles, 2 complete chase modes, tutorial, 3 activities, save, responsive UI and audio.
**Launch candidate:** 1 neighborhood with 3 sub-areas, 4 dog profiles, 5–7 activities, 15+ collectibles, settings and robust mobile controls.
**Post-launch:** additional zones, cosmetics, bicycle traversal, seasonal events, leaderboard only if privacy-safe backend is later approved.

## 17. Success metrics (internal)
- First playable movement within 30 seconds of load.
- Player understands interact and chase states without reading a manual.
- Main route can be explored in 3–5 minutes.
- No softlocks; reset works.
- Stable frame pacing on target devices.

## 18. Story
The main narrative is “Mùa hè náo loạn”: on the first day of summer vacation, the player and friends Tí and Na create a neighborhood challenge sheet. A gust of wind scatters its pages and an accidental dog-bark misunderstanding starts a chain of funny neighborhood adventures. The player explores, completes errands, discovers shortcuts, survives a chase and follows a playful dog along checkpoints, then reunites with friends before dinner. Part Two, “Chiếc hộp bốn mươi năm”, follows it: an old photograph leads to a box that four children of the village hid forty years ago, and two old friends make up. Twenty hidden missions, seven of them for two, are found by riddles. See `docs/12_STORY_DESIGN.md` for the full cast, chapter beats, side stories, dialogue rules and acceptance criteria.
