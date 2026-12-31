# 11 — WORLD MAP

What the world is made of and how it is meant to be moved through. One section per part, in the form of a level document: layout, critical path, optional paths, encounters, pacing, narrative beats. The numbers are in `layout.ts` of `src/game/world/neighborhood/` and `src/game/world/countryside/`, where `eastLayout.ts`, `civicLayout.ts`, `pagodaLayout.ts`, `southLayout.ts`, `isletLayout.ts`, `gardenLayout.ts`, `groveLayout.ts`, `coastFields.ts` and `seaLayout.ts` have the parts they are named after, and `waterworks.ts` the culverts; this page says why they are what they are.

## The whole
```
 x = -264     -140    -80           0          56   113              250     292
                     ~ | dyke  egrets, bamboo |
                     ~ |      weavers         |                         rocks
                ~    ~ |~~~~~~~~~~bridge~~~~~~|~~~~~~~~~~~~~~~~~~~~~~~~~| d :
    .-~~~~~~-.  ~  r ~ +-kiln---way round---bridge-+ |c  tea hill    |c | u :  s
   ( gardens  ) ~  i ~ |            |              | |a    (11 m)    |a | n : b
  (  houses    )~  v ~ | dyke     banyan    pasture| |n              |n | e : e  e
  (  the feast )~  e ~ |   garden   |      xóm Đồng| |a pagoda  lotus|a |   : a
  (banyan street)=ferry=+ meadow HAMLET hall market+ |l school lake melons  : c  a
  (  houses    )~  r ~ ================= dike road =======================path= h
   ( orchard  ) ~    ~ ~~~~~~~~~~ ditch ~~~~~~~~|new |~~~~~~~~~~~~~~~~~~|   :jetty
    '-~~~~~~-'  ~    ~ xóm Bến |đình| xóm Dưới |market|paddies|xóm Chùa| salt |   :
                                                                         rocks
```
- 330 m of dike road from the river to the last canal and a path from there through the dune to the sea; 250 m of land to the north of it in the west and 180 m elsewhere; 290 m of beach; and the cồn on the other side of the river.
- **The dike road is still the spine and the safe place.** The hamlet, the hall's yard, the market, the school and the meadow open onto it; no dog of theirs follows onto it, and a chase anywhere in them is won by reaching it.
- **The way round** leaves the road at x = −33 and comes back at x = 101: about 640 m with the road, 75 s on the bicycle flat out, two minutes at an easy pace. A bicycle needs a loop; a road with two ends is ridden once (D-134).
- A footpath goes from the gap in the hamlet's back fence to the way round, past the banyan. It is the short cut and the second loop.
- Paddies fill everything between, in every state from bare water to stubble (D-144). They can be waded into and are a bad way to get anywhere; the bunds between them are dry (D-133).
- **South of the road** lies a strip 30 m deep: from the west xóm Bến, the yard of the communal house, xóm Dưới, the second quarter of the market, paddies, and xóm Chùa. A path on the bunds goes from the village gate to the market.
- **People** are everywhere somebody would be: 410 of them in 62 groups, at the market, in the fields and the garden, before the hall, at the pagoda, in the salt, on the beach and on the cồn (D-145, D-164).
- **The river** in the west is a place of its own, 94 m wide, with ten boats and five landings.
- Water is the edge: the river, the canals in the north and the south, and the sea, where heads of rock end the beach and a line of floats the swimming. No way ends at a barrier (D-201).
- **Canals and ditches** are dug into the land, with the water well below the roads. They run west, down to the river; whatever crosses one goes over a culvert or a bridge (D-203, D-204).
- Signposts stand where ways part. Each part is a district of its own, not drawn from far away (D-081).

## The hamlet (Xóm Quẹo)
See the map in `layout.ts`. Vàng guards the yard at the crossroads, Mực leads its round through the back lanes.

