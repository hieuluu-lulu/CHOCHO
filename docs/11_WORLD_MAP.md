# 11 — WORLD MAP

What the world is made of and how it is meant to be moved through. One section per part, in the form of a level document: layout, critical path, optional paths, encounters, pacing, narrative beats. The numbers are in `layout.ts` of `src/game/world/neighborhood/` and `src/game/world/countryside/`, where `eastLayout.ts`, `civicLayout.ts` and `isletLayout.ts` have the parts they are named after; this page says why they are what they are.

## The whole
```
 x = -200     -140    -80           0          56   113              250
      .-~~-.    ~  r ~ +-kiln---way round---bridge-+ |c  tea hill    |c
     ( cồn  )   ~  i ~ |            |              | |a    (11 m)    |a
     ( kites)   ~  v ~ | dyke     banyan    pasture| |n              |n
     ( hut  )   ~  e ~ |            |      xóm Đồng| |a pagoda  lotus|a
     (orchard)==ferry==+ meadow  HAMLET hall market+ |l school  lake |l
      '-~~-'    ~  r ~ ================= dike road =====================
                       ~~~~~~~~~~~~~~~~~~~ ditch ~~~~~~~~~~~~~~~~~~~~~~~
```
- 330 m of dike road from the river to the last canal, 180 m of land to the north of it, and the cồn on the other side of the river.
- **The dike road is still the spine and the safe place.** The hamlet, the hall's yard, the market, the school and the meadow open onto it; no dog of theirs follows onto it, and a chase anywhere in them is won by reaching it.
- **The way round** leaves the road at x = −33 and comes back at x = 101: about 640 m with the road, 75 s on the bicycle flat out, two minutes at an easy pace. A bicycle needs a loop; a road with two ends is ridden once (D-134).
- A footpath goes from the gap in the hamlet's back fence to the way round, past the banyan. It is the short cut and the second loop.
- Paddies fill everything between. They can be waded into and are a bad way to get anywhere; the bunds between them are dry (D-133).
- Water is the edge: the river, the canals north and east, the ditch along the south. Poles close the dyke where it goes on.
- Signposts stand where ways part. Each part is a district of its own, not drawn from far away (D-081).

## The hamlet (Xóm Quẹo)
See the map in `layout.ts`. Vàng guards the yard at the crossroads, Mực leads its round through the back lanes.

- **The shortcuts (Chapter 2, D-118):** two arrows of chalk mark them: the passage west of the village yard that leads to the back lane, and the gap beside the big house by the pond. The post for "Chạy đường tắt" stands where the main lane meets the village yard; its ten flags go out through the one and home through the other. Mực's den, a heap of sandals and odds and ends, is at the foot of the haystack in the north-west, and paw prints lead there from the yard. All of it passes Mực's bed within a step or two, so Mực lets the player pass until it is all done (D-119).
- **The ending:** the list is pinned up at the corner of bác Tư's counter, in the light of the evening (D-123).

- **People (the story, D-092):** Tí and Na stand in the cross lane at the shop's corner, 9 m from where Vàng lives; bác Tư stands behind the shop's counter and is spoken to from the main lane. The page of Chapter 1 comes down in the main lane before the gate of Vàng's yard. All of it is data in `neighborhoodStory.ts`.
- **Pastime:** fishing from the washing jetty of the pond.

## The market and the communal house (east)
- **Estimated play time:** 3–5 minutes on a first visit.
- **Layout:** an arch on the road, a paved aisle straight north to the gate of the communal house, a cross aisle with five stalls on each side, a tea stall and Chú Bảy's bicycle repair stall in the south-east corner, a big tree in the south-west. Behind the square the walled yard of the communal house: gate, incense burner, hall on a platform, festival flag, banyan, stele. Gardens to either side of the yard and a strip behind it make a way round.
- **Critical path:** arch → aisle → gate → yard → steps of the hall. Three places are discovered on it or beside it (market, communal house, bicycle repair).
- **Optional paths:** behind the stalls; round the yard through the gardens (a loop of about 110 m that a dog has to take the long way); over the low front wall instead of through the arch.
- **Encounter:** Ú, small and loud, dozes behind the stalls by the gate of the yard. It warns for 1.6 s, the longest of any dog, and chases slowly but for 11 s. The escape is the 17 m down the aisle to the road, or a hop onto a stall table.
- **Pacing:** calm (road) → busy and colourful (stalls) → the warning → a short straight run → calm again on the road, or quiet in the yard, where Ú does not come unless it is led there.
- **People:** bà Sáu behind her stall by the arch, chú Bảy beside his bicycles, cô Hạnh in the yard before the hall.
- **Narrative beats:** Chapter 4 brings a parcel from bác Tư's shop to cô Hạnh; three hats lie on the steps of the hall, by the urn and under the banyan, and the ball has rolled among the stalls, well away from Ú. Chapter 5 asks chú Bảy and cô Hạnh for clues.
- **The bell ride:** its post and the bicycle for it stand on the road in front of the arch. It goes the whole length of the dike road to the river, ten bells in 45 s.
- **Keepsakes:** a paper mask west of the yard, a tin boat by the wall behind the stalls, a bamboo flute at the haystack in the east garden.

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
- **Pastimes:** fishing at the end of the fisherman's jetty, and the ferry at the landing.

