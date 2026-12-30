import { HEIST_CONFIG } from '../../../data/heist';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { walkerGoesHome, type Homegoer } from '../group/Homegoers';
import type { Stand } from '../group/Stand';
import { Walker } from '../group/Walker';

/** Somebody with one foot bare: hops about on the other, puts the sandal on, and is glad of it. */
export type VictimMood = 'hopping' | 'shoeing' | 'joy';

const { victim: VICTIM } = HEIST_CONFIG;
/** Room for somebody who hops, and how high they get over what lies there. */
const BODY = { radius: 0.25, step: 0.3, height: 1.4 } as const;

/** Somebody who waits by the path for what the dogs have carried off. */
export class Victim extends Walker<VictimMood> {
  readonly #world: CollisionWorld;
  readonly #random: () => number;
  #shod = false;
  #hop: number;
  #wail: number;
  #wailing = 0;

  constructor(who: number, home: Stand, world: CollisionWorld, random: () => number) {
    super(who, home, ['hopping']);
    this.#world = world;
    this.#random = random;
    this.#hop = VICTIM.hop.least + random() * VICTIM.hop.spread;
    this.#wail = random() * VICTIM.wails.least;
    this.stay('hopping');
  }

  /** Whether they have both sandals on. */
  get shod(): boolean {
    return this.#shod;
  }

  /** What they say just now: that a sandal is gone, or that it is back; the UI has the words. */
  get word(): 'lost' | 'found' | null {
    if (this.mood === 'joy') return 'found';
    return this.#wailing > 0 && !this.#shod ? 'lost' : null;
  }

  /** The dogs have been at it again, or nobody has seen how they were. */
  lose(): void {
    this.#shod = false;
  }

  /** One step. `found`: their pair is back in the basket. `player`: somebody who might help. */
  think(dt: number, found: boolean, player: Spot): void {
    this.step(dt);
    const { mood } = this;
    this.#wailing = Math.max(this.#wailing - dt, 0);
    if (mood === 'shoeing') {
      if (this.since > VICTIM.shoeing) this.stay('joy');
    } else if (mood === 'joy') {
      if (this.since > VICTIM.joy) this.go([this.home], this.home, 'idle', VICTIM.hop.pace);
    } else if (this.#shod) return;
    else if (found) {
      this.#shod = true;
      this.stay('shoeing');
    } else if (mood === 'idle') this.stay('hopping');
    else if (mood === 'hopping' && !this.walks) this.#wait(dt, player);
  }

  /** On one foot, to and fro; and whoever comes by is told all about it. */
  #wait(dt: number, player: Spot): void {
    const { hop, wails } = VICTIM;
    this.#hop -= dt;
    this.#wail -= dt;
    if (this.#wail <= 0 && this.body.awayFrom(player.x, player.z) < wails.reach) {
      this.#wail = wails.least + this.#random() * wails.spread;
      this.#wailing = wails.time;
    }
    // Twice as quickly as `step` turns them back to where they always look.
    if (this.#wailing > 0) this.turnTo(player.x, player.z, dt * 2);
    if (this.#hop > 0) return;
    this.#hop = hop.least + this.#random() * hop.spread;
    const { home, body } = this;
    const turn = this.#random() * Math.PI * 2;
    const away = body.awayFrom(home.x, home.z) > 0.1;
    const goal = away
      ? home
      : { x: home.x + Math.sin(turn) * hop.reach, z: home.z + Math.cos(turn) * hop.reach };
    const { radius, step, height } = BODY;
    if (!this.#world.isSegmentClear(body.x, body.z, goal.x, goal.z, radius, step, height)) return;
    this.go([goal], { ...goal, yaw: home.yaw }, 'hopping', hop.pace, 'hopping');
  }
}

/** On their way home they walk as well as they can, with one sandal or with two. */
export function victimGoesHome(victim: Victim): Homegoer {
  const goer = walkerGoesHome(victim);
  return {
    body: victim.body,
    home: victim.home,
    getReady(dt) {
      if (victim.mood === 'hopping') victim.stay('idle');
      return goer.getReady(dt);
    },
    setOut(way, pace, yaw) {
      goer.setOut(way, pace, yaw);
    },
    get arrived() {
      return goer.arrived;
    },
    comeBack() {
      goer.comeBack();
    },
    settle() {
      goer.settle?.();
    },
  };
}