- **The shortcuts (Chapter 2, D-118):** two arrows of chalk mark them: the passage west of the village yard that leads to the back lane, and the gap beside the big house by the pond. The post for "Chạy đường tắt" stands where the main lane meets the village yard; its ten flags go out through the one and home through the other. Mực's den, a heap of sandals and odds and ends, is at the foot of the haystack in the north-west, and paw prints lead there from the yard. All of it passes Mực's bed within a step or two, so Mực lets the player pass until it is all done (D-119).
- **The ending:** the list is pinned up at the corner of bác Tư's counter, in the light of the evening (D-123).

- **People (the story, D-092):** Tí and Na stand in the cross lane at the shop's corner, 9 m from where Vàng lives; bác Tư stands behind the shop's counter and is spoken to from the main lane. The page of Chapter 1 comes down in the main lane before the gate of Vàng's yard. All of it is data in `neighborhoodStory.ts`.
- **Tí's garden** lies west of their house, behind the bamboo, which stands 2 m farther out there: a haystack, a shed, a banana plant, and the pinwheel.
- **Pastime:** fishing in the pond, from the washing jetty and from stools on the bank. Its 22 fish can be seen.
- **Work (D-181):** the stall GỬI HÀNG beside the village gate, where every parcel sets out; behind the hamlet the plot of rice that is planted for wages, with the farmer at the edge of the path.

## The back yards (behind the house of everybody who plays)
- **Where:** one behind the home by the village gate, out into the garden by the dike as far as the way through it, and one behind each of the seven houses in the lane of the friends, over what was the market's west garden and the first of the paddies. `HOME_YARD` in `layout.ts`, `FRIENDS_YARDS` in `friendsLaneLayout.ts`.
- **Layout:** the same in all eight, 7.4 by 10 m; `HOME.back` in `homePlan.ts` draws it. Out of the kitchen by the back door onto a paved strip under a lamp, with the bran jar on the one side and pegs for the long pole on the other. The pigsty stands beside that, its front wall no higher than 0.48 m, so that a child can pour over it; then the ducks' hut and their pond behind a bank. Across from them gourds climb the fence, and the coop stands on stilts in the far corner. In between is trodden earth with a hole full of mud, free for whoever runs after a pig.
- **Ways:** the back door, and a gate of bamboo at the far end that opens for whoever walks up to it. That of the home leads to the garden by the dike, those of the friends to the market's orchard or a path along the paddies. Both have a sill of 0.14 m, which people step over and no dog does; no dog gets in, and none of the animals out.
- **Houses that nobody lives in** have the yard as well, with nothing in it that would want looking after. Their back door is barred.
- **Budget:** it is built once, of 8,700 triangles in five meshes, and stands there eight times; beyond 78 m it is not drawn, and beyond 40 m it throws no shadow.

## The market (east)
- **Estimated play time:** 5–8 minutes on a first visit.
- **Two quarters (D-146):** the old one below, north of the road, and across a culvert the new one: a roofed hall of counters, stalls to either side, more people than anywhere on this side of the river. The old one is unchanged but for its crowd, since Ú's chase and the bell ride are measured on it; nobody of the crowd stands in the way of either.
- **Layout:** an arch on the road, a paved aisle straight north to the orchard behind the market, a cross aisle with five stalls on each side, a tea stall and Chú Bảy's bicycle repair stall in the south-east corner, a big tree in the south-west. Behind the square an orchard, and a garden to the east of it that makes a way round; in the west it ends at the yards of the first two friends.
- **Trốn tìm (D-261):** just inside the arch the children of the village wait for somebody to play with, and whoever seeks counts at a pillar of it. The square of the old quarter is the field; whoever stays more than 14 m outside for eight seconds is out of the round.
- **Critical path:** arch → aisle → orchard. Two places are discovered on it or beside it (market, bicycle repair).
- **Optional paths:** behind the stalls; round the orchard and through the garden (a loop that a dog has to take the long way); over the low front wall instead of through the arch.
- **Encounter:** Ú, small and loud, dozes behind the stalls at the north end of the aisle. It warns for 1.6 s, the longest of any dog, and chases slowly but for 11 s. The escape is the 17 m down the aisle to the road, or a hop onto a stall table.
- **Pacing:** calm (road) → busy and colourful (stalls) → the warning → a short straight run → calm again on the road, or quiet in the orchard.
- **People:** bà Sáu behind her stall by the arch, chú Bảy beside his bicycles.
- **Narrative beats:** Chapter 5 asks chú Bảy for a clue.
- **The bell ride:** its post and the bicycle for it stand on the road in front of the arch. It goes the whole length of the dike road to the river, ten bells in 45 s.
- **Keepsakes:** a tin boat by the wall behind the stalls, a bamboo flute at the haystack in the east garden.
- **Work:** two of the tables among the stalls buy fish; two of those who wait for parcels are here.

