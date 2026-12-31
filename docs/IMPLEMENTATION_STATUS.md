# Implementation Status

- Current phase: Phase 09 complete, and after it "Hens, ducks and pigs behind the house", "A game that opens faster", "Lấy lại dép ở nhà ông Cửu", "Đêm hội xóm Quẹo", "Seven things to do together", "A thunderstorm", "Faces, and a bell that everybody hears", "Everyday life", "A studio to judge the game in", "Six kinds of houses", "Playing together without a server", "A school with children in it", "Stealing vegetables, tug of war, and Tết", "Hide and seek at the market, and a village for everybody", "The way home", "Village friends", "Village life", "A village full of people", "A village that looks real", "A dog that bites, into the shorts", "Together, and a river full of boats", "Money, and trades by hand", "The sea, the garden, the north and the canals", "Part Two: the box of forty years" and "A name, a home, day and night, and a village asleep" (all below): a story in two parts, twenty hidden missions, friends by room code and a village for everybody, nine pastimes, four games for everybody, Tết in its season, a beach to bathe at, and hens, ducks and pigs of one's own, 410 people who walk home in the evening, seven houses to go into, a second market quarter, a town across the river, a pagoda
- Current build status: Passing
- Last updated: 2026-12-31

## Phase checklist
- [x] Phase 01 — Foundation
- [x] Phase 02 — Player controller
- [x] Phase 03 — Neighborhood (a countryside hamlet, D-045)
- [x] Phase 04 — Dog AI
- [x] Phase 05 — Chase gameplay
- [x] Phase 06 — Missions/progression
- [x] Phase 07 — UI/UX
- [x] Phase 08 — Audio/polish
- [x] Phase 09 — Content/optimization
- [ ] Phase 10 — Release

## Hens, ducks and pigs behind the house (2026-12-31, owner request)
Not a roadmap phase. The owner: "làm nuôi lợn, nuôi gà, nuôi vịt đi e", and "mở rông sân ra e". Decisions D-362 to D-366.
- [x] A yard of 7.4 by 10 m behind each of the eight houses, through a back door in the kitchen: pigsty, mud hole, coop, duck pond with a hut, bran jar, gate (D-362)
- [x] O Lành sells chicks, ducklings and piglets at the market and takes grown ones over; the young ones are carried home in a cage, a grown pig walks to her on a rope (D-363, D-364)
- [x] Feeding, washing, scratching, eggs, a hen that sits on them, catching, driving home with a pole, each with its things in one's hands, for the player and for friends
- [x] A pig that gets out, with a chase through the mud, alone or by several, or lured home with the bucket (D-365)
- [x] In a room everybody sees each other's animals and can look after them (D-366)
- [x] A panel in the yard, what is in the cage beside the purse, an entry in the journal, and all of it in the studio
- [x] Twelve recordings of pigs, chicks and ducklings, all CC0; grown hens and ducks sound like those of the village, which the program makes. Listed in `public/assets/ASSET_CREDITS.md`
- [x] Room protocol 16, save version 9; saves from before are read

| Check, on all of it together (Apple M4, macOS) | Result |
|---|---|
| Typecheck, lint, format, build | Pass |
| Unit tests | 3,875, in four parts at the same time: all passed |
| End-to-end, desktop Chromium | 61 passed, 19 were skipped (touch), none failed. The phone profiles were not run |
| Frame rate, 1280×720 on low, medium and high, 2560×1440 on high | 60 fps in the hamlet and at the market, worst frame 16.8 ms, at most 351 draw calls and 1.81 million triangles |
| Frame rate in a yard with five hens, five ducks and two pigs, 1280×720, high | 60 fps, worst frame 16.8 ms, at most 382 draw calls and 1.82 million triangles; 0.53 to 0.59 ms for a step of the simulation |
| Played through in the browser | Bought, carried home, let out, fed, washed, scratched, eggs taken, fowls and a pig given to o Lành; the walk to the market with the pig takes about a minute |
| Chased in the browser | Alone the pig was caught at the sixth to ninth try; in two windows of one room both ran after the same pig, and the friend's feeding, bran and help were seen and thanked for in both |
| Upright and sideways phone, 390×844 and 844×390 | Stall, purchase, yard and chase in pictures. Upright the line at the top lies over the money and the hour, as it does with every other pastime |

None of this has an end-to-end test of its own; unit and play tests, the two windows and the pictures cover it.

Found and put right on the way: with an empty bucket in the hand nobody could go after the pig; in a friend's yard the title said it was one's own; o Lành called out for customers to somebody who had just handed her a pig.

Known limits: nobody has listened to the hens, ducks and pigs in the game yet. With three or more people, and on a real phone, it was not tried.

## A game that opens faster (2026-12-31, owner request)
The owner: "tối ưu game nhé e, a thấy load hơi chậm rồi". Decision D-367.
- [x] The hamlet is made in slices of 8 ms: the loading screen stays alive, and its bar tells the truth
- [x] What nobody can see from the start is made after the title; recordings are fetched then as well
- [x] The districts share compact buffers, and hidden things are left alone until they are shown

| Check (Apple M4, production build, 1280×720) | Before | Now |
|---|---|---|
| Until the title can be used | 5.6 to 6.0 s | 2.5 to 2.6 s, two of them the shortest time the loading bar takes (D-051) |
| Longest time in which nothing moves | 3.2 to 3.5 s | 0.09 s |

It was measured on this one computer, from its own disk; over the internet the download comes on top.

## Nobody under a tree in the rain (2026-12-31, a bug the owner found)
- [x] Tree crowns keep nobody dry: the people of the market and of the islet's square run for a real roof (D-361)
- [x] The eaves along the islet's street give shelter, as they were meant to
- [x] The keeper of the school waits on the porch; those who wait for the ferry run for a roof, and it waits until they are back
- Checked: typecheck, lint, the tests for storms, river, ferry, school and bells; a count of everybody in the open during a storm, at three hours of the day

## People on the tea hill no longer flicker (2026-12-31, a bug the owner found)
- [x] Whether a group is in view is asked where its people stand. It used to be asked just above sea level, so the pickers, 6 to 10 m up the hill, vanished and came back as the camera turned
- Checked: a unit test that fails without the change; in the browser every one of the 62 groups of the crowd from 108 sides: before, the pickers were missing in 36 of 108 pictures, now nobody is in any; no leaps while walking and ringing past them

## Lấy lại dép ở nhà ông Cửu (2026-12-30, owner request)
Not a roadmap phase. The owner agreed to a proposal called "Cả nhóm chọc chó": the game is named after teasing dogs, and what was built last was all about village life. Decisions D-349 to D-360.
- [x] The game: fish at the gate, a whistle from the bricks, through the hole in the hedge and out again with two pairs at a time; three minutes, and six pairs for one player, one more for each other one (D-349, D-350)
- [x] Alone with two children who take the other two posts, or in a room and in xóm chung with friends (D-351)
- [x] Three new dogs, Vện, Khoang and Cộc: they nap, beg, prick up their ears, bark each other awake, chase and bite the shorts, and in the end eat the fish (D-352 to D-354, D-356)
- [x] The house of ông Cửu behind the hamlet, the 30th place to find (D-357)
- [x] Twelve different pairs of sandals, in the heap, in people's arms and in the basket; the rod with the fish; gestures for all of it, for the player, friends and children; three who wait on one bare foot and put their sandal on
- [x] Panel, gauge for the fish, and the state of the three dogs for whoever stands on the bricks, on a wide screen and on a phone, upright and on its side
- [x] A hidden mission, a lesson in the journal, and all of it in the studio: map, flow, things, people, motions
- [x] Faces that nobody can see are not drawn any longer, anywhere (D-358)
- [x] Room protocol 15; the save stays at version 8 (D-360)

| Check, on all of it together (Apple M4, macOS) | Result |
|---|---|
| Typecheck, lint, format, build | Pass |
| Unit tests | 3,625 in 212 files, in three parts at the same time: 3,622 passed. Two about boats ran out of time on the busy computer and passed when run by themselves. One found that a round could be won too easily by standing on the bricks without whistling; the children are more careful now, and it passed with all others of the game after that. The whole run was not repeated for that one number |
| End-to-end, desktop Chromium | 61 passed, 19 were skipped (touch), none failed. In a run before that five failed while other work went on at the same time; they passed by themselves and in this one. The phone profiles were not run |
| Frame rate at the yard during a round, 1280×720, high | 60 fps at the meeting place, on the bricks, at the gate and by the heap; worst frame 16.8 ms; at most 242 draw calls and 1.40 million triangles; 0.64 to 1.06 ms for a step of the simulation |
| Frame rate in the hamlet | 60 fps on medium and high, 1280×720 and 2560×1440, at most 303 draw calls and 1.49 million triangles; 58 fps on low, with a single frame of 117 ms |
| Played by the computer, slow and forgetful like a person, 200 rounds each | Alone with the children it wins 72 of 100 rounds as the one who creeps in, 92 on the bricks, nearly every one at the gate, and 12 if it stands on the bricks and never whistles |
| Two browser windows in one room, with real keys | Whole rounds, with a chase and a bite on the way: basket, alarms and bites were the same in both at every look, and so was what the dogs did |
| By touch, 390×844 and 844×390 | A round begun, the fish waved, a whistle and a pair taken with the buttons on the screen |

Found and put right on the way: whoever had just whistled could neither wave the fish nor take a pair for nine seconds; the gauge of the fish was green where one more wave was too much; the boughs over the hole hid whoever crept in; on a phone the gauge lay over the prompt and over what the children say; the mission for every place counted 29.

None of this has an end-to-end test of its own; unit and play tests, the two windows and the pictures cover it.

Known limits: nobody has listened to the whistle, the sandals and the begging dogs yet; the whistle is made by the program, as there is no free recording of one in the game. At the gate and on the bricks it is easier than in the yard. It was not tried with three or more people, nor on a real phone.

## Đêm hội xóm Quẹo (2026-12-30, owner request)
Not a roadmap phase. The owner agreed to a proposal: bài chòi, the fair of central Vietnam, and a procession with lanterns one makes oneself, on some evenings only, without upsetting how the village spends its evenings. Decisions D-336 to D-348.
- [x] A fair every second evening, never on an evening of the story or at Tết; `?chance=fair` in the address takes whoever plays alone straight to one (D-336)
- [x] The people come out of their houses one by one with a lantern, and walk home and through their doors when it is over (D-337)
- [x] Bãi hội beside the communal house: gate, eight huts, the big hut with the band, stalls, a mat for lanterns (D-338, D-339)
- [x] What is put up for a fair comes and goes only while nobody looks at it (`Unwatched`)
- [x] Bài chòi, alone with seven villagers or with friends: anh Hiệu draws a card and sings a verse, whoever has the card strikes the mõ, three flags win a pennant (D-340 to D-343)
- [x] 27 verses and 27 pictures for the cards, both our own (D-343)
- [x] Lanterns made by hand in five steps, a star, a carp, a rabbit or a puppy; friends see one's hands and the lantern as it grows, and a grown-up lights the candle (D-344)
- [x] The procession out of the gate, along the dike road, round the banyan and back, with dogs that trot along, and room in the line for the player and friends (D-345)
- [x] Light, music and people at the fair (D-346)
- [x] Room protocol 14; the save stays at version 8 (D-347)
- [x] Bug (owner, "khi nghe tiếng chuông thì người bị chớp chớp"): the people of the story flickered between two places while they made way for a bell. They were drawn between where they had got to and where they had stood before, not between their last two steps. This was so before the fair as well
- [x] The course of the bicycle race by the communal house goes round the new ground (D-348)

