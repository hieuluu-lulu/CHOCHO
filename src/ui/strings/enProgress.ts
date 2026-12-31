import { enStock } from './enStock';
import type { UiStrings } from './vi';

/** English copy about missions, finds and the journal. Names of people, dogs and the hamlet stay. */
export const enProgress: UiStrings['progress'] = {
  keepsakes: {
    'honeycomb-sandal': {
      name: 'Honeycomb sandal',
      hint: 'Vàng seems to have carried it home to its yard.',
    },
    'spinning-top': {
      name: 'Wooden spinning top',
      hint: 'A hidden corner of the village yard, near the crossroads on the west.',
    },
    marbles: { name: 'Marbles', hint: "In the shop's yard." },
    'clay-pig': {
      name: 'Clay piggy bank',
      hint: 'The yard of the first house on the left behind the village gate.',
    },
    pinwheel: {
      name: 'Pinwheel',
      hint: 'Tí’s garden, by the haystack.',
    },
    'star-lantern': {
      name: 'Star lantern',
      hint: 'The yard of the big tiled house that looks out on the lotus pond.',
    },
    kite: { name: 'Paper kite', hint: 'The east end of the back lane, where the wind blows.' },
    'dough-rooster': { name: 'Dough rooster', hint: 'Along the lane on the west.' },
    'paper-drum': { name: 'Rattle drum', hint: 'The back garden in the south-east corner.' },
    'bamboo-dragonfly': {
      name: 'Bamboo dragonfly',
      hint: 'By the lotus pond, under the areca palms.',
    },
    'paper-mask': {
      name: 'Paper festival mask',
      hint: 'The yard of the communal house, behind the stone stele.',
    },
    'tin-boat': { name: 'Tin steamboat', hint: 'At the market, behind the toy stall.' },
    'bamboo-flute': {
      name: 'Bamboo flute',
      hint: 'The eastern corner of the orchard behind the market.',
    },
    shuttlecock: {
      name: 'Foot shuttlecock',
      hint: 'By the football field, near the big tree on the dike road.',
    },
    'paper-boat': {
      name: 'Paper boat',
      hint: "The end of the fisherman's jetty, out over the river.",
    },
    'festival-ball': {
      name: 'Festival cloth ball',
      hint: 'The far corner of the meadow, near a haystack.',
    },
  },
  places: {
    'village-gate': 'Village gate',
    'tea-stall': 'Tea stall by the gate',
    shop: 'Village shop',
    banyan: 'Banyan tree and well',
    'lotus-pond': 'Lotus pond',
    'big-house': 'Big tiled house',
    'kitchen-garden': 'Kitchen garden',
    'areca-grove': 'Areca grove',
    market: 'Xóm Quẹo market',
    'communal-house': 'Communal house yard',
    'football-field': 'Football field by the river',
    'river-landing': 'Ferry landing',
    'bike-repair': "Uncle Bảy's bicycle repairs",
    'village-hall': 'Village hall',
    school: 'Village school',
    'brick-kiln': 'Old brick kiln',
    'lonely-banyan': 'Banyan in the fields',
    'bamboo-bridge': 'Bamboo bridge',
    pasture: 'Buffalo pasture',
    'dong-hamlet': 'Farms of xóm Đồng',
    'tea-hill': 'Tea hill',
    'lotus-lake': 'Lotus lake',
    pagoda: 'Lotus Pagoda',
    'river-islet': 'Market street of the islet',
    beach: 'The beach',
    'salt-fields': 'Salt fields',
    lighthouse: 'Lighthouse',
    'egret-garden': 'Egret garden',
    'fair-ground': 'Fair ground',
    'dog-yard': 'Ông Cửu’s house',
  },
  missions: {
    'first-steps': { title: 'Getting to know the hamlet', hint: 'Try each of the controls.' },
    'story-meet-friends': {
      title: 'School is out!',
      hint: 'Go into the hamlet and meet Tí and Na by the shop.',
    },
    'story-find-page': {
      title: 'The page that flew away',
      hint: "Pick up the page in front of Vàng's gate. If Vàng barks, run for the village gate.",
    },
    'story-return-page': {
      title: 'All the pages again',
      hint: 'Bring the page back to Tí and Na.',
    },
    'story-meet-bac-tu': {
      title: "Uncle Tư's shop",
      hint: 'Say hello to Uncle Tư at the shop counter.',
    },
    'story-plan': { title: "Na's plan", hint: 'Ask Na about the shortcuts of the hamlet.' },
    'story-shortcuts': {
      title: 'Two shortcuts',
      hint: 'Walk past both chalk arrows: behind the well yard, and beside the big tiled house.',
    },
    'story-den': {
      title: "Mực's treasure",
      hint: 'Follow the paw prints from the banyan into the kitchen garden.',
    },
    'story-keepsakes': { title: 'Three keepsakes', hint: 'Pick up any three shiny things.' },
    'story-run': {
      title: 'All in one go',
      hint: 'Start at the pennants by the crossroads and run the shortcuts before time is up.',
    },
    'story-dare': { title: "Tí's dare", hint: 'Go back to Tí at the crossroads.' },
    'story-follow-bong': {
      title: 'Who is chasing whom?',
      hint: 'Go to the river in the west and run a round of the football field after Bông.',
    },
    'story-race-told': { title: 'Tell Tí about it', hint: 'Back to the crossroads with the news.' },
    'story-parcel': { title: 'A favour for Uncle Tư', hint: 'Look in at the shop counter.' },
    'story-deliver': {
      title: 'Tea for Aunt Hạnh',
      hint: 'Out of the village gate, across the dike road, a little to the right.',
    },
    'story-hats': { title: 'Three flying hats', hint: 'Pick up the three hats in the yard.' },
    'story-ball': {
      title: 'The ball that rolled away',
      hint: 'Out of the gate of the yard, turn left, and look along the dike road.',
    },
    'story-yard-calm': { title: 'Peace and quiet again', hint: 'Hats and ball to Aunt Hạnh.' },
    'story-missing': { title: 'One page short!', hint: 'Na is looking for you at the crossroads.' },
    'story-clues': {
      title: 'Where has Tí been?',
      hint: 'Ask Aunt Hạnh, Uncle Bảy at the end of the market, and Uncle Tư at the shop.',
    },
    'story-last-page': {
      title: 'The very last page',
      hint: 'Have Tí look in that backpack again.',
    },
    'story-reunion': { title: 'All of it, at last', hint: 'Talk to Tí and Na.' },
    'story-ending': {
      title: 'Before the loudspeaker',
      hint: 'Take the list to the counter and ask Uncle Tư to pin it up.',
    },
    'story-photo': {
      title: 'What’s behind the list?',
      hint: 'By daylight meet Na at the crossroads, then look at the wall beside Uncle Tư’s counter.',
    },
    'story-photo-ask': {
      title: 'Four children in a photo',
      hint: 'Show the photo to Uncle Tư.',
    },
    'story-market-tales': {
      title: 'When they were small',
      hint: 'At the market, hear what Granny Sáu and Uncle Bảy have to tell.',
    },
    'story-corners': {
      title: 'Two corners of a photo',
      hint: 'Look at the foot of the school drum and of the bamboo bridge. With friends, split up.',
    },
    'story-two-sides': {
      title: 'Who lost the key?',
      hint: 'Hear old Lái at the landing first, then Uncle Tư.',
    },
    'story-mend-photo': {
      title: 'Mending the photo',
      hint: 'Bring the four corners to Na and Tí.',
    },
    'story-carvings': {
      title: 'A pagoda, an egret and a lighthouse',
      hint: 'Find a carved word at each of the three. With friends, everybody takes one.',
    },
    'story-box': {
      title: 'The forty-year box',
      hint: 'Look under the lonely banyan in the middle of the fields.',
    },
    'story-box-told': {
      title: 'A lock of brass',
      hint: 'Take the box to Uncle Bảy at the end of the market.',
    },
    'story-key': {
      title: 'Tooth marks on the lid',
      hint: 'Follow Mực’s paw prints into the kitchen garden, to where it hides things.',
    },
    'story-make-up': {
      title: 'One question would have done',
      hint: 'Show the key to Uncle Tư, then tell old Lái at the landing.',
    },
    'story-lanterns': {
      title: 'A lantern to borrow',
      hint: 'Ask Aunt Hạnh at the communal house for a lantern.',
    },
    'story-lamps': {
      title: 'Lamps along the dike',
      hint: 'Carry the light past four lamp posts, from the village gate to the landing.',
    },
    'story-festival': {
      title: 'A night by the river',
      hint: 'Everybody is waiting at the landing. Talk to Uncle Tư to open the box.',
    },
    'bike-and-sandals': {
      title: 'Bicycle and honeycomb sandals',
      hint: 'Try riding the bicycle and throwing a sandal.',
    },
    'over-the-river': {
      title: 'Over the river',
      hint: 'Go to the landing at the west end of the dike road and take the ferry to the islet.',
    },
    'village-day': {
      title: 'A day in the country',
      hint: 'Catch a fish, fly a kite, beat the school drum, plant rice and ride a buffalo.',
    },
    'village-jobs': {
      title: 'Money for a gift',
      hint: 'Deliver a parcel, sell the fish you catch and pick tea. Every job is paid.',
    },
    'beach-day': {
      title: 'A day at the sea',
      hint: 'Follow the dike road east to the sea: swim, float in a ring and jump off the jetty.',
    },
    'family-feast': {
      title: 'A feast on the islet',
      hint: "Buy a basket at the stall by the ferry, put it on the altar at Uncle Sáu's on the islet, and sit down to eat.",
    },
    football: {
      title: 'Football with Tèo and Bờm',
      hint: 'Go to the field by the river and score a goal against Bờm.',
    },
    'hide-and-seek': {
      title: 'Hide and seek at the market',
      hint: 'Play hide and seek with Bin, Thơm, Tủn and Còi at the market gate.',
    },
    'new-year': {
      title: 'Tết in Xóm Quẹo',
      hint: 'Wish the old people a good year, wrap a bánh chưng at the communal house, treat the lion.',
    },
    'garden-raid': {
      title: "Raiding Grandma Tám's garden",
      hint: 'Go to the edge of the vegetable garden by the dike road and sneak in with Sún, Mận and Cò.',
    },
    'tug-of-war': {
      title: 'Tug of war at the communal house',
      hint: 'In the yard of the communal house, get the kids together for a round of tug of war.',
    },
    'boat-race': {
      title: 'Boat race by the meadow',
      hint: 'On the river bank west of the hamlet, get into a boat at the bamboo raft and race round the post. Not in a storm.',
    },
    'group-photo': {
      title: 'A picture to remember',
      hint: 'Put up the camera near a villager, a friend or your puppy, and take a picture together.',
    },
    'bai-choi': {
      title: 'Bài chòi at the fair',
      hint: 'Every other evening there is a fair beside the communal house: climb into a hut, listen to the verses, and strike the block for your own cards.',
    },
    'lay-lai-dep': {
      title: 'Everybody’s sandals',
      hint: 'At ông Cửu’s house in the fields behind the hamlet: one lures, one watches, one sneaks in for the sandals.',
    },
    'nuoi-trong-san': enStock.mission,
    'lantern-parade': {
      title: 'The lantern walk',
      hint: 'At the fair, sit down on the mat, make a lantern, and carry it round the village with everybody.',
    },
    'bike-race': {
      title: 'A bike race round the village',
      hint: 'On the dike road near the village gate, sign up on the board by the line and ride a race to the end.',
    },
    'village-loop': {
      title: 'Riding round the village',
      hint: 'From the pennants west of the gate: over the dyke, by the kiln, the bridge and xóm Đồng.',
    },
    'look-around': { title: 'A walk around', hint: 'Visit places in the hamlet.' },
    keepsakes: {
      title: 'Childhood keepsakes',
      hint: 'Pick up the shiny things in yards and gardens.',
    },
    'bell-ride': {
      title: "Uncle Bảy's new bell",
      hint: 'From the pennants at the market arch: ride the dike road and ring at every mark.',
    },
    'snack-delivery': {
      title: 'A snack for the ferryman',
      hint: "Take Grandma Sáu's fried cakes from the market to Grandpa Lái at the landing.",
    },
    'escape-vang': { title: 'Nowhere to run', hint: 'Tease Vàng, then get away from it.' },
    'pagoda-visit': {
      title: 'A visit to the pagoda',
      hint: 'Beyond the canal in the east: light incense, bow to the Buddha, make an offering.',
    },
    'follow-muc': {
      title: 'On the trail of Mực',
      hint: 'Follow Mực past all the golden paw prints.',
    },
    'escape-u': {
      title: 'Uproar at the market',
      hint: 'Go to the market in the east, let Ú chase you and get away.',
    },
    'follow-bong': {
      title: 'Once round the football field',
      hint: 'Go to the river in the west and run a whole round after Bông.',
    },
    mischief: {
      title: 'Little rascal',
      hint: 'Ring the bicycle bell at a dog, then throw a sandal to lure Vàng while it chases you.',
    },
    'every-corner': { title: 'Every nook and cranny', hint: 'Discover every place there is.' },
    collector: { title: 'Young collector', hint: 'Find every keepsake.' },
    'best-friend': {
      title: "The hamlet's best friend",
      hint: 'Help everybody, find every keepsake and visit every place.',
    },
    'old-list': {
      title: 'An old list, its ink all run',
      hint: 'Find out five hidden missions. The riddles are in the journal.',
    },
    'old-list-long': {
      title: 'The games they used to play',
      hint: 'Find out twelve hidden missions, alone or with friends.',
    },
  },
  lessons: {
    walk: {
      desktop: 'Walk a few steps with W A S D.',
      touch: 'Push the stick on the left to walk a few steps.',
    },
    look: {
      desktop: 'Click, then move the mouse to look around.',
      touch: 'Drag on the screen to look around.',
    },
    sprint: {
      desktop: 'Hold Shift and run fast.',
      touch: 'Press the Run button and push the stick.',
    },
    jump: { desktop: 'Press Space to jump.', touch: 'Press the Jump button.' },
    greet: { desktop: 'Press E to wave hello.', touch: 'Press the Wave button to wave hello.' },
    ride: {
      desktop: 'Go up to the bicycle at the village gate, press E to get on and ride a little way.',
      touch: 'Go up to the bicycle at the village gate, press Get on and ride a little way.',
    },
    throw: {
      desktop: 'Press F to throw a sandal.',
      touch: 'Press the Throw button to throw a sandal.',
    },
    ring: {
      desktop: 'Ride up to a dog and press E to ring the bell.',
      touch: 'Ride up to a dog and press the Bell button.',
    },
    lure: {
      desktop: 'While Vàng chases you, press F to throw it a sandal to sniff.',
      touch: 'While Vàng chases you, press Throw to give it a sandal to sniff.',
    },
    'cross-river': {
      desktop: 'At the landing press E for the ferry. When it leaks, keep pressing E to bail.',
      touch: 'At the landing press Cross. When the boat leaks, keep pressing Bail.',
    },
    'catch-fish': {
      desktop: 'At the end of a jetty press E to cast. When the float goes under, press E to pull.',
      touch: 'At the end of a jetty press Cast. When the float goes under, press Pull.',
    },
    'fly-kite': {
      desktop:
        'Take a kite from its stand, run to lift it, then tug with E to keep it high. F reels it in.',
      touch:
        'Take a kite from its stand, run to lift it, then press Tug to keep it high. Reel in brings it back.',
    },
    'beat-drum': {
      desktop: 'Stand in front of the school drum and press E in a steady beat.',
      touch: 'Stand in front of the school drum and press Beat in a steady beat.',
    },
    'plant-rice': {
      desktop:
        'In the roped-off plot behind the hamlet, press E until it is full, then get your wages from the farmer.',
      touch:
        'In the roped-off plot behind the hamlet, press Plant until it is full, then get your wages from the farmer.',
    },
    'ride-buffalo': {
      desktop: 'Go up to a grown buffalo, press E to climb on and take it for a stroll.',
      touch: 'Go up to a grown buffalo, press Climb on and take it for a stroll.',
    },
    'play-football': {
      desktop:
        'On the field press E to play. Run into the ball to dribble, press E to shoot, F to pass.',
      touch: 'On the field press Play. Run into the ball to dribble, press Kick or Pass.',
    },
    'hide-and-seek': {
      desktop:
        'At the market gate press E to play hide and seek with the kids. Who only pretends to be shopping?',
      touch:
        'At the market gate press Hide and seek to play with the kids. Who only pretends to be shopping?',
    },
    'wish-new-year': {
      desktop: 'Go up to somebody old and press E to bow with folded arms. There may be lì xì!',
      touch:
        'Go up to somebody old and press Wish well to bow with folded arms. There may be lì xì!',
    },
    'wrap-cake': {
      desktop:
        'In the yard of the communal house press E to sit down on the mat, then press E for every step until the cake is done.',
      touch:
        'In the yard of the communal house press Wrap cakes to sit down on the mat, then press Go on until the cake is done.',
    },
    'treat-lion': {
      desktop:
        'Follow the drum on the big road. While the lion dances, go up to it and press E to hold out an envelope.',
      touch:
        'Follow the drum on the big road. While the lion dances, go up to it and press Treat lion.',
    },
    'raid-garden': {
      desktop:
        'At the edge of the vegetable garden press E to join the kids. Once Grandma Tám nods off, tiptoe in, press E to pick, and carry it out to the basket.',
      touch:
        'At the edge of the vegetable garden press Raid the garden. Once Grandma Tám nods off, tiptoe in, press Pick, and carry it out to the basket.',
    },
    'tug-of-war': {
      desktop: 'In the yard of the communal house press E to play, then press E right on the beat.',
      touch: 'In the yard of the communal house press Tug of war, then press Pull! on the beat.',
    },
    'boat-race': {
      desktop:
        'At the bamboo raft on the river bank press E for a boat race, then press E right on the drum to row.',
      touch: 'At the bamboo raft on the river bank press Boat race, then press Row! on the drum.',
    },
    'group-photo': {
      desktop: 'Near somebody, press P to put up the camera, get into the frame and press E.',
      touch: 'Near somebody, press Camera, get into the frame and press Timer.',
    },
    'play-choi': {
      desktop:
        'At the fair, press E at the foot of a hut to climb up. Strike with E when your card is called.',
      touch:
        'At the fair, press Bài chòi at the foot of a hut. Press Strike! when your card is called.',
    },
    'sandal-heist': {
      desktop:
        'Press E before ông Cửu’s gate to get a round going. E dangles the fish at the gate, whistles from the bricks, and takes sandals in the yard.',
      touch:
        'Press Get them back before ông Cửu’s gate. Then Dangle at the gate, Whistle from the bricks, or Take in the yard.',
    },
    'raise-animals': enStock.lesson,
    'carry-lantern': {
      desktop:
        'At the fair, sit down on the mat and make a lantern with E. Then walk along with the others.',
      touch: 'At the fair, sit down on the mat and press Lantern. Then walk along with the others.',
    },
    'race-bikes': {
      desktop:
        'At the line on the dike road press E to sign up, and E again as the flag falls. Hold Shift to sprint.',
      touch:
        'At the line on the dike road press Bike race, then Push! as the flag falls. Press Sprint to sprint.',
    },
    'visit-pagoda': {
      desktop:
        'At the Lotus Pagoda press E to light incense, bow to the Buddha and make an offering.',
      touch: 'At the Lotus Pagoda light incense, bow to the Buddha and make an offering.',
    },
    'bring-offering': {
      desktop:
        "Earn some money, press E at the stall by the ferry to buy a basket, and put it on the altar at Uncle Sáu's.",
      touch:
        "Earn some money, tap See gifts at the stall by the ferry, and put the basket on the altar at Uncle Sáu's.",
    },
    'sell-fish': {
      desktop: 'Fill your creel, and press E at a fish stall by the ferry or in the market.',
      touch: 'Fill your creel, and tap Sell fish at a fish stall by the ferry or in the market.',
    },
    'pick-tea': {
      desktop:
        'Press E at the scales below the tea hill to take a basket, fill it, and have it weighed.',
      touch: 'Tap Take basket at the scales below the tea hill, fill it, and have it weighed.',
    },
    'deliver-parcel': {
      desktop: 'Press E at the parcel stall by the village gate, and follow the golden sign.',
      touch: 'Tap Take parcel at the stall by the village gate, and follow the golden sign.',
    },
    swim: {
      desktop: 'At the beach, wade out until it is deep and swim around. Hold Shift for a crawl.',
      touch: 'At the beach, wade out until it is deep and swim around. Tap Run for a crawl.',
    },
    float: {
      desktop: 'Press E at the rack on the beach to borrow a swim ring, and float in deep water.',
      touch: 'Tap Borrow ring at the rack on the beach, and float in deep water.',
    },
    'jump-in': {
      desktop: 'Run to the end of the jetty at the beach and press Space to jump into the sea.',
      touch: 'Run to the end of the jetty at the beach and tap Jump to jump into the sea.',
    },
    'join-feast': {
      desktop: 'Take a free stool at the feast and press E until you have tasted all six dishes.',
      touch: 'Take a free stool at the feast and press Eat until you have tasted all six dishes.',
    },
  },
  outfits: {
    football: 'Number 10 shirt',
    festival: 'Red festival shirt',
    lotus: 'Lotus leaf hat',
    harvest: 'Ripe rice',
    moonlight: 'Moonlit night',
    evening: 'Dinner-time sky',
    'best-friend': "The hamlet's best friend",
    'lantern-night': 'Night of lanterns',
    'old-days': 'As in the old days',
    'new-year': 'New Year red',
  },
  secrets: {
    'egret-hush': {
      name: 'As still as a post',
      riddle: 'Stand in the bird hut as still as a post, and the egrets forget that you are there.',
    },
    'lighthouse-wave': {
      name: 'Good day, lighthouse',
      riddle: 'The biggest lamp of all stands alone by the sea. Has anybody ever greeted it?',
    },
    'tea-rush': {
      name: 'Wind on the tea hill',
      riddle:
        'Up the tea hill you puff, down it you fly. Take the bicycle, and never mind the slope!',
    },
    'bare-sand': {
      name: 'Barefoot on the sand',
      riddle:
        'Sand tells its stories to bare feet only. Where you throw your sandals is up to you.',
    },
    'greet-all': {
      name: 'Hello, everybody',
      riddle: 'Eight people know you here, and one is Mom. Greet all eight on one stroll.',
    },
    'bridge-bell': {
      name: 'A bell on the bamboo bridge',
      riddle: 'Ring your bell on the bamboo bridge, and even the fish in the canal wake up.',
    },
    'five-hops': {
      name: 'Hopscotch at the communal house',
      riddle:
        'The yard of the communal house is all smooth tiles. Do they count along to five hops?',
    },
    'far-swim': {
      name: 'The shore is but a line',
      riddle: 'From the chairs on the beach swim straight out, until the shore is but a thin line.',
    },
    'tea-basket': {
      name: 'Tea over the plank bridge',
      riddle: 'Tea used to come home on somebody’s back, over the plank bridge across the canal.',
    },
    'shrine-flowers': {
      name: 'Flowers for the field shrine',
      riddle:
        'Nobody has brought flowers to the small shrine under the lonely banyan for a long time.',
    },
    'salt-mirror': {
      name: 'A mirror of salt',
      riddle:
        'The salt pans are the biggest mirror of all. Stand still a while and watch the clouds.',
    },
    'long-ride': {
      name: 'Wheels that never rest',
      riddle: 'Ride for ninety seconds on end, and do not let the wheels rest.',
    },
    'home-wave': {
      name: 'A wave towards home',
      riddle:
        'From the landing on the islet wave to the village. Who knows, somebody may wave back.',
    },
    'wave-back': {
      name: 'Hello, and hello again',
      riddle: 'One hello there, one hello back, from two who stand side by side.',
    },
    'two-on-bridge': {
      name: 'Two on a bamboo bridge',
      riddle: 'One bicycle, two riders, and a bridge of wobbly bamboo.',
    },
    'float-together': {
      name: 'Two swim rings',
      riddle: 'With two swim rings side by side the sea is not so wide.',
    },
    'same-boat': {
      name: 'All in the same boat',
      riddle: 'Two in one boat on the river: only then is it fun to row.',
    },
    'photo-again': {
      name: 'The old photo, taken again',
      riddle: 'Under the lonely banyan stand still side by side, like the children in the photo.',
    },
    'bell-choir': {
      name: 'A choir of bells',
      riddle: 'Two bicycle bells that ring together make a song.',
    },
    'side-by-side': {
      name: 'Side by side on the dike',
      riddle: 'Two bicycles close together, and neither leaves the other behind.',
    },
  },
  storyFinds: {
    'page-found': 'the page that blew away',
    'shortcut-yard': 'a chalk arrow',
    'shortcut-house': 'a chalk arrow',
    'den-found': 'Mực’s treasure',
    'hat-steps': 'a hat',
    'hat-urn': 'a hat',
    'hat-tree': 'a hat',
    'ball-found': 'the ball',
    'last-page-found': 'the last page',
    'photo-seen': 'the old photo',
    'corner-school': 'the corner at the school drum',
    'corner-bridge': 'the corner at the bamboo bridge',
    'carving-pagoda': 'the word at the pagoda: “UNDER”',
    'carving-egrets': 'the word at the egrets: “THE BANYAN”',
    'carving-lighthouse': 'the word at the lighthouse: “IN THE FIELDS”',
    'box-found': 'the old box',
    'key-found': 'the brass key',
    'lamp-gate': 'the lamp at the village gate',
    'lamp-garden': 'the lamp at the garden',
    'lamp-meadow': 'the lamp at the meadow',
    'lamp-landing': 'the lamp at the landing',
  },
  records: {
    vang: 'Getting away from Vàng',
    muc: 'Keeping up with Mực',
    u: 'Getting away from Ú',
    bong: 'Keeping up with Bông',
    lu: 'Outriding Lu',
    dom: 'Outriding Đốm',
    mit: 'Getting away from Mít',
    'shortcut-run': 'Running the shortcuts',
    'bell-ride': 'Trying out the bell',
    'village-loop': 'Riding round the village',
  },
  saving: {
    ok: 'Progress is saved in this browser and sent nowhere.',
    recovered: 'The save was partly damaged. The game kept what could still be read.',
    unavailable: 'The browser does not allow saving. Progress is lost when the page is closed.',
    newer: 'The save is from a newer version and is left as it is. This visit is not saved.',
    elsewhere: 'Your other window keeps the save. This one is for playing, and saves nothing.',
  },
  keepsakeCount: 'Keepsakes: {found} of {total}',
  objectiveLabel: 'Mission',
  count: '{done}/{total}',
  points: '+{points} points',
  news: {
    keepsake: 'Picked up: {name}!',
    keepsakeDetail: 'Keepsake {found}/{total}',
    place: 'Discovered: {name}',
    mission: 'Mission done: {name}',
    outfit: 'New outfit: {name}',
    outfitDetail: 'Open the Journal while paused to change clothes.',
    secret: 'Hidden mission: {name}',
    secretDetail: 'Found {found} of {total}',
    shared: '{name} has found it!',
    sharedDetail: 'It counts for all of you: {thing}',
    save: 'About the save',
    pay: '+{amount}',
    payFor: {
      fish: 'For the fish you sold',
      planting: 'Wages for planting rice',
      tea: 'Wages for picking tea',
      delivery: 'For delivering a parcel',
      garden: 'For the greens and eggs you sold',
      stock: 'For the animals somebody else goes on raising',
      lixi: 'Lucky money',
    },
    day: {
      morning: { title: 'Cock-a-doodle-doo! Morning', detail: 'Day {day} in Xóm Quẹo' },
      dusk: { title: 'The sun goes down', detail: 'Soon the lamps of the village are lit' },
      fireworks: {
        title: 'Fireworks for Tết!',
        detail: 'Over the fields in the south: watch from the dike',
      },
      fair: {
        title: 'The loudspeaker: a fair tonight!',
        detail: 'Bài chòi and lanterns beside the communal house',
      },
      dinner: {
        title: 'The loudspeaker calls to dinner',
        detail: 'Smoke rises from every kitchen',
      },
      night: {
        title: 'The village goes to bed',
        detail: 'If it cannot wait, go in and wake them',
      },
    },
  },
  waits: { title: 'The day is over', hint: 'Go home and sleep. It goes on in the morning.' },
  journal: {
    open: 'Journal',
    title: 'Xóm Quẹo journal',
    back: 'Back',
    score: 'Total score: {score}',
    missions: 'Missions',
    keepsakes: 'Keepsakes ({found}/{total})',
    places: 'Places ({found}/{total})',
    secrets: 'Hidden missions ({found}/{total})',
    secretsIntro:
      'The ink of the old list has run: only riddles are left. Do it right, and it shows.',
    unknownSecret: '???',
    together: 'With a friend',
    records: 'Records',
    outfits: 'Outfits',
    puppy: 'Your puppy',
    renamePuppy: 'Rename',
    state: { locked: 'Locked', active: 'In progress', completed: 'Done' },
    lockedMission: 'Finish the mission before it to unlock this one.',
    notFound: 'Not found yet',
    noRecord: 'None yet',
    record: '{score} points',
    unlockBy: 'Finish “{name}” to unlock',
    erase: 'Erase progress',
  },
  erase: {
    title: 'Erase all progress?',
    body: 'Score, money, missions, keepsakes, records and outfits will be gone for good.',
    confirm: 'Erase and start over',
    cancel: 'Keep it',
  },
};
