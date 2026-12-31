import { MathUtils } from 'three';
import type { PigDoing } from '../../data/livestock';
import { WASHING } from '../../game/entities/Figure/pigPoses';
import { createStance, Critter, stand, type Stance } from '../../game/entities/Livestock/Critter';
import { ARMS, DOWN } from '../../game/entities/Livestock/LoosePig';
import { PigPose, type PigMoment } from '../../game/entities/Livestock/PigPose';
import type { StockBody, StockShape } from '../../game/entities/Livestock/StockBody';
import { createRandom } from '../../utils/createRandom';
import type { Beast, Moment } from './herd';

/** What hens, ducks and pigs do on the stage, each by itself. */

const { sin, abs, PI } = Math;
const { damp, smoothstep, clamp } = MathUtils;

/** So far a stride takes them at a walk. */
const STRIDES = { fowl: 0.26, young: 0.11 } as const;
const isYoung = (shape: StockShape): boolean => shape === 'chick' || shape === 'duckling';

/** Walking on the spot, so many meters in a second. */
export function tread(body: StockBody, speed: number, dt: number): void {
  body.walk(speed * dt, isYoung(body.shape) ? STRIDES.young : STRIDES.fowl, dt);
}

type Set = (stance: Stance, now: Moment, body: StockBody, dt: number) => void;

/** One that holds itself as `set` says, and comes to it as softly as in the yard. */
export function poised(body: StockBody, set: Set): Beast {
  const id = body.shape === 'duck' || body.shape === 'duckling' ? 'duck' : 'chicken';
  const critter = new Critter(id, 0, { growth: 'grown', cock: false }, body, 0);
  const stance = createStance();
  return {
    body,
    act(now, dt) {
      stand(stance);
      set(stance, now, body, dt);
      critter.settle(dt, stance);
    },
  };
}

/** Three times into the ground, and then a look whether anybody is about. */
export const pecks: Set = (stance, { time }) => {
  const beat = (time * 1.7) % 4;
  stance.quick = true;
  if (beat < 3) stance.bow = abs(sin(beat * PI));
  else stance.look = sin(time * 2.3) * 0.7;
};

/** `from` on; what comes before that is standing about and looking. */
export const later =
  (from: number, set: Set): Set =>
  (stance, now, body, dt) => {
    if (now.at > from || now.deed === null) set(stance, now, body, dt);
    else stance.look = sin(now.time * 2.6) * 0.6;
  };

const CALM: PigMoment = {
  ...{ tired: 0, sits: false, roots: false, pulled: 0, bump: 0, slide: 0, watch: null },
};
const silent = (): void => undefined;
const SEED = 5;

interface Going {
  readonly doing: PigDoing;
  /** How fast it goes on the spot, and what else goes on in it. */
  readonly speed?: number;
  readonly moment?: Partial<PigMoment>;
}

/** A pig that is out: it holds itself as it does in the game, but stays where it is. */
export function pigOut(body: StockBody, going: (now: Moment) => Going): Beast {
  const pose = new PigPose(createRandom(SEED), silent);
  return {
    body,
    act(now, dt) {
      if (dt === 0) return;
      const { doing, speed = 0, moment } = going(now);
      // It comes from there, as far as its legs know.
      body.previousX = body.x + sin(body.yaw) * speed * dt;
      body.previousZ = body.z + Math.cos(body.yaw) * speed * dt;
      pose.step(dt, body, doing, moment ? { ...CALM, ...moment } : CALM);
    },
  };
}

/** Eyes shut under the brush, whiter with every stroke, and then off with it. */
export function washed(body: StockBody): Beast {
  body.mud = 0.8;
  return poised(body, (stance, { deed, at }, _body, dt) => {
    const { pours, scrubs, shakes } = WASHING;
    const under = deed === 'wash' && at > scrubs && at < shakes;
    const off = deed === 'wash' && at >= shakes && at < 0.96;
    const foam = under ? smoothstep(at, scrubs, shakes - 0.15) : 0;
    body.foam = damp(body.foam, foam, off ? 9 : 5, dt);
    body.mud = deed === 'wash' && at < pours ? 0.8 : deed === null ? 0 : damp(body.mud, 0, 1.8, dt);
    body.bank = damp(body.bank, under ? abs(sin(at * 26)) * 0.14 : 0, 9, dt);
    stance.shake = off ? 1 : 0;
    stance.shut = under;
    stance.bow = off ? 0 : 0.2;
    stance.wag = under ? 0.9 : 0.3;
  });
}

/** At the first touch it falls over, and at each of them its legs go. */
export function scratched(body: StockBody, side: 1 | -1): Beast {
  return poised(body, (stance, { deed, at }, _body, dt) => {
    const lies = deed === 'scratch' && at > 0.18 && at < 0.86;
    stance.lie = lies ? 1 : 0;
    stance.shut = lies;
    stance.wag = 1;
    body.flop = damp(body.flop, lies ? side : 0, 8, dt);
    body.kick = damp(body.kick, lies ? abs(sin(at * 13)) * 0.45 : 0, 10, dt);
  });
}

/** Snout down in the trough as soon as there is something in it; up at the wall before that. */
export function guzzles(body: StockBody, from: number): Beast {
  const { z } = body;
  return poised(body, (stance, { time, deed, at }, _body, dt) => {
    const eats = deed === null || at > from;
    body.rear = damp(body.rear, eats ? 0 : 1, 6, dt);
    // Up on the wall it comes closer.
    body.z = z + body.rear * 0.5;
    stance.quick = eats;
    stance.wag = 1;
    if (eats) stance.bow = time % 3.1 < 2.6 ? 0.74 + sin(time * 14) * 0.07 : 0.3;
    else stance.look = sin(time * 2) * 0.3;
  });
}

/** Across somebody's arms, and down on its feet as soon as they bend over with it. */
export function inArms(body: StockBody): Beast {
  const beast = pigOut(body, ({ deed, at }) =>
    deed === 'push' && at > 0.72 ? { doing: 'walks', speed: 0.7 } : { doing: 'held' },
  );
  return {
    body,
    act(now, dt) {
      const lowered = now.deed === 'push' ? smoothstep(now.lean, 0, 0.6) : 0;
      const gone = now.deed === 'push' ? clamp((now.at - 0.72) / 0.28, 0, 1) : 0;
      body.y = ARMS.high * (1 - lowered);
      body.z = -ARMS.ahead - DOWN.ahead * lowered - gone * 0.7;
      body.yaw = (PI / 2) * (1 - lowered);
      beast.act?.(now, dt);
    },
  };
}