| Check, on all of it together (Apple M4, macOS) | Result |
|---|---|
| Typecheck, lint, format, build | Pass |
| Unit tests | 3,358 pass in 201 files (2026-12-30), in three parts at the same time, with the flicker at the bell put right |
| End-to-end, desktop Chromium | 61 passed, 19 were skipped (touch), none failed. In the run before that three failed: one still expected 28 places in the journal, where there are 29 now; the run by the shortcuts ran out of time, and in the bell ride a ring at the third marker was not counted. Those two passed when run by themselves and in the whole run after that, with nothing changed for them; why they failed once was not found out. The phone profiles were not run |
| Frame rate at the fair with everybody there, 1280×720, high | 60 fps on the road, at the end of the lane, at the stalls, in a hut during a round and beside the procession; worst frame 16.8 ms; at most 329 draw calls and 1.69 million triangles; 0.42 to 0.56 ms for a step of the simulation |
| Frame rate elsewhere | 60 fps in the hamlet (at most 299 draw calls, 1.49 million triangles) and at the market (309, 1.68 million), high, 1280×720 and 2560×1440. The first time the market was measured, single frames took up to 66.6 ms on high and 200 ms on low; the second time none took more than 16.8 ms |
| Bài chòi, played by the computer many times | A round lasts 124 s at the median, 178 s at the 95th percentile and 244 s at the longest. Somebody who listens and strikes in time wins about one round in five against seven others; somebody who strikes at every card about one in seventy |
| Played in the built game | A whole round alone, at dusk and at night: up the ladder, a wrong strike, right ones, the win with the pennant, and down again; the procession from the gate to the gate, watched and walked along with; an evening from the afternoon to the next dawn; the view out of six of the huts |
| Two browser windows in one room | A whole round with the same cards, flags and winner in both. In three moments one window was a little ahead of the other. Each saw the other in their hut, and the other's lantern grow and be lit |

Found and put right on the way: lanterns and stalls vanished in sight at the new day; in a hut the player's own head and the mat behind them hid the ground, so the camera looks past the shoulder there; a banana plant moved out of the view from a hut landed on the course of the bicycle race, where riders fell over it, and stands behind the big hut now.

None of this has an end-to-end test of its own; unit and play tests and the pictures cover it.

Known limits: nobody has listened to the band and the sounds of the fair yet, they were only checked in tests. The verses have not been read by somebody from central Vietnam. No round begins after 790 s of the day, so whoever comes late can only watch the last one. No real phone was tried.

## Seven things to do together (2026-12-29, owner requests)
Not a roadmap phase. The owner asked for a boat race, a group photo, football with real people, other people's bicycles to ride, a bicycle race, falling into the ditch, and a house for every player in which guests are guests. While that was built they reported: people in the rain, a ferry that runs in a storm, boats that come round in a circle before they lie at a wharf, and people who are still out at night and then vanish. Decisions D-315 to D-335.
- [x] Football in a room: two teams of up to four, vests, passing, points; Tèo makes up the smaller side (D-317 to D-319)
- [x] 27 bicycles about the village to borrow, and those of friends (D-320, D-321)
- [x] Đua ghe with the drum, alone or with friends (D-322 to D-324)
- [x] Chụp hình chung with an old camera on a tripod, and a postcard for everybody in the picture (D-325, D-326)
- [x] Đua xe đạp on three courses, with podium and best times (D-327, D-328)
- [x] Té xuống mương, on foot and from the saddle, and somebody who pulls one out (D-329, D-330)
- [x] A house for each of eight players, with a family of their own; guests are not family (D-331 to D-333)
- [x] What people say aloud is in the manner of central Vietnam (D-314)
- [x] Rain: everybody runs from the first clouds, and no boat runs in a storm (D-315, D-316)
- [x] Evening: everybody walks home and is through a door before it is dark (D-334)
- [x] Boats do not come round in circles any more (D-335)
- [x] Longer races (2026-12-30, "đường đua gì ngắn thế e"): the bicycle race goes round the fields, 601 m, or round the village, 973 m, with the 325 m of before as the short one; the boats go 210 m instead of 138 (D-323, D-328)
- [x] Bug: what people called out during a race was hidden behind the bar with one's place
- [x] Bugs found while checking all of it together: 15 people who live elsewhere stood in a heap where a road leaves the village for as long as one looked that way; and the board of the bicycle race gave the last of five the seventh place for a moment
- [x] Bug: the hunger badge pushed the friends' panel out of shape (D-313)
- [x] Save version 8 (best times); room protocol 13. Somebody with the version before is asked to load the page anew

| Check, on all of it together (Apple M4, macOS) | Result |
|---|---|
| Typecheck, lint, format, build | Pass |
| Unit tests | 3,202 pass in 185 files, all in one run (2026-12-30, with the longer races) |
| End-to-end, desktop Chromium, four workers | 61 passed, 19 were skipped (touch), none failed. Two runs before that had one failure each. In the first a rider steered into the ditch on a busy machine, which one can now; the test gets back on the bicycle. In the second the news that it was morning waited behind some twenty others for almost a minute; the time of day is told first now. The phone profiles were not run (D-132) |
| Frame rate, 1280×720 and 2560×1440, high | 60 fps in the hamlet (at most 299 draw calls, 1.48 million triangles) and at the market (309, 1.68 million) |
| Frame rate, 1280×720, high, in Ngõ Mới with eight players in the room, in a bicycle race of five, in the boat race and on the tea hill | 60 fps, worst frame 16.8 ms |
| Pictures of the built game | The evening from four places, both long bicycle races from the line to the podium, the boat race out to the post and home, and visits to two friends' houses and one's own |

None of the new games has an end-to-end test of its own; they are covered by unit and play tests and by pictures.

Known limits: friends' windows on a slow line (more than about 0.3 s one way) can disagree for a moment about who has the ball. What stands on a friend's shelf of keepsakes is not shown to guests, nor are friends' patches in the fields. From the ninth player on one lives by the gate for oneself, as when alone. Postcards are gone when the page is closed, unless they were saved. The child who slips into the ditch by chance is in one window only. Nobody from Quảng Trị or Huế has read the lines yet.

## A thunderstorm (2026-12-29, owner request)
Not a roadmap phase. The owner saw it rain: no dark clouds, no lightning or thunder, and everybody went on working in the open. Decisions D-308 to D-312.
- [x] Black clouds that roll in, wind, forked lightning, thunder after it by its distance, a minute of rain that splashes on roofs, ground and water, and a rainbow (D-308)
- [x] The crowd looks up at the first clap, drops what it is doing, runs for the nearest roof or door, waits there, and walks back (D-309)
- [x] So do the children at their four games, the football match, the keeper of the board, and the school, which goes into class
- [x] The people of the story run home, or wait under an umbrella if they have something to tell; passengers of the ferry have umbrellas
- [x] The player runs with a hand over their head, hugs themselves under a roof and starts at a clap, and a grown-up nearby calls everybody in
- [x] Kites are wound in, hens and egrets go home, no bird sings
- [x] Friends have the same storm at the same time (D-310; room protocol 12)
- [x] Recorded rain and thunder, CC0 (D-311)
- [x] `?chance=shower` in the address has a storm come up at once, for whoever wants to see one
- [x] Three motions for it in the studio, on the shelf "Mưa giông"
- [x] Bug found on the way, there from before: a dog never got at somebody who pressed against the wall beside its gate (D-312)

| Check, for everything of 2026-12-29 together, the storm included (Apple M4, macOS) | Result |
|---|---|
| Typecheck, lint, format, build | Pass |
| Unit tests | 2,898 pass in 157 files |
| End-to-end, desktop Chromium, four workers | In the last whole run 59 passed, 19 were skipped (touch) and 1 failed: the test of trốn tìm waited for one number that is on the screen for half a second. It takes any number now, and passed four times out of four; the whole suite was not run again after that. The phone profiles were not run (D-132) |
| Frame rate, 1280×720, high | 60 fps in the hamlet (at most 267 draw calls, 1.29 million triangles) and at the market (276, 1.51 million) |
| Frame rate in a storm, at the village gate, while everybody runs and it pours | 60 fps, worst frame 16.8 ms; 300 draw calls and 1.50 million triangles, the overlay of `?debug` included |
| Download of a first visit | 2,875 kB, of which the four sounds of the storm are 304 kB |

Known limits: dogs, cats and cattle stay out in the rain. From the tea hill and the farthest fields it is a run of a hundred meters and more, which takes most of the storm. Nobody but a computer has listened to the recordings yet.

## Faces, and a bell that everybody hears (2026-12-29, owner request)
Not a roadmap phase. The owner marked the player in the studio: no expression in the face for any feeling; then asked for the same for all characters, for people who hear the bicycle bell to make way, all of them, and for being told off by voice and expression instead of text. The voices were built, heard by the owner and taken out again; the words are back. Decisions D-303 to D-307.
- [x] 31 expressions, with blinking, glances and lips that move, for the player, friends, the thirteen people of the story, the crowd, the school, the children at their games, Tết, the ferry and the boats (D-303, D-304)
- [x] A shelf "Nét mặt" in the studio with each of them
- [x] Whoever scolds has a cross face and a fist to go with the words, and mother wags a finger; the player starts, and then looks sorry (D-305)
- [x] Everybody hears the bell and makes way, whichever part of the game they belong to (D-306)
- [x] Room protocol 12: friends are told the expression. Somebody with the version before is asked to load the page anew
- [x] Bug: people who sit, sell, plant or cook, everybody of the story, the school, the games, the ferry and Tết never made way for the bell
- [x] Bug: whoever switched Tết off in the settings bumped into sellers and a lion that were no longer there
- [x] Hats and scarves of the crowd sit a little further back, so that brows can be seen

The checks are listed with those of the storm above.

Known limits: four people of the crowd who are wedged in between shelves or in a kitchen corner cannot get out of the way from one or two sides; none of them is on a road. Whoever prays, swims or pulls at a rope stays where they are.

## Everyday life: told off, a field of one's own, dinner, buffaloes, leaves and chance (2026-12-28, owner request)
Not a roadmap phase. The owner asked that whoever makes mischief in the fields is told off, that one can grow vegetables, tea and rice like the villagers, that one goes home to eat when tired from playing, that teased buffaloes and cows charge, for more to do and more that happens by chance, and for a broom at the pagoda. Decisions D-296 to D-302.
- [x] Trampled crops, chased hens, crashes, sandals among people and dogs teased again and again: whoever sees it shouts, comes closer the second time, and tells mother the third time; saying sorry settles it (D-296)
- [x] Six patches each of vegetables, rice and tea to dig, plant, look after, bring in and sell, with boards that bear the player's name; friends see them (D-297)
- [x] Hunger, and dinner at home with mother (D-298)
- [x] Buffaloes and cows that charge at a red cloth (D-299)
- [x] A broom for the leaves of the banyan (D-300)
- [x] By chance: a hat on the wind, oranges on the loose, a tàu hũ seller, a shower with a rainbow (D-301; a thunderstorm since D-308)
- [x] Cats to stroke and hens to feed (D-302)
- [x] Friends see the tool in one's hands (room protocol 11)
- [x] Bug found on the way: hens that came by whoever stood still counted as chased, and in the end mother heard of it. Now only running or riding at them does

| Check, for everything of 2026-12-28 together (Apple M4, macOS) | Result |
|---|---|
| Typecheck, lint, format, build | Pass |
| Unit tests | 2,802 pass in 149 files |
| End-to-end, the project's own configuration with four workers | Of 237 in three profiles 157 passed, 69 were skipped and 11 failed. None of the 11 was a fault of the game. Four need connections from window to window, which Playwright's WebKit does not have, not even within one empty page; they are skipped there now. Two looked for a button of ô ăn quan by a name that phones have not shown since that game was made. Five ran out of time or read too early, with up to eight windows of the game open at once; tests with several windows take turns now. The three files with all of the 11 were run again the same way: 31 passed, 14 skipped, none failed. The whole suite was not run a second time |
| Frames, `npm run measure`, 1280×720, headless Chromium | 60 a second, the limit of the screen, at every level, at the hamlet and the market; 2560×1440 too. On an emulated Pixel 7 with a processor four times slower 60.0 at the low level and 59.4 at the medium one |
| At most to draw at the high level, against `main` measured the same way | Hamlet 268 draw calls and 1.29 million triangles, `main` 268 and 1.26. Market 276 and 1.47, `main` 275 and 1.44 |
| What the measuring found | One's own plots were drawn from 85 m away, with shadows: 23 draw calls. They are drawn from 55 m now, and cast shadows from 28 m |
| First visit | 2.5 MB, of which scripts 934 kB. PeerJS and the studio are not among them |

