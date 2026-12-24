# 11 — WORLD MAP

What the world is made of and how it is meant to be moved through. One section per part, in the form of a level document: layout, critical path, optional paths, encounters, pacing, narrative beats. The numbers are in `src/game/world/neighborhood/layout.ts`; this page says why they are what they are.

## The whole
```
   x = -80          -42      -22   22        42                  88  90
       ~  +----------+        +-----+         +---+----------+---+
       r  | football |        |     |         | g | communal | g |
       i  |  field   | paddy  | the | paddy   | a |  house   | a |
       v  |  & loop  |        | ham |         | r +---gate---+ r |
       e  |  path    |        | let |         | market square    |
       r  +--hedge---+        +gate-+         +---+--arch----+---+
   jetty ==================== dike road ========================== | barrier
       ~~~~~~~~~~~~~~~~~~~~~~~~~ ditch ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
```
- 170 m from the river to the poles east of the market; the hamlet alone is 44 m wide. About 7,000 m² can be walked, against 2,900 m² before.
- **The dike road is the spine and the safe place.** Every part opens onto it, no dog follows onto it, and a chase anywhere is won by reaching it. It is also where the bicycle is fast: 20 s from end to end at a sprint, 30 s on foot.
- A signpost at the village gate names the two ways: SÔNG to the west, CHỢ to the east.
- Between the parts lie paddies behind a fence. They are scenery; the 20 m of open road between two parts is the breather between two places with dogs in them.
- Three dog territories that do not touch. A dog never leaves its part.

## The hamlet (Xóm Quẹo)
See the map in `layout.ts`. Vàng guards the yard at the crossroads, Mực leads its round through the back lanes.

- **The shortcuts (Chapter 2, D-118):** two arrows of chalk mark them: the passage west of the village yard that leads to the back lane, and the gap beside the big house by the pond. The post for "Chạy đường tắt" stands where the main lane meets the village yard; its ten flags go out through the one and home through the other. Mực's den, a heap of sandals and odds and ends, is at the foot of the haystack in the north-west, and paw prints lead there from the yard. All of it passes Mực's bed within a step or two, so Mực lets the player pass until it is all done (D-119).
- **The ending:** the list is pinned up at the corner of bác Tư's counter, in the light of the evening (D-123).

- **People (the story, D-092):** Tí and Na stand in the cross lane at the shop's corner, 9 m from where Vàng lives; bác Tư stands behind the shop's counter and is spoken to from the main lane. The page of Chapter 1 comes down in the main lane before the gate of Vàng's yard. All of it is data in `neighborhoodStory.ts`.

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
- **Layout:** a hedge on the road with two ways in, a path north to a loop of trodden earth, inside the loop a football field with two bamboo goals and a ball. In the north-west corner the fisherman's hut, his drying rack, a boat ashore and his jetty. At the end of the road the landing, with the ferry moored. The river closes the west side.
- **Critical path:** road → path → loop → hut. The football field and the landing are discovered on the way.
- **Optional paths:** across the field instead of round it; out on either jetty; the corners behind the haystacks.
- **Encounter:** Bông, who runs when approached and leads once round the loop: nine markers, about 95 m, 40 s. On the bicycle the loop can be ridden.
- **Pacing:** the widest open ground of the world, after the narrow lanes of the hamlet: room to ride in circles, with one gentle game in it and nothing that chases.
- **People:** ông Lái on his landing at the end of the road; an errand beside the story brings him a snack from bà Sáu, from one end of the world to the other.
- **Narrative beats:** Bông's round is the race of Chapter 3.
- **Keepsakes:** a shuttlecock by the way in, a paper boat on the fisherman's jetty, a festival ball in the north-east corner.

## To the horizon
The land goes on for 100 m beyond wherever a player can stand (`LAND` in `layout.ts`): paddies in three directions, the river in the west. The haze ends before that at every quality (D-124, D-125). Only the plots within 16 m of the hamlet, the market and the meadow have rows of rice; the others are flat colour. Six other hamlets stand out there.

## Rules for adding a part
- Fence it towards the paddies and open it only onto the dike road. Then the road stays the safe place of everything, and no dog needs a rule of its own.
- Give it a district of its own in `createNeighborhood.ts`, so that it is not drawn from far away.
- Open ground gets its waypoints from the grid in `neighborhoodDogs.ts`; add the part's bounds there and hand-place only what the grid cannot find.
- Add its places to `tests/unit/neighborhood.test.ts`. The tests walk the whole world from the spawn and fail on a gap in a fence, a pocket with no way out, or a spot where a dog loses its way.
