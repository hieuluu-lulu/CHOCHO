# CHỌC CHÓ: THE GREAT CHASE
**Game Design & Engineering Handoff — v1.0**

A humorous, low-poly, third-person 3D browser sandbox set in a fictional Vietnamese countryside village. The player explores, interacts with dogs, gets chased, chases after dogs in playful challenges, and completes neighborhood activities.

## Product decisions
- Visual style: 3D low-poly, colorful, readable silhouettes.
- World: Open neighborhood map, expandable by zones.
- Platforms: Desktop browsers (since 2026-12-23, D-132; the touch controls made before that are still there).
- Tone: Comedy, nostalgia, playful chaos; never animal cruelty.
- Initial release: Single-player, client-side simulation, local save. Since 2026-12-24 up to four can play together as a trial, by room code (D-165).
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
`npm run assets:generate` regenerates the procedural textures in `public/assets/textures/`. After a build, `npm run measure` measures frame times in every level of quality, the size of the first download and the memory over many visits; close everything else first.

Browser smoke tests build and serve the production bundle themselves:
```bash
npx playwright install chromium webkit   # once per Playwright version
npm run test:e2e
```
`npm run test:browsers` runs the same tests in the desktop browsers that the suite leaves out: Chrome and Edge as installed, Firefox (`npx playwright install firefox`) and WebKit.

On macOS the suite keeps the display awake while it runs: Playwright's WebKit takes no mouse clicks while the display sleeps.

## Controls
| Action | Keyboard and mouse | Touch |
|---|---|---|
| Move | WASD or arrow keys | Left joystick |
| Look | Click to capture the mouse, or drag | Drag anywhere else |
| Sprint | Shift (hold) | Chạy (toggle) |
| Jump | Space; on the bicycle it gets off | Nhảy; on the bicycle it says Xuống xe |
| Interact | E: talks to somebody in reach, teases a dog, reads the notice board, sets off a run at its post, gets on the bicycle or behind a friend, rings its bell, calls for a boat and gets into it, buys, sells and hands over, otherwise waves | The button says which: Nói, Chọc, Đọc, Đóng, Xuất phát, Lên xe, Chuông, Gọi or Chào |
| In a talk | E for the next line, Q to skip to the end | Tiếp or Xong, and Bỏ qua, in the box |
| Throw a sandal | F; at a stall it asks for the next basket | Ném, with the number left |
| With friends: write | Enter to write and to send, Esc to put the line away | none |
| Gestures | 1 to 6; and G for twenty-three more, by the number of the sheet and then its own, or by a click | The button with the figure opens the same sheets |
| Take a photo | P to set up the camera, E for the timer, Q and R to zoom, F to put it away | The button with the camera, and four more while it stands |
| Back to safe spawn | R, or the pause menu | Pause menu |
| Pause | Esc, or the pause button | Pause button |

## How to play
The game opens on its title, over the village: "Chơi ngay" starts, and once there is something saved "Tiếp tục" goes on with it and "Chơi mới" starts over after asking. "Cài đặt", there and in the pause menu, has the volumes, the camera's sensitivity and direction, the key hints, the picture's quality (which also decides how far the village is drawn), the language (Vietnamese or English) and the way to erase the progress; settings are kept in this browser, apart from the progress.

The game has sound from the first press on: steps that differ on brick, earth and grass, the bicycle's click and bell, the dogs growling, barking, panting and sniffing from where they are, wind and birds over the village and a small tune, all of which go quieter while a dog is after you. The three volumes are in the settings. Whoever has asked their device for less motion gets no camera jolt and no widening view.

The compass in the top left corner turns with the camera. Its golden pointer shows the way to where the current mission leads, with the distance below; it does not point at keepsakes, which are for finding. The small house on its rim is the way home.

It is the first day of the summer holidays. Tí and Na wait at the crossroads by the village shop with a list, "Xóm Mình Có Gì Vui?", to be done before the loudspeaker calls everybody home for dinner. Walk up to them and press interact. A gust of wind takes a page of the list and drops it before the gate of Vàng's yard: fetch it, and if Vàng barks, run for the village gate. Bring the page back, and say hello to bác Tư behind his counter. That is the prologue and Chapter 1. Four more chapters lead through the shortcuts of the hamlet, round the football field behind Bông, to the communal house across the road with a parcel, and, as the evening comes, after the last page of the list; then it is pinned up at the shop, and there is a postcard to keep in the journal. The village stays open after that.