## Sân đình, the yard of the communal house (south of the road)
- **Estimated play time:** 2–3 minutes, longer at the board.
- **Layout:** right across the dike road from the village, a little to the right as one comes out of the gate (D-254). A gate in a wall that one can look over, an incense burner, the hall on its platform at the back; to the west the banyan and under it the chalk board of ô ăn quan, to the east the festival flag and the stele. 30 by 26 m, paved.
- **Critical path:** village gate → road → gate of the yard → steps of the hall.
- **People:** cô Hạnh inside the gate; Bin at the board by day.
- **Kéo co (D-272):** the rope lies in the north-east of the yard, with a drum beside it and children who wait for more to pull.
- **Encounters:** none. No dog lives here.
- **Narrative beats:** Chapter 4 brings a parcel from bác Tư's shop to cô Hạnh; three hats lie on the steps of the hall, by the urn and under the banyan, and the ball has rolled out of the gate, over the ditch and along the verge of the road. Chapter 5 asks cô Hạnh for a clue, and Part Two for a lantern.

## Bãi hội, the ground of the fair (south of the road, west of the communal house; D-338)
- **Why:** something for the evening that everybody does together, every second day (D-336).
- **Layout:** 15 by 20 m of trodden earth where two paddies were. A crossing over the ditch and a bamboo gate "BÃI HỘI" lead in from the dike road, and an opening in the west wall of the communal house from there. A lane runs down the middle, with four huts on stilts on either side, which look at each other, and the big hut for anh Hiệu and the band at its end. By the gate the mat where lanterns are made, on the west side, and two stalls on the east side.
- **By day** the huts stand empty, and a board by the gate says when there is a fair. **On the day of a fair** ten lines of paper lanterns and the flags hang over the ground, and the stalls and the mat are there; they are lit at dusk.
- **People:** eight who play, anh Hiệu, three who make music, a child who brings the flags, two who sell, two who make lanterns, and those who look on, children too. All of them come from their houses and go back to them (D-337).
- **Rước đèn:** along the dike road, through the village gate, round the banyan of the village yard, and back; two minutes.
- **Encounters:** none. Two puppies trot along behind the procession.

## Nhà ông Cửu, the house with the dogs (behind the hamlet, west of the middle path; D-357)
- **Why:** a game about dogs for several, close to where everybody begins (D-349).
- **Layout:** a yard of 15 by 15 m with a hedge round it that nobody jumps. The gate with the sign "NHÀ CÓ CHÓ" is in the east, at the end of a lane from the middle path; the hole in the hedge is at the back, in the north, by a footpath that goes round. An old farmhouse with three bays in the west, a screen before it, a jackfruit tree, a haystack, a wood stack and jars; in the north-west corner the mat with the sandals, and the bed of the big dog beside it.
- **Outside the hedge:** the bricks one can stand on, the basket by the path, and those who wait for their sandals.
- **Dogs:** Vện, large and brindled, lies by the heap and naps; Khoang, with a mask and patches, sees farthest; Cộc, small and red, hears everything first. Outside of a round they bark at whoever comes in, and go after them; a way out is never far, by the gate or by the hole.
- **People:** Cu Lì and Bé Rơm; Mệ Nậy, O Lụa and Dượng Thể on one bare foot each. By day and in dry weather only.
- **Safe zones:** outside the hedge, and on the bricks.

