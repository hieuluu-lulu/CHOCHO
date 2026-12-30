import { FIRST_SITTER } from '../../shared/baiChoi';

/**
 * Bài chòi: the cards, in the order in which the game counts them, and who sits in the huts. The
 * UI has the names of the cards and a verse for each. Lengths in meters, times in seconds; the
 * rules, with their times, are in `shared/baiChoi`.
 */

/** Three suits of nine: văn, vạn and sách. */
export const CHOI_CARDS = [
  ...(['am', 'hai', 'bung', 'tuong', 'ruot', 'ghe', 'lieu', 'mieng', 'goi'] as const),
  ...(['tro', 'bi', 'quang', 'moc', 'trot', 'chang', 'vung', 'bong', 'dieu'] as const),
  ...(['tu', 'ngheo', 'ga', 'sach', 'dum', 'buong', 'thua', 'dung', 'chua'] as const),
] as const;
export type ChoiCard = (typeof CHOI_CARDS)[number];

export const CHOI_SUITS = ['van', 'van-two', 'sach'] as const;
export type ChoiSuit = (typeof CHOI_SUITS)[number];
export const suitOf = (card: number): ChoiSuit => CHOI_SUITS[Math.floor(card / 9)] ?? 'van';

export const cardAt = (card: number | null): ChoiCard | null =>
  card === null ? null : (CHOI_CARDS[card] ?? null);

/** Who of the village sits in which hut, while none of the players does. */
export const CHOI_SITTERS = [
  { name: 'Mệ Thìa', seed: 8601 },
  { name: 'Chú Mẹo', seed: 8602 },
  { name: 'O Lài', seed: 8603 },
  { name: 'Cậu Sửu', seed: 8604 },
  { name: 'Mụ Đào', seed: 8605 },
  { name: 'Ông Mười', seed: 8606 },
  { name: 'O Bưởi', seed: 8607 },
  { name: 'Dượng Út', seed: 8608 },
] as const;
export const sitterName = (who: number): string => CHOI_SITTERS[who - FIRST_SITTER]?.name ?? '';

/** Anh Hiệu, who sings; whoever runs with the flags; and those who play for them. */
export const CHOI_HIEU = { name: 'Anh Hiệu', seed: 8611 } as const;
export const CHOI_RUNNER = { name: 'Bé Cam', seed: 8612 } as const;
export const CHOI_BAND = [
  { part: 'fiddle', seed: 8615 },
  { part: 'drum', seed: 8616 },
  { part: 'clappers', seed: 8617 },
] as const;

export const CHOI_CONFIG = {
  /** From this close to the foot of a hut one can go up into it. */
  join: 1.7,
  /** Whoever waits for the next round without a hut, and goes this far away, does not play. */
  far: 24,
  /** From the foot of a ladder to one's seat, or back; about half of it is the ladder itself. */
  climb: 1.4,
  /** While nobody plays anh Hiệu calls a card for those of the village so often. */
  idle: 11,
  /** From this close whoever stands by follows his verses, and until they are this far away. */
  heard: 12,
  lost: 14,
  /** Whoever brings the flags runs so fast, and takes so long to put one onto a post. */
  runner: 5.6,
  plants: 0.55,
  /** The player gets to the foot of their ladder at this pace. */
  pace: 4,
  /**
   * After this hour nobody begins another round, so that whoever plays gets home before it dawns;
   * and whatever is still on at the other one is broken off.
   */
  last: 790,
  over: 960,
} as const;

/** What is told of the game; the UI has the words. */
export type ChoiLine =
  /** Somebody else has called for a game; the player sits in a hut, and waits for the others. */
  | 'called'
  | 'waiting'
  /** All eight huts have somebody in them who plays; or it is too late for another round. */
  | 'full'
  | 'late'
  /** The cards are dealt; a verse is sung; the name has been said, and it is the player's card. */
  | 'ready'
  | 'listen'
  | 'mine'
  /** The player has struck: rightly, before the name was said, or for a card that is not theirs. */
  | 'flag'
  | 'early'
  | 'wrong'
  /** Somebody else has it; nobody has; the player has slept through theirs. */
  | 'theirs'
  | 'nobody'
  | 'missed'
  /** One more and it is won. */
  | 'last'
  | 'nextRound'
  | 'won'
  | 'lost'
  | 'brokenOff';
