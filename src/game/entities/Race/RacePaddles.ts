import { Group, MathUtils, Mesh, MeshLambertMaterial, Quaternion, Vector3, type Bone } from 'three';
import { isPort, RACE_BOAT, RACE_COLORS, seatAt } from '../../../data/race';
import type { RaceSide } from '../../../../shared/boatRace';
import type { BoatRace } from '../../pastimes/race/BoatRace';
import type { RaceHand } from '../../pastimes/race/RaceCrew';
import { createPaddle, PADDLE_LENGTH } from '../Pastimes/HandPaddle';
import { DustPuffs } from '../Effects/DustPuffs';
import { RigidCrew } from '../River/rigidCrew';
import { WaterRings } from '../River/WaterRings';
import type { RaceCrewView } from './RaceCrewView';
import type { RaceHulls } from './RaceHulls';
import { createSteeringOar, STEERING } from './raceBoatModel';

const UP = new Vector3(0, 1, 0);
/** Laid down along the bow side of the seat, on the benches; and the oar with its blade in the air. */
const LAID = new Vector3(0, 0.02, -1).normalize();
const SHIPPED = new Vector3(0.24, 0.5, 1.7);
/** Whoever is large has a longer one. */
const LONGER = 0.92;
/** Water flies from where a blade goes in, and a ring runs out from there. */
const SPRAY = { drops: 4, size: 0.1, color: '#EAF6F4' } as const;
const RINGS = { time: 1.4, size: 0.58 } as const;
/** A blade this high over the river has not touched it. */
const DRY = 0.55;

/** Sixteen paddles and two steering oars, in the hands of the crews; and the water at the blades. */
export class RacePaddles {
  readonly object = new Group();
  readonly #race: BoatRace;
  readonly #crew: RaceCrewView;
  readonly #hulls: RaceHulls;
  readonly #wood: RigidCrew;
  readonly #rings = new WaterRings('race-rings', 72, RINGS);
  readonly #drops: DustPuffs;
  readonly #grip = new Vector3();
  readonly #along = new Vector3();
  readonly #turn = new Quaternion();

  constructor(race: BoatRace, crew: RaceCrewView, hulls: RaceHulls, random: () => number) {
    this.#race = race;
    this.#crew = crew;
    this.#hulls = hulls;
    this.#drops = new DustPuffs(random, SPRAY.color);
    const wood = new MeshLambertMaterial({ vertexColors: true });
    const shapesOf = (side: RaceSide): Readonly<Record<'rows' | 'steers', Mesh>> => {
      const { trim } = RACE_COLORS[side];
      return {
        rows: new Mesh(createPaddle(trim), wood),
        steers: new Mesh(createSteeringOar(trim), wood),
      };
    };
    const shapes = [shapesOf(0), shapesOf(1)] as const;
    this.#wood = new RigidCrew(
      'race-paddles',
      // Whoever beats the drum has none; what hangs on their bone is never seen.
      race.hands.map(({ side, task }) => shapes[side][task === 'steers' ? 'steers' : 'rows']),
    );
    for (const { rows, steers } of shapes) {
      rows.geometry.dispose();
      steers.geometry.dispose();
    }
    this.object.name = 'race-paddles';
    this.object.add(this.#wood.object, this.#rings.object, this.#drops.object);
  }

  step(dt: number): void {
    this.#drops.step(dt);
  }

  /** Into everybody's hands, where they are now; `dips` while the drum has them all go in. */
  update(time: number, dips: boolean, shadow: boolean): void {
    this.#race.hands.forEach((hand, index) => {
      const bone = this.#wood.bones[index];
      if (bone) this.#place(hand, index, bone, dips);
    });
    this.#wood.setShadow(shadow);
    this.#rings.update(time);
    this.#drops.update();
  }

  dispose(): void {
    this.#wood.dispose();
    this.#rings.object.dispose();
  }

  #place(hand: RaceHand, index: number, bone: Bone, dips: boolean): void {
    const { side, task, seat } = hand;
    if (task === 'calls' || (seat !== null && this.#race.hasPlayer(side, seat))) {
      bone.scale.setScalar(0);
      return;
    }
    const scale = this.#crew.scaleOf(index);
    const held = hand.aboard > 0.95 && this.#take(hand, index);
    if (!held) this.#lay(hand);
    bone.scale.setScalar(task === 'rows' ? Math.max(scale * LONGER, 1) : 1);
    bone.position.copy(this.#grip);
    bone.quaternion.setFromUnitVectors(UP, this.#along);
    if (!dips || !held || task !== 'rows') return;
    const { x, y, z } = this.#grip.addScaledVector(this.#along, (PADDLE_LENGTH - 0.12) * scale);
    if (y > DRY) return;
    this.#rings.add(x, 0.05, z, 0.8 + (index % 3) * 0.12);
    this.#drops.burst(x, 0.04, z, SPRAY.drops, SPRAY.size);
  }

  /** From one fist to the other, or over the post that the oar lies on. Returns whether they do. */
  #take({ side, task, seat }: RaceHand, index: number): boolean {
    if (task === 'steers') {
      if (!this.#crew.fistOf(index, 'right', this.#grip)) return false;
      const { x, y, z } = STEERING.lock;
      const { clear } = this.#race.boats[side];
      this.#along.set(x, y, z).applyMatrix4(this.#hulls.spaceOf(side)).sub(this.#grip).normalize();
      // At the pier it is held upright, like a staff, out of everybody's way.
      this.#along.lerp(UP, 1 - clear).normalize();
      this.#grip.addScaledVector(this.#along, -MathUtils.lerp(HANDLE.upright, HANDLE.out, clear));
      return true;
    }
    const port = isPort(seat ?? 0);
    const above = this.#crew.fistOf(index, port ? 'right' : 'left', this.#grip);
    const below = this.#crew.fistOf(index, port ? 'left' : 'right', this.#along);
    if (!above || !below) return false;
    this.#along.sub(this.#grip).normalize();
    return true;
  }

  /** In the boat, while whoever rows or steers with it is ashore, or too far off to be seen. */
  #lay({ side, task, seat }: RaceHand): void {
    const space = this.#hulls.spaceOf(side);
    this.#turn.copy(this.#hulls.turnOf(side));
    if (task === 'steers') {
      const { x, y, z } = STEERING.lock;
      this.#grip.copy(SHIPPED);
      this.#along.set(x, y, z).sub(this.#grip).normalize().applyQuaternion(this.#turn);
    } else {
      const { x, z } = seatAt(seat ?? 0);
      this.#grip.set(x * 0.62, RACE_BOAT.seat + 0.03, z + 0.62);
      this.#along.copy(LAID).applyQuaternion(this.#turn);
    }
    this.#grip.applyMatrix4(space);
  }
}

/** So much of the steering oar is before the hand that is farther out on it. */
const HANDLE = { out: 0.5, upright: 0.78 } as const;