## At Tết (from 23 tháng Chạp to mùng 7, D-274 to D-279)
All of it is data in `buildTet.ts`, and none of it is there for the rest of the year.
- **Along the road:** two banners, red lanterns across the dike road, along its southern edge, over the main lane and in the market; at night there is light in them. Couplets and apricot trees at the gate of the hamlet.
- **In the yard of the communal house:** the pole (cây nêu) by the steps; west of them the mat where bánh chưng are wrapped, with three free places, and the pot on its fire, which somebody sees to all night.
- **Before the market:** the flower market on both sides of the arch, with two who sell there.
- **On the road between the yard and the market:** the lion troupe, from morning until evening. It stops to dance at four places on the way there and again on the way back: before the yard, at the gate of the hamlet, at x = 32 and before the market.
- **Over the fields south of xóm Dưới:** fireworks, from the first dark on for two minutes. The dike road has the best view.

## Xóm Bến, xóm Dưới and xóm Chùa, where the people live (south of the road)
- **Why:** the market and the fields were full of people, and there was hardly a house for them (D-257).
- **Layout:** three hamlets of six houses, each with a lane of its own that leaves the dike road over a pipe in the ditch: **xóm Bến** by the landing (lane at x = −68.5), **xóm Dưới** across from the village gate (x = 25.5), its second row looking out on the path through the fields, and **xóm Chùa** on the way to the pagoda (x = 175.6). No two houses have the same colours, fence and things in the yard: palms, bananas, hay, jars, rice and chilies drying, a hammock, a bicycle. `hamletLayout.ts` says where, `hamlets.ts` who has what.
- **By day** old people sit before their doors, children play and hens peck in the lanes (`hamletFolk.ts`). **In the evening** the market and the fields come home here, door by door; at night the lanes are empty.
- **Encounters:** none.

## The meadow by the river (west)
- **Estimated play time:** 3–5 minutes on a first visit.
- **Layout:** a hedge on the road with two ways in, a path north to a loop of trodden earth, inside the loop a football field with two bamboo goals and a ball. In the north-west corner the fisherman's hut, his drying rack, a boat ashore and his jetty. At the end of the road the landing, where the ferry of ông Lái puts in. The river closes the west side.
- **Critical path:** road → path → loop → hut. The football field and the landing are discovered on the way.
- **Optional paths:** across the field instead of round it; out on either jetty; the corners behind the haystacks.
- **Encounter:** Bông, who runs when approached and leads once round the loop: nine markers, about 95 m, 40 s. On the bicycle the loop can be ridden.
- **Pacing:** the widest open ground of the world, after the narrow lanes of the hamlet: room to ride in circles, with one gentle game in it and nothing that chases.
- **People:** ông Lái on his landing at the end of the road; an errand beside the story brings him a snack from bà Sáu, from one end of the world to the other.
- **Narrative beats:** Bông's round is the race of Chapter 3.
- **Keepsakes:** a shuttlecock by the way in, a paper boat on the fisherman's jetty, a festival ball in the north-east corner.
- **Pastimes:** football, two against two, first to three goals (D-150); fishing at the end of the fisherman's jetty; the ferry at the landing.
- **Trade:** beside the landing the stall BÁNH TRÁI with baskets for the feast, and next to it somebody who buys fish off the jetty.

## The way round the fields (north)
- **Estimated play time:** 2 minutes for the ride, 10 with everything on the way.
- **Layout, clockwise from the west:** a ramp up onto the river's dyke, 3 m above the fields, with the river on one side and the whole village on the other; down to the **brick kiln** with its stacks and sheds; along the northern canal; the **bamboo bridge** over the cross canal; the **pasture** in the bend; **xóm Đồng**, three farms to either side of the way; home between the market and the canal.
- **Why this order:** height first, for the view; then narrow and winding; then the bridge, which is the one spot where the bicycle has to be aimed; then open grass; then houses and people's things again.
- **Encounters:** Lu at the kiln and Đốm in xóm Đồng lie in wait for bicycles (D-139). Each is a straight stretch of way where riding on is enough to get away. Between them lie 200 m without a dog.
- **The run:** "village-loop" starts at the post west of the village gate and lends a bicycle (D-140).
- **Animals:** four buffaloes with egrets on their backs in the pasture, ducks that file across the way of xóm Đồng, hens in the yards. Cows with their calf graze below the dyke, and two more by the way in the north-east.
- **Pastimes:** sitting on a buffalo and flying a kite in the pasture; a corner of a paddy beside the footpath, just behind the hamlet, that is still to be planted.

