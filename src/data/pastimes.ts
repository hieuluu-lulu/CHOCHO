/**
 * What there is to do in the village besides teasing dogs. Lengths in meters, times in seconds,
 * speeds in meters per second.
 */
export const PASTIME_IDS = [
  'ferry',
  'lift',
  'fishing',
  'kite',
  'drum',
  'planting',
  'buffalo',
  'football',
  'gift',
  /** Where gifts are sold. */
  'shop',
  'feast',
  'worship',
  'trade',
  'tea',
  'delivery',
  'swim-ring',
  /** At home: a night's sleep, and something else to put on. */
  'sleep',
  'wardrobe',
  /** And what stands in it is bought, and put where it looks best. */
  'furnish',
  /** The vegetable beds in its yard; and what grows there is sold at the market. */
  'garden',
  'produce',
  /** The puppies in its yard, one of which is taken in; and what one does with that one. */
  'litter',
  'puppy',
  /** Ô ăn quan, by the communal house. */
  'mandarin',
  /** Trốn tìm, among the people of the market. */
  'hide',
  /** Hái trộm rau, in the garden by the dike road; and kéo co, before the communal house. */
  'raid',
  'tug',
  /** Đua ghe, on the river before the meadow. */
  'race',
  /** Đua xe đạp, from the dike road round the village. */
  'bikes',
  /** At Tết: a wish for the old people, bánh chưng on the mat, and an envelope for the lion. */
  'wish',
  'cake',
  'lion',
  /** Khoanh tay xin lỗi, to whoever tells one off; and one's own rows of greens, rice and tea. */
  'sorry',
  'farm',
  /** Cơm nhà, at the family's table; a herd that is teased and gives chase; a broom at the pagoda. */
  'meal',
  'herd',
  'sweep',
  /** What comes along by chance: a hat on the wind, runaway oranges, a bowl of tàu hũ. */
  'hat',
  'oranges',
  'tofu',
  /** A cat that is stroked, and hens that are fed. */
  'cat',
  'hens',
  /** Somebody who has fallen into a ditch, and is pulled out of it. */
  'rescue',
  /** The parents of a friend, in whose house one is a guest. */
  'visit',
  /** At the fair: bài chòi in the huts, and a lantern that one makes and carries round the village. */
  'choi',
  /** Lấy lại dép, from the dogs of ông Cửu. */
  'heist',
  'lantern',
  /**
   * Nuôi gà, vịt, heo: at o Lành's cages in the market; in the yard behind the house; with the pole,
   * behind a flock that is to go home; and after a pig that is out of its sty.
   */
  'stock-shop',
  'yard',
  'flock',
  'runaway',
] as const;
export type PastimeId = (typeof PASTIME_IDS)[number];

/** Whom one pulls out of a ditch, if that is no friend: a child of the village. */
export const STUCK_KID = 'stuck-kid';