Known limits: how often something happens, how long a belly lasts and how soon people lose patience were set by reckoning and by scripts, not by a person playing. The crops, the hunger, the scolding and what happens by chance are each player's own in a room.

## A studio to judge the game in, and twenty-three gestures more (2026-12-28, owner request)
Not a roadmap phase. The owner asked for every asset in one place to click on and comment on, for the flows of work, missions and things, for a map from above with all of it marked, for a hidden login before it, for the motions of the characters, and for more poses and actions. Decisions D-291 to D-294.
- [x] `/studio/`: a login, and behind it Tài sản, Chuyển động, Luồng, Bản đồ and Góp ý (D-291, D-292)
- [x] About 450 models in nineteen groups, each to be turned round, lit by day, evening and night, and set beside the child of the game; and about 160 motions, to be slowed down, stopped and wound back
- [x] Verdicts, notes and pins, which come out as text, and on the development server also as a file (D-293)
- [x] Twenty-three gestures behind G, on four sheets, seen by friends as well (D-294)
- [x] Bug: the root of a curled tail was torn out of the dog's back whenever it lowered its tail, as it does when it flees. A few points of the root had been taken for the tip
- [x] Bug: whoever lay down on their back kept a hat on that went into the ground

## Six kinds of houses, put together from modules (2026-12-28, owner request)
Not a roadmap phase. The owner found that the houses repeat themselves. Decision D-295.
- [x] Twenty-six modules and six models, spread over the hamlets, the islet and the backdrop so that no two neighbours are alike
- [x] Yards, doors, rooms and the dogs' ways are where they were; the open houses can be walked into as before
- [x] Shops side by side differ in the colour of their walls

Known limit: the neighbourhood is at 1.49 of the 1.5 million triangles that its test allows.

## Playing together without a server, and a name of one's own for the puppy (2026-12-28, owner request)
Not a roadmap phase. "Xóm chung" and "Chơi cùng bạn" found no server at the address where the owner plays. The owner asked for PeerJS, for a game that is all in the client, for no limit on how many take part, and for pets that can be renamed. Decisions D-287 to D-290.
- [x] The window that opens a room keeps it, the others are connected to it directly, and whoever plays alone loads nothing of it (D-287)
- [x] When the keeper leaves, another one goes on with the room under the same code (D-287)
- [x] 64 places in a room, and the next xóm chung opens by itself (D-288)
- [x] Room protocol 11 (D-289)
- [x] Any name for the puppy, beside it or in the journal (D-290)
- [x] The rooms server, its address and what was prepared for Render and Netlify are gone
- [x] Bug: a guest who was only slow to connect was hung up on. Of 60 who came one after the other two or three were lost; now all 60 stay
- [x] Bug: after the keeper had left, the others asked once more for somebody who was gone, and lost two seconds with it

| Check | Result |
|---|---|
| Unit tests of rooms, wires, crowd, company, dialogs and puppy | Pass |
| End-to-end, Chromium desktop, with an exchange on the same computer | `together.spec.ts`, `villageGames.spec.ts`, and those of the garden and the puppy in `home.spec.ts` pass. The emulated Android phone passes as well. Playwright's WebKit has no connections from window to window, so Safari was not tried |
| Three windows of one computer over the public exchange of PeerJS | The room is open after 1.1 s, the guests are in after 1.4 and 1.7 s, and a wrong code is told after 1.1 s. Nobody but the exchange is asked for anything |
| The keeper closes the window, over the public exchange | About 2 s after they notice it, the others are together again. Until then they read "Mất kết nối, đang nối lại…" |
| Upload of the keeper, everybody standing close together, guests that only send and receive | 8 guests 500 KiB a second, 16 guests 435, 30 guests 470, 60 guests 670 |
| Download of the keeper, the same | 77, 127, 209 and 390 KiB a second |
| Main thread of the keeper, Apple M4, headless Chromium, 1280×720 | 26 % alone, 29 with 8 guests, 33 with 16, 36 with 30, 43 with 60, always at 60 frames a second |

Known limits: it was not tried between two computers, so nobody knows yet how it does through two routers. There is no relay: where a network lets no window through, the game says so, and these two cannot play together. The exchange is a free one of somebody else's. The guests of the measurement drew no picture; what 60 friends in sight cost the graphics was not measured.

## A school with children in it, and two evenings put right (2026-12-28, owner request)
Not a roadmap phase. The owner found the school empty, and two bugs on the way. Decisions D-280 to D-286.
- [x] Bug: footballers and the children of the other games stood there until dark and then were gone. They walk home now, in by a door (D-280)
- [x] Bug: whoever was woken did not sit up, and the player waved at sleepers and talked with them. Now one shakes a shoulder or knocks, they sit up, and then they talk (D-281)
- [x] A summer class of sixteen with a teacher and the old man at the drum: lessons, two breaks with six games, gymnastics, the way to school and home, all in their own clothes; none of it at Tết (D-282)
- [x] A classroom to walk into, where the class stands up for whoever comes in (D-283)
- [x] Nine strokes on the drum let a class out by mistake (D-284)
- [x] Recorded children in the yard, in class and at the drum; the rope, the shuttlecock, marbles and clapping are synthesised (D-285)
- [x] Cocks that answer each other from before first light until the sun is up, with recorded voices (D-286)

| Check | Result |
|---|---|
| Typecheck, lint, format, build | Pass. Scripts are 860 kB gzipped, 847 before |
| Unit tests, all | 2,386 pass in 134 files: 2,383 in one run on the final code, and the three of `schoolSounds.test.ts`, which was written after it |
| End-to-end, Chromium desktop | 57 tests, 19 for phones skipped (D-132). In the full run 54 passed. The new `school.spec.ts` failed because of the test itself: it looked for a class at the first stroke of the drum, while the children were still running in. It waits for them now, and passed twice. Two in `desktop-controls.spec.ts` ran out of their 30 seconds while the machine was busy (a load of 18); the file passed twice when run again. The game was not changed in between |
| Frames at the school, 1280×720, high level, Apple M4, headless Chromium | 60 a second, the limit of the screen, at the gate, in the yard and in the classroom, in a break as in a lesson. At most 183 draw calls and 1.26 million triangles |
| Sounds, read from the page itself | In a break the children go round at their full level of 0.42, fade as they go in, and the class that reads follows. The yard is mixed at a little over half of the monk's chanting |
| What the pictures found | Raised hands were hidden behind the heads, sitting looked like standing, some children looked angry, and a dark trim on the shirts looked like a tie. In hopscotch whoever came out of turn jumped a meter. All put right |

Known limits: nobody has listened to the new recordings in the game yet, they were cut and mixed by measurement. In a room the prank with the drum is seen only by whoever plays it. One classroom of the school can be walked into; the other doors stay shut.

## Stealing vegetables, tug of war, and Tết (2026-12-28, owner request)
Not a roadmap phase. The owner was offered these three as the next things to play together, and asked for all of them. Decisions D-270 to D-279.
- [x] Hái trộm rau in the garden by the dike road: on tiptoe past bà Tám while she nods off, with both arms full back to the basket, and an apology for whoever is caught. In a room one of the players watches the garden instead of her (D-270, D-271)
- [x] Kéo co in the yard of the communal house, by the beat of a drum: hò, dô, ta (D-272)
- [x] The three games share one list of players and one referee each, alone as in a room. Room protocol 10: somebody with the version before is asked to load the page anew (D-273)
- [x] Tết by the lunar calendar, 30 January to 12 February in 2027, or always, or never, as the settings say: apricot trees, lanterns, couplets, a flower market, the pole at the communal house (D-274, D-275)
- [x] Chúc Tết with folded arms, and a red envelope for it (D-276)
- [x] Bánh chưng wrapped step by step on the mat, and thrown into the pot (D-277)
- [x] Múa lân along the dike road, and lì xì for the lion (D-278)
- [x] Fireworks at night, with the village staying up for them (D-279)

| Check | Result |
|---|---|
| Typecheck, lint, format, build | Pass. Scripts are 847 kB gzipped, 793 before |
| Unit tests, all | 2,337 pass in 130 files, on the final code |
| End-to-end, Chromium desktop | All 56 pass on the final code, 19 for phones skipped (D-132). In the run before that two failed, both for reasons in the tests themselves: one did not expect the settings to be kept, and in the other the scripted player got caught at the frame of the kitchen door, on `main` as well. Both put right |
| What Tết costs to draw, 1280×720, high level, Apple M4, headless Chromium | 11 to 23 draw calls and 0.13 to 0.22 million triangles more than without it, at four places along the dike road: at most 303 and 1.45 million. 60 frames a second at three of them, the limit of the screen; at the gate the first reading came while the game was still starting |
| What the measuring found | It was 0.34 to 0.38 million at first: all 121 lanterns were drawn in full wherever one looked, and the scenery was a single block. Now only what is in view is drawn, and lanterns farther than 13 m away are simpler |
| Pictures from the page itself | The garden, the rope at 1280×720 and 1280×640, the settings, the mat, the lion taking its envelope, a wish at the market, the fireworks |
| What the pictures found | Whoever wrapped a cake was looked at from behind the two across from them, so that the cake could not be seen: the camera now looks from beside, and up to the pot as the cake flies. Two of the children at the rope were called Bi and Tí, as the player and a friend of theirs are. The gauge of the rope lay on the button. The lion came too close to whoever stood before it, and the first fireworks were too small. All put right |

Known limits: as with trốn tìm, none of it has been tried between two real computers or by a real group of people. Each window goes by its own date for Tết, so in a room one player may see it and another, with another setting, not. The dogs are not afraid of the fireworks.

## Hide and seek at the market, and a village for everybody (2026-12-28, owner request)
Not a roadmap phase. The owner asked for something that makes people play together, like a small society. Decisions D-261 to D-269.
- [x] Trốn tìm at the market: whoever hides dresses up as one of the people there, whoever seeks counts at the pillar and then points. Alone with four children, in a room, and in xóm chung (D-261 to D-264)
- [x] Xóm chung: a village open to everybody, from one button and without a code, for up to 16; more villages open when one is full (D-265)
- [x] Twelve ready-made lines, five new gestures to go with them, and no free writing among strangers; rude names are replaced (D-266)
- [x] A clock kept by the server; the house, the bed and the story stay each player's own (D-267)
- [x] 16 shirts, spots at the gate and places for bicycles; room for six on the ferry (D-268)
- [x] Room protocol 9. Somebody with the version before is asked to load the page anew

| Check | Result |
|---|---|
| Typecheck, lint, format, build | Pass. Scripts are 793 kB gzipped, 767 before |
| Unit tests, all | 2,261 pass in 119 files, on the final code |
| End-to-end, Chromium desktop | 53 tests, 19 for phones skipped (D-132). In the full run 51 passed. Two failed while other programs kept the machine busy (a load of 29 to 60): in `chase.spec.ts` the scripted player was too late at the gate and was caught, and the first test of `together.spec.ts` ran out of its two minutes. Run again by themselves both passed in 18 s |
| The two new end-to-end tests, also with the Pixel 7 and iPhone 15 emulations | Pass on all three |
| Frames with 15 others at the gate, 1280×720, Apple M4, headless Chromium | 60 a second, the limit of the screen |
| Thirteen people coming in at once, same machine | The longest frame took 177 ms, and 43 ms since figures are made one per frame |
| Traffic with 16 players sent by a script, 200 bytes a report | 954 KiB a second in all when they stand together, 421 spread over 40 m, 167 far apart. The server took 3.2 % of a core and 119 MiB |
| What the pictures found | "Ú oà" had the hands at the cheeks, since short arms do not reach the eyes: the face goes down into the hands now. The raised arm of "Đợi mình với" was behind the hat. On a phone the list of neighbours lay under the buttons. All put right |