- **The garden (D-196):** west of the footpath behind the hamlet, beds of vegetables to either side of a way with furrows to walk in between, an arbour of gourds and a hut. In its south-east corner is the yard behind the player's home. Nobody pays there. Bà Tám has her bamboo bed among the beds, and three children wait at the corner by the dike road for whoever comes along to pick something behind her back (hái trộm rau, D-270); outside the fence nobody is chased.

## Vườn cò, the egrets' garden (far north)
- **Estimated play time:** 3 minutes.
- **Layout:** the river's dyke goes on beyond the northern canal, over the sluice, comes down in a long bow and runs through a wood of bamboo round a pond. On an islet in the pond stand two old trees with 52 egrets. A deck of bamboo leads out to a hut for whoever watches them; basket weavers sit beside the way; a bamboo bridge leads back to the way round, so that the ride is a loop (D-201).
- **Critical path:** dyke → sign VƯỜN CÒ → wood → deck → weavers → bridge.
- **Birds:** they come home and set out all the time. Whoever walks is left alone; under whoever runs within 13 m of the trees they fly up, and settle again.
- **Encounters:** none. The place is for being quiet.

## The village hall and the school
- **The hall** stands between the hamlet and the market, where everybody passes: a yard laid with brick, a flag, a net to play over. No dog lives there.
- **The school** is the first thing beyond the eastern canal: a long row of classrooms with a veranda, a short one, a flag, a flame tree in blossom, and the drum. Two hens got in again. The classroom behind the flag stands open: three rows of desks, a blackboard, children's paintings on the wall.
- **People:** a summer class of sixteen in their own clothes, their teacher, and an old man on a red stool beside the drum. Lessons begin 30, 200 and 370 s after sunrise, breaks at 135 and 300, and at 465 school is over; from 548 on they walk home, and at night the yard is empty. In a break they skip, hop over the squares, kick a shuttlecock, shoot marbles, chase each other and read on the bench under the flame tree. In every lesson five of them do gymnastics in the yard.
- **Pastime:** the drum. Nine steady beats, and a class that sits in its lesson runs out; in a break they run in.

## The eastern land
- **Estimated play time:** 5 minutes.
- **Layout:** two ways in, the dike road and a bridge of planks from the way round. The **tea hill**, 11 m high and planted in rows along its contours (D-169), is climbed round its north side and ridden down its south side, through bushes that stand one by one and part for whoever wades through them (D-195); the **lotus lake** has a way round it and a pavilion at the end of a walk of planks; the **pagoda** lies behind the school.
- **Critical path:** bridge → up the hill → the stand at the top → down → lake. It is the one place where the bicycle goes faster than anybody can pedal, and the bend at the bottom is wide on purpose.
- **Encounters:** none. The east is for looking.
- **Work:** the stall CÂN CHÈ where the way from the pagoda reaches the tea hill: a basket for one's back, and the scales it comes back to.
- **Pastime:** fishing at the lake: on a stool halfway along the walk, and at the end of three decks beside it, each under a parasol.

## Salt, melons and the sea (the far east)
- **Estimated play time:** 5–8 minutes.
- **Why no rice:** the ground is salt and sandy (D-199). South of the road lie **salt pans**, some full of sea water, some white, with people who rake and carry, and two small mills that pump; north of it a field of **watermelons** with a watch hut, and before the dune a **belt of casuarinas** against the wind.
- **The beach (D-197, D-198):** the dike road goes on as a path through the dune. To the north a lighthouse, palms, kites and people who walk; in the middle the coconut stall, parasols, deckchairs and the stand that lends swim rings; to the south huts, volleyball and a jetty to jump from. One wades, then swims, up to the line of floats, and round the boats at anchor.
- **Critical path:** road → path → sand → a ring from the stand → water → jetty. The mission "Một ngày ở biển" asks for a swim, a rest in the ring and a jump.
- **Sound:** surf that breaks when the waves on the picture do, louder near the water.
- **Encounters:** none, and nothing to fish for: the sea is for bathing.

