import type { Scolder } from './scolding';
import type { HostId, VisitLine } from './visit';

/**
 * What people call out to the player in passing, with no talk beginning: who says it, and which of
 * the lines it is. The words themselves are the UI's.
 */

/**
 * Whoever speaks: somebody who tells the player off, the novice, whoever sells, a child or
 * children of the village, the parents of a friend, the player's own belly, or they themselves: to
 * themselves, or, as `you`, out loud to others.
 */
export type WordBy =
  | (Scolder | 'tieu' | 'hang' | 'kid' | 'kids' | HostId)
  | ('belly' | 'self' | 'you')
  /** At the house of ông Cửu: the children who help, and those who wait for their sandals. */
  | ('cu-li' | 'be-rom' | 'me-nay' | 'o-lua' | 'duong-the')
  /** Whoever sells young animals; and a friend in the room, who is `child`. */
  | ('o-lanh' | 'friend');

export type WordLine =
  /** Told off: for a field, for mischief, once more, for the last time; and by mother, at home. */
  | ('greens' | 'rice' | 'tea' | 'sandal' | 'crash' | 'bell' | 'dog' | 'hens' | 'herd' | 'soaked')
  | ('again' | 'enough' | 'told' | 'forgiven' | 'pardoned')
  /** Hunger, and dinner: on the table, or kept under a cover for whoever comes late. */
  | ('hungry' | 'starving' | 'dinner' | 'kept')
  /** The pagoda's court has been swept. */
  | 'swept'
  /** A hat flies off, and is brought back; oranges roll away, and are gathered. */
  | ('hat' | 'hat-back' | 'oranges' | 'oranges-back')
  /** Tàu hũ đây! */
  | ('tofu' | 'tofu-eaten')
  /** Dark clouds, a call to everybody to run, the rain, a clap right overhead, and a rainbow. */
  | ('clouds' | 'storm' | 'rain' | 'thunder' | 'rainbow')
  /** Mượn xe: the question, to the village or to a friend, and the ways in which people say yes. */
  | ('bike-ask' | 'bike-ask-friend' | 'bike-yes' | 'bike-sure' | 'bike-careful' | 'bike-brakes')
  /** Nobody to ask; one of them is out already; somebody else has it, or gives no answer. */
  | ('bike-nobody' | 'bike-first' | 'bike-one' | 'bike-late' | 'bike-no-answer')
  /** Brought back, or asked after; and what is told between friends. */
  | ('bike-thanks' | 'bike-where' | 'bike-lent' | 'bike-back' | 'bike-recalled' | 'bike-home')
  /**
   * Into the ditch: whoever slips, whoever sees it, and whoever holds out a hand; a child that sits
   * in there, and is out again; and mother, about all that mud.
   */
  | ('slip' | 'fell' | 'giggle' | 'hand' | 'stuck' | 'pulled' | 'muddy')
  /** Lấy lại dép: a child on its way, and somebody whose sandal is gone, or back again. */
  | ('heist-lure' | 'heist-watch' | 'heist-sneak' | 'heist-run')
  | ('heist-lost-1' | 'heist-lost-2' | 'heist-lost-3')
  | ('heist-found-1' | 'heist-found-2' | 'heist-found-3')
  /**
   * Nuôi gà, vịt, heo: o Lành has young ones to sell; and what friends say who have looked after each
   * other's animals.
   */
  | ('stock-call' | 'stock-thanks' | 'stock-fed-chicken' | 'stock-fed-duck' | 'stock-fed-pig')
  | ('stock-washed' | 'stock-scratched' | 'stock-caught')
  /** At home in the lane of the friends, and as a guest there. */
  | VisitLine;

export interface Word {
  readonly who: WordBy;
  readonly line: WordLine;
  /** How it is said: shouted, kindly, or to oneself. */
  readonly tone: 'cross' | 'kind' | 'note';
  /** The friend it is about, by name; left out where it is about none. */
  readonly name?: string;
  /** Whose parents they are who say it, or which friend it is. */
  readonly child?: string;
}