Part Two begins on the next morning, so go home and sleep: behind the list there was an old photograph with its corners torn off. Four children, two of whom have not spoken to each other for forty years, and a box that nobody has found since. The way leads over the whole country, to the pagoda, the egrets and the lighthouse, and ends with a night by the river.

You are asked for a name the first time, and the village calls you by it; it can be changed in the settings. You live in the first house on the left behind the gate, with your mother and your father: a living room, a kitchen, your own room and theirs. A day takes 18 minutes, and it says under your purse what time it is. Press interact at your bed to sleep until the morning; the wardrobe has the outfits you have earned, and the shelf what you have found. In the evening everybody walks home, a few at a time, and at night the whole village sleeps: stalls are shut and the landings closed until dawn, and only ông Lái still fetches whoever is stuck across the river. Before first light the cocks begin to answer each other. The houses of Tí, Na, bác Tư, cô Hạnh, chú Bảy and bà Sáu are open at any hour, so go in and wake them if you must; ông Lái is called at the door of his hut. Whoever has something new to say will say it at any hour.

A speech bubble hangs over whoever has something new to say. Every talk can be skipped, and nothing in the story asks you to tease a dog.

Three runs against the clock start at posts with pennants: through the shortcuts on foot, from the main lane by the village yard; along the dike road from the market to the river, on a bicycle that stands ready there, ringing its bell at every mark; and once round the whole village, also on a bicycle, from the post west of the village gate. All pay more the more time is left, and running out of time costs nothing. Bà Sáu at the market has a snack to be taken to the ferryman by the river.

Teasing dogs is a game of its own, and the notice board beside the village gate says how. Walk up to a dog and press interact to tease it. Vàng growls and then chases: get out through the gate, onto something high, or out of its sight before it reaches you, for 100 points and 5 more for every second of the chase. Mực runs away instead: follow it past all eight golden paw prints in 40 seconds for 150 points and 5 more for every second left. If it does reach you, it gets you by the seat of your shorts and does not let go until a scrap comes off, which it carries home with pride; nobody is hurt, but the shorts are patched until you change them. Playing with the same dog again adds points only when you beat your record.

A child's bicycle stands in front of the gate. It is faster than running and cannot jump a fence; its bell makes people step aside, and sets off a dog from further away, and dogs run faster after a bicycle. Space gets you off. The bicycles that stand about the village can be borrowed: press interact beside one, somebody says yes, and you bring it back when you are done. Downhill it rolls by itself, uphill it is hard work, and in a paddy it gets stuck.

The village is wide enough to cycle for a while. North of the hamlet a way leads round the fields: over the river's dyke, past the brick kiln, across a bamboo bridge, by the buffaloes' pasture and through xóm Đồng. The village hall stands between the hamlet and the market; the market has a second quarter across the road, and beyond it come a school, a pagoda, a lotus lake and a tea hill to fly down from. In the far north the dyke leads to a wood of bamboo with a pond where egrets roost; in the east the road ends, past salt pans and watermelons, at the sea. Three dogs along the way lie in wait for bicycles and give up behind whoever pedals hard. At the end of the dike road in the west ông Lái's ferry goes back and forth over the river to the cồn, a busy little town with a street of shops, and takes you and your bicycle along; the first time, keep bailing. The market boats take you too, from any of the five landings: if one lies there, press interact to get in, and again and again to row along. If none does, press interact to call, and the nearest one comes.

There is more to do than teasing dogs, all of it with interact: sit down and fish at the pond, the lotus lake or the river (pull when the float goes under), play football two against two by the river, fly a kite (run to lift it, then tug; F winds it in), beat the school's drum (in the middle of a lesson, if you want to see a whole class run out by mistake), plant a corner of a paddy, sit on a buffalo's back, be a guest at a family's feast across the river (buy a basket for the altar at a stall called BÁNH TRÁI on the way; the compass leads you there), burn incense, bow and leave an offering at the pagoda, where a monk chants, and bathe in the sea: walk in and swim, borrow a swim ring on the beach and hang in it, or jump off the jetty. Hens, ducks and egrets make way for you, and cats come to have a look at whoever stands still.