/** What "interact" does for a pastime; the UI has the words for each. */
export type PastimeAction =
  | 'ferry'
  | 'call'
  | 'bail'
  | 'lift'
  | 'hail'
  | 'paddle'
  | 'cast'
  | 'pull'
  | 'launch'
  | 'tug'
  | 'stow'
  | 'reel'
  | 'beat'
  | 'plant'
  | 'perch'
  | 'getOff'
  | 'join'
  | 'kick'
  /** With the ball: to a mate; or a mate has it, and one calls for it. In a room: asks for a match, for another one, or leaves it. */
  | 'passBall'
  | 'callBall'
  | 'callMatch'
  | 'joinMatch'
  | 'startMatch'
  | 'againMatch'
  | 'leaveMatch'
  /** At a stall: has a look at what there is, sees another one, buys or swaps the one held up. */
  | 'shop'
  | 'browse'
  | 'gift'
  | 'swap'
  | 'present'
  | 'feast'
  | 'eat'
  | 'incense'
  | 'kneel'
  | 'bow'
  | 'offer'
  /** Without money for a gift one asks where there is some to be earned. */
  | 'ask'
  | 'sell'
  /** The basket for the tea: shouldered, filled, weighed, or handed back empty. */
  | 'shoulder'
  | 'pluck'
  | 'weigh'
  | 'unshoulder'
  | 'collect'
  | 'deliver'
  | 'giveBack'
  /** At the beach: a swim ring is lent, and brought back. */
  | 'borrowRing'
  | 'returnRing'
  /** At home: to bed, for the night or by day, and up again; and into other clothes. */
  | 'sleep'
  | 'nap'
  | 'getUp'
  | 'dress'
  /** A spot of the room is set about, the next thing for it is looked at, and it is bought. */
  | 'furnish'
  | 'rearrange'
  | 'buy'
  /**
   * At a vegetable bed: has a look at the seed there is, sees another kind, sows the one held up;
   * waters what grows, and picks what is ripe. And the basket of it is sold.
   */
  | 'seeds'
  | 'nextSeed'
  | 'sow'
  | 'water'
  | 'harvest'
  | 'sellProduce'
  /**
   * Has a look at the litter, sees another one, takes it in; tries another name on it, and calls
   * it that. It is fed, played with, and somebody else's is petted; while one plays one thinks of
   * something else to do with it, and does it, or calls it something else.
   */
  | 'seePuppies'
  | 'nextPuppy'
  | 'takePuppy'
  | 'nextName'
  | 'callPuppy'
  | 'feed'
  | 'playPuppy'
  | 'petPuppy'
  | 'nextTrick'
  | 'doTrick'
  | 'renamePuppy'
  /** At the board: sits down, sows a square to the left or to the right, and begins again. */
  | 'sitDown'
  | 'sowLeft'
  | 'sowRight'
  | 'playAgain'
  /**
   * Trốn tìm: asks the children for a game, joins one, begins it without waiting any longer, plays
   * another round or no more. Whoever hides dresses up, as somebody else after that, and toots;
   * whoever seeks points at somebody.
   */
  | 'callHide'
  | 'joinHide'
  | 'startHide'
  | 'againHide'
  | 'leaveHide'
  | 'disguise'
  | 'nextGuise'
  | 'toot'
  | 'point'
  /**
   * Hái trộm rau and kéo co are begun, joined and left the same way. Whoever picks takes what is
   * ripe, whoever watches gets hold of them; on the rope one pulls, or goes over to the other side.
   */
  | 'callRaid'
  | 'joinRaid'
  | 'startRaid'
  | 'againRaid'
  | 'leaveRaid'
  | 'snatch'
  | 'nab'
  | 'callTug'
  | 'joinTug'
  | 'startTug'
  | 'againTug'
  | 'leaveTug'
  | 'changeSide'
  | 'heave'
  /** Đua ghe: into a boat, out of it, or over into the other one; and a stroke with the drum. */
  | 'callRace'
  | 'joinRace'
  | 'startRace'
  | 'againRace'
  | 'leaveRace'
  | 'changeBoat'
  | 'row'
  /** And so is đua xe đạp, on a course that one chooses; at the line one pushes off. */
  | 'callBikes'
  | 'joinBikes'
  | 'startBikes'
  | 'againBikes'
  | 'leaveBikes'
  | 'turnCourse'
  | 'pushOff'
  /** At Tết: bows to somebody old, sits down to wrap cakes and wraps one, treats the lion. */
  | 'wish'
  | 'sitAtMat'
  | 'wrapCake'
  | 'treatLion'
  /** What a day in the paddy has earned is paid by whoever it belongs to. */
  | 'wages'
  /** Says sorry; and in one's own field: digs, plants, weeds, and cuts what is ripe. */
  | 'sorry'
  | 'dig'
  | 'plantGreens'
  | 'plantRice'
  | 'plantTea'
  | 'weed'
  | 'reap'
  /** Sits down to dinner at home; waves a red cloth at a buffalo; takes a broom, and puts it back. */
  | 'dine'
  | 'taunt'
  | 'takeBroom'
  | 'putBroom'
  /** Picks up what somebody has lost, and gives it back; buys tàu hũ; strokes a cat, feeds hens. */
  | 'pickHat'
  | 'giveHat'
  | 'pickOrange'
  | 'giveOranges'
  | 'buyTofu'
  | 'spoon'
  | 'petCat'
  | 'feedHens'
  /** Takes both hands of somebody who sits in a ditch. */
  | 'pullOut'
  /** With folded arms, to the parents of a friend. */
  | 'greetHost'
  /**
   * Bài chòi: up into a hut to play, or once more, begins without waiting any longer, or goes; and
   * strikes the mõ. For a lantern: sits down on the mat, looks at another kind, and makes it.
   */
  | 'callChoi'
  | 'joinChoi'
  | 'startChoi'
  | 'againChoi'
  | 'leaveChoi'
  | 'strikeMo'
  | 'sitToCraft'
  | 'nextLantern'
  | 'makeLantern'
  /**
   * Lấy lại dép: asks for a round, or comes along, begins without waiting any longer, once more, or
   * goes; dangles the fish, whistles, and takes a pair out of the heap.
   */
  | 'callHeist'
  | 'joinHeist'
  | 'startHeist'
  | 'againHeist'
  | 'leaveHeist'
  | 'dangleFish'
  | 'whistleOut'
  | 'takeSandals'
  /**
   * At o Lành's: looks at the young ones, sees others, buys one, and hands over grown ones, or a pig
   * on its rope, to be raised by somebody else.
   */
  | 'seeStock'
  | 'nextStock'
  | 'buyStock'
  | 'giveStock'
  | 'givePig'
  /**
   * Behind the house: opens the cage, strews grain for the hens or the ducks, fills the bucket with
   * bran, or puts it back, and pours it into the trough; takes the eggs, or leaves them under a hen;
   * washes a pig, scratches it, and takes it out on a rope or back in, or lets go of the rope; puts
   * a fowl into the cage.
   */
  | 'openCage'
  | 'strewHens'
  | 'strewDucks'
  | 'takeBran'
  | 'putBran'
  | 'pourBran'
  | 'gatherEggs'
  | 'leaveEggs'
  | 'washPig'
  | 'scratchPig'
  | 'leadPig'
  | 'letIn'
  | 'dropRope'
  | 'cageFowl'
  /** Takes the pole for the flock, and puts it back; throws themselves at a pig that has got out. */
  | 'takePole'
  | 'putPole'
  | 'grabPig'
  | 'pushIn';

