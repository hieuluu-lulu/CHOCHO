/**
 * What has happened in the story so far. A flag, once set, stays set, and is written into saves:
 * never rename one, and only ever add to the end.
 */
export const STORY_FLAGS = [
  // The prologue and Chapter 1.
  'met-friends',
  'met-bac-tu',
  'page-found',
  'page-returned',
  // Chapter 2: Na's two shortcuts, and where Mực hides what it finds.
  'shortcuts-told',
  'shortcut-yard',
  'shortcut-house',
  'den-found',
  // Chapter 3: Tí's dare.
  'race-agreed',
  'race-told',
  // Chapter 4: a parcel, three hats and a ball.
  'parcel-taken',
  'parcel-delivered',
  'ball-found',
  'hat-steps',
  'hat-urn',
  'hat-tree',
  'yard-calm',
  // Chapter 5: the last page.
  'last-page-missing',
  'clue-shop',
  'clue-repair',
  'clue-yard',
  'page-fell',
  'last-page-found',
  'list-complete',
  // The ending.
  'list-pinned',
  // An errand beside the story: a snack for the ferryman.
  'snack-taken',
  'snack-delivered',
] as const;
export type StoryFlag = (typeof STORY_FLAGS)[number];
