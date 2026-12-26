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
  // Part Two, Chapter 6: an old photograph behind the list.
  'photo-noticed',
  'photo-seen',
  'photo-asked',
  // Chapter 7: what the two at the market remember, and where their corners of it are.
  'tale-sau',
  'tale-bay',
  'corner-school',
  'corner-bridge',
  // Chapter 8: both sides of an old quarrel.
  'tale-lai',
  'tale-tu',
  'photo-mended',
  // Chapter 9: a map that children drew.
  'carving-pagoda',
  'carving-egrets',
  'carving-lighthouse',
  'box-found',
  'box-told',
  // Chapter 10: who had the key all along.
  'key-found',
  'told-tu',
  'told-lai',
  // The ending of Part Two: a night by the river.
  'lantern-taken',
  'lamp-gate',
  'lamp-garden',
  'lamp-meadow',
  'lamp-landing',
  'box-opened',
  // What was slept on: the morning after the last evening of each part.
  'morning-after-list',
  'morning-after-box',
  // At home, where the player lives with their parents.
  'met-mother',
  'met-father',
] as const;
export type StoryFlag = (typeof STORY_FLAGS)[number];
