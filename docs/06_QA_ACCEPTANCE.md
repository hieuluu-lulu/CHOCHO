# 06 — QA AND ACCEPTANCE

## Build gates
Every phase must pass:
- `npm run typecheck`
- `npm run test`
- `npm run build`
- No uncaught browser console errors in the target flow.

## Functional acceptance
- [x] Main menu starts a new game and loads a valid spawn. (Phase 07: "Chơi ngay", "Tiếp tục" and "Chơi mới" all enter at the spawn; played on Chromium and in the Pixel 7 and iPhone 15 emulations)
- [x] Desktop WASD, mouse camera, sprint, jump and interact work. (Phase 02: movement, camera, sprint and jump; Phase 05: interact teases a dog, reads the notice board, or waves. Phase 05 ran on Chromium only)
- [x] Mobile joystick, camera drag and action buttons work simultaneously. (Phase 02: emulated devices only)
- [x] Player collision prevents walking through solid environment. (Phase 02: practice yard; Phase 03: the hamlet, flooded from the spawn in a unit test and walked in the browser)
- [x] Camera does not clip through walls excessively. (Phase 02: practice yard; Phase 03: hamlet looked at in screenshots at 38 stops, not measured)
- [x] Player can recover from out-of-bounds state. (Phase 02)
- [x] Dogs transition through intended states and do not pass through major buildings. (Phase 04: walls, terrace and props of the practice yard; Phase 03: Vàng and Mực live in the hamlet, every spot a dog can reach sees a waypoint)
- [x] A triggered chase starts, remains fair and ends correctly. (Phase 04: the dog's side — warning, chase, catching by proximity, tiring, losing sight. Phase 05: teasing, alert, countdown, the safe zone outside the gate and an outcome for every ending; played end to end with keyboard and touch in emulation. Fairness is tested as rules, not yet judged by a person playing)
- [x] A player-pursuit challenge can be completed without physical harm. (Phase 05: following Mực along eight paw-print markers; the dog is never caught, the finish is a place)
- [x] Mission state and collectibles persist after reload. (Phase 06: keepsakes, missions, best scores and the worn outfit; reloaded in Chromium and in the Pixel 7 and iPhone 15 emulations. The story's flags since save version 2, reloaded in the same three)
- [x] Pause/resume and tab-hidden pause work. (Since Phase 01; Phase 07 adds the way back to the title, and the title itself only stops drawing while hidden)
- [x] Settings persist and affect runtime. (Phase 07: each setting's effect measured in the browser, and again after a reload)
- [x] Audio sliders work. (Phase 07: measured as the level at the output. Phase 08: the play's sounds and the village go through the effects slider, the tune through the music slider. The owner has listened to the game, not to the sliders)
- [x] No repeated audio spam, and nothing loud. (Phase 08: every repeating sound has a clock, tested over five simulated minutes; the loudest moment at the output is a bark, 0.51 of full scale at the starting volumes, and a limiter stands before it)
- [x] Animations blend. (Phase 08: every pair of the dogs' states and of the player's movements is held to a limit per step in tests; not watched in motion by a person)
- [x] No dead buttons or placeholder actions. (Phase 07: every control of the menus is pressed in a test with its effect asserted. "Tiếp tục" without a save is disabled and says why)

## Story acceptance (`docs/12_STORY_DESIGN.md` §14)
The prologue and Chapter 1 were checked with Phase 06, Chapters 2 to 5 and the ending with Phase 09 (2026-12-23). `tests/unit/storyChapters.test.ts` plays all of it in the hamlet up to the postcard.
- [x] The opening introduces the main character, Tí, Na, the list and the hour to be home. (The first talk, six lines; the main character is spoken to as "cậu" and has no lines)
- [x] All five chapters have a clear goal and a reward. (22 missions with the prologue and the ending, each with a line that says where to go and a pointer on the compass)
- [x] The story can be completed without repeatedly teasing dogs. (No mission of it asks for teasing at all, and a test holds every story mission to that)
- [x] At least four NPC or dog characters have dialogue or behaviour of their own. (Tí, Na, bác Tư, cô Hạnh, chú Bảy, bà Sáu and ông Lái speak; Vàng, Mực, Ú and Bông each behave by a profile of their own)
- [x] Dialogue is short, can be skipped and uses localization keys. (At most six lines of at most 120 characters; Q or "Bỏ qua" ends a talk and loses nothing; words are found by key in `viStory.ts`)
- [x] Story progress is saved after a reload. (Unit test with a fake storage; end-to-end with real reloads on the three profiles)
- [x] The free world stays open. (Nothing is locked by the story; after the ending the player walks on, which `activities.spec.ts` does on the three profiles)
- [ ] Warm, humorous, animal-respecting tone. (Written to be; not read by the owner or anybody else yet)

## Village life acceptance (2026-12-24, D-133 to D-142)
On a PC in Chromium only (D-132). "Played" means by a script through the running game, not by a person.
- [x] The way round the fields can be ridden in both directions without getting off. (Unit test on the real map; the first half of it and the eastern road also in the browser)
- [x] Nobody gets out of the world or stuck in it. (Unit tests flood the hamlet, the fields, the eastern land and the cồn; whoever is put back at the spawn on the cồn is back in the village)
- [x] The ferry crosses with player and bicycle, leaks the first time, never sinks, and comes back. (Unit test through the whole scene; one crossing with bailing in the browser)
- [x] Every pastime can be begun, done and left, with interact alone. (Unit tests of each; ferry in the browser; all six looked at in screenshots)
- [x] Three wayside dogs chase a bicycle from behind and lose. (Unit tests ride past each of them)
- [x] No animal can be hit, pushed or caught. (A test throws 90 sandals into a yard of 17 animals; none comes closer than 0.68 m. Hens, ducks and egrets make way at every speed of the player)
- [x] Nobody shares a face. (A test compares every pair; the portraits and heads were looked at in screenshots)
- [x] A save from before keeps its points and outfits. (Unit test)
- [ ] It is fun. (The owner has not played it yet)

## A village full of people: acceptance (2026-12-24, D-143 to D-154)
On a PC in Chromium (D-132), on a Mac. Pictures were taken of every place and rite and looked at.
- [x] Every place to fish can be reached, sat down at and left. (Unit tests; pictures of the pond and the lake)
- [x] Nobody walks through the net of a goal; the ball goes in. (Unit tests)
- [x] A game of football can be won and lost, and ends. (Unit tests)
- [x] One wades into the paddies from the village gate. (In the browser, and by unit test)
- [x] Nobody of the crowds walks through a wall or stands in the way of the chase or of a run. (Unit tests walk every route; the runs and the chase are played in the hamlet)
- [x] The bell clears the way: nobody who can walk is left in front of the bicycle on five rides through the market and the cồn, where 2 to 4 stood in the way of a silent one. (Unit test on the real map, which also checks that nobody steps into anything; pictures of one ride)
- [x] The feast: a free stool, six dishes, and up again. (Unit test)
- [x] The three rites can be done in any order, broken off and done again. (Unit tests)
- [x] The chanting is heard at the gate, clearly in the hall, loudest at prayer, and stops with the game. (Played by a unit test; measured at the output of a browser, see `IMPLEMENTATION_STATUS.md`)
- [x] Every recording has its source and licence written down. (Unit test)
- [ ] The chanting sounds right to somebody who knows it. (For the owner's ear)

## A village that looks real: acceptance (2026-12-24, D-155 to D-161)
On a PC in Chromium (D-132), on a Mac. Pictures were taken of every kind of plant, animal, dog and building, before and after, and looked at.
- [x] The kite can be seen while it flies, wherever the player looks when it goes up. (Unit test projects it onto the picture; launch, climb and winding in were played and photographed)
- [x] F winds the kite in from anywhere, a tug lets it up again, and the touch button does the same. (Unit tests)
- [x] The camera looks up to the kite and comes down again, and leaves a player who looks around alone. (Unit tests)
- [x] Buildings, kilns and huts keep the solids they had: nothing sticks out of them within reach, and every place can still be walked to. (Unit tests)
- [x] Skins look outwards and are closed. (Unit test)
- [x] The frames stay at 56 a second or more. (Measured at 15 places, see `IMPLEMENTATION_STATUS.md`; **not on a weak PC**)
- [ ] The village looks real to its owner. (For the owner's eye)

## A dog that bites, into the shorts: acceptance (2026-12-24, D-162)
On a PC in Chromium (D-132), on a Mac. Pictures were taken of every moment of it, with four dogs, on foot and on the bicycle, and looked at.
- [x] Whoever is caught is held by the shorts, whatever they press, and is free again after 1.8 s and a moment of flailing. (Unit test through the whole scene; in the browser)
- [x] Nobody is hurt: only cloth is between the teeth, and no foot of the player comes near the dog. (Unit test measures the feet; pictures)
- [x] The dog has the scrap, sits with it, carries it home and forgets it. (Unit tests)
- [x] A patch for every tear, in three places; none after changing clothes or in a new game. (Unit tests)
- [x] Going back to the spawn frees the player at once, with whole shorts. (Unit test)
- [x] A second dog does not join in, and a dog that runs away does not bite. (Unit tests)
- [x] The cries are as loud as a growl and quieter than a bark. (Measured at the output: peak 0.37 to 0.40, a bark 0.59)
- [ ] It is funny. (For the owner's eye and ear)

## Playing together, the river and the feast: acceptance (2026-12-24, D-164 to D-180)
On a PC in Chromium (D-132), on a Mac. "Two windows" are two whole games in one test with the real server between them, or two pages of a real browser.
- [x] Two players meet in a room by code or link and see each other walk, wave and ride. (Two pages in the browser suite; up to four in unit tests)
- [x] A connection that breaks comes back to its place; a window that pauses hands over its dogs and the river. (Unit tests)
- [x] Two ride on one bicycle, are chased and bitten on it, cross the river on it and ride on. (Two windows)
- [x] Every dog, the ferry and every boat are in the same place in both windows. (Two windows)
- [x] The game played alone opens no connection. (Unit test)
- [x] From each of the five landings a boat can be called; the nearest comes, takes whoever called to the other side with the bicycle, and goes back to its round. (Unit tests; through the whole scene from the saddle; in two windows, by somebody whose window does not keep the river)
- [x] No boat touches another or the ferry, and none is stuck. (480 quarters of an hour of constant calls simulated; three of them in the suite)
- [x] Whoever comes by boat stands on the boards of the landing, and so does their bicycle. (Unit test for every berth and up to four friends. It found that the bicycle was put down below the boards)
- [x] A basket can be got by whoever comes by bicycle, brought over by a called boat and put onto the altar. (Played by a unit test through the whole scene)
- [x] The band is heard faintly at the landings on the cồn, loudest in the yard, and not in the village. (Measured at a browser's output; it was silent at the landings at first)
- [x] Whoever is greeted turns round. (Unit test)
- [x] Fallen leaves are swept and fly up; the statues are closed surfaces. (Unit tests; pictures)
- [ ] Two people have fun with it. (For the owner and a friend)
- [ ] The music at the feast sounds right. (For the owner's ear)
- [ ] It works between two computers. (Only tried on one)

## Money, jobs and trades: acceptance (2026-12-25, D-181 to D-193)
On a PC in Chromium (D-132), on a Mac.
- [x] A basket for the feast cannot be had without its price, and whoever is short is told where there is work. (Unit tests)
- [x] Each of the four jobs can be done from beginning to end and pays what it says. (Unit tests; a delivery, and a sale of fish with the purchase of flowers after it, played through the whole scene)
- [x] Every trade is seen: the creel, the parcel, the basket and the notes go from one hand into the other, and the hands are above the table. (Pictures of every kind of trade, at the stalls of both sides of the river, before the fish sellers, the farmer, the scales and those who wait for a parcel)
- [x] A deal that a dog breaks off costs nobody anything. (Unit tests; the purchase and the swap of a basket are broken off at 72 moments each)
- [x] Whoever comes by bicycle gets off, trades, and rides on. (Unit tests)
- [x] Everybody who waits for a parcel can be reached, stands in front of whoever brings it, and has no dog near. (Unit test over all eleven)
- [x] Money, fish, a basket that has been bought, wages that are owed, tea and a parcel on the back are there after a reload; nothing of it is there after erasing the progress; and a save from before there was money opens with an empty purse. (Unit tests)
- [x] The bicycle travels in the boat and not on its roof. (Unit test; picture)
- [x] Friends see the parcel and the tea basket on each other's back. (Unit test)
- [ ] The prices and wages feel right. (For the owner to say)

## The sea, the garden, the north and the canals: acceptance (2026-12-25, D-194 to D-205)
On a PC in Chromium (D-132), on a Mac.
- [x] A boat takes whoever gets in to the other side, and no boat waits for ever. (Unit tests)
- [x] One can wade, swim, float in a ring, jump from the jetty and walk out again, up to the floats and no further; the bicycle does not go into deep water. (Unit tests; pictures)
- [x] No rod can be cast in the sea and no fish is there. (Unit test)
- [x] The ring goes from hand to hand and back, and friends see it. (Unit tests)
- [x] The dyke can be ridden to the end in the north and back over the bridge; no barrier is left on a way. (Unit tests; pictures)
- [x] Whoever walks may watch the egrets; whoever runs makes them fly, and they come home. (Unit tests)
- [x] No way is cut by water: each crossing has a culvert or a bridge, and each culvert's wall is lower than the road. (Unit tests over all crossings; pictures of the culverts at the market, at the dyke and in the fields)
- [x] Whoever climbs into a canal gets out on the other side. (Unit test over all canals)
- [x] Water runs towards the river and lies within its banks; the lake and the ponds are full. (Unit tests; pictures by day and in the evening)
- [ ] The sounds of the surf, of swimming and of steps on sand are right. (For the owner to say)

## Part Two and the hidden missions: acceptance (2026-12-25, D-206 to D-211)
On a PC in Chromium (D-132).
- [x] Part Two begins by itself after the postcard, and every step of it can be done in order, with the compass leading there. (Unit tests over all chapters)
- [x] It never asks for a dog to be teased, for money or for a friend. (Unit tests)
- [x] Everything to be found or lit stands where one can walk up to it. (Unit tests)
- [x] The night falls with the lantern, the lamps come on one by one, everybody comes to the landing, and the box ends the story; day comes back. (Unit tests and play tests in the village; pictures)
- [x] After a reload in the middle of the night it is still night, and the journal keeps its riddles. (End-to-end test)
- [x] A parcel for somebody who is at the landing waits until they are home. (Unit tests)
- [x] A hidden mission shows its riddle and no name until it is done, pays once, and survives a reload. (Unit tests)
- [x] Whoever only passes by finds nothing by accident. (Unit test)
- [x] The ride down the tea hill, bare feet in the sand, the long swim, the basket over the plank bridge, two on the bamboo bridge, two in one boat or on the ferry, and a wave returned can be done in the village itself. (Play tests)
- [x] Friends find the things of the story for each other, and nobody is told of what they have not come to yet. (Unit tests; play test with two windows)
- [x] A save from before Part Two loads with everything in it. (Unit test)
- [ ] The riddles can be guessed, and are fun to guess. (For the owner to say)
- [ ] The talks sound right, and the end is touching. (For the owner to say)
- [ ] It works between two real computers. (Not tried)

## A name, a home, and day and night: acceptance (2026-12-25, D-212 to D-222)
On a PC in Chromium (D-132).
- [x] Whoever plays for the first time is asked for a name, by keyboard alone if they like, and is not asked again. The settings change it. (Unit and end-to-end tests)
- [x] One walks home from the gate, into the room, and to bed; the hat hangs on the wall, the sandals stand by the bed, and the eyes are shut. (Play and end-to-end tests; pictures)
- [x] Part One, home to bed, and Part Two begins in the morning. (Play test in the village)
- [x] The day goes by itself through all its parts, is saved, and is shown on the screen, where nothing covers it. (Unit and end-to-end tests)
- [x] At night all 410 people, those of the friends' families, the eight of the story and the dogs are asleep, and nobody was seen to vanish. In the morning everybody is back. (Unit and play tests; pictures)
- [x] Everybody's bed can be reached (ông Lái's door is knocked at), and whoever has news tells it at night too. (Unit and play tests)
- [x] Nobody sleeps on the night by the river. (Play test; picture)
- [x] The ferry goes home at bedtime, and at night it only fetches whoever is stuck on the cồn (D-253; until then a boat came for every call). (Unit tests)
- [x] Two friends sleep side by side, and it is morning for both once both lie down. (Play test with two windows)
- [x] A save from before there was a clock begins on the first morning, with everything in it. (Unit test)
- [ ] 18 minutes are the right length for a day. (For the owner to say)
- [ ] Snoring, crickets and the evening's tune sound right. (For the owner to say)

## Village friends: acceptance (2026-12-26, D-224 to D-244)
On a PC in Chromium (D-132).
- [x] Two friends in a room write to each other and see each other's gestures; what is typed moves nobody. (Unit tests; end-to-end test with two windows)
- [x] A thing for the home is chosen, paid and still there after a reload; a guest sees the host's room and cannot change it. (Unit, play and end-to-end tests; pictures of all sixteen)
- [x] From seed to harvest to market and back with money; a bed that was forgotten is as it was. (Unit, play and end-to-end tests; pictures)
- [x] A puppy is chosen and named, follows over steps, bridges, into the house, in the basket and in the boat, eats, grows and learns; nothing bad ever happens to it. (Unit, play and end-to-end tests; pictures)
- [x] The gate says whose home it is, by day and at night, also with a long name; the compass leads there from anywhere, and says no more once one is home. (Unit and end-to-end tests; pictures)
- [x] A whole game of ô ăn quan against Bin, to the end and once more. (Unit and end-to-end tests; pictures)
- [x] Two friends play, Bin makes room and comes back; both see the same board, also whoever comes in later. (Unit tests; play test in the village; two windows by a script, pictures)
- [x] At night Bin is in bed, and there is no invitation to play. (Unit test; pictures)
- [x] A save from before loads with everything in it. (Unit test)
- [ ] Bin is neither too easy nor too hard. (For the owner to say)
- [ ] Prices and the pace of the garden and of the puppy feel right. (For the owner to say)
- [ ] It works between two real computers. (Not tried)

## The way home: acceptance (2026-12-26, D-245 to D-260)
On a PC in Chromium (D-132).
- [x] The home has a living room without a bed, a kitchen, a room for the player and one for the parents; each can be walked through, and the camera sees neither through a wall nor from above the roof. (Unit and end-to-end tests; pictures)
- [x] Father works by day, walks home, sits with the family and sleeps beside mother. (Unit tests; pictures)
- [x] In the evening people leave a few at a time and walk to a door, and nobody vanishes while the player looks. (Unit and play tests; pictures)
- [x] Tí and Na go in for lunch and in the evening, can be spoken to at home, and no mission is out of reach because of it. (Unit and play tests)
- [x] At night no boat sails and no egret stands in the fields. (Unit tests; pictures)
- [x] Six friends' houses can be gone into, each with its things and its family; whoever sleeps is woken at the bed. (Unit tests; pictures)
- [x] The people of this side of the river have houses and beds to go home to. (Unit tests; pictures)
- [x] The board of ô ăn quan and the player are both in the picture. (Pictures)
- [ ] The evening walk is neither too early nor too slow. (For the owner to say)
- [ ] Cats and cows look and sound right. (For the owner to say)

## Trốn tìm and xóm chung: acceptance (2026-12-28, D-261 to D-269)
On a Mac in Chromium.
- [x] Trốn tìm can be played alone with the children, in a room and in xóm chung: gathering, counting, seeking, the end of a round and another one. (Unit tests of the rules, of the play and of two windows; end-to-end alone)
- [x] Whoever hides looks like somebody of the market, for every window, and is found by pointing. (Unit tests; pictures)
- [x] "Xóm chung" leads from the title into a village without a code, two windows meet there, and a ready-made line said in one is read in the other. (End-to-end)
- [x] Nothing can be written there, rude names are replaced, and the server refuses what the game does not offer. (Unit tests)
- [x] Sixteen find room at the gate, each with a shirt of their own, and nobody walks through the player's house. (Unit tests; pictures with 15 others)
- [x] Whoever cannot reach the server is told so, and can try again or go back. (Unit tests)
- [x] The village's list and sheet of lines leave the touch controls free on a phone in landscape. (Pictures in emulation)
- [ ] It works between two real computers, over the internet. (Not tried)
- [ ] Hiding is neither too easy nor too hard, and the children are fun to play with. (For the owner to say)

## Hái trộm rau, kéo co and Tết: acceptance (2026-12-28, D-270 to D-279)
On a Mac in Chromium.
- [x] Something ripe can be carried from the garden to the basket while bà Tám sleeps; whoever runs wakes her; whoever is caught says sorry and starts from the basket. (Unit tests; end-to-end)
- [x] The rope goes to the side that keeps the beat, and a round ends when it is far enough or the time is up. (Unit tests; end-to-end)
- [x] Both can be played in a room, where the server keeps the rules, and one is in one game at a time. (Unit tests with two windows)
- [x] Tết is there on the right days of 2027, 2028 and 2030, and can be had always or never. (Unit tests; end-to-end for the setting)
- [x] Nothing that is put up for it stands in the way of people, of the lion or of whoever joins in. (Unit tests)
- [x] An old person gives an envelope once a day, also after the game was closed in between. (Unit tests)
- [x] A bánh chưng can be wrapped from the first leaf to the pot. (Unit tests; end-to-end)
- [x] The lion takes an envelope and bows; without money one is told so. (Unit tests; pictures)
- [x] The village stays up for the fireworks and goes home after them. (Unit tests)
- [x] The beat of kéo co can be kept over a slow connection: what comes up to 0.35 s late counts in full, and beyond half a second only the first beat is lost. (Unit tests; not tried over the internet)
- [x] The hands and the cake are seen by whoever wraps it, and the cake on its way into the pot. (Unit tests; pictures from the page itself)
- [ ] The drum of the lion is not too loud after an hour of it, and the fireworks sound right. (For the owner to say)

## The school, evenings and mornings: acceptance (2026-12-28, D-280 to D-286)
On a Mac in Chromium.
- [x] In the evening the footballers and the children of the other games walk home and in by a door, before one's eyes; the ball goes with them. (Unit tests; pictures)
- [x] Somebody asleep does not talk and is not waved at: they are shaken or knocked for, sit up, and then talk. (Unit and play tests; pictures)
- [x] Sixteen pupils in clothes of their own go to school in the morning, have lessons and breaks by the drum, and walk home; at night the yard is empty, and at Tết it is all day. (Unit and play tests; pictures)
- [x] The classroom can be walked into as far as its last row, and the class gets up for whoever comes. (Play test; end-to-end; pictures)
- [x] Nine strokes let a class out of its lesson, and it is called back; the keeper leaves the drum to the player. (Unit and play tests; pictures)
- [x] All six games of the break can be told apart from a few steps away. (Pictures)
- [x] The cocks begin in the dark, answer each other, and leave off after sunrise; whoever has slept hears one of them and not all at once. (Unit tests; pictures of one that crows)
- [ ] The children in the yard, the class that reads and the cocks sound right, and are neither too loud nor too soft. (For the owner to say)

## Playing together without a server, and the puppy's name: acceptance (2026-12-28, D-287 to D-290)
On a Mac in Chromium.
- [x] A room can be opened, joined by code and by link, and played in without a server of the game. (Unit tests; end-to-end; by script over the public exchange of PeerJS)
- [x] A wrong code is told, and one can go on. (Unit tests; end-to-end)
- [x] Whoever opened the room can leave: the others stay together in it, and somebody new still comes in by the same code. (Unit tests; end-to-end)
- [x] Nobody is told that a room is full: 64 places, and then the next xóm chung. (Unit tests)
- [x] 60 guests stay connected, and the keeper's window keeps 60 frames a second. (Measured with guests that draw nothing)
- [x] Whoever plays alone loads nothing of PeerJS and asks nobody. (End-to-end)
- [x] The puppy gets another name in the journal, and keeps it after a reload. (Unit tests; end-to-end)
- [ ] Two computers in two homes find each other. (Not tried)
- [x] The same on an emulated Android phone in Chromium. (End-to-end)
- [ ] The same in Safari and on a real phone. (Not tried: Playwright's WebKit has no connections from window to window)

## Everyday life: acceptance (2026-12-28, D-296 to D-302)
On a Mac in Chromium.
- [x] A few steps through somebody's vegetables, rice or tea and whoever sees it shouts; the third time mother has something to say at home; saying sorry settles it. (Unit and play tests; pictures)
- [x] Nobody minds who walks on their own patch, works for wages, plays hái trộm rau, or only stands where hens come by. (Unit and play tests)
- [x] Vegetables, rice and tea can be grown from weeds to the market, and are still there after a reload. (Unit and play tests; pictures)
- [x] The belly empties, says so, and with nothing left one walks; the compass leads home, mother sits down at the table as well, and afterwards one runs again. (Unit and play tests; pictures)
- [x] A buffalo or cow that has seen the red cloth comes, stays in its pasture, and whoever runs gets away; whoever does not flies into the grass. The animal is never touched. (Unit and play tests; pictures)
- [x] The court of the pagoda can be swept, and the novice says thank you. (Unit and play tests; pictures)
- [x] Hat, oranges, tàu hũ and storm come by themselves, one at a time, and go by themselves if nobody cares. (Unit and play tests; pictures)
- [ ] It is as often and as long as is fun: hunger, scolding and chance. (For the owner to say)

## The studio and the gestures: acceptance (2026-12-28, D-291 to D-294)
- [x] A wrong password is refused, the right one opens the studio, and it stays open after the page is loaded again
- [x] Every model and every motion in the lists can be made, seen and put away (`studioCatalogue.test.ts`)
- [x] In the production build all five rooms open without a console error, and a note is still there after the page is loaded again (`studio.spec.ts`, desktop Chromium)
- [x] Every model and every motion was looked at in pictures
- [x] A verdict, a note and a pin are kept, and come out as text in "Góp ý"
- [x] On the development server they reach `docs/review/reviews.json`; another site cannot write there (`studioGate.test.ts`)
- [x] All twenty-three gestures leave feet and hands on the ground, and not under it
- [x] G, then two numbers, make the gesture; keys 1 to 6 go on doing what they did

## Houses from modules: acceptance (2026-12-28, D-295)
- [x] Six models that can be told apart from the road, by day and lit in the evening
- [x] No two neighbours share a model (`houses.test.ts`)
- [x] Whoever could be visited before still can: doors, rooms and ways are where they were

## Device/browser matrix
What to cover: desktop Chrome, Edge, Firefox and Safari (current stable), Android Chrome on a mid-range device, iOS Safari on a recent iPhone; mouse, trackpad, touch, keyboard and orientation change.

What was covered with Phase 09 (2026-12-23, Windows 11, Core i5-12500H, Iris Xe), all of it by automated tests:

| Target | Run as | Result |
|---|---|---|
| Chromium 161, desktop | The whole end-to-end suite | Pass |
| Android Chrome | Chromium with Pixel 7 emulation (screen, touch), the whole suite | Pass in emulation. **No physical phone** |
| iOS Safari | Playwright's WebKit with iPhone 15 emulation, the whole suite | Pass in emulation, without sound (below). **No physical iPhone** |
| Chrome 159, Edge 159 (installed releases) | `npm run test:browsers`, the whole suite | Pass; two tests at the second attempt, on a busy machine |
| Firefox 162 | The same | Pass; three tests at the second attempt |
| Desktop Safari | The same in Playwright's WebKit | Pass but for capturing the mouse, which this WebKit does not grant; without sound. **Not the real Safari** |
| Keyboard, mouse with capture and by dragging | Desktop profiles | Pass; capture in Chromium and Firefox only |
| Touch: joystick, camera and buttons at once | Both phone profiles | Pass, with synthetic touches in WebKit |
| Orientation change, small screens down to 320×560 | Layout tests on both phone profiles | Pass |
| Trackpad | | Not tried |

Playwright's WebKit for Windows is built without Web Audio (D-130), so sound was not checked in WebKit in this phase; on macOS it passed in Phase 08, before the recordings were packed in a new way.

Since then the game is for the PC only (D-132): the phone rows stay as a record and are no longer a condition for a release. Before one, by hand: the whole story on a PC with the sound on, and a look at it in the real Safari if Macs matter.

## Faces and the bell: acceptance (2026-12-29, D-303 to D-307)
On a PC in Chromium (D-132), on a Mac.
- [x] Every one of the 31 expressions can be told from the others, on everybody. (Unit tests; pictures of the thirteen people of the story and of the crowd)
- [x] The player's face goes with what they go through, do, think and how they move, in that order. (Unit tests)
- [x] Whoever speaks moves their lips and shows the mood of the line; whoever is cross, frightened, at work, at play, in class or asleep looks like it. (Unit tests; pictures in the hamlet, at the market and in the school)
- [x] A face changes without a jump, blinks, and is not painted at all where nobody sees it. (Unit tests)
- [x] Friends see each other's faces. (Unit test)
- [x] Whoever scolds looks cross and shakes a fist for as long as their words stand there; the player starts, and then looks sorry; mother wags a finger. (Unit and play tests; in the browser)
- [x] With the bell ringing, nobody is hit on any of the 51 roads of the village, in the middle or to either side; everybody goes back to where they were. (Unit test on the real map)
- [x] Riding at everybody of the crowd who stands about, from eight sides: whoever prays or floats stays, and four who are wedged in between shelves or in a kitchen, none of them on a road, are reached from one or two sides. (Script, once)
- [x] When Tết is switched off, nobody invisible is left to bump into. (Play test; a fault from before)
- [ ] The faces are as funny as they should be. (For the owner to say)

## A thunderstorm: acceptance (2026-12-29, D-308 to D-311)
On a PC in Chromium (D-132), on a Mac.
- [x] The sky darkens before the first drop, lightning comes before its thunder, it pours, and a rainbow follows. (Unit tests; pictures)
- [x] No flicker: seconds lie between two flashes, also over forty different storms. (Unit test)
- [x] Rain falls on roofs and not through them. (Unit test; pictures)
- [x] Nobody is left working in the rain: of the whole crowd one at the most, who picks tea and is hemmed in by the bushes, holds their hands over their head. (Unit test on the real map; a count in the browser: 284 people in the open before, none who does not run once it pours)
- [x] Nobody takes a tree for a roof, and one minute into a storm nobody at all is left in the open: crowd, children at their games, school, people of the story, and whoever waits for the ferry on either side. (Unit tests; a count in the browser at three hours of the day, 2026-12-31: 0 of about 350)
- [x] The children at trốn tìm, kéo co, hái rau and football, the keeper of the ô ăn quan board and the school are under a roof, and back afterwards. (Unit and play tests; pictures)
- [x] Whoever has something to tell the player waits with an umbrella, and can be talked to. (Play test; pictures)
- [x] Nobody runs faster than people run, and no two stand on one spot under a roof. (Unit test on the real map)
- [x] Friends have the same storm, and nobody has one of their own in a room. (Play tests)
- [ ] Rain and thunder sound right, and are not too loud. (For the owner to hear)
- [ ] It comes as often and lasts as long as is fun. (For the owner to say)

## Seven things to do together: acceptance (2026-12-29, D-313 to D-335)
On a PC in Chromium (D-132), on a Mac. Friends are windows on one machine; nothing here was tried over a real internet line.
- [x] Football in a room: calling, joining, changing sides, passing, a steal, goals and full time are the same in every window, also when the window that keeps the ball goes. (Unit and play tests; three windows in the browser)
- [x] Every bicycle that stands about can be asked for, ridden and brought back; two who ask at once never both get it. (Unit and play tests)
- [x] The boat race can be won and lost alone, and is the same race in two windows. (Unit and play tests; pictures)
- [x] A photo shows whoever is before the camera and no names, marks or rings; everybody in it gets the card. (Unit tests; pictures)
- [x] All three bicycle courses can be ridden to the end, by the village as well; nobody wins who has left out a gate. (Unit and play tests; the two long ones ridden in the built game)
- [x] Whoever falls into a ditch always gets out on dry land, wherever that is; none is fallen into at a crossing. (Unit test along all channels)
- [x] With two or three players in a room each has a house with their own name, bed, table and family; a guest is offered neither dinner nor bed and is not called con. (Play tests)
- [x] From the first dark cloud no boat casts off or comes when called; a ferry on its way finishes the crossing. (Unit and play tests)
- [x] On the whole map everybody of the crowd is through a door by nightfall, whoever lives beyond the village is past the last house while it is light, nobody vanishes on the way, and no house takes more than it has room for. (Unit test on the real map, as seen from the islet, the market and the village gate)
- [x] Somebody who stares at the end of a road all evening, from afar or from right beside it, sees people walk on along it: nobody stands about there, nobody vanishes in sight, and by night the road is empty. (Unit test; pictures)
- [x] A race is long enough to be one: a minute and a half round the fields, two and a half round the village, a minute in the boats. (Measured in the built game, 2026-12-30)
- [x] What people call out during a race is above the bar with one's place, not behind it. (Measured in the built game; found in a picture)
- [x] On the board of the bicycle race nobody has a place that is counted twice when several come in at once. (Unit test; found in a picture)
- [x] Whoever is rowed over is never taken round in a circle, from any of the seven landings. (Unit test, 28 trips)
- [ ] The two races, the photo and the falls are as funny as they should be. (For the owner to say)
- [ ] The lines sound like central Vietnam. (For somebody from there to say)

## Đêm hội xóm Quẹo: acceptance (2026-12-30, D-336 to D-348)
- [x] There is a fair every second evening, never on an evening that the story needs, and never at Tết; all in a room have the same one. (Unit tests)
- [x] Everybody who comes to the fair comes out of a door and is back in one before it dawns; nobody vanishes on the way. (Unit tests; pictures)
- [x] What is put up for the fair is neither put up nor cleared away before the player's eyes. (Unit test)
- [x] A round of bài chòi can be played from the ladder to the pennant, alone with people of the village, with the keyboard and by touch. (Unit and play tests; played in the built game at dusk and at night)
- [x] Whoever strikes for a card that is not theirs is laughed at and has to sit still; whoever strikes before the name is said gets more. (Unit tests; played)
- [x] Whoever climbs down in the middle, or is still up there when the fair closes, gets to the ground, and somebody of the village takes the hut. (Unit tests; played)
- [x] Two windows of one room have the same cards, flags and winner in every call of a round, and see each other in their huts. (Unit test; two browsers, one whole round)
- [x] From every hut one sees anh Hiệu, the lane and one's own mõ. (Pictures from six of the eight)
- [x] Each of the four lanterns can be made and carried until the morning; a friend sees it grow, and sees the candle being lit. (Unit tests; two browsers)
- [x] The procession goes all the way round and back past everything that stands there, and steps round a player in its way. (Unit tests; pictures of the whole way)
- [x] Nobody pays, bets or wins money. (By design, D-342)
- [ ] The verses sound like bài chòi, and like central Vietnam. (For somebody from there to say)
- [ ] The drum, the mõ and the band are neither too loud nor too much. (For the owner to hear)

## Lấy lại dép ở nhà ông Cửu: acceptance (2026-12-30, D-349 to D-360)
- [x] A round can be won from each of the three posts by somebody who is alone, with the two children on the other two. (Unit tests with the real dogs; played in the built game)
- [x] It is neither won by itself nor out of reach: whoever does nothing never wins, whoever goes for the sandals attentively wins about seven rounds in ten. (A computer that takes its time like a person, 200 rounds)
- [x] Nobody is caught without a warning: before a dog barks its ears have been up for a while and a "!" was over it, and standing still makes it forget. (Unit tests)
- [x] Whoever runs in the yard is heard, and the whole pack comes. (Unit tests; two browsers)
- [x] A bite costs a pair of shorts and the sandals in one's arms, and nothing else; no dog is hit, pushed or shouted at anywhere in the game. (By design, D-349; unit tests)
- [x] In every chase there is a way out, by the hole or by the gate. (Unit test, 12 chases in the real yard)
- [x] Two windows of one room see the same basket, alarms and bites, and the same dogs do the same things in both. (Unit tests; two browsers with real keys, one whole round, 305 looks without a difference in the first three)
- [x] The children and those who wait go home on foot in the evening and before a storm. (Unit test)
- [x] No points can be made by being chased again and again, or by teasing the dogs during a round. (Unit tests)
- [x] The words fit on a phone, upright and on its side. (Pictures at 390×844 and 844×390)
- [ ] The whistle, the sandals and the dogs begging sound right. (For the owner to hear)
- [ ] It is fun with three or four people. (For the owner to try with friends)

## Hens, ducks and pigs behind the house: acceptance (2026-12-31, D-362 to D-366)
- [x] Everybody finds a yard behind their house, out of the kitchen by the back door, and nothing in it blocks the way. (Unit tests; walked in the browser)
- [x] O Lành sells chicks, ducklings and piglets; what is bought is seen in the cage on the way home, and comes out of it in the yard. (Browser)
- [x] Everything that is done there is seen in one's hands: the cage, the tray of grain, the ladle and the bucket, the brush, the eggs, the rope, the pole, the pig. Friends see it too. (Pictures, also from the other window of a room)
- [x] An animal that was forgotten is hungry and nothing worse, and no word in the game speaks of eating or slaughtering one. (By design, D-363 and D-364; unit tests)
- [x] Nothing can be earned twice: one feeding a day counts, eggs are laid once a night, and helping a friend pays nothing. (Unit tests)
- [x] A pig that has got out is always caught in the end, or goes home by itself, and never leaves the yard for good. (Unit tests; chased in the browser, alone and by two)
- [x] In the evening and in a storm all of them are in their houses, and they go there on foot. (Unit tests; browser)
- [x] Two windows of one room see the same yard; what a friend does there is done, and they are thanked. (Two browsers)
- [x] Panel, prompts and buttons fit on a phone, upright and on its side. (Pictures at 390×844 and 844×390)
- [x] Saves from before are read, with an empty yard. (Unit tests)
- [ ] The hens, ducks and pigs sound right. (For the owner to hear)
- [ ] It is fun to come back to for many days. (For the owner to try)

## Opening the game: acceptance (2026-12-31, D-367)
- [x] The title is up in less than half the time it took, on the same computer. (Production build, measured one after the other with the one that is online)
- [x] Nothing stands still while it loads: no task is longer than about a tenth of a second. (Measured)
- [x] What is made later is never seen to be missing. (Unit tests)

## Performance checks
Record device/browser, resolution, quality preset, average FPS, worst observed hitch, initial download size and memory trend. Do not claim a target is met without measurement.

## Gameplay review
- Is the dog reaction readable before chase begins?
- Can a new player understand how to escape?
- Does the player have more than one route choice?
- Does dog navigation respect the environment?
- Is the comedy friendly and non-cruel?
- Is the first 60 seconds fun without reading instructions?

## Release blockers
Any crash, softlock, broken mobile control, dog pathing through major geometry, corrupted save, missing licensed asset attribution or harmful animal depiction blocks release.