The home behind the gate has a board with your name on it, and the small house on the compass always points there. It is yours to furnish: at five spots (wall, low cupboard, bed, floor and ceiling) press E for the next thing and F to buy it. In the front yard are six vegetable beds: E shows the next seed and F sows it, water each bed once a day, and what is ripe goes into the basket and is sold to the greens sellers at the market. Before the house lies a litter of four puppies, and one of them is yours if you like: it comes along wherever you go, eats once a day, grows up and learns tricks. It has a name from the start, and any other one that you give it, beside it or in the journal. And under the banyan of the communal house, across the dike road and a little to the right of the village gate, Bin sits by a chalk board and waits for somebody to play ô ăn quan with: A and D choose a square, E sows to the left, F to the right.

The kitchen has a back door to a yard of your own for animals. O Lành sells chicks, ducklings and piglets in the corner of the market nearest your home: E to look, F for another kind, E to buy, and you carry them home in a bamboo cage. Open it in the yard, strew grain for the hens and by the pond for the ducks, fetch bran from the jar for the pigs and pour it into their trough. Whoever was fed is a day older in the morning; whoever was forgotten is only hungry. Take the eggs from the nests to the greens sellers, or leave them under a hen until they are chicks. A pig likes to be washed and scratched, and one day it gets out: run after it and throw yourself at it, or show it the full bucket. In the evening they go to bed by themselves, or sooner if you drive them with the pole from the wall. Grown fowls in the cage, and a grown pig on its rope, go back to o Lành, who pays for them and gives them to somebody who goes on raising them.

Three more fields are yours, each with a board that has your name on it: a bed in the garden by the dike road, a corner of a paddy and a row of tea at the foot of the tea hill. Press interact at a patch to dig, plant, look after it once a day and bring it in; it is sold where the vegetables are. Everybody else's fields are to be walked around: whoever tramples them, or chases hens, crashes about and keeps teasing, is told off, and the third time your mother hears of it. Stand near whoever is cross and press interact to say sorry.

Whoever runs or rides over the edge of a ditch falls in, and stays wet and muddy for a while; at a walk one keeps one's feet, and there are slabs to cross on.

Playing makes hungry. When the bowl under the time is empty you cannot run any more, and the compass leads home: sit down at the table in the kitchen, and mother eats with you. A bowl of tàu hũ helps for a while.

Wave a red cloth at a grown buffalo or cow, from a few steps off, and it comes: run out of its pasture, climb onto something or jump into the water. At the pagoda a second broom leans on the banyan for whoever helps to sweep the leaves onto the heap. Cats like to be stroked and hens to be fed. And now and then something happens by itself: a hat flies off, oranges roll away, a seller of tàu hũ comes by, or a thunderstorm comes up: then everybody runs for the nearest roof, and so may you.

A basket for the feast costs 30,000 to 60,000 đ, and money is earned: sell the fish you have caught to a fish seller at the landing, in the market or on the cồn; plant the plot behind the hamlet and fetch your wages from the farmer; pick tea into a basket from the stall CÂN CHÈ; or take a parcel from GỬI HÀNG by the village gate to whoever waits for it, with something on top if you are quick and no dog gets at the box. What you have shows under the score.

You have two sandals to throw. A sandal lands beside a dog, never on it: Vàng takes it as a tease, Mực runs off with it and gives it back to whoever wins its round, and a Vàng that is chasing you turns off to sniff at one, which gets you away. Walk over a sandal to put it back on; one that is left lying comes back by itself.

Sixteen childhood keepsakes lie in the yards and lanes, at the market and by the river, and twenty-eight places in the whole country are waiting to be discovered. The line at the top of the screen names the current mission. The journal (pause menu, Sổ tay; "Bộ sưu tập" on the title) shows the story's chapters, missions, keepsakes with a hint for each one missing, records and outfits; missions unlock eight outfits.

Twenty hidden missions are not named anywhere. The journal has a riddle for each; do what it speaks of, in the right place, and it shows itself. Thirteen can be done alone, and seven take a friend.

Progress is saved in this browser only, as ids and numbers. "Xóa tiến trình" in the settings erases it.

## Playing together
Any number of friends can walk about in the same village. Press "Chơi cùng bạn" on the title, give yourself a name and open a new room; friends open the link that you copy, or type the code. To try it alone, open the link in a second window and put the two side by side: a window that is covered completely pauses, as the browser wants it.

You see each other walk, wave, ride and row, in shirts with numbers of your own, and the compass points to everybody. Stand beside a friend on a bicycle and press interact to get on behind them; jump gets you off. You tease the same dogs, and one that catches the bicycle holds on to whoever sits behind. You cross the river in the same boats.

