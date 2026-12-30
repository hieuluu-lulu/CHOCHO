import type { FairStrings } from './viFair';

/** The verses were made for Xóm Quẹo as well: two lines of eight syllables, and one rhyme. */
export const enFair: FairStrings = {
  cards: {
    am: {
      name: 'Old Thunder',
      verse: ['The sky is clear, so what was that?', 'Beneath the bed sits Mực, quite flat.'],
    },
    hai: {
      name: 'Two Cakes',
      verse: ['My grandma’s crispy cakes smell fine:', 'One for the neighbours, one is mine.'],
    },
    bung: {
      name: 'Three Bellies',
      verse: ['Three trays of food have gone inside.', '“And is there pudding?” someone cried.'],
    },
    tuong: {
      name: 'Four Statues',
      verse: ['Four old men watch the yard all day,', 'And rain or shine, no word they say.'],
    },
    ruot: {
      name: 'Five Knots',
      verse: ['The child’s still out, the rice is cold:', 'Mum’s tummy ties itself, fivefold.'],
    },
    ghe: {
      name: 'Six Boats',
      verse: ['Who sings out on the river now?', 'Six, melons piled from stern to bow.'],
    },
    lieu: {
      name: 'Seven Willows',
      verse: ['With trailing hair they line the pool,', 'All seven, in the breeze so cool.'],
    },
    mieng: {
      name: 'Eight Shards',
      verse: ['Eyes on the dog, hands on the plate:', 'There was one bowl; now there are eight.'],
    },
    goi: {
      name: 'Nine Pillows',
      verse: ['A ghost came by, my grandma said:', 'Now nine of these hold up my head.'],
    },
    tro: {
      name: 'Top Pupil',
      verse: ['The teacher hasn’t asked it yet;', 'One hand is up, on that I’d bet.'],
    },
    bi: {
      name: 'Two Pumpkins',
      verse: ['Two round ones on the trellis grow;', 'Grandma coughs once, and off we go.'],
    },
    quang: {
      name: 'Three Throws',
      verse: ['The tamarinds hang ripe and brown;', 'Three sandals up, no fruit came down.'],
    },
    moc: {
      name: 'Four Hooks',
      verse: ['With four of them I fish all night,', 'And only sandals ever bite.'],
    },
    trot: {
      name: 'Five Slips',
      verse: ['Five steps in mud, five times he fell;', 'The ditch will wash him just as well.'],
    },
    chang: {
      name: 'Six Tuggers',
      verse: ['Six dig their heels in for the tug,', 'And then they give the ground a hug.'],
    },
    vung: {
      name: 'Seven Lids',
      verse: ['The seven pots are standing bare:', 'The kids play cymbals over there.'],
    },
    bong: {
      name: 'Eight in Arms',
      verse: ['One on the hip and one held tight,', 'And six more queue to left and right.'],
    },
    dieu: {
      name: 'Nine Rules',
      verse: ['Nine things Mum told me, clear as day;', 'I lost them all along the way.'],
    },
    tu: {
      name: 'The Prince',
      verse: ['The king’s own son came out to play,', 'And barefoot he was led away.'],
    },
    ngheo: {
      name: 'Two Paupers',
      verse: ['They turn their pockets out, and then?', 'Two holes, and one old bamboo pen.'],
    },
    ga: {
      name: 'Three Cocks',
      verse: ['Before the dawn, oh what a row!', 'Three red-combed gents are singing now.'],
    },
    sach: {
      name: 'Four Books',
      verse: ['Four by the bed, a summer’s stack,', 'And not a crease in any back.'],
    },
    dum: {
      name: 'Five Huddled',
      verse: [
        'Beneath the eaves, while rain comes down,',
        'They’re five, and warmest in the town.',
      ],
    },
    buong: {
      name: 'Six Bearers',
      verse: ['Six shoulders lift the temple’s chair;', 'Before the drum, they’re halfway there.'],
    },
    thua: {
      name: 'Seven Bows',
      verse: ['“Good day, dear Gran!” with folded arms,', 'Seven times over: that’s what charms.'],
    },
    dung: {
      name: 'Eight Stops',
      verse: ['He rides and stares up at the sky;', 'Eight times he brakes: the ducks go by.'],
    },
    chua: {
      name: 'Nine Bells',
      verse: [
        'Nine strokes come floating from afar;',
        'He sweeps, and there the leaves still are.',
      ],
    },
  },
  board: {
    title: 'The night fair of Xóm Quẹo',
    lines: [
      'There is a fair every other day, from when the lamps are lit until late. Listen for the loudspeaker!',
      'Bài chòi: sit in a hut with three cards. When anh Hiệu sings one of yours, strike the block. Three flags win.',
      'Lantern making: sit down on the mat by the gate, and somebody will show you how.',
      'Lantern walk: everybody with a lantern goes round the village together, and back here.',
      'When it is over, see the little ones home to their doors.',
    ],
  },
  lanterns: {
    round: 'Round lantern',
    star: 'Star lantern',
    carp: 'Carp lantern',
    rabbit: 'Rabbit lantern',
    dog: 'Puppy lantern',
  },
  game: {
    label: 'Bài chòi: who is in it',
    phases: { gather: 'Next round in', ready: 'Cards out', call: 'Next card' },
    roles: { waits: 'Next round', ready: 'Ready', plays: 'In a hut' },
    rules: [
      'Anh Hiệu sings of a card. Is it yours? Strike the block!',
      'Each card you get brings you a flag. The first with three wins!',
    ],
    calling: 'Anh Hiệu sings',
    named: '{name}!',
    hand: 'Your cards',
    held: '{name}, no flag yet',
    flagged: '{name}, with a flag',
    flags: '{count} flags',
    struck: { me: 'Yours!', other: '{name} has it', early: 'before the name' },
    barred: 'Wrong card: sit still',
  },
  choi: {
    title: 'Bài chòi',
    lines: {
      called: '{name} is up for bài chòi at the fair. Climb into a hut and join in!',
      waiting: 'You are in your hut. Waiting for more to join.',
      full: 'All eight huts are taken. Watch for now, and climb up when somebody leaves.',
      late: 'It is late, and the last round has begun. Come earlier to the next fair!',
      ready: 'Three cards of your own: take a good look at them!',
      listen: 'Which card is he singing of? If it is yours, strike!',
      mine: 'That one is yours! Strike the block, quick!',
      flag: 'You have it! Bé Cam is running over with your flag.',
      early: 'Guessed before he named it! That is worth more.',
      wrong: 'Not yours! Everybody laughs. Sit still for a while.',
      theirs: '{name} has that one. Listen for the next!',
      nobody: 'Nobody has that one. On to the next!',
      missed: 'Oh, that was yours! It goes back into the tube.',
      last: 'Two flags! One more and you have won.',
      nextRound: 'This round is still on. You are in the next one.',
      won: 'TỚI! All three flags, and everybody claps.',
      lost: '{name} had three flags first. Get even next round!',
      brokenOff: 'Nobody got three flags this time. Play again!',
    },
  },
  lantern: {
    title: 'Lanterns',
    lines: {
      choosing: '{name}. Look at another one, or make this one.',
      frame: 'Split the bamboo, and tie a good strong frame.',
      paper: 'On with the paste, and the bright paper over it.',
      paint: 'A dab of paint, with eyes and scales to bring it to life.',
      handle: 'Tie the string on, and a stick to carry it by.',
      candle: 'Only the candle is missing. A grown-up lights it for you.',
      made: 'It shines! Take it along on the lantern walk.',
      soon: 'The lantern walk sets off soon. Wait here with your lantern.',
      join: 'The lantern walk is on its way! Run after it with your lantern.',
      walking: 'You walk along with them, with lanterns all around you.',
      walked: 'You walked round the village with all of them. What a night!',
      without: 'No lantern yet? Sit down on the mat at the fair and make one to carry.',
    },
    count: '{count}/{total} done',
  },
};