Known limits: neither has been tried between two real computers or over the internet, and no real group of people has played trốn tìm. All players are the same child, told apart by shirt and name. People who walk about in the market do so in each window by themselves, as before: they may pass whoever hides in one window and not in another. Those who stand at the stalls stand there for everybody.

## The way home: a house with rooms, an evening, and houses for everybody (2026-12-26, owner requests after village friends)
Not a roadmap phase. The owner asked for these one after another while the first was being built. Decisions D-245 to D-260.
- [x] Boards with the names at the homes of the player, Tí and Na, and the way home on the compass (D-245, D-246)
- [x] A house of four rooms: living room without a bed, kitchen, the player's room, and one for father and mother; with a roof and walls that nobody looks through (D-247, D-248)
- [x] A father (D-252)
- [x] Tí, Na and the others go home, at noon and in the evening, and can be met there (D-251)
- [x] In the evening everybody walks home, each at a time of their own, through doors that open (D-250)
- [x] At night the landings are closed, the boats tied up, and birds and hens in their trees and coops (D-253)
- [x] The communal house in a yard of its own, away from the market, and one name for the market (D-254)
- [x] The camera at the board of ô ăn quan shows the player, with the hat laid down (D-249)
- [x] Cats and cows, and a second, better model for each (D-255, D-256)
- [x] Three hamlets with 18 houses, their people and hens (D-257)
- [x] Six friends' houses with rooms, furniture and a family (D-258, D-259)

| Check | Result |
|---|---|
| Typecheck, lint, format, build | Pass. Scripts are 767 kB gzipped, 739 before |
| Unit tests, all | 2,197 pass in 112 files |
| End-to-end, Chromium desktop | On the final code all 51 pass, 19 for phones skipped (D-132). In the run before that two in `menu.spec.ts` and `progress.spec.ts` ran out of time while the game was loading on a slowed machine; both files passed when run again |
| Frames, in through the gate and up the lane, 1280×720, Core i5-12500H with Iris Xe, by turns with `main` on the same evening, two runs each (`main`: three) | High 71.9 a second, `main` 74.2; medium 80.0 and 82.7; low 94.5 and 116.0, where one of the two runs of this branch had 81.3. The machine was slower that evening than for the numbers of the sections below, so compare only these with each other. At most 255 draw calls and 1.21 million triangles at the high level, 200 and 1.01 on `main` |
| What the frames found | The six friends' houses were drawn apart from their blocks, 36 draw calls more, and the high level fell to 64.7. Their outsides are baked with the blocks again |
| Evening and rounds, unit tests | `rounds.test.ts`: everybody's way is walked to the bed and back, at lunch and in the evening, with somebody met on the way. `Folk.test.ts`, `night.test.ts` and `night.play.test.ts`: the crowd walks home, nobody vanishes in sight, all are back in the morning. Pass |
| Landings at night, unit tests | `nightRiver.test.ts`: boats row in and stay until the morning, a call is answered with a word and no boat, the ferry takes nobody over but fetches whoever is stuck on the cồn, and its passengers walk home. Pass |
| Houses, unit tests | `home.test.ts` and `neighbours.test.ts`: every room and every bed is walked to, no furniture stands in a doorway, the family is at the table at noon and in bed at night. Pass |
| Animals, unit tests | `Fauna.test.ts`: how cats and cows live, and what their models cost. Pass |
| Pictures | The rooms of all seven houses by day, at noon and at night; people on the road at dusk; the quiet landing; father on the settee and both parents asleep; the board from the player's shoulder; cats and cows from all sides and in the village. The bed of cô Hạnh was not photographed at night, only tested |
| Review before merging | Two independent readings of the code. Put right: indoors a quick pull of the mouse turned the camera over the player's head; the camera leapt forward at the door; the title kept the wide view of a room; friends' verandas had no floor from afar; a house's shadow went on and off with whoever came in; mother sent one to the wrong corner for the wardrobe; birds that had not all left stayed away for a day; a boat without a rower blocked a landing in the morning; the compass led to stalls that had closed; ông Lái dropped out of the circle on the night by the river; working out a way home took up to 82 ms, now 16 at most and mostly far less. Left as they are: a passenger who sat in the ferry when it closes gets up and sits down again; on the evening of a friend's story the people of one's own story still go home |
| What the pictures found | The lamps made a room glare in orange in the evening; father's speech bubble filled the picture; a banana plant and a bicycle stood in the way; the first cat and cow looked like put together from tubes. All put right |

## Village friends: talk, a home of one's own, a garden, a puppy and a game at the đình (2026-12-26, owner request)
Not a roadmap phase. The owner knows the old phone game Avatar and chose five things that this game lacks beside it: chat and gestures, a home to furnish and to visit, a farm of one's own, a pet, and a place to meet for small games. Decisions D-224 to D-244.
- [x] Talking to the room: Enter opens a line, what is said hangs over the speaker's head and is listed in the corner; six gestures on the keys 1 to 6, which friends see (D-224, D-225). Room protocol 8
- [x] The home furnished by whoever lives there, and seen by friends who come: sixteen things for five spots, bought with money at the spot (E the next, F buy), kept by save version 6; a guest sees the host's (D-226 to D-228)
- [x] A garden in the front yard: six beds, three crops, sown, watered once a day, picked, and sold at the market; friends see the host's (D-229 to D-232)
- [x] A puppy of one's own: one of a litter of four in the yard, named by whoever takes it in; it comes along on foot, in the basket of the bicycle and in the boat, is fed once a day, grows over four stages, learns six tricks, sleeps beside the bed; friends see and pet it (D-233 to D-238)
- [x] The way home: boards with the player's name at the gate, and a house on the compass (D-245, D-246). Asked for after the rest had been merged
- [x] Ô ăn quan under the banyan of the đình, on a chalk board: against Bin, who keeps it by day and adapts to whoever plays, or against a friend, while Bin looks on (D-239 to D-244)