Press Enter to write a line to the others, and 1 to 6 to wave, clap, cheer, greet, laugh or dance. Everybody has a house of their own: whoever opened the room the one by the gate, the next seven one each in Ngõ Mới, the lane along the east side of the hamlet, with their name on it and their own mother and father. Go and visit: you are a guest there, and dinner waits at yours. Everybody's puppy comes along, and two can sit down at the board of ô ăn quan. Behind the house you see your friend's hens, ducks and pigs, and can feed, wash and scratch them, or help to catch the pig.

You live through the same day, and it is morning as soon as everybody has gone to bed. In the story you look for things together: whoever finds a page, a corner of the photograph or a carving has found it for everybody who is looking for it too. Seven of the hidden missions can only be done by two.

The rest of the missions, records and keepsakes stay your own, and so do the crowd and the leaves: each window has its own. A friend's fishing rod, bowl and kite are not shown yet.

There is no server: your windows talk to each other directly, over the internet too ([PeerJS](https://peerjs.com)). The room lives in the window of whoever opened it, and when they leave one of the others goes on with it. Some networks, in offices for example, let no window through to another; the game says so then. `docs/07_DEPLOYMENT.md` has the details. On two computers in one house that both run `npm run dev`, or on the published page, the code is all that is needed.

### Xóm chung, the village for everybody
Press "Xóm chung" on the title and you are in a village with whoever else is playing, without a code. It has room for 64, and the next one opens by itself. Press Enter there and a number to say one of twelve ready-made lines, with a gesture to it; there is no free writing among strangers. Your house, your story and your things stay your own. The pause menu has a code with which friends come into the very same village. As long as nobody else is playing it is empty.

### Trốn tìm at the market
Talk to the children just inside the arch of the market, alone or with others, in a room or in xóm chung. Whoever hides dresses up as one of the people of the market and stands still among them; whoever seeks counts with their eyes shut, and then has two minutes to point at the right ones. A wrong guess costs six seconds.

### Hái trộm rau in the garden
Three children wait at the corner of the garden by the dike road, west of the village gate. While bà Tám nods off, sneak in, pick what is ripe (three things fill your arms) and run out to the basket with it. Walk and she hardly hears you; run and she wakes up. Whoever is caught says sorry and goes back to the basket. With others, one of you watches the garden instead of her.

### Kéo co at the communal house
Take up the rope in the yard across from the gate and press interact right on "ta" of "hò dô ta". The better you all keep the beat, the harder your side pulls.

### Đá banh with friends
In a room, press interact on the field by the river and the others can join: two teams of up to four in red and blue vests, three goals or three minutes. Run into the ball to have it, interact shoots, F passes to a friend or calls for the ball.

### Lấy lại dép at ông Cửu's
Right behind the hamlet, through the back gate, ông Cửu's three dogs are lying on the sandals of half the village. Press interact beside the children by the path, alone or with friends. What you do goes by where you stand:
- **At the gate:** interact waves dried fish. Keep the bar in the green and the dogs come and beg; wave too often and one of them loses its temper.
- **On the bricks:** you see all three. When one pricks up its ears, whistle, and they look at you instead.
- **Anywhere else:** creep through the hole behind the house, take two pairs from the heap and carry them to the basket. On tiptoe they hardly hear you; run and all of them do. If a "!" shows, stand still.

Whoever is slow when they come gets their shorts torn, and the sandals go back onto the heap. Alone you have two children along who take the other two posts.

### Đua ghe on the river
At the bamboo pier west of the football field lie two dragon boats. Press interact there, alone or with friends, and then on every beat of the drum: out to the post, round it, and home, faster and faster. No race begins in a storm or in the dark.

### Đua xe đạp round the village
At the arch west of the village gate up to eight race on one of three courses: round the fields (600 m), round the whole village (almost a kilometer) or, for a short one, round the communal house (325 m in two rounds). Sprinting costs breath, riding close behind somebody saves it, and the bell moves whoever is ahead aside. There is a podium, and nước mía for everybody.

### Đêm hội, every second evening
"Tối nay có hội" beside the day says so. Go to bãi hội beside the communal house when the lamps are lit.
- **Bài chòi:** press interact at the foot of an empty hut and climb up. You have three cards. Anh Hiệu draws one and sings a verse about it, and then says its name. If it is yours, strike the mõ. Strike before he says the name and you get more for it; strike for somebody else's and you are laughed at and sit out the next two. Three flags win. Friends in your room sit in the other huts, and people of the village in the rest.
- **Lồng đèn:** sit down on the mat by the gate and make a star, a carp, a rabbit or a puppy; F changes the kind.
- **Rước đèn:** with your lantern, walk along behind the drum when it leaves the ground, round the banyan and back.

### A photo together
Press P and a camera on a tripod stands before you. Everybody who is before the lens when the timer runs out gets the postcard, which can be saved. No picture leaves your windows.

### Tết
From 23 tháng Chạp to mùng 7 the village celebrates; "Tết xóm Quẹo" in the settings has it all year, or never. Wish old people a good year and they give you a red envelope, once a day each. Sit down on the mat in the yard of the communal house to wrap a bánh chưng. The lion dances along the dike road all day and takes an envelope from you, too. As soon as it is dark there are fireworks over the fields in the south.

The dike road runs on past the hamlet: west to a meadow with a football field and the river, where Bông leads a round of the field, and east to the market, where little Ú has the biggest bark of all. Right across from the gate lies the yard of the communal house, and three hamlets where the people of the market live stand along the south side. A signpost at the gate points both ways. The road itself is safe everywhere.

The game opens in the hamlet, on the dike road in front of the village gate. `?scene=practice` opens the small walled yard that the tests of the dogs' behaviour and of walking into walls use.

Add `?chance=shower` to the URL and a thunderstorm comes up a few seconds after you begin, instead of some time or other; `hat`, `oranges`, `tofu` and `ditch` bring the other things that happen by chance. A storm comes only by day. `?chance=fair` takes you to the evening of a fair, just before the lamps are lit: today's, or tomorrow's if it is too late for that. Among friends it does nothing: their day is not turned forward.

Add `?debug` to the URL for live values such as FPS, position, draw calls and the state of each dog. It also draws what the dogs know into the world: their waypoints, the radii at which they notice and react, and the route they are on.

## The studio
`/studio/` is a second page, for whoever judges how the game looks and moves. No page links to it, and it asks for a name and a password; `npm run studio:password` sets others. It has five rooms, all in Vietnamese:
- **Tài sản:** every model of the game by itself, to be turned round, seen by day and by night, and beside the child of the game for its size.
- **Chuyển động:** every motion of people, dogs and animals, to be slowed down, stopped and wound back, and made by whoever one likes.
- **Luồng:** the missions, the jobs and where every thing comes from and goes to, as diagrams.
- **Bản đồ:** the country from above, with all of that marked on it.
- **Góp ý:** what has been said so far, as text to be sent on.

Everything in the first four can be marked as good or as to be mended, with a note, and models and motions also with pins on the very spot. With `npm run dev` it is written into `docs/review/reviews.json` as well, which is not committed.

The login only keeps visitors out: the game has no server, so whoever reads the source gets past it. Put nothing secret in there.

## Documentation
- `docs/01_GDD.md` — game vision, loops, mechanics, world, progression.
- `docs/02_TDD.md` — architecture, systems, data contracts, performance.
- `docs/03_ART_BIBLE.md` — art direction and asset rules.
- `docs/04_UI_UX.md` — screen and input specifications.
- `docs/05_AUDIO_DESIGN.md` — audio direction and event map. Sounds are synthesised in `src/game/audio/soundCues.ts`; the voices of the dogs, of the player and of the monk are CC0 recordings in `public/assets/audio/`, credited in `public/assets/ASSET_CREDITS.md`.
- `docs/06_QA_ACCEPTANCE.md` — test strategy and acceptance criteria.
- `docs/07_DEPLOYMENT.md` — web deployment and release checklist.
- `docs/08_ROADMAP.md` — 10 implementation phases and gates.
- `docs/09_CLAUDE_EXECUTION.md` — operating instructions and prompts.
- `docs/10_CONVENTIONS.md` — folder, ownership and asset conventions.
- `docs/11_WORLD_MAP.md` — the parts of the world as level documents.
- `docs/12_STORY_DESIGN.md` — story premise, cast, chapters, side stories and narrative integration.
- `CLAUDE.md` — root instructions for Claude Code.
- `.claude/rules/` — mandatory engineering and design rules.
- `.claude/phases/` — phase-by-phase execution prompts.

## Scope guardrails
Do not attempt a huge seamless city in the first milestone. Build one compact, interconnected neighborhood with convincing traversal, a polished player controller, and two complete dog behavior loops. Expand only after the vertical slice passes acceptance.
