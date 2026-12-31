import type { ExpressionId } from '../data/expressions';
import { STORY_LANTERN, type LanternKind } from '../data/fair';
import type { PlayerPresence } from '../game/entities/Dog/Dog';
import type { Visitor } from '../game/entities/Fauna/AnimalBody';
import type { PlayerMotion } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { EncounterSystem } from '../game/systems/EncounterSystem';
import type { NewsFeed } from '../game/systems/NewsFeed';
import type { PillionSystem } from '../game/systems/PillionSystem';
import type { RideSystem } from '../game/systems/RideSystem';
import type { StorySystem } from '../game/systems/StorySystem';
import type { Surf } from '../game/world/Area';
import type { BiteStage } from './BiteStage';
import type { DitchStage } from './DitchStage';
import { moodOf } from './moodOf';
import type { PastimeStage } from './PastimeStage';

/** The player as dogs, animals, people and their own animation see them. */
export type Presence = PlayerPresence & PlayerMotion & Visitor;

export interface PresenceSources {
  readonly player: PlayerController;
  readonly ride: RideSystem;
  readonly pillion: PillionSystem;
  readonly pastimes: PastimeStage;
  readonly bite: BiteStage;
  readonly ditch: DitchStage | null;
  readonly story: StorySystem;
  readonly encounters: EncounterSystem;
  readonly news: NewsFeed;
  readonly photo: { readonly mood: ExpressionId | null };
  readonly surf: Surf | null;
  /** The lantern in the player's hand. */
  readonly lantern: () => LanternKind | null;
  /** The clock that moves the sea. */
  readonly now: () => number;
}

/**
 * The player in one piece, on foot, in the saddle, behind a friend or in the middle of something.
 * It only reads, so the same object serves every step.
 */
export function createPresence({
  player,
  ride,
  pillion,
  pastimes,
  bite,
  ditch,
  story,
  encounters,
  news,
  photo,
  surf,
  lantern,
  now,
}: PresenceSources): Presence {
  const mind = { encounters, story, news, pastimes, photo };
  return {
    position: player.position,
    get x() {
      return player.position.x;
    },
    get z() {
      return player.position.z;
    },
    get facing() {
      return player.facing;
    },
    get speed() {
      return player.horizontalSpeed;
    },
    get horizontalSpeed() {
      return player.horizontalSpeed;
    },
    get grounded() {
      return player.grounded;
    },
    get afloat() {
      if (!player.swimming) return null;
      const { x, y, z } = player.position;
      return surf ? surf.heightAt(x, z, now()) - y : player.depth;
    },
    get plunging() {
      return player.plunging;
    },
    get ringed() {
      return player.ringed;
    },
    get riding() {
      return ride.riding || pillion.riding;
    },
    get crank() {
      return ride.latest?.crank ?? 0;
    },
    get steering() {
      return ride.latest?.steering ?? 0;
    },
    get cycling() {
      const race = pastimes.games.bikes?.pastime;
      return race?.rides === true ? race.manner : null;
    },
    get choi() {
      return pastimes.games.choi?.pastime.acting ?? null;
    },
    get sipping() {
      return pastimes.games.bikes?.pastime.manner.sipping ?? null;
    },
    get posture() {
      if (pillion.riding) return 'pillion';
      const { carries } = pastimes.system;
      return carries === 'standing' ? null : carries;
    },
    get laden() {
      // One from the fair is held up on its stick, and the round one hangs from a low hand.
      const held = (lantern() ?? STORY_LANTERN) !== STORY_LANTERN;
      return pastimes.gift !== null || pastimes.life.holds || held;
    },
    get gesture() {
      return pastimes.gesture;
    },
    get creeping() {
      return pastimes.games.creeps;
    },
    get heist() {
      return pastimes.games.heist?.acting ?? null;
    },
    get stock() {
      return pastimes.stock?.acting ?? null;
    },
    get race() {
      return pastimes.games.race?.pastime.moment ?? null;
    },
    get armful() {
      return pastimes.games.laden || pastimes.life.hugs;
    },
    get sweeping() {
      return pastimes.life.sweeping;
    },
    get arms() {
      return pastimes.arms;
    },
    get sowing() {
      return pastimes.board?.sowing ?? null;
    },
    get held() {
      return bite.holding;
    },
    get bank() {
      return ditch?.bank ?? null;
    },
    get tumbling() {
      return ditch?.tumbling ?? null;
    },
    get helping() {
      return pastimes.life.helping;
    },
    get weather() {
      return pastimes.life.downpour;
    },
    get mood() {
      return moodOf(mind);
    },
    // A dog that only runs away has no part in a run, and lets the runner pass. And all of them
    // let a procession pass with its drum, and whoever is in it.
    isFamiliarTo: ({ id, reaction }) =>
      story.isAtEase(id) || (reaction === 'flee' && encounters.kind === 'run') || pastimes.marches,
  };
}
