import type { UiStrings } from './vi';

/**
 * English copy of the story. Lines are found by the same keys as the Vietnamese ones and keep to
 * the same limit of 120 characters. The friends call the player "you", which fits anybody.
 */
export const enStory: UiStrings['story'] = {
  speakers: { ti: 'Tí', na: 'Na', 'bac-tu': 'Uncle Tư' },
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
  },
  next: 'Next',
  done: 'Done',
  skip: 'Skip',
  nextKey: 'E',
  skipKey: 'Q',
  says: 'says:',
  title: 'Story',
  planned: 'Coming',
};