## Chùa Sen, the pagoda
- **Estimated play time:** 3 minutes.
- **Layout:** everything on one line from east to west: the triple gate towards the lake, a court with the incense burner, steps, the great hall, the altar with the Buddha. To the south a pond with Quan Âm on her rock, to the north the bodhi tree and the tower, and an old banyan in the court. 33 by 50 m, walled.
- **Critical path:** gate → burner (three sticks of incense) → steps → cushion (three bows) → the altar's table (an offering). The order is the player's; the three together are the visit that the mission asks for (D-151).
- **Sound:** a monk chants beside the altar and keeps time on a wooden fish. It is heard from the gate on, and loudest while one is at a rite, when the tune nearly falls silent (D-152).
- **People:** the monk, those who kneel beside the player, those who come and go in the court, and a novice who sweeps up the leaves that the two trees let fall (D-172).
- **Encounters:** none, ever. No dog lives here and nothing here is a joke.

## The river
- **Estimated play time:** 2 minutes for a crossing with everything there is to see, more for whoever likes boats.
- **Layout:** 94 m from the village's bank to the sand of the cồn; the map is in `riverLayout.ts`. Five landings: on the village's side the **landing of the ferry** at the end of the dike road and the **village wharf** 16 m north of it; on the cồn the **landing of the ferry** before the square, the **north wharf** and the **south wharf**, 15 and 18 m to either side of it, each with a walk of its own to the way round.
- **Boats:** ông Lái's ferry goes back and forth with passengers. Eight market boats go four rounds and take whoever gets in to the other side (D-194): over and back in the north, down from upriver, up from the south, and from the south wharf to the village across the ferry's way; two under sail keep to the middle, far out into the haze (D-173).
- **Critical path:** any landing → a boat → the other side, some 20 s with the ferry. If a boat lies there, interact gets in; if none does, it calls, and the nearest one comes (D-178). Whoever rows along is there sooner (D-175).
- **Why five:** the ferry's landings lie on the road between the hamlet and the feast, where everybody comes by; the wharves are for whoever walks along the bank and sees a boat.
- **Encounters:** none. No dog comes onto a landing.
- **Rules:** the head of a wharf is boards over water that is too deep: whatever is put down there needs its height said (`y` in `riverBerths.ts`), or it lies below them. `tests/unit/wharves.test.ts` stands on each of them.

## The cồn (across the river)
- **Estimated play time:** 8–10 minutes with the crossing.
- **Layout:** 120 by 156 m. From the landing a square, and from the square the street: shops wall to wall on both sides for 70 m, with two lanes across, to the old banyan and its shrine. North and south of the street a lane each with the houses; stilt houses and trading boats along the shore; round everything a way through gardens and bamboo. A mango orchard in the south, open grass for the kites in the north-east.
- **Critical path:** ferry → square → street → the gate of palm leaves in its north side → **the feast**: a family keeps the day of its grandfather, with tables in the yard, hosts who serve and guests who eat. Three stools are free (D-148). A guest brings something for the altar: baskets are at the stall BÁNH TRÁI, one at the end of the dike road before the ferry and one on the square (D-176). A band plays in the yard and some of the guests dance (D-177).
- **Optional paths:** the way round by bicycle; the lanes; the banyan.
- **Getting there:** with ông Lái, who rows (D-149), or with any boat of the river, with the bicycle if it is near. The first way over with the ferry leaks (D-138). Whoever is put back at the spawn is back in the village, so nobody is ever stuck there.
- **Pacing:** the calm of the crossing, then the busiest place of the game, then a seat at a table.
- **Encounter:** Mít, the pup before the hut: all bark, and slower than a bicycle.
- **People:** 38 in the square and the street, few enough to ride through (D-164), 53 at the feast.
- **Pastimes:** the feast, the kite stand in the wind, fishing from the landing.
- **Trade:** on the square a stall BÁNH TRÁI and a fish seller side by side, so that whoever comes over with a full creel and no money still gets a basket.