| Check | Result |
|---|---|
| Typecheck, lint, format, build | Pass. Scripts are 739 kB gzipped, 701 before |
| Unit tests, all | 2,142 pass in 108 files, on the final code |
| End-to-end, Chromium desktop | All 51 pass, 19 for phones skipped (D-132), in two runs. The full run, with two workers in 11.1 minutes, had 49 pass and two of the home fail: on a busy machine the scripted player stopped 1.1 m from a spot that is in reach from 0.8 m. `walkUpTo` in `tests/e2e/movers.ts` walks right up to it now. After that the 13 tests of the three files that use it passed, the two among them, and those two also with the processor slowed down four times. The game was not changed in between |
| Frames, in through the gate and up the lane, 1280×720, Core i5-12500H with Iris Xe, one run each | High 87.1 a second, 87.3 before; medium 96.6 and 94.4; low 115.0 and 116.8. At most 201 draw calls and 1.02 million triangles at the high level, 180 and 0.97 before |
| `npm run measure` | Stood still at the question for a name since D-212; it answers it now |
| Talk and gestures, unit tests | `chat.test.ts`, `ChatBox.test.tsx`, `emotes.test.ts`, `input.test.ts`: pass |
| Talk and gestures, two windows in Chromium | `tests/e2e/together.spec.ts`: Na types a line and cheers, Tí reads the one and sees the other. Pass |
| Pictures | Two players with a line over each head, the five new gestures, the open line to write on |
| Furnishing, unit tests | `furnish.test.ts` (data, state, the pastime, the sixteen models, and two plays in the hamlet: buying a television, and a guest in a host's home), `save.test.ts` with a save of version 5: pass |
| Furnishing in Chromium | `tests/e2e/home.spec.ts`: a save of version 5 with money, a fan bought at the low cupboard, still there after a reload; and the night at home as before. Pass. Every one of the sixteen things bought and looked at in the room, in three sets of pictures |
| What the first run found | A lantern hung by the hammock took the key from whoever wanted to wake mother; and whoever stepped back from the cupboard to the picture was still at the cupboard. The spots were moved, and the nearer one takes over (`furnish.test.ts` holds both) |
| Garden, unit tests | `homeGarden.test.ts`: 23 tests of the data, growing over nights, saving, tending, selling, the nine models, the yard, and two plays in the hamlet (sow to harvest with a friend watching; a guest in a host's garden). `work.test.ts` checks the three buyers and the camera at every counter: pass |
| Garden in Chromium | `tests/e2e/home.spec.ts`: a bed watered the day before is picked, sown again, watered, and is as it was after a reload. All three tests of the home pass, twice in a row. By a script: from the yard to the market, four things sold for 53,000 đ |
| Puppy, unit tests | `puppy.test.ts` (16: look, growth, hunger, tricks, save, litter, play), `puppyWalk.test.ts` (19: corners, steps, walls, basket, boat, river, errands), `puppyHome.test.ts` (11: how it is drawn, its place in the yard, and five plays in the hamlet, one with a friend's puppy): pass |
| Puppy in Chromium | `tests/e2e/home.spec.ts`: the second of the litter is looked at, named Đậu, fed, and sits beside the player after a reload. All four tests of the home and all three of the rooms pass |
| Ô ăn quan, unit tests | `mandarinRules.test.ts` (24: every rule, that no stone is lost however it is played, how Bin plays, what is sent), `mandarin.test.ts` (24: sitting down, choosing, sowing, two windows that disagree, two on one stool, bedtime), `mandarinYard.test.ts` (3: room for the board, nobody in the way, and a game between two windows in the village): pass |
| Ô ăn quan in Chromium | `tests/e2e/activities.spec.ts`: sit down, choose, sow, Bin answers, get up. Pass, with the five other pastimes there. By a script: a whole game against Bin, lost 31 to 39, and the next one begun; two windows in a room with the same moves in both, Bin moving over and taking the free place again; and the board at night, without Bin |
| What the pictures of the board found | The chalk lay under the paving; the player's hat covered the board, so it is seen through the player's own eyes now; numbers lay on big piles; Bin's raised arms hid his face. All four put right |
| What the tests of the board found | The line said for an instant that it was the other's turn right after a move, and the chosen square was gone for one frame. A report of the worst case was 8 bytes too long for a message, so the limit was raised (D-244) |
| What the tests of the puppy found | It stopped and started again beside somebody who walked; it ran through a river along its bed instead of waiting on the shore; and it hopped through a wall that was higher than its hop. All three put right |
| What its pictures found | The litter could not be seen, with the camera against the wall behind the player: it has a view of its own now. Its bow looked like a crouch and was made deeper. The list of friends lay under the time of the day, since there is one: it moved down |
| What the pictures found | Grass and flowers grew through the beds; the camera sat in the player's hat at the end of a stall; and the stand for the rug, too near the door, took the key from whoever wanted to wake mother. All three put right |

## A name, a home, day and night, and a village asleep (2026-12-25, owner requests after Part Two)
Not a roadmap phase. The owner asked why the player has no name and cannot go home to sleep when it gets dark, then for sleeping indoors without a hat, and for everybody else to sleep at night as well. Decisions D-212 to D-223.
- [x] A name, asked for before the first game, changed in the settings, used by the village and seen by friends (D-212)
- [x] A home behind the gate: a room to walk into, a bed for two and a mat for two more, a wardrobe with the outfits, a shelf with the keepsakes, mother, who has something to say through the whole story (D-213)
- [x] Going to bed: hat on the wall, sandals beside the bed, eyes shut (D-214)
- [x] A day of 18 minutes with morning, noon, afternoon, evening, night and dawn, on the HUD and in the save (D-215); painted light in the whole village at night (D-217)
- [x] Part Two begins in the morning after Part One; the two evenings of the story hold the clock (D-216)
- [x] One clock for everybody in a room, and a night that passes when all of them lie in bed (D-218)
- [x] At night everybody sleeps: the crowd, the people of the story behind the doors of their own houses, mother in the hammock, the dogs where they live; stalls, jobs, feast, football and ferry are closed, and the feast's band is silent (D-219, D-221, D-222)
- [x] Whoever has something to tell can be woken by a knock, so that the story never waits for the morning (D-220)
- [x] Save version 5 with a migration; room protocol 7
- [x] Rooms that run by themselves, for a game on a host that only hands out files (D-223). The owner had put it on Vercel, where "Chơi cùng bạn" found no server. The owner chose Netlify, which runs game and rooms at one address. Superseded by D-287

| Check | Result |
|---|---|
| Typecheck, lint, format, build | Pass |
| Unit tests | 1,965 pass in 97 files, on the final code |
| End-to-end, Chromium desktop, on the final code | 47 pass, 19 for phones skipped (D-132), in 8.8 minutes with three workers; the same before the five corrections below. An earlier run with four workers, beside other work, had 20 failures: 14 ran out of time on the overloaded laptop and passed when repeated as they were, and 6 were for the tests themselves to correct (outdated expectations, a walk past its goal, a button looked for in the wrong language, a limit that was too short) |
| Rooms apart from the game | Two windows of a build with `VITE_ROOMS_URL` met over `npm run rooms` on another port, the first one after waiting for the server to be started |
| Rooms on Netlify's own runtime (`@netlify/dev` 5.3.0, Node 26, on this laptop) | The entry starts, two connections meet in a room, a page from elsewhere is refused. Not deployed yet |
| Frames, standing at the gate, high level, 1280×720, Core i5-12500H with Iris Xe, one run of 6 s each, without a limit | Version before by day 70 a second, this one 80 by day and 70 at night; 186, 201 and 203 draw calls. Scripts are 692 kB gzipped, 651 before |
| Time until the title, the version before against this one, on the same laptop | 9.4 to 10.5 s and 9.7 to 9.8 s |
| Pictures | The name, the first game, evening, night, settings, the room by night, mother awake at the door and asleep in the hammock, the yard by day and night, dawn, the wait for a sleeping server |

A second reader went through rooms, saves and the night before the merge. Five faults were found, repeated in a test where one could be written, and put right:
- Whoever was refused by the rooms and broke the connection off at once ended the whole server. It had been so before, but only on the developer's own machine.
- Two friends who went to bed within three minutes of a story's ending woke up at sunset, and one of them on the day before: the window that keeps the time heard once more what the other had wanted of the night. What friends want now counts after two seconds of the same day.
- Where an evening of the story began at dawn, a friend's window went back and forth between night and dawn, and told of it each time.
- Escape left the screen of the rooms, but not the way into one.
- On Netlify the game would have given up on rooms that sleep.

Not checked: two people at two real computers going to bed together. For the owner to say: whether 18 minutes are a good length for a day, how the snoring sounds, and whether mother talks like a mother.

## Part Two: the box of forty years (2026-12-25, owner request after the sea, the garden, the north and the canals)
Not a roadmap phase. The owner asked for a new story, one that is attractive for several players together and has many hidden missions. Decisions D-206 to D-211; the script is in `docs/12_STORY_DESIGN.md` 8b, the hidden missions with their answers in 8c.
- [x] Six more chapters and fourteen more missions after the postcard: a torn photograph, two old friends who have not spoken for forty years, a map on its back, a box under the banyan (D-206)
- [x] The night by the river: a lantern to carry, four lamps to light, everybody round the box, lanterns on the water; it comes back after a reload in the middle of it (D-210, D-211)
- [x] Twenty hidden missions with riddles in the journal, thirteen for one and seven for two (D-207); two missions and two outfits for finding many
- [x] What one finds in the story, friends who look for the same thing have found as well (D-208); friends see each other's lantern; room protocol 6
- [x] A mended photograph in the journal as a second memento, the notes of the four friends to read, news of finds by oneself and by friends, all in both languages
- [x] Save version 4 with a migration (D-209); 60 missions in all

| Check | Result |
|---|---|
| Typecheck, lint, format, build | Pass |
| Unit tests | 1,896 in 91 files. In the last full run 1,892 passed and 4 ran out of time on a busy laptop; each of the 4 passed by itself right after. The time limit of the tests with two windows was raised since |
| End-to-end, Chromium desktop | 46 run, 19 for phones skipped (D-132). In the full run 44 passed and 2 failed. One was a mistake in the new test's own save. The other, the ferry, ran into its limit of two minutes, for which it needs almost all of them on the version before, too: the browser of the tests draws on the processor, at one to two frames a second. With the mistake put right and a longer limit both passed |
| Frames, the version before against this one, in that same browser at the gate | 14 to 15 frames in 9 s for both, 188 draw calls and 0.91 million triangles for both. Not measured: the night by the river on a real graphics card |
| Hidden missions done in the village itself | Tea hill, bare feet, long swim, tea basket, two on the bamboo bridge (`secrets.play.test.ts`), one boat and the ferry together (`together.play.test.ts`), a wave returned (`partTwo.play.test.ts`). The others by the rules alone |
| Pictures | The road by night, the gathering, the open box, the river, the lantern in the hand, the scratched stones, the photograph, the journal |

Not checked: two people at two real computers, and whether the riddles can be guessed and the talks sound right. Both are for the owner to say.

## The sea, the garden, the north and the canals (2026-12-25, owner requests after money, and trades by hand)
Not a roadmap phase. The owner wanted boats that arrive, tea that looks like tea, vegetables, a larger map where barriers stood, a sea to bathe in, and water that flows. Decisions D-194 to D-205.
- [x] Every boat takes its passenger across, brisker with somebody aboard, and says how far it is (D-194)
- [x] The tea hill bush by bush, parting for whoever wades through (D-195); a vegetable garden with people at work (D-196)
- [x] A coast with 290 m of beach: wading, swimming, floating, jumping, a swim ring to borrow, volleyball, crabs, kites, a lighthouse, surf that breaks with the waves (D-197, D-198); poses that lie and tilt, room protocol 5 (D-200)
- [x] Salt pans, watermelons, casuarinas and shrimp ponds where rice stood by the sea (D-199)
- [x] Vườn cò instead of the barrier in the north: 52 egrets, basket weavers, bird-watchers, a bridge home (D-201)
- [x] Inland water that runs (D-202), canals dug into the land between banks (D-203), culverts and bridges under every way, a sluice in the dyke, water hyacinth and reeds (D-204)
- [x] Four more places (28), two more missions (`village-jobs`, `beach-day`; 44) and six more lessons, in both languages; the save format did not change
- [x] The fruit seller's mat no longer flickers into the paving

## Money, and trades by hand (2026-12-25, owner requests after together, and a river full of boats)
Not a roadmap phase. The owner asked why a gift for the feast costs nothing, wanted something to do for the money, and proper buying and selling. Decisions D-181 to D-193.
- [x] Gifts with prices at the two stalls; baskets are held up one after the other, bought, swapped or left (D-181, D-183)
- [x] Four jobs: selling the catch, planting for wages, picking tea, delivering parcels to eleven people (D-181, D-185, D-186)
- [x] Every trade from hand to hand, with a camera that shows it, tables that the hands reach over, and nobody left short when a dog breaks it off (D-183, D-184, D-187, D-188)
- [x] A parcel or a tea basket on the back, the creel on the hip; friends see each other's parcel and basket (D-185, D-191)
- [x] Money and fish on the HUD, prices in the prompts, the compass to where money is to be had and to whoever waits; three lessons and a rule on the notice board, all in both languages
- [x] Save version 3 with a migration: what has been bought, and work that has been begun, is there after a reload (D-190); room protocol 4 (D-191)
- [x] The bicycle travels in the boat and no longer on its roof (D-192)

## Together, and a river full of boats (2026-12-24, owner requests after a dog that bites)
Not a roadmap phase. A trial of playing together, and what the owner found while trying it. Decisions D-164 to D-180.
- [x] Up to four players in one village by room code or link, with names, a list of who is there, a compass that points to them, and a place that is kept for 30 s when a connection breaks (D-165)
- [x] The same dogs, ferry and boats in every window, each looked after by one of them (D-166); shirts 10, 7, 9 and 11 (D-167)
- [x] Two on one bicycle: teased dogs run after both, the one behind is bitten, and both cross the river on it (D-168)
- [x] Fewer people in the market on the cồn, and a ferry that goes to and fro with passengers of its own (D-164)
- [x] The tea hill as rows of clipped bushes with people picking (D-169)
- [x] Whoever is greeted turns round (D-170)
- [x] The pagoda's statues, altar and broom made anew (D-171); an old banyan and a bodhi tree whose leaves fall, are swept up and fly (D-172)
- [x] A wide river with three wharves and ten boats that go about their business (D-173), with wakes, current and hyacinth (D-174)
- [x] A lift on any boat, with a paddle in the player's hands (D-175); a boat called from any landing where none lies (D-178), without jams or bumps (D-179)
- [x] Something for the altar at the family's feast, with a compass that leads there (D-176), and a band with dancers (D-177)
- [x] The save format did not change; one new dependency, `ws`

## A dog that bites, into the shorts (2026-12-24, owner request after a village that looks real)
Not a roadmap phase. The owner: teasing a dog that only ever runs after you is half a joke. Decision D-162.
- [x] A dog that catches the player holds on to the seat of their shorts, tugs, and tears a scrap off, which it shows off, carries home and rests with
- [x] The player runs on the spot, cries out, flies off when the cloth gives and covers up; the shorts get a patch, up to three of them
- [x] The same on the bicycle, where the rider keeps their seat
- [x] Four cries of "Đau!" from a CC0 recording made in Viet Nam, cloth that creaks and rips, dust from the feet, a camera that comes round to the side
- [x] The notice board and the outcome say what happens now, in both languages
- [x] On the owner's word a quarter fewer people in the market on the cồn, so that there is room to walk; the feast and the lanes are as they were (D-163)
- [x] Two utility poles moved out of the way: the one by the pond could hold a runner fast
- [x] Tests: the dog's states, its moods, the scene from the bite to the scrap at home, the sounds in their order, the patches

## A village that looks real (2026-12-24, owner requests after a village full of people)
Not a roadmap phase. Four requests of the owner; decisions D-155 to D-161.
- [x] Trees, palms, bamboo, banana plants, hedges and bushes with leaves, bark and straw drawn on one sheet, moving in the wind (D-155)
- [x] Earth lanes with ruts, stones and frayed edges, and grass that stands tuft by tuft round the player (D-156)
- [x] Buffaloes, hens, ducks, egrets and all dogs redrawn as smooth bodies with fur, feathers, knees and wings that fold (D-157)
- [x] A kite that is seen in the sky, a camera that looks up to it, three kites flying at each stand (D-158), and F to wind it in from anywhere (D-159)
- [x] Brick kilns, stacks of bricks, clay huts, thatch, tiled roofs, the stilt houses, the shops of the cồn and the walls of every house, worn by the weather (D-160)
- [x] Tests of the new shapes, the kite, the camera and the key

## A village full of people (2026-12-24, owner requests after village life)
Not a roadmap phase. Nine requests of the owner, in the order they came; decisions D-143 to D-154.
- [x] Egrets that walk in the paddies, take off and fly in a skein; fish that swim and jump in the pond, the lake and the river (D-143)
- [x] A larger village pond; twelve places to sit down and fish, four of them at the lotus lake (D-143)
- [x] Paddies in every state of the season, people who plant, weed and harvest in them, and a strip south of the road to wade into from the gate (D-144)
- [x] Football on the meadow's field, two against two; nobody walks through the net any more (D-150)
- [x] Ông Lái rows, with two oars (D-149)
- [x] The cồn as a busy town with a street of shops, and a family's feast to be a guest at (D-147, D-148)
- [x] The market with a second quarter across the road, and crowds in both (D-145, D-146)
- [x] The pagoda with a great hall to enter: incense, three bows, an offering (D-151)
- [x] A monk who chants, heard from the gate on and loudest while one prays (D-152)
- [x] The crowd makes way for a bicycle that rings (D-154)
- [x] Three more missions (`football`, `family-feast`, `pagoda-visit`; 42 in all) and lessons; the save format did not change
- [x] Tests of all of it (72 more than before), and the draw calls at the spawn back at 150 (D-153)

## Village life (2026-12-23 and 24, owner request after Phase 09)
Not a roadmap phase. The owner found the game dull and the map small: they want to explore a village by bicycle, ride the ferry, see animals move, find a school and a village hall, tell faces apart, and do more than tease dogs. Several players together come later (D-142). Decisions D-133 to D-142; the parts of the world are described in `docs/11_WORLD_MAP.md`.
- [x] Land with heights: the river's dyke, banked ways, paddies to wade in, a hill; the bicycle rolls downhill and labours up, and is bogged down in mud (D-133)
- [x] A way round the fields of about 640 m: brick kiln, banyan mound, bamboo bridge, pasture, xóm Đồng (D-134)
- [x] The eastern land: tea hill, lotus lake with its pavilion, pagoda; the dike road is 330 m long now
- [x] The village hall between the hamlet and the market, the school beyond the eastern canal
- [x] The ferry of ông Lái: over the river and back with the bicycle; it leaks the first time and has to be bailed (D-138)
- [x] The cồn across the river: mango orchard, kites, a hut with a pup
- [x] Three dogs that lie in wait for bicycles and run after them: Lu, Đốm, Mít (D-139), with looks and profiles of their own
- [x] A run once round the village on the bicycle, 14 flags in 130 s (D-140)
- [x] Six pastimes: the ferry, fishing at four waters with six things to catch, kites at two stands, the school's drum, planting rice, a buffalo's back (D-137), each with its view, sounds, a line that says what to do, and words in both languages
- [x] Animals that go about by themselves: buffaloes, hens and roosters, ducks in a file, egrets (D-136)
- [x] A face for each of the eight people, the same in the world and in the portrait (D-135)
- [x] Eleven more places (24), three more missions, six more lessons; the save format did not change (D-141)
- [x] The compass leads to the ferry, the pastimes and the new run; the notice board has two more lines and a wider sheet

Three connected parts of the world and four dogs were there since "A wider world" below; this phase fills them and makes them cheaper.
- [x] The story to its end (D-118, D-119): Chapters 2 to 5 and the ending, 18 more missions, 44 more talks, a postcard that is kept in the journal (D-129); four more people (cô Hạnh, chú Bảy, bà Sáu, ông Lái); things that lie about: chalk arrows, Mực's den with paw prints to it, a ball, three hats, the list at the shop
- [x] Seven things to do: finding things, getting away (Vàng, Ú), following (Mực, Bông), a run on foot, a ride with the bell (D-120), errands for people, pranks with bell and sandals
- [x] 16 keepsakes, six of them new and outside the hamlet; two more outfits, a mission for whoever has done everything (D-122)
- [x] The evening in which the story ends (D-123)
- [x] Quality levels that change how far the world is drawn, outlines and grass; grass in plots, nothing drawn that is out of sight or lost in the haze (D-125)
- [x] The sky goes with the player and the land reaches to the haze, which it did not at the edges of the world (D-124)
- [x] Recordings and textures at two fifths of their size (D-126)
- [x] A script that measures frames, download and memory (D-127), and the measurements below
- [x] Interact answers whoever has something new to say, and a dog that is being followed does not block talks (D-121)
- [x] Tests: the whole story by its rules and played in the hamlet to the postcard, both runs, every quality level, the sky, the evening, the packed recordings, saves from before this phase; end to end on the three profiles the run on foot, the bell ride and the ending
- [x] Unit tests without jsdom where none is needed (D-128); end-to-end tests that know a browser without Web Audio from one whose sound is broken (D-130)
- [x] A review of all of it by a second reader, and its findings fixed (below)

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
- [x] Being caught is a fright (D-062): the player flails for 0.9 s; no contact, no harm (since D-162 the dog tears a scrap off the shorts first)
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
Run on 2026-12-25 after "The sea, the garden, the north and the canals", on a MacBook with an Apple M4 (macOS 26.5, Node 26.12), display at 60 Hz.

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | Pass | 0 errors, strict mode |
| `npm run lint` | Pass | 0 errors, 0 warnings |
| `npm run format:check` | Pass | |
| `npx vitest run`, in two halves of four workers side by side | Pass | 1840 tests in 87 files, 2 minutes 40 seconds. A test may take 40 s now instead of 20: the largest ones build the whole country, and one ran out of time on the busy laptop |
| `npm run build` | Pass | Scripts 660 kB gzipped in five files, 609 before; the country has a file of its own now, as the largest had passed 900 kB |
| `npx playwright test` | Pass, one test corrected after it | Two full runs, each in two halves of two workers side by side, 9 minutes. Second run: 134 passed, 57 skipped (made for the other kind of device), 1 failed. That one, two players in a room, had failed in the first run too: on a slow machine its rider missed the gate and turned back into a corner behind it, and a wave of less than a second went unseen. The test steers through the gate now and waves again; since then it passed 16 of 20 repeats under the same load, and the 4 others, all at the same moment, stopped at an error of the Mac's audio device that did not come back. Two more tests failed in the first run only, and passed six repeats each and the second run. There was no full run after the correction |

Frames, high level, 1280×720, Chromium, standing still at each spot: 55 FPS at the spawn, 58 to 60 at the culvert by the market, three spots at the canals, the wood in the north, the path to the gate and the beach; 95 % of frames within 16.8 ms. 65 to 170 draw calls and at most 1.24 million triangles, in the market. The simulation takes 1.2 to 2.3 ms of a frame. Low and medium, a larger window and a weaker computer were not measured.

Found on the way, and fixed:
- Culverts stood above the paving, because the water lay higher than the roads (D-203).
- Lake and egret pond disappeared under the grass when the canals were lowered; a test guards their level now.
- Mounds of earth under the bridges dammed the canals, and two clumps of bamboo stood in one.
- The mat of the fruit seller flickered into the paving.

### Verification of money, and trades by hand
Run on 2026-12-25 after "Money, and trades by hand", on a MacBook with an Apple M4 (macOS 26.5, Node 26.12), display at 60 Hz.

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | Pass | 0 errors, strict mode |
| `npm run lint` | Pass | 0 errors, 0 warnings |
| `npm run format:check` | Pass | |
| `npx vitest run`, in two halves of four workers side by side | Pass | 1766 tests in 80 files, 2 minutes |
| `npm run build` | Pass | Scripts 609 kB gzipped in four files, 584 before |
| `npx playwright test` | Pass | 135 passed, 57 skipped (made for the other kind of device), 0 failed. In two halves of two workers each, side by side: 8.1 and 7.1 minutes. In the run before it the notice board's test still counted twelve rules, which is corrected, and "rides the bicycle with the joystick" failed once in WebKit, where getting off was not taken; it passed in six repeats and in this run, and the cause was not found |

Frames, high level, 1280×720, Chromium, standing still for about 2 s at each spot: 56 to 60 FPS, 95 % of frames within 16.8 ms, at the spawn, before the stalls at the landing, the depot, the farmer, the scales, a fish seller in the market and the stalls on the cồn. The most draw calls are 150, at the spawn, the most triangles 1.0 million, in the market.

How loud the new sounds are at the output of a browser, with master and effects at 100 (peaks, of full scale): coins 0.33 to 0.37, plucking tea 0.27; beside them the bell 0.52, a step on stone 0.30, a slap 0.29. The coins were at 0.44 to 0.46 first. Nobody has judged them by ear.

Found on the way, and fixed:
- Hands ended under the table top, and what was being sold hid behind what lay on the table (D-187).
- Lu, the dog at the kiln, bit everybody who brought a parcel there (D-189); shoppers in the market stood where fish are sold.
- Whoever had left the bicycle a little farther off did not get back on it after a deal.
- Wages, tea and a parcel were lost with a reload, and a parcel stayed on the back when the progress was erased (D-190).

### Verification of together, and a river full of boats
Run on 2026-12-24 after "Together, and a river full of boats", on a MacBook with an Apple M4 (macOS 26.5, Node 26.12), display at 60 Hz.

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | Pass | 0 errors, strict mode; server and messages included |
| `npm run lint` | Pass | 0 errors, 0 warnings |
| `npm run format:check` | Pass | |
| `npx vitest run --maxWorkers=6` | Pass | 1718 tests in 75 files, 96 s. With more workers some tests run out of time |
| `npm run build` | Pass | Scripts 584 kB gzipped in four files, 519 before; the band is another 338 kB, fetched by itself |
| `npx playwright test` | Pass | 132 passed, 57 skipped (made for the other kind of device), 0 failed. The three profiles in two halves of two workers each, side by side: 7.6 and 6.5 minutes |

Beside the suite, 480 quarters of an hour with one call for a boat after the other were simulated: no boat touched another or the ferry, and none lay still for more than 160 s.

Frames, high level, 1280×720, Chromium, standing still for 2.5 s at each spot: 55 to 60 FPS, 95 % of frames within 16.8 ms, at the spawn, five spots on the tea hill, two in the pagoda's court, the lake, the ferry and all three wharves, the square and the street of the cồn three spots at the feast and one on the way there. The most draw calls are 149, at the spawn, the most triangles 1.13 million, at the feast. The levels low and medium, 2560×1440, the memory over many visits and frames with friends in the picture were not measured.

How loud the band is, as the root mean square at the output of a browser with the volumes the game starts with:

| Where | Level | Peak |
|---|---|---|
| In the village: tune, wind and birds | 0.021 | 0.13 |
| At the ferry's landing on the cồn: the band at 13 % | 0.018 | 0.10 |
| In the street of the cồn | 0.029 | 0.12 |
| At the edge of the feast's yard | 0.067 | 0.25 |
| By the loudspeaker | 0.077 | 0.32 |
| At the altar | 0.070 | 0.27 |
| A bark at the player's side, over the band | 0.109 | 0.66 |

Found on the way, and fixed:
- The bicycle of whoever came by boat was put down on the bed of the river below the wharf, and its rider with it, who could not get out again.
- Boats that had been called could wait for each other or for the ferry for ever, and a bow could run into another boat's side. Hulls were two circles, which has gaps between them (D-179).
- Nobody could call a boat from the very end of the ferry's jetties: the spot was too small.
- The band was meant to be heard at the landing on the cồn and was not: its reach ended where the landing begins.
- The compass pointed to the mission while a guest stood there with a basket and did not know where to go.

### Verification of a dog that bites
Run on 2026-12-24 after "A dog that bites, into the shorts", on a MacBook with an Apple M4 (macOS 26.5, Node 26.12), display at 60 Hz.

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | Pass | 0 errors, strict mode |
| `npm run lint` | Pass | 0 errors, 0 warnings |
| `npm run format:check` | Pass | |
| `npm run test` | Pass | 1542 tests in 56 files, in three parts side by side |
| `npm run build` | Pass | Scripts 519 kB gzipped; the voices of the dogs and of the player 86 kB; the chant is another 302 kB, fetched by itself |
| `npx playwright test` | Pass | 123 passed, 57 skipped (made for the other kind of device), 0 failed. The three profiles, in two halves of two workers each, side by side: 5.9 and 5.3 minutes. With three workers each, three tests ran out of time that pass with two |

Frames, high level, 1280×720, Chromium, standing still for 2.5 s at each spot: 56 to 60 FPS, 95 % of frames within 16.8 ms, at the spawn, both markets, the paddies, the lake, the ferry, four spots on the cồn, the lane to the north and four at the pagoda. The most draw calls are 147, at the spawn, the most triangles 1.36 million in the middle of the cồn's street. The levels low and medium, 2560×1440 and the memory over many visits (`npm run measure`) were not measured again.

How loud the chanting is, as the root mean square at the output of a browser with the volumes the game starts with:

| Where | Level | Peak |
|---|---|---|
| On the road: tune, wind and birds | 0.022 | 0.13 |
| At the pagoda's gate | 0.021 | 0.12 |
| At the burner | 0.027 | 0.15 |
| In the great hall | 0.035 | 0.15 |
| Praying | 0.066 | 0.30 |
| Game paused | 0.022 | 0.13 |
| A bark at the player's side, over the chanting | 0.096 | 0.65 |

How loud a bite is, each sound rendered on its own through the game's audio graph with sounds at 80 % (peak): a bark 0.59, the growl 0.39, the four cries 0.37 to 0.40, the rip 0.26, the creak of the cloth, which repeats, 0.05.

Found on the way, and fixed:
- Between the utility pole and the corner of the pond there was a gap narrower than the player, right on the way home of the run over the shortcuts: whoever ran into it stood still until they turned back, and the run was lost. The browser suite found it on WebKit. The pole stands up against the kerb of the pond now, and the one by the first compound on the right no longer stands in its gateway. Two tests keep it so.
- A dog that went from its play bow straight into sitting folded all four legs in one step. It gets up in between now, which the new tug made plain to see.
- The crowd shared one stream of chance, so that adding the pagoda's visitors changed what people at the market did and failed a played chapter of the story. Each group has its own now (D-145).
- The first view of the game had grown to 160 draw calls (D-153).
- The files of recordings that arrived in two parts replaced each other if nothing had been pressed in between; they add up now.

### Verification of village life
Run on 2026-12-24 after village life, on the same laptop as Phase 09 (Windows 11, Core i5-12500H, Iris Xe, Node 22.20). On the PC only (D-132): the phone profiles, Firefox, Edge and WebKit were not run again.

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | Pass | 0 errors, strict mode |
| `npm run lint` | Pass | 0 errors, 0 warnings |
| `npm run format:check` | Pass | |
| `npm run test` | Pass | 1409 tests in 50 files, in two halves side by side, 75 s |
| `npm run build` | Pass | As part of the browser tests, which run on the production build |
| `npx playwright test --project=desktop-chromium` | Pass | 41 passed, 19 skipped because they are for touch; 3.3 minutes with four workers |

New tests: the land and every way on it, ridden both ways, the ferry and the other pastimes, the ferry and the kite played through the whole scene, the three wayside dogs, the animals, the faces, saves with the old number of places; in the browser the ride past the market and the school, and a crossing with bailing.

Found on the way, and fixed:
- **A sandal could hit an animal.** The rule that nothing is thrown at one was kept for dogs only, and was noticed missing for buffaloes, hens, ducks and egrets while D-136 was written. A sandal passes beside every one of them now; with the rule taken out, the new test fails.
- The notice board, two lines longer, lay over the prompt that closes it. The browser test found it. The sheet is wider now and shows all eleven lines at 1280×720.
- Two browser tests still counted nine lines and thirteen places.
- The ferryman's hat filled the picture during the crossing, and the camera sits higher now. Đốm's first home was closed in by a fence. Both were seen in screenshots or by a test before this run.

### Performance (village life, production build, `npm run measure`)
Chromium 161, 120 Hz display. The routes of Phase 09; "before" is its build, measured in turns with the new one.

| Screen | Level | Where | FPS | p95 | FPS before | Draw calls (before) | Triangles (before) |
|---|---|---|---|---|---|---|---|
| 1280×720 | low | hamlet | 120 | 8.5 ms | | 107 | 289k |
| 1280×720 | medium | hamlet | 118 | 8.5 ms | | 172 | 521k |
| 1280×720 | high | hamlet | 118 | 8.5 ms | | 192 | 563k |
| 2560×1440 | high | hamlet | 77 | 16.8 ms | 85 | 192 (132) | 563k (423k) |
| 2560×1440 | high | market | 85 | 16.8 ms | 87 | 198 (136) | 619k (475k) |

A first visit downloads 634 kB, 588 before; all of the difference is scripts. The heap at the first title is 94 MB (59 before) and 95 MB after twelve visits to the title; buffers and textures stay at 793 from the third visit on, so nothing leaks. One run each. Not measured: the tea hill, the lake and the cồn, for which the script has no route.

### Verification of Phase 09
Run on 2026-12-23 after Phase 09: Windows 11, Core i5-12500H, Iris Xe, Node 22.20. Phases 07 and 08 were verified on another machine (macOS 26.5, Apple M4).

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | Pass | 0 errors, strict mode |
| `npm run lint` | Pass | 0 errors, 0 warnings |
| `npm run format:check` | Pass | |
| `npm run test` | Pass | 1304 tests in 45 files, 53 s |
| `npm run build` | Pass | The game's own script is 405 kB (141 kB gzipped; 345 and 122 before); Three.js 679 kB (170 kB), React 218 kB (68 kB), CSS 35 kB (8 kB) |
| `npx playwright test` | Pass | 122 passed, 55 skipped because desktop tests do not apply to mobile profiles and vice versa; 7.6 minutes with four workers. Run before the boats got their floor; after it, the desktop tests of the village and the story |
| `npm run test:browsers` | One known failure | The whole suite in Chrome, Edge, Firefox and desktop WebKit: 150 passed, 78 skipped, 8 failed while the laptop was busy. Run again by themselves, the five tests concerned passed in Chrome, Edge and Firefox. In WebKit capturing the mouse fails for good, because Playwright's build does not grant it; and the notice board's test wanted a prompt where there may be none, which was the test's mistake and is corrected |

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

### Phase 09 acceptance
| Acceptance | Result | Evidence |
|---|---|---|
| Three connected parts of the world | Met | Hamlet, river and field, market and communal house, joined by the dike road (D-080); the story leads through all three |
| Four dog profiles | Met | Vàng, Mực, Ú and Bông, each with a home and a way of its own. Mực's changed in this phase: it lets the story and runners pass (D-119) |
| Five to seven activities | Met, seven | Finding things, getting away, following, the run on foot, the ride with the bell, errands, pranks |
| At least 15 collectibles | Met, 16 | `exploration.test.ts` reaches every one of them on foot |
| All content is complete | Met | `storyChapters.test.ts` plays the prologue, five chapters and the ending in the hamlet; `activities.spec.ts` plays both runs and the ending on the three profiles. 36 missions, 52 talks, all in Vietnamese and English |
| Quality presets, instancing, compressed assets | Met | D-125, D-126, and the tables below |
| Mobile controls fully supported | Met in emulation | Everything new is played by touch on both phone profiles; no physical phone |
| Memory stable | Met | Level over 12 visits, table below |
| Performance, download and device matrix documented | Met | Tables below, and the matrix in `06_QA_ACCEPTANCE.md` |
| No release blockers | None known | Checked against the list in `06_QA_ACCEPTANCE.md`. Nobody has played it by hand |

Looked at in screenshots: every new person, thing and keepsake, the evening, the sky from the edges of the world, the postcard on four sizes of screen. Not looked at: anything in motion.

### Review of Phase 09 (2026-12-23), and what measuring found
A second reader went through the whole change before the last measurements. All of its findings are fixed, each with a test:
- Mực fled from whoever came for the last page of Chapter 2 and from runners, which made the story startle a dog. It knows the player while the chapter leads past it (D-119).
- One press too many at the last word put the postcard away for good. It stays in the hand and is kept in the journal (D-129).
- Things that the wind or a dog brings could be picked up before they had landed.
- A run could be set off while a teased dog was about to give chase; and one could get on the bicycle in the middle of a run on foot.
- A broken recording could keep the unpacking busy for ever; it is refused now.
- Three talks spoke of things that had not happened yet, or no longer held.

Found by measuring, and fixed (D-131): at 2560×1440 the high level had become a fifth slower than before the phase, because the new sky was painted under everything else; and the heap had grown by 24 MB, mostly copies that nobody read.

Found by looking (D-124): behind the market a part of the sky was black, and the river ended a few meters off the jetty. Both had been so since the world was widened.

Found by the tests, in the tests: Playwright's WebKit for Windows has no Web Audio, so four older tests could not pass here (D-130); and several walks overshot their goal when a phone profile drew seven frames a second. They walk up to a place now, and step aside when stuck.

Found by the owner, looking at the river: water stood in the boats. Their keel lies below the water and they had no floor; looked at closely, they were open at both ends as well, and the seats stuck out through the hull. They have boards, a bow and a stern now, and a test that they are dry (`kitMarket.test.ts`).

### Performance (Phase 09, production build, `npm run measure`)
Core i5-12500H, Iris Xe, 120 Hz display, Chromium 161. Fixed routes at a sprint: from the gate up the lane past Vàng to the friends, and along the dike road into the market. "Before" is the build that was on `main`, measured in turns with the new one.

| Screen | Level | Where | FPS | p95 | FPS before | Draw calls (before) | Triangles (before) |
|---|---|---|---|---|---|---|---|
| 1280×720 | low | hamlet | 120 | 8.5 ms | 120 | 78 (81) | 219k (312k) |
| 1280×720 | medium | hamlet | 120 | 8.5 ms | 120 | 125 (126) | 405k (464k) |
| 1280×720 | high | hamlet | 120 | 8.5 ms | 120 | 132 (126) | 423k (464k) |
| 2560×1440 | high | hamlet | 80 | 16.8 ms | 77 | 132 (126) | 423k (464k) |
| Pixel 7 emulation, processor 4× slower | low | hamlet | 118 | 8.5 ms | 118 | 85 (86) | 257k (359k) |
| Pixel 7 emulation, processor 4× slower | medium | hamlet | 115 | 8.5 ms | 116 | 133 (131) | 453k (511k) |
| 1280×720 | low | market | 120 | 8.5 ms | 120 | 83 (84) | 248k (351k) |
| 1280×720 | medium | market | 120 | 8.5 ms | 120 | 130 (129) | 422k (503k) |
| 1280×720 | high | market | 120 | 8.5 ms | 120 | 136 (129) | 475k (503k) |
| 2560×1440 | high | market | 85 | 16.8 ms | 85 | 136 (129) | 475k (503k) |
| Pixel 7 emulation, processor 4× slower | low | market | 119 | 8.5 ms | 120 | 88 (90) | 266k (369k) |
| Pixel 7 emulation, processor 4× slower | medium | market | 118 | 16.6 ms | 119 | 136 (135) | 440k (521k) |

How far to trust this: 120 is the display's limit, so at 1280×720 the table only says that there is room to spare. The laptop was in use, and at times both builds ran slower together, down to 26 frames a second on the emulated phone; the rows are from its quiet moments. In a busy one the emulated phone at the medium level in the market gave 69 and 85 frames, against 102 and 101 before: with less processor to spare, the new people and things there do cost something. Single runs of either build had one frame of up to a second, whose cause was not found. The graphics chip in the phone rows is the laptop's.

| | Now | Before |
|---|---|---|
| First visit, over the network | **588 kB** | 797 kB |
| of it scripts | 378 kB | 358 kB |
| of it recordings | 73 kB | 262 kB |
| of it textures | 82 kB | 121 kB |
| of it fonts, styles, the rest | 56 kB | 56 kB |
| Heap at the first title | 59.1 MB | 63.6 MB |
| Heap after 12 visits to the title | 60.1 MB | 64.8 MB |
| Buffers and textures after 3 and after 12 visits | 596, 596 | 628 after 12 |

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
| No attack or harmful capture | Met | D-062, since then D-162: only cloth is ever bitten; looked at in screenshots |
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
- The compass points to one goal at a time, and to the home, and knows nothing of walls: the way there is the player's to find. It does not point at keepsakes, on purpose (D-101), and there is no minimap.
- The English was written by the developer and read by nobody else. Signs in the world (TẠP HÓA, CHỢ, SÔNG) stay Vietnamese, as do all names.
- Changing the language reloads the page (D-102). A game with a dog that is running at that moment is lost; everything else is saved.
- The sounds were made and mixed by measurement, not by ear. The owner has judged a synthesised bark (D-116); nobody has said anything yet about the recordings, the steps, the bell, the wind, the birds or the tune.
- There are two dogs' voices for seven dogs, at pitches of their own: Ú and Mít share the small one, the others the big one. The growl is a phone recording of 0.6 s and the roughest of the files.
- A sound has a side and a distance, not a front and a back: a dog behind the camera sounds like one in front of it (D-107).
- There is one tune of four bars, ten seconds long. It goes quieter in a chase; it does not change.
- The children of the school were cut and mixed by measurement, not by ear: whether the reading class sounds like one is for the owner to say.
- People make no sound but the blip at the start of a line, the monk and the children of the school apart: the crowds of the market, the cồn and the feast are seen and not heard, and nobody sings to the band at the feast (D-177).
- The eight people of the story do not make way for a bicycle: they stand beside the ways, not on them.
- The monk's chanting was recorded in Fuzhou, China, and is sung in Chinese: the one free recording from Viet Nam has drums over the voice. It was chosen by its spectrum and set by measurement, not by ear; whether it sounds right is for the owner to say. The monk's lips do not move with it, and the beats of his wooden fish keep their own time. The voices of buffaloes, hens, ducks and the flute are synthesised like the other sounds, set by measurement and not judged by anybody by ear. The loudspeaker is heard once, at the ending.
- Sounds have no captions (D-100). What a dog is about to do is always shown as well, by the mark over it and the banner; steps, the bell and the village are heard only.
- Dust rises from bare earth, at a landing, a crash and a sandal's landing only, and is the same at every quality level. Paving and grass raise none.
- The question mark is shown over the dog of the running game only; a second dog that searches has none.
- The camera's jolt, the widening view and the head turning were tuned by numbers and tests, not watched by a person. They are off, the head apart, under `prefers-reduced-motion`; there is no switch for them in the settings.
- Sound starts at the first press, as browsers demand, so the title is silent until something is pressed.
- "Auto" quality tries a higher level again after a while (D-103). On a machine that cannot do better, that is a few seconds of slow frames once every five minutes at the worst. It was only ever watched with made-up frame times.
- A person is as finely built at a distance as close by: about 5,000 triangles and as many again for the outline. Leaving the outline out far away is what the quality levels do; there is no coarser model.
- A day takes 18 minutes and cannot be made longer or shorter in the settings. Whoever plays alone stops it by pausing or closing the game.
- At night there is little to do besides the story, swimming, the bicycle, the boats of the market and going to bed: that is meant (D-219, D-221).
- The ride with the bell lends its own bicycle; the one from the village gate stands where it was left and is not brought along.
- The three runs have one route each, always the same.
- Mực lets the player pass while Chapter 2 leads past it, and lets every runner pass (D-119). After the chapter somebody who strolls by startles it as before.
- The postcard can be looked at again in the journal only, not in the world.
- Nobody walks: Tí, who is said to run about in Chapter 5, stands where he always stood. Ú's bark that makes him jump is heard, not seen.
- The puddles, chairs and carts that the story design puts into the run of Chapter 2 are not there: the run is about finding the way.
- The joystick's dead zone cannot be set, only its size; keys cannot be remapped.
- The title's camera takes nothing in its way into account. The hamlet's shot was chosen by eye; a utility pole stands in its right edge.
- Behind the title the player and the strolling dog vanish and the camera jumps when play is pressed: there is no transition.
- The dog in the title is Bông's look on a walk along the road. It is scenery: it does not sense the player and is not there once the game is on.
- Two tabs open at once do not know of each other's settings either: the one that changes last wins.
- Running the end-to-end suite on a Mac keeps its display on until the run ends (D-104).
- Of the side stories of the document there are two: chú Bảy's bell and a snack to be delivered. The others are not built.
- The main character never speaks. They have a name (D-212), and outfits to wear; the document's other customisation is not built.
- Whether Vàng barks or chases when the page is fetched depends on where Vàng is in its yard. A player who walks up from the east side of the lane may pick the page up and hear nothing, and then the "lesson in getting away" of the document does not happen.
- The document's slapstick after Vàng's bark (a bicycle falling over, a chair rolling into the lane, a neighbour calling) is not there: Vàng barks or chases, and Tí tells it taller afterwards.
- Vàng growls at whoever stands at the counter while it looks out of its gate. The talk with bác Tư goes on under the warning; only a chase breaks it off.
- Seen from the south end of the shop, the lowest sachet of a short string still touches the top of bác Tư's hair.
- People stand where they stand. They do not walk, sit, or react to a chase passing them, and the faces of the figures in the world do not change; mood is in the portrait.
- The speech bubble over somebody's head is small from more than about 15 m, and nothing on the screen points to the friends but the mission's line "Vào xóm gặp Tí và Na cạnh tạp hóa".
- The words were written by the developer. No Vietnamese reader other than the developer has read them, and the owner has not; tone is the owner's to judge.
- Talks have no voice: a line begins with a blip at the speaker's pitch and appears at once, without a typewriter effect.
- A person costs about 10,000 triangles and two draw calls, the player included. With all three in view by the shop that is 30,000 triangles more than before; it was measured on desktop only.
- The 392 people of the crowds turn round and wave back, wait for whoever stands in their way and make way for the bell, and that is all: those at the stalls trade with the player (D-183), the others do not, nobody of them talks but in the line at the top of the screen, and a chase passes them unnoticed. Nobody is met in xóm Đồng or at the school.
- Football has one opponent who runs and two keepers. Nobody passes the ball, and there is no way to choose a side.
- A guest at the feast eats what is put into the bowl. Hosts and guests do not speak.
- Bông is white on green grass and reads well; Ú is sandy on red brick and small. Neither was looked at in motion.
- Vàng keeps its name where the v1.1 story says Vện; that is the owner's decision (D-086).
- The owner has seen the first, rejected build only. The hamlet was checked in screenshots by the developer and has not been confirmed by the owner.
- The player can hop every fence into every yard (D-047). That is intended, and it makes yards a way out of a chase; whether it is too easy has not been playtested.
- The phase's "several minutes of exploring" was simulated and walked by script, not played by hand.
- Houses cannot be entered, the great hall of the pagoda and the market's halls apart, and gates do not open or close: every gate stands open.
- The roofs and the bamboo hedge hide the player from the camera in a few corners between a house and a fence; the camera moves in there as it does along any wall.
- One shadow map covers the whole hamlet, so shadow edges are coarser than they were in the small yard.
- One game runs at a time. A second dog that reacts during a game behaves as in Phase 04 and counts for nothing.
- Only Mực and Bông have a route to be followed along, and it is always the same round.
- A dog can be teased only while it sees the player; behind a wall there is no prompt, and nothing says why.
- On the smallest portrait phones (320×560) the notice shows three of its five rules at a time and the rest by scrolling; nothing but the cut line says that there is more.
- Screen readers were not tried. The countdown is marked not to be read out every second and the score has a spoken sentence, but neither was heard on a device.
- There is one bicycle, and one more at each run that lends it. Those in the yards of the shop, the hall and the school are scenery, and nothing says so but the missing ring on the ground.
- A parked bicycle blocks nobody and can be walked through (D-077).
- The bicycle cannot jump, so it cannot follow Mực's round where that needs no jump either way; it was not checked whether the whole round can be ridden.
- A sandal that lands near Mực while Mực cannot see the thrower is fetched, and dropped again at once if Mực has no round to run.
- How the bicycle steers, how fast dogs run after it and how far a sandal flies were tuned by scripts and screenshots, not by a person playing; nothing was tried on a real phone.
- Surf, splashes, strokes and steps on sand were made by measurement and heard by nobody. Bathers and the volleyball players are silent.
- Friends see each other swim and see the swim ring, but no rings or drops on the water round them, and the volleyball is not theirs to play.
- The vegetables in the fields, the salt and the melons are looked at, not picked or sold; what grows in the player's own garden is.
- The country has grown to 1.33 million triangles and 392 people. It was measured on one laptop with an Apple M4; on a weaker PC "auto" or the low level is what there is.
- Money buys gifts for the feast, seed and things for the home (D-182, D-226, D-229); outfits come from missions. Prices are fixed: nobody haggles.
- A plot that is planted in part is bare again after a reload.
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
- The end-to-end suite needs at most four workers on this laptop.
- Nothing has been tested on a physical phone. The phone profiles are a desktop browser with a phone's screen, touch and a slower processor; its graphics chip is the laptop's. Feel, reach, heat and the real frame rate need a real device.
- Playwright's WebKit for Windows has no Web Audio (D-130), so the recordings in their new packing have not been heard, or measured, in WebKit. The game unpacks them itself and needs nothing from the browser but `createBuffer`, which Safari has.
- WebKit multi-touch is tested with synthetic pointer events, because Playwright offers no real ones.
- Mouse capture is verified in Chromium and Firefox. Playwright's WebKit does not grant it, so desktop Safari is only verified with the drag fallback.
- Pausing on a hidden tab is still tested by overriding `document.hidden`; automated Chromium never reports a hidden page.
- At the medium and high level the hamlet and the market take up to 276 draw calls in the last full measurement (everyday life, 2026-12-28), over the 150 that `docs/02_TDD.md` aims for in the initial zone. The frame rate does not suffer on this laptop; a weaker one was not tried, and "auto" or the low level (200) is what it has.
- Village life, and the people and places added after it, were played by scripts and looked at in screenshots, not played by a person. Whether it is fun, whether the slopes, the bite of a fish and the pull of a kite feel right, and whether three dogs along the way are too many or too few, is for the owner to say.
- A boat that was called takes the player to the other side and not to a landing of their choice. A bicycle that was left farther than 9 m from the landing stays behind.
- The kite cannot be steered to the side, and the plot that is planted for wages does not grow: it is planted anew on every visit. The player's own paddy does (D-297). Pastimes keep no records.
- Buffaloes carry a rider where they want to go.
- Wayside dogs do not leave their ground, and nothing happens if one catches a slow rider but the fright known from the hamlet.
- There is no map to look at; with a country this wide it may be missed.
- Leaving the play area respawns the player without a message; feedback comes with the later UI phases.
- The land slopes, but solids do not: there are no ramps in buildings, only steps. Dogs of the hamlet, the market and the meadow live on level ground.
- Cel shading and the contour are used on the character only, not on the scenery.
- The character's look is a matter of taste and has been reworked once on the owner's feedback; it has not been confirmed yet.
- Keys cannot be remapped (D-100).

- Playing together is a trial. Missions, records, keepsakes, the crowd, football, the leaves and what stands on the altar are each player's own; a friend's fishing rod, bowl and kite are not shown.
- What friends write to each other goes to their room only and is not checked for bad words: a room is for people who have been given its code (D-224). It is written on a keyboard only.
- There is one house in the hamlet: in a room everybody sees that of whoever has the first place. Visiting somebody means joining their room (D-227).
- Two puppies may sit in the same spot when two players start at the same time. They do not play with each other, and the dogs of the village take no notice of them.
- There is one board for ô ăn quan. Bin's strength, the prices of the furniture and the pace of garden and puppy were set by simulation, not by people playing.
- It was tried in several windows of one computer, over the public exchange too, but not between two computers (D-287). A window that is covered completely is paused by the browser, and its player stands still for the others.
- Whoever keeps a room carries its traffic: 500 to 670 KiB a second of upload when everybody stands together (D-287). A slow line makes it slow for all.

## Blockers
- None.

## Next phase readiness
Phases 01 to 09 pass their gates, and everything the owner asked for since is in. Next is **the owner's turn to play it with a friend**. After that there are three ways on, all the owner's to order:
- **More to do together.** What happens by chance (D-301) is each player's own so far, all but the storm (D-310).
- **Friends over the internet.** Nothing has to be set up any more (D-287). Needed: a try between two computers in two homes, see `docs/07_DEPLOYMENT.md` for what may stand in the way.
- **Phase 10, the release.**

What a release still needs besides, and is not code:
- **Somebody has to play it through**, from the prologue to the lanterns on the river, with the sound on. Scripts and screenshots did so far.
- **The words.** 113 talks in Vietnamese, written by the developer; their tone is the owner's to judge. They are in `src/ui/strings/viStory.ts`.
- **For the release itself**, by `.claude/phases/phase-10.md`: a place to host it (Cloudflare Pages or GitHub Pages, the owner's choice and account), a preview picture for shared links, release notes, and a last run of the checklist on the published address.
