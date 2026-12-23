import type { UiStrings } from './vi';

/**
 * English copy of the story. Lines are found by the same keys as the Vietnamese ones and keep to
 * the same limit of 120 characters. The friends call the player "you", which fits anybody.
 */
export const enStory: UiStrings['story'] = {
  speakers: {
    ti: 'Tí',
    na: 'Na',
    'bac-tu': 'Uncle Tư',
    'co-hanh': 'Aunt Hạnh',
    'chu-bay': 'Uncle Bảy',
    'ba-sau': 'Grandma Sáu',
    'ong-lai': 'Grandpa Lái',
  },
  lines: {
    'intro-1': 'There you are! School is out! I wrote a whole list: “What Is Fun in Our Hamlet?”',
    'intro-2':
      'Find the banyan, ring a bicycle bell, watch the dog with the loudest bark… All fun, and no bother to anybody.',
    'intro-3':
      'Whoever is done before the loudspeaker calls dinner time wins! We meet at Uncle Tư’s shop.',
    'intro-4': 'Wait… what a wind! Tí, hold on to the paper!',
    'intro-5': 'Oh no! It’s gone! One page flew over towards Vàng’s gate!',
    'intro-6':
      'Could you fetch it? Go gently: if Vàng is startled and barks, just run for the village gate.',
    'ti-waiting-1': 'The page came down right in front of Vàng’s gate, across the lane. See it?',
    'na-waiting-1':
      'The page is in front of Vàng’s gate. If Vàng barks once you have it, run straight for the village gate.',
    'page-back-1': 'You got it! The list has all its pages again.',
    'page-back-2':
      'Vàng barked that loud and you still brought it back? I’ll say it chased you three times round the hamlet!',
    'page-back-3':
      'Vàng was only startled. We go on tomorrow: they say this lane leads through to that one…',
    'ti-chatter-1': 'When Vàng barked I jumped as high as the shop’s roof. Honest!',
    'na-chatter-1':
      'Every dog has a place of its own. Watching from a little way off is fun enough.',
    'bac-tu-hello-1':
      'Well, whose child is this, so quick on their feet! I’m Uncle Tư. My shop has everything.',
    'bac-tu-hello-2':
      'The market and the communal house are to the east, the river to the west. Just follow the dike road.',
    'bac-tu-hello-3':
      'The dogs here only bark to scare. Leave them in peace and they will like you. Have fun!',
    'bac-tu-again-1':
      'If you lose your way, go out to the dike road. And when the loudspeaker calls dinner, off home with you.',
    'shortcuts-1':
      'I know two great shortcuts! One is behind the well yard, one beside the big tiled house.',
    'shortcuts-2':
      'I drew a chalk arrow half way along each. Walk past both and you will know the way.',
    'shortcuts-3':
      'And look out for Mực’s paw prints! It keeps carrying things off to hide them somewhere.',
    'ti-shortcuts-1': 'Mực’s tracks start at the banyan. I swear they are as big as a hat!',
    'na-shortcuts-1':
      'The first arrow is in the passage behind the well yard, the second right beside the big tiled house.',
    'na-run-1':
      'Now that you know the way, run it in one go! Start at the pennants here by the crossroads.',
    'na-ran-1': 'You know the lanes like one of us now! Tí is thinking up a dare for you.',
    'dare-1':
      'You know all the shortcuts? Then I dare you: bet you can’t keep up with Bông by the river!',
    'dare-2':
      'Bông loves to run. It goes ahead, you follow the golden paw prints. Just don’t block its way.',
    'dare-3':
      'West along the dike road and you are at the football field. Come back and tell me everything!',
    'ti-race-1':
      'Bông is by the fishing hut at the river. Walk up to it and it runs ahead to show the way.',
    'na-race-1':
      'Don’t drive Bông into a corner. Just run behind, and it will wait for you by itself.',
    'race-done-1': 'All round the field? So did Bông chase you, or did you chase Bông?',
    'race-done-2': 'Nobody chased anybody. They just ran together!',
    'race-done-3': 'Then I’ll say you outran a bicycle. Oh, and Uncle Tư is looking for a helper.',
    'ti-parcel-1': 'Uncle Tư has been calling for you. It must be something good!',
    'na-parcel-1':
      'The market and the communal house are east. Turn left on the dike road and you will see the arch.',
    'parcel-1': 'There you are! Would you take this tea to Aunt Hạnh at the communal house for me?',
    'parcel-2':
      'Left on the dike road, through the market arch, and there it is. Take it slowly, don’t drop it.',
    'ti-yard-1': 'It gets windy in that yard. Tell me all about it when you have helped Aunt Hạnh!',
    'bac-tu-parcel-1':
      'Aunt Hạnh is in the yard of the communal house, just past the market. Left on the dike road.',
    'bac-tu-thanks-1':
      'Aunt Hạnh can’t stop praising you. If anything fun happens, come and tell me too.',
    'hanh-hello-1':
      'Hello, dear. The yard belongs to everybody: play as you like, but keep it peaceful.',
    'delivery-1': 'The tea from Uncle Tư? Thank you, dear. Put it on the bench for me.',
    'delivery-2':
      'Oh my! What a gust! The hats are gone, and the children’s ball is rolling off to the market!',
    'delivery-3':
      'Would you pick up the three hats? The ball is near Ú: go round it, and don’t run.',
    'hanh-tidy-1':
      'Three hats in the yard, the ball in the market. If Ú barks, just step back and it will stop.',
    'calm-1': 'All the hats, and the ball too. The yard looks as if nothing had ever happened!',
    'calm-2':
      'You really know how to lend a hand. If it gets loud next time, I will look the other way.',
    'hanh-calm-1':
      'Ú barks loudly, but it is really shy. Stand still for a while and it gets used to you.',
    'missing-1':
      'Oh no! The last page of the list is gone. And the loudspeaker will call any minute!',
    'missing-2': 'I… I know I put it somewhere. Maybe I left it with somebody?',
    'missing-3': 'Could you ask Uncle Tư, Uncle Bảy who mends bicycles, and Aunt Hạnh for us?',
    'ti-missing-1': 'My backpack? I looked there already… I think. Nothing but sweet wrappers.',
    'na-missing-1':
      'Uncle Tư at the counter, Uncle Bảy at the end of the market, Aunt Hạnh at the communal house.',
    'clue-shop-1':
      'A page? Tí had it in one hand while buying sweets, then dashed off towards the market.',
    'bac-tu-clue-1': 'Ask Uncle Bảy and Aunt Hạnh as well. The whole hamlet keeps an eye on Tí.',
    'clue-repair-1':
      'Tí came by to pump up a tyre. Sweets in hand, page under one arm, and on to the communal house.',
    'clue-yard-1':
      'I saw Tí fold the page so it would not blow away, and stuff it somewhere behind, on the back.',
    'bac-tu-backpack-1': 'On Tí’s back? Then go and ask Tí, right there at the crossroads.',
    'backpack-1': 'On the back? Tí, did you look in your backpack again?',
    'backpack-2': 'I told you, I looked already! There is no way it could be in—',
    'fallen-1':
      'Ú barks way over in the market and Tí jumps sky-high! Look, the page fell out of the backpack!',
    'reunion-1': 'So it was in my backpack all along! Let’s not tell anybody about this one.',
    'reunion-2':
      'Too late, I already did! Three times round the hamlet, jumping as high as the roof…',
    'reunion-3':
      'Every page and every game! Take it to Uncle Tư’s counter, so the whole hamlet can see it!',
    'pin-it-1': 'Take the list to Uncle Tư’s counter. Quick, before the loudspeaker calls dinner!',
    'ending-1':
      '“What Is Fun in Our Hamlet?” Very good! I’ll pin it by the counter for all to see.',
    'ending-2':
      'You had the whole hamlet laughing all afternoon. Here, a postcard to remember it by.',
    'ending-3':
      'The loudspeaker is calling dinner! Home, or my mother will come all the way out here!',
    'ending-4': 'More tomorrow. But remember… don’t bother our dog friends!',
    'bac-tu-after-1':
      'The list still hangs right here. Everybody who comes in reads it and laughs.',
    'ti-after-1': 'Tomorrow we write a new list! First page: who can get up the earliest.',
    'na-after-1':
      'The dogs have all gone home to sleep. Let’s wander about, there is so much left to see.',
    'bay-hello-1':
      'Uncle Bảy mends bicycles! Squeaky wheels, a bell that won’t ring: bring them all to me.',
    'bay-hello-2':
      'I just fitted a new bell. Ride it along the dike road and ring it at every mark, will you?',
    'bay-thanks-1':
      'What a clear ring! I could hear every bit of it from the far end of the market.',
    'snack-1':
      'Fried cakes, dear? Oh, and could you take this bag to Grandpa Lái at the ferry landing?',
    'snack-2':
      'He has waited for passengers since morning and must be starving. West, to the end of the dike road.',
    'sau-waiting-1':
      'They are still hot. Take them to Grandpa Lái at the landing before they get cold.',
    'sau-thanks-1': 'Grandpa Lái liked my cakes? Then I will fry some more tomorrow!',
    'lai-hello-1':
      'The ferry won’t leave for a good while. Sit down and watch the water, it is cool here.',
    'lai-snack-1': 'Grandma Sáu’s fried cakes! Still hot, too. You really are quick on your feet.',
    'lai-snack-2':
      'Come by whenever you like. Sunset on the river is the prettiest thing in the hamlet.',
    'lai-after-1':
      'Bông likes to run round the football field over there. All it wants is somebody to run with.',
  },
  chapters: {
    prologue: {
      title: 'Prologue — School is out!',
      summary: 'Meet Tí and Na by the shop and get the list “What Is Fun in Our Hamlet?”.',
    },
    'chapter-1': {
      title: 'Chapter 1 — The whole hamlet wakes up',
      summary: 'Find the page the wind took, and get to know Uncle Tư.',
    },
    'chapter-2': {
      title: 'Chapter 2 — This lane leads to that one',
      summary: 'Na shows the shortcuts, and Mực leads to a hidden yard.',
    },
    'chapter-3': {
      title: 'Chapter 3 — Who is chasing whom?',
      summary: 'A race with Bông along a marked way.',
    },
    'chapter-4': {
      title: 'Chapter 4 — Uproar at the communal house',
      summary: 'Deliver things, give a ball back and help the yard settle down again.',
    },
    'chapter-5': {
      title: 'Chapter 5 — Before dinner time',
      summary:
        'Find the last page of the list and be back at the shop before the loudspeaker calls.',
    },
    epilogue: {
      title: 'Epilogue — A story for the corner shop',
      summary:
        'The list hangs by the counter, dinner is called, and the whole village stays open to you.',
    },
  },
  next: 'Next',
  done: 'Done',
  skip: 'Skip',
  nextKey: 'E',
  skipKey: 'Q',
  says: 'says:',
  title: 'Story',
};