/** What may hang on the hook, and how often. Fish go into the creel, for as long as there is room. */
export const CATCHES = [
  { id: 'ro', weight: 5 },
  { id: 'chep', weight: 3 },
  { id: 'loc', weight: 2 },
  { id: 'tre', weight: 2 },
  { id: 'tom', weight: 2 },
  { id: 'sandal', weight: 1 },
] as const;
export type CatchId = (typeof CATCHES)[number]['id'];

export const FERRY_CONFIG = {
  /** Eighty-five meters of river take some twenty seconds. */
  speed: 4.9,
  /** All in all it goes at this share of it. Its way is off, or on again, by so much a second. */
  usual: 0.83,
  halt: 1.6,
  /** The boat gathers way, and loses it again, over this share of the crossing. */
  ramp: 0.12,
  slowest: 0.16,
  /** Height of its waterline, and of its boards above that. */
  level: 0.05,
  deck: 0.12,
  /** The boards are this far from its middle, along it: passenger, bicycle and ferryman. */
  passenger: -0.35,
  bicycle: -1.95,
  ferryman: 2.45,
  /**
   * Friends who cross together stand side by side, by their place in the room: this far to the
   * right of where one alone stands, and behind it. So much to the right is the bicycle of each;
   * and on land each is put down so much farther on than the one before, and so is a bicycle.
   */
  berths: [
    { aside: -0.3, along: 0, bicycle: -0.2 },
    { aside: 0.3, along: 0, bicycle: 0.2 },
    { aside: -0.3, along: 0.72, bicycle: -0.02 },
    { aside: 0.3, along: 0.72, bicycle: 0.38 },
    // In xóm chung more of them may come along: these stand in the middle, and it is a squeeze.
    { aside: 0, along: -0.44, bicycle: -0.38 },
    { aside: 0, along: 0.36, bicycle: 0.1 },
  ],
  ashore: { passenger: 0.8, bicycle: 1.9 },
  /** The others sit on a bench this far behind the middle, and this far to either side of it. */
  bench: { along: 1.32, aside: 0.4 },
  /**
   * It lies at a landing for so long; for so much longer if somebody stands there who may want
   * to come along. Whoever gets on or off walks at this pace.
   */
  stay: 13,
  patience: 16,
  walk: 2.2,
  /** It backs off, and turns round between these shares of the crossing, at this pace. */
  turn: { from: 0.075, to: 0.34, pace: 0.8 },
  bob: { height: 0.025, rate: 1.6 },
  /** Under dark clouds it goes this many times as fast, to be ashore before it pours. */
  storm: { haste: 1.35 },
  /**
   * The strokes of the oars, in radians per second, a full turn to each. The blades are in the
   * water for the half of it in which the boat surges by this share of its speed.
   */
  stroke: { rate: 2.9, surge: 0.22 },
  /** The first time it leaks: from here to there, this fast, and one ladle takes out so much. */
  leak: { from: 0.1, to: 0.84, rate: 0.085, ladle: 0.11, rest: 0.2, visible: 0.03 },
  /** Full of water it goes at this much less; then the ferryman bails a good deal himself. */
  drag: 0.4,
  help: 0.4,
  /** How long he has something to say about that. */
  helpTime: 2.4,
  /** At the landing it runs dry. */
  drain: 0.4,
} as const;

