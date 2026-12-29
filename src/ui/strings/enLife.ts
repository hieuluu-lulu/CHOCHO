import type { PastimeText } from './viPastimes';
import type { LifePastimeId, LifeStrings } from './viLife';

/** What people call out in passing. */
export const enLife: LifeStrings = {
  who: {
    co: { name: 'A neighbour', me: 'I', you: 'you' },
    chu: { name: 'A neighbour', me: 'I', you: 'you' },
    ba: { name: 'An old lady', me: 'I', you: 'dear' },
    ong: { name: 'An old man', me: 'I', you: 'kid' },
    thay: { name: 'The monk', me: 'I', you: 'child' },
    me: { name: 'Mum', me: 'I', you: 'sweetheart' },
    tieu: { name: 'The novice', me: 'me', you: 'you' },
    hang: { name: 'The tofu seller', me: 'I', you: 'dear' },
    belly: { name: 'Your tummy', me: 'I', you: 'you' },
    self: { name: 'Oh, look', me: 'I', you: 'you' },
  },
  lines: {
    greens: 'Hey! You are trampling my vegetables! Stay on the path!',
    rice: 'Good heavens, that rice is just coming into ear! Out of the paddy, quick!',
    tea: 'Oi! Those bushes are full of new shoots, and you run right through them?',
    sandal: 'Who is throwing sandals about? You will hit somebody!',
    crash: 'Ouch! What sort of cycling is that? Slow down a little!',
    bell: 'Ring, ring, ring! Enough with that bell, my ears hurt!',
    dog: 'Keep teasing that dog and you will run right out of your sandals! Let it sleep.',
    hens: 'Stop chasing my hens! They will not lay an egg after a fright like that.',
    herd: 'Teasing cattle? One bump and you will fly across the meadow!',
    again: 'You again? Did I not tell you?',
    enough: 'That does it! I am going to have a word with your mother tonight!',
    told: 'The neighbours were here about you. Fold your arms and say sorry!',
    forgiven: 'All right, as long as you know. Play somewhere else next time.',
    pardoned: 'There is my good child. Go and lend them a hand tomorrow, will you?',
    hungry: 'Rumble, rumble… I am hungry. Time to go home for dinner!',
    starving: 'So hungry, I cannot run any more… Home, and to the table.',
    dinner: 'There you are! Sit down and eat, the soup is still hot!',
    kept: 'It is late. Mum left dinner on the table: eat, and then off to bed.',
    swept: 'What a clean court! Thank you for helping me sweep!',
    hat: 'Oh no, my hat! The wind has taken it. Catch it, please!',
    'hat-back': 'My hat, thank goodness! Thank you so much.',
    oranges: 'Oh dear, my basket tipped over! Oranges everywhere, could you help me?',
    'oranges-back': 'That is all of them! Well done. Here, have one yourself.',
    tofu: 'Tofu! Warm silken tofu in ginger syrup!',
    'tofu-eaten': 'Was it good? I will come by again tomorrow!',
    clouds: 'Look at those black clouds… There is a storm coming!',
    storm: 'Here comes the rain! Run for a roof, everybody, quick!',
    rain: 'It is pouring! Let me find a roof to stand under.',
    thunder: 'Whoa, lightning! Never stand under a tree now.',
    rainbow: 'It has stopped. Oh look, a rainbow!',
  },
  hunger: { low: 'Hungry', empty: 'Starving', label: '{percent}% full' },
};

/** And what there is to do of an ordinary day. */
export const enLifePastimes: Readonly<Record<LifePastimeId, PastimeText>> = {
  meal: {
    title: 'Dinner at home',
    lines: {
      welcome: 'Mum has laid the table. Sit down and eat!',
      more: 'Mum puts something else into your bowl…',
      pork: 'Braised pork. The whole house smells of it!',
      soup: 'Soup with greens and shrimps. Have a sip.',
      salad: 'Boiled greens, dipped in the sauce. Eat them up and you will grow!',
      full: 'Full to the brim, and ready to run again! Walk on to get up.',
    },
    count: 'Dish {count}/{total}',
    gauge: 'Left in the bowl',
  },
  herd: {
    title: 'Teasing the herd',
    lines: {
      warning: 'Its head goes down, and a hoof scrapes the ground… Get ready to run!',
      charge: 'Here it comes! Out of the meadow, up onto something, or jump aside!',
      outrun: 'Phew! You left it far behind. It snorts, and goes back to its grass.',
      safe: 'You got away! It looks at you for a while, and goes back to its grass.',
      tired: 'It is out of breath, and cannot be bothered any more.',
      tossed: 'Whoops! One nudge, and off you flew into the grass. Only your seat is sore!',
    },
    gauge: 'How cross it still is',
  },
  sweep: {
    title: 'Sweeping leaves',
    lines: {
      sweep: 'Walk slowly, and sweep the leaves towards the novice’s heap.',
      done: 'The court is clean! Sweep on if you like, or take the broom back to the banyan.',
      strayed: 'That is too far: the broom stays at the pagoda.',
    },
    count: 'Leaves swept: {count}/{total}',
    gauge: 'Leaves swept',
  },
  hat: {
    title: 'A hat on the wind',
    lines: {
      chase: 'After that hat! Get close and you can pick it up.',
      bring: 'Got it! Now take it back to whoever lost it.',
      back: 'The hat is back on its head, and somebody is very happy!',
      gone: 'They have run after the hat themselves.',
    },
  },
  oranges: {
    title: 'Runaway oranges',
    lines: {
      gather: 'Oranges all over the lane. Pick them up, one after the other!',
      bring: 'That is all of them! Take them back to the basket.',
      back: 'You got a sweet orange for it!',
      gone: 'They have gathered the oranges themselves.',
    },
    count: 'Oranges: {count}/{total}',
  },
  tofu: {
    title: 'The tofu seller',
    lines: {
      call: 'Somebody with warm tofu has just stopped here. Go and get a bowl!',
      wait: 'She ladles it out, and pours ginger syrup over it…',
      eat: 'Silky, sweet, with a bite of ginger. Slowly, it is hot!',
      eaten: 'Delicious, and so warm inside!',
      poor: 'You cannot afford it yet. Go and earn a little first.',
    },
    gauge: 'Left in the bowl',
  },
  cat: {
    title: 'Petting a cat',
    lines: {
      pet: 'Gently, gently… Its eyes are closing.',
      purr: 'Purr, purr… It loves that!',
    },
  },
  hens: {
    title: 'Feeding the hens',
    lines: {
      strew: 'Cluck, cluck, cluck! Strew a handful of grain.',
      peck: 'Here they all come, pecking away. Stand still and watch them.',
    },
  },
};