## The way round the fields (north)
- **Estimated play time:** 2 minutes for the ride, 10 with everything on the way.
- **Layout, clockwise from the west:** a ramp up onto the river's dyke, 3 m above the fields, with the river on one side and the whole village on the other; down to the **brick kiln** with its stacks and sheds; along the northern canal; the **bamboo bridge** over the cross canal; the **pasture** in the bend; **xóm Đồng**, three farms to either side of the way; home between the market and the canal.
- **Why this order:** height first, for the view; then narrow and winding; then the bridge, which is the one spot where the bicycle has to be aimed; then open grass; then houses and people's things again.
- **Encounters:** Lu at the kiln and Đốm in xóm Đồng lie in wait for bicycles (D-139). Each is a straight stretch of way where riding on is enough to get away. Between them lie 200 m without a dog.
- **The run:** "village-loop" starts at the post west of the village gate and lends a bicycle (D-140).
- **Animals:** four buffaloes with egrets on their backs in the pasture, ducks that file across the way of xóm Đồng, hens in the yards.
- **Pastimes:** sitting on a buffalo and flying a kite in the pasture; a corner of a paddy beside the footpath, just behind the hamlet, that is still to be planted.

## The village hall and the school
- **The hall** stands between the hamlet and the market, where everybody passes: a yard laid with brick, a flag, a net to play over. No dog lives there.
- **The school** is the first thing beyond the eastern canal: a long row of classrooms with a veranda, a short one, a flag, a flame tree in blossom, and the drum. Two hens got in again.
- **Pastime:** the drum. Nine steady beats, and it is break.

## The eastern land
- **Estimated play time:** 5 minutes.
- **Layout:** two ways in, the dike road and a bridge of planks from the way round. The **tea hill**, 11 m high, is climbed round its north side and ridden down its south side; the **lotus lake** has a way round it and a pavilion at the end of a walk of planks; the **pagoda** with its tower stands behind the school.
- **Critical path:** bridge → up the hill → the stand at the top → down → lake. It is the one place where the bicycle goes faster than anybody can pedal, and the bend at the bottom is wide on purpose.
- **Encounters:** none. The east is for looking.
- **Pastime:** fishing halfway along the walk to the pavilion.

## The cồn (across the river)
- **Estimated play time:** 5 minutes with the crossing, which takes a quarter of a minute each way.
- **Layout:** a landing, a way once round the open middle, a mango orchard in the south, bamboo and grass in the north, one hut.
- **Getting there:** only with ông Lái's ferry, with the bicycle. The first way over leaks (D-138). Whoever is put back at the spawn is back in the village, so nobody is ever stuck there.
- **Encounter:** Mít, the pup before the hut: all bark, and slower than a bicycle.
- **Pastimes:** the kite stand in the wind, and fishing from the landing.

## Faces and creatures
Nobody shares a face (D-135), and what lives in the village besides people and dogs goes about its day by itself (D-136): `neighborhoodAnimals.ts` says who and where.

## To the horizon
The land goes on for 100 m beyond wherever a player can stand (`LAND` in `layout.ts`): paddies in three directions, the river in the west. The haze ends before that at every quality (D-124, D-125). Only the plots within 16 m of the hamlet, the market and the meadow have rows of rice; the others are flat colour. Six other hamlets stand out there.

## Rules for adding a part
- Either fence it and open it only onto the dike road, as the hamlet, the market and the school are: then the road stays its safe place. Or put it on the way round, open, and give it a dog that keeps to its own ground (`countryDogs.ts`).
- Ways, hills and hollows are data (`Way`, `Rise`, `Hollow`): never put a mesh where the ground should be, because feet and wheels ask `heightAt`. Whatever is built stands on level ground (`onLand.ts`).
- Leave every way 3 m wide and free of props: `tests/unit/countryside.test.ts` rides them.
- Give it a district of its own in `createNeighborhood.ts`, so that it is not drawn from far away.
- Open ground gets its waypoints from the grid in `neighborhoodDogs.ts`; add the part's bounds there and hand-place only what the grid cannot find.
- Add its places to `tests/unit/neighborhood.test.ts`. The tests walk the whole world from the spawn and fail on a gap in a fence, a pocket with no way out, or a spot where a dog loses its way.