/** Sitting on a stool, to fish or to eat: whoever wants to walk gets up. */
export const SEAT_CONFIG = {
  height: 0.3,
  /** Sitting down takes a moment; to a place where one stands one walks, so fast. */
  sitDown: 0.28,
  walk: 2.6,
  /** So much of a push, for so long, and they are up, so far behind the stool. */
  push: 0.35,
  patience: 0.16,
  behind: 0.62,
} as const;

export const SLEEP_CONFIG = {
  reach: 1.35,
  /** Lying down takes so long, and falling asleep once one lies there. */
  lieDown: 0.85,
  doze: 1,
  /** The hours until morning, and until the evening, fly by in so many seconds. */
  nightFlies: 3.6,
  napFlies: 2.2,
} as const;

export const WARDROBE_CONFIG = {
  reach: 1.1,
  /** What one has put on is told for so long. */
  told: 3.5,
} as const;

export const FISHING_CONFIG = {
  reach: 1.7,
  /** The float flies for so long; then it lies there for so long until something bites. */
  flight: 0.55,
  wait: { least: 2.6, spread: 4.4 },
  /** Something nudges the float before it bites, for so long. Pulling now frightens it off. */
  nibble: 1.1,
  /** There is so much time to pull. */
  bite: 1.15,
  result: 2.6,
} as const;

export const KITE_CONFIG = {
  reach: 1.7,
  /** The way the wind blows: over the river, to the north-east. */
  wind: { x: 0.52, z: -0.85 },
  /**
   * The line is let out up to this height, and the kite is this far downwind for each meter of it:
   * far enough to be seen ahead in the sky, and not straight overhead where nobody looks.
   */
  highest: 34,
  slant: 1.7,
  /** Running lifts it so fast; from the wind's height on, the wind does. */
  lift: 3.4,
  runSpeed: 2.2,
  windHeight: 9,
  /** What holds it up there comes and goes: at best it climbs, at worst it sinks. */
  gust: { climb: 0.7, sink: 1.5, period: 7.3 },
  /** Without wind it comes down this fast. */
  fall: 1.7,
  tug: { lift: 2.3, rest: 0.45 },
  /** Wound in, it comes down this fast, a pull at the line every so often, and closer behind. */
  reel: { fall: 6.5, pull: 0.42, follow: 9 },
  /** High is above this; it has to be held there for so long. */
  goal: { height: 18, time: 12 },
  /** The kite is wound in when its owner gets this far from where it belongs. */
  leave: 42,
} as const;

export const DRUM_CONFIG = {
  reach: 1.9,
  /** A steady beat: no quicker and no slower than this from one stroke to the next. */
  steady: [0.32, 1.15],
  beats: 9,
  /** Nobody goes on after so long: the round is over. */
  pause: 2.6,
  rest: 0.16,
} as const;

export const PLANTING_CONFIG = {
  /** Hills of seedlings stand this far apart; one handful plants so many of them, side by side. */
  spacing: 0.62,
  handful: 3,
  /** One plants what is within arm's length. */
  reach: 1.15,
  rest: 0.34,
} as const;

export const RING_LENDING_CONFIG = {
  reach: 1.9,
  /** For so long something is said of it; and after this long in the water it was a proper bath. */
  telling: 6,
  enough: 4,
} as const;

export const BUFFALO_RIDE_CONFIG = {
  reach: 2,
  /** A calf carries nobody. */
  leastScale: 0.9,
  /** Height of the back, at scale 1. */
  back: 1.5,
  walkSpeed: 1.35,
  /** The herd boy plays his flute every so often; after this long it was a ride. */
  tune: 7,
  enough: 9,
} as const;
