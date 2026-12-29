import { MathUtils } from 'three';
import type { RaceState } from '../../../../shared/boatRace';
import { Walker } from '../group/Walker';
import type { RaceBoat } from './RaceBoat';
import type { Onlooker, RacePlace } from './RacePlace';

/** A boat this close, in meters, has somebody beside themselves; and from this far they look up. */
const NEAR = { wild: 16, looks: 42 } as const;
const CHEER = 3.2;
/** They cheer at the start as well, and once somebody has won, for so many seconds. */
const LASTS = { start: 3, won: 6 } as const;

/** Somebody on the bank who watches the race. */
export class RaceFan {
  readonly look: Onlooker;
  readonly walker: Walker<never>;
  /** How carried away they are, from 0 to 1. */
  zeal = 0;

  constructor(who: number, look: Onlooker) {
    this.look = look;
    this.walker = new Walker<never>(who, look);
  }
}

/** Old and young on the bank and on the dike: the nearer the boats come, the louder they are. */
export class RaceCrowd {
  readonly fans: readonly RaceFan[];
  /** Seconds that something goes on for which everybody cheers. */
  #stir = 0;

  constructor({ crowd }: RacePlace) {
    this.fans = crowd.map((look, index) => new RaceFan(index, look));
  }

  /** Off they go; or somebody has won. */
  stir(what: keyof typeof LASTS): void {
    this.#stir = LASTS[what];
  }

  step(dt: number, state: RaceState | null, boats: readonly RaceBoat[]): void {
    this.#stir = Math.max(this.#stir - dt, 0);
    const races = state?.phase === 'race';
    for (const fan of this.fans) {
      const { walker } = fan;
      walker.step(dt);
      let [nearest, x, z] = [Infinity, 0, 0];
      for (const boat of boats) {
        boat.inside(MIDDLE, SPOT);
        const away = Math.hypot(SPOT.x - walker.body.x, SPOT.z - walker.body.z);
        if (away < nearest) [nearest, x, z] = [away, SPOT.x, SPOT.z];
      }
      const close = 1 - MathUtils.smoothstep(nearest, NEAR.wild, NEAR.looks);
      const goal = Math.max(races ? 0.25 + close * 0.75 : 0, this.#stir > 0 ? 0.35 + close : 0);
      fan.zeal = MathUtils.damp(fan.zeal, Math.min(goal, 1), CHEER, dt);
      // They follow the boats with their eyes, and with all of themselves.
      if (races && walker.mood === 'idle') walker.turnTo(x, z, dt * 0.5);
    }
  }
}

const MIDDLE = { x: 0, z: 0 } as const;
const SPOT = { x: 0, y: 0, z: 0 };
