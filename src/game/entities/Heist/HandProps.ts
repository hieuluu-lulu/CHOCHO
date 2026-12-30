import { Quaternion, Vector3, type DataTexture, type Matrix4, type Object3D } from 'three';
import { PLAYER_COLORS } from '../../../data/playerColors';
import { STICK_GRIP } from '../Figure/barefootPoses';
import { HAND_DROP } from '../Player/playerRig';
import type { BoneOf } from './BoneOf';
import { createStick, createTwoFingers } from './fishShapes';
import { LooseThings } from './LooseThings';

/** So many can whistle at once, and so long is the stick. */
const WHISTLERS = 4;
const STICK = 0.98;

const at = new Vector3();
const size = new Vector3();
const turn = new Quaternion();

/** What is in a hand without being a sandal or a fish: a stick, and two fingers in a mouth. */
export class HandProps {
  readonly #things: LooseThings;
  /** How far the fist that has the stick is above the ground. */
  readonly #down: number;

  /** `scale` is that of whoever leans on the stick. */
  constructor(scale: number, tones: DataTexture) {
    this.#down = STICK_GRIP.y * scale;
    this.#things = new LooseThings(
      'heist-hands',
      [
        { geometry: createStick(STICK), line: 0.009 },
        ...Array.from({ length: WHISTLERS }, () => ({
          geometry: createTwoFingers(PLAYER_COLORS.skin),
          line: 0.008,
        })),
      ],
      tones,
    );
  }

  get object(): Object3D {
    return this.#things.object;
  }

  setDetail(outline: boolean, shadow: boolean): void {
    this.#things.setDetail(outline, shadow);
  }

  /** `leaning` has the stick in the left hand; the others have two fingers in their mouths. */
  update(
    leaning: BoneOf | null,
    whistlers: readonly number[],
    bonesOf: (who: number) => BoneOf | null,
  ): void {
    const fist = leaning?.('left-forearm') ?? null;
    if (fist) {
      const stick = this.#things.at(0);
      // Its tip stays on the ground below the hand, whatever he does.
      this.#toFist(stick, fist);
      stick.position.y -= this.#down;
      stick.quaternion.identity();
      stick.scale.setScalar(1);
    } else this.#things.hide(0);
    for (let index = 0; index < WHISTLERS; index += 1) {
      const who = whistlers[index];
      const hand = who === undefined ? null : (bonesOf(who)?.('right-forearm') ?? null);
      if (hand) this.#toFist(this.#things.at(1 + index), hand);
      else this.#things.hide(1 + index);
    }
  }

  dispose(): void {
    this.#things.dispose();
  }

  #toFist(thing: Object3D, forearm: Matrix4): void {
    forearm.decompose(at, turn, size);
    thing.position.set(0, -HAND_DROP, 0).applyMatrix4(forearm);
    thing.quaternion.copy(turn);
    thing.scale.copy(size);
  }
}
