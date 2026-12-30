import { DITCH_CONFIG, ONLOOKERS as CONFIG } from '../../data/ditch';
import type { Word } from '../../data/words';
import type { Folk } from '../../game/entities/Folk/Folk';
import type { Spot } from '../../game/navigation/Spot';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import type { Voices } from '../../game/systems/Voices';
import type { DitchStage, Fallen } from '../DitchStage';
import { voiceOf } from '../life/voiceOf';
import { Helper, type Sitter } from './Helper';

export interface OnlookerSources {
  /** Whoever is out and about, children too. */
  readonly folk: readonly Folk[];
  readonly world: CollisionWorld;
  readonly ditch: DitchStage;
  readonly voices: Voices;
  readonly random: () => number;
  /** The people of the story laugh as well, so near and for so long. */
  readonly amuse: (at: Spot, reach: number, seconds: number) => void;
}

/** From eye to eye, over whatever hedge there is. */
const EYES = { theirs: 1.15, water: 0.5 } as const;
/** First they laugh, and then somebody thinks of helping. */
const SECOND_THOUGHT = 0.55;

/**
 * Everybody who sees somebody fall into a ditch: they turn round and laugh, children point, one of
 * them calls something, and if there is a grown-up close by, they come to the edge and hold out
 * both hands. The laughing goes on when it is over.
 */
export class Onlookers {
  readonly #sources: OnlookerSources;
  #helper: Helper | null = null;
  /** Whoever may need help, and how long until somebody thinks of that. */
  #waiting: { readonly sitter: Sitter; readonly self: boolean; left: number } | null = null;
  #call: { readonly word: Word; left: number } | null = null;

  constructor(sources: OnlookerSources) {
    this.#sources = sources;
  }

  /** Who is on their way to help, or at it; null for nobody. */
  get helper(): Folk | null {
    return this.#helper?.person ?? null;
  }

  /**
   * Ùm! Somebody has fallen in at a spot. `sitter` is whom a grown-up may pull out; null if that is
   * for a friend to do.
   */
  splashed(spot: Spot, who: Fallen, sitter: Sitter | null): void {
    const { random, amuse } = this.#sources;
    const seen = this.#seenFrom(spot);
    const { least, spread } = CONFIG.laugh;
    for (const person of seen) person.laugh(least + random() * spread, spot);
    amuse(spot, CONFIG.reach, least + spread / 2);
    if (who !== 'kid') this.#comment(seen, spot);
    if (sitter) this.#waiting = { sitter, self: who === 'self', left: SECOND_THOUGHT };
  }

  step(dt: number): void {
    const { voices } = this.#sources;
    if (this.#call && (this.#call.left -= dt) <= 0) {
      voices.say(this.#call.word, CONFIG.calls.lasts);
      this.#call = null;
    }
    this.#think(dt);
    const helper = this.#helper;
    if (!helper) return;
    helper.step(dt);
    if (!helper.over) return;
    this.#helper = null;
    this.#sources.ditch.await(0);
  }

  reset(): void {
    this.#helper = this.#waiting = this.#call = null;
  }

  /** Is there somebody who could give them a hand? */
  #think(dt: number): void {
    const waiting = this.#waiting;
    if (!waiting || (waiting.left -= dt) > 0) return;
    this.#waiting = null;
    const { folk, ditch, world, voices } = this.#sources;
    if (!waiting.sitter.sunk() || this.#helper) return;
    this.#helper = Helper.find(folk, waiting.sitter, ditch.ditches, world);
    if (!this.#helper) return;
    if (waiting.self) ditch.await(DITCH_CONFIG.wait);
    this.#call = null;
    const who = voiceOf(this.#helper.person);
    voices.say({ who, line: 'hand', tone: 'kind' }, CONFIG.calls.lasts);
  }

  /** A grown-up has something to say about it; children do if there is none. */
  #comment(seen: readonly Folk[], spot: Spot): void {
    const isChild = ({ placement }: Folk): boolean => placement.child === true;
    const nearest = (people: readonly Folk[]): Folk | null =>
      people.reduce<Folk | null>(
        (best, one) => (!best || away(one, spot) < away(best, spot) ? one : best),
        null,
      );
    const elder = nearest(seen.filter((person) => !isChild(person)));
    if (elder) this.#say({ who: voiceOf(elder), line: 'fell', tone: 'kind' });
    else if (seen.length > 0) this.#say({ who: 'kids', line: 'giggle', tone: 'kind' });
  }

  #say(word: Word): void {
    this.#call = { word, left: CONFIG.calls.after };
  }

  #seenFrom(spot: Spot): Folk[] {
    const { folk, world } = this.#sources;
    const water = { x: spot.x, y: EYES.water, z: spot.z };
    return folk.filter((person) => {
      if (person.home || person.waking || person.ease === null) return false;
      if (away(person, spot) > CONFIG.reach) return false;
      const eyes = { x: person.x, y: person.y + EYES.theirs, z: person.z };
      return world.hasLineOfSight(eyes, water);
    });
  }
}

const away = (one: Spot, other: Spot): number => Math.hypot(one.x - other.x, one.z - other.z);