## Faces and creatures
Nobody shares a face (D-135), everybody's shows how they feel (D-303), and what lives in the village besides people and dogs goes about its day by itself (D-136): `neighborhoodAnimals.ts` says who and where. Seven cats, one of them a kitten, live where there is a veranda or a fish to be had: at the player's home, at Tí's, at the market, in the village yard, at the communal house and in xóm Đồng (D-255).

## Who sleeps where (D-219, D-247, D-250, D-258)
The player, their mother and their father live in the first compound west of the main lane, right behind the gate. One comes in from the yard into the living room; behind it lie the kitchen and the player's room, and at the west end the parents' (`homePlan.ts`). Bà Sáu lives across the lane from there, Tí, Na, bác Tư, cô Hạnh and chú Bảy each in a house of their own with their family, and ông Lái in the fishermen's hut by the landing. One can go into all of them but the hut (`neighbourPlan.ts`). The beds are in `bedrooms.ts`; each can be walked up to, and none is close to a dog that gives chase. Bông sleeps beside ông Lái's hut. The crowd goes home through 45 front doors: here, in xóm Đồng, in the three hamlets, at the weavers' and on the cồn; whoever finds no bed left walks out along one of the roads to the hamlets beyond (`homeRoads.ts`).

## Where Part Two of the story plays
The photograph hangs beside the counter of the shop. Its corners lie under the drum of the school and at the foot of the bamboo bridge; the carved stones stand beside the bodhi tree of the pagoda, in the hut of the egrets' garden and at the foot of the lighthouse; the box lies behind the banyan in the fields, and the key in Mực's hiding place. On the last night four lamp posts stand along the dike road between the gate and the landing (x −14 to −64), where everybody gathers round the box (−76.4, 2.9) under two lines of lanterns, and lanterns drift on the river in front of it (`neighborhoodStory.ts`). Where the hidden missions are done is in `neighborhoodSecrets.ts`.

## To the horizon
The land goes on for 100 m beyond wherever a player can stand (`LAND` in `layout.ts`): paddies in three directions, the river in the west. The haze ends before that at every quality (D-124, D-125). Only the plots within 16 m of the hamlet, the market and the meadow have rows of rice; the others are flat colour. Six other hamlets stand out there.

## Rules for adding a part
- Either fence it and open it only onto the dike road, as the hamlet, the market and the school are: then the road stays its safe place. Or put it on the way round, open, and give it a dog that keeps to its own ground (`countryDogs.ts`).
- Ways, hills and hollows are data (`Way`, `Rise`, `Hollow`): never put a mesh where the ground should be, because feet and wheels ask `heightAt`. Whatever is built stands on level ground (`onLand.ts`).
- Whoever trades stands where no dog is at home, and is given a spot in front of them that can be stood on (`workPlaces.ts`, D-189).
- Where a way crosses a canal, put a culvert (`MOUTHS` in `waterworks.ts`) or a bridge there, and keep its wall lower than the way: `tests/unit/canals.test.ts` looks for both.
- Leave every way 3 m wide and free of props: `tests/unit/countryside.test.ts` rides them.
- A house that people live in gets a line in `HOUSE_DOORS` (`homeRoads.ts`), with as many beds as sleep there, and a door that opens.
- Give it a district of its own in `createNeighborhood.ts`, so that it is not drawn from far away.
- Open ground gets its waypoints from the grid in `neighborhoodDogs.ts`; add the part's bounds there and hand-place only what the grid cannot find.
- Add its places to `tests/unit/neighborhood.test.ts`. The tests walk the whole world from the spawn and fail on a gap in a fence, a pocket with no way out, or a spot where a dog loses its way.
