import { Group, MathUtils, Vector3, type Camera, type DataTexture } from 'three';
import { createFolkLook, FOLK_CONFIG } from '../../../data/folk';
import { RIVER_CONFIG } from '../../../data/river';
import { ViewCuller } from '../../rendering/ViewCuller';
import type { Boat } from '../../river/Boat';
import { SAIL_BOAT_STERN } from '../../world/kit/marketBoat';
import { MARKET_OARS, type FleetShapes } from '../../world/kit/riverFleet';
import { createToneRamp } from '../celShading';
import { wrapAngle } from '../Fauna/AnimalBody';
import { FigureCrew } from '../Figure/FigureCrew';
import { holdUmbrella } from '../Figure/stormPoses';
import { folkMember } from '../Folk/folkFace';
import {
  createFolkPose,
  rowing,
  seatedInBoat,
  travelling,
  wave,
  type FolkPose,
} from '../Folk/folkPoses';
import { OAR, OarGrip } from '../Pastimes/oarGrip';
import { UMBRELLA_GRIP, Umbrellas } from '../Weather/Umbrellas';
import { RigidCrew } from './rigidCrew';

/** Height of the water that they float on. */
const WATER = 0.05;
const BOB = { height: 0.026, rate: 1.5 } as const;
const ROLL = { angle: 0.028, rate: 1.05 } as const;
/** A boat under sail leans away from the wind. */
const HEEL = 0.075;
/** With every stroke the bow comes up a little. */
const PITCH = 0.014;
/** Farther off than this the haze has swallowed a boat. */
const DRAW = 100;
const RADIUS = 4.4;
/** Oars, two to a boat, follow the boats in the list of what is drawn. */
const OARS = 2;
/** Whoever comes along sits on one half of the board: there is room for a passenger. */
const { guest: GUEST } = RIVER_CONFIG.seats;
const STANDING = { stride: 0, pace: 0 } as const;
/** In the rain, while their boat lies still, they sit down with an umbrella, in so many seconds. */
const SHELTER = { time: 1.1, still: 0.05 } as const;

interface Hand {
  readonly boat: Boat;
  readonly helm: number;
  readonly guest: number | null;
  readonly grip: OarGrip | null;
  /** How far out of its rest the arm is that waves. */
  wave: number;
  /** How far their umbrellas are up, from 0 to 1. */
  shielded: number;
}

/**
 * The boats that go about on the river, and who is in them: all hulls and oars hang on the bones
 * of one shape, and the people are one crew. What the camera cannot see is left out boat by boat.
 */
export class FleetView {
  readonly object = new Group();
  readonly #hands: readonly Hand[];
  readonly #fleet: RigidCrew;
  readonly #crew: FigureCrew;
  readonly #tones: DataTexture = createToneRamp();
  readonly #culler = new ViewCuller();
  readonly #pose = createFolkPose();
  readonly #spot = new Vector3();
  readonly #umbrellas: Umbrellas;
  #time = 0;

  constructor(boats: readonly Boat[], { hulls, oar }: FleetShapes) {
    this.object.name = 'river-fleet';
    const people: ReturnType<typeof createFolkLook>[] = [];
    this.#hands = boats.map((boat) => {
      const { craft, seed, guest } = boat.plan;
      const rows = craft === 'market';
      const look = createFolkLook({ seed, task: 'chat', hat: 'leaf', hold: 'none' });
      const helm = people.push(look) - 1;
      const child = seed % 4 === 0;
      const second = guest
        ? people.push(
            createFolkLook({
              seed: seed + 40,
              task: 'chat',
              hat: child ? 'none' : 'leaf',
              hold: 'none',
              child,
              old: !child && seed % 3 === 0,
            }),
          ) - 1
        : null;
      const grip = rows ? new OarGrip(MARKET_OARS, look.scale) : null;
      return { boat, helm, guest: second, grip, wave: 0, shielded: 0 };
    });
    this.#umbrellas = new Umbrellas(people.length, this.#tones);
    this.#fleet = new RigidCrew('river-boats', [
      ...hulls,
      ...boats.flatMap(() => Array.from({ length: OARS }, () => oar)),
    ]);
    // The oars go along with their boat.
    boats.forEach((_, index) => {
      for (const side of [0, 1]) {
        const bone = this.#oarOf(index, side);
        if (bone) this.#fleet.bones[index]?.add(bone);
      }
    });
    this.#crew = new FigureCrew(
      'river-people',
      people.map((look) => folkMember(look)),
      this.#tones,
    );
    this.object.add(this.#fleet.object, this.#crew.object, this.#umbrellas.object);
  }

  /** Poses whatever the camera can see. Call after it has been placed; `wet` says that it rains. */
  update(alpha: number, time: number, camera: Camera, wet = false): void {
    const seconds = Math.max(time - this.#time, 0);
    this.#time = time;
    this.#culler.set(camera);
    let nearest = Infinity;
    this.#umbrellas.begin();
    this.#hands.forEach((hand, index) => {
      const { boat, helm, guest } = hand;
      const moves = (wet && boat.pace < SHELTER.still ? seconds : -seconds) / SHELTER.time;
      hand.shielded = MathUtils.clamp(hand.shielded + moves, 0, 1);
      const bone = this.#fleet.bones[index];
      if (!bone) return;
      const clock = time + index * 5.3;
      const x = MathUtils.lerp(boat.previousX, boat.x, alpha);
      const z = MathUtils.lerp(boat.previousZ, boat.z, alpha);
      const away = Math.hypot(x - camera.position.x, z - camera.position.z);
      const seen =
        !boat.away && away < DRAW && this.#culler.sees(this.#spot.set(x, 1.6, z), RADIUS);
      bone.scale.setScalar(seen ? 1 : 0);
      if (!seen) {
        this.#crew.hide(helm);
        if (guest !== null) this.#crew.hide(guest);
        return;
      }
      nearest = Math.min(nearest, away);
      const stroke = MathUtils.lerp(boat.previousStroke, boat.stroke, alpha);
      const sails = boat.plan.craft === 'sail';
      bone.position.set(x, WATER + Math.sin(clock * BOB.rate) * BOB.height, z);
      bone.rotation.set(
        sails ? Math.sin(clock * 0.8) * 0.02 : Math.cos(stroke) * PITCH * boat.pace,
        MathUtils.lerp(boat.previousYaw, boat.yaw, alpha),
        Math.sin(clock * ROLL.rate) * ROLL.angle - (sails ? HEEL * (0.4 + boat.pace * 0.6) : 0),
        'YXZ',
      );
      bone.updateMatrixWorld(true);
      const near = boat.manned && away < FOLK_CONFIG.draw;
      const greets = boat.greeting > 0.35 ? 1 : 0;
      hand.wave = MathUtils.damp(hand.wave, greets, 7, seconds);
      this.#poseHelm(hand, index, stroke, clock, near);
      const feels = hand.wave > 0.3 ? 'happy' : boat.moored ? 'calm' : 'busy';
      if (near) this.#crew.feel(helm, feels, time, away);
      if (guest === null) return;
      if (!near) {
        this.#crew.hide(guest);
        return;
      }
      travelling(STANDING, this.#pose, clock + 11);
      seatedInBoat(this.#pose, 0.12, clock, 1);
      this.#greet(hand, bone.rotation.y);
      const up = MathUtils.smoothstep(hand.shielded, 0, 1);
      if (up > 0) holdUmbrella(this.#pose, clock + 11, up);
      this.#seat(guest, bone, GUEST.x, GUEST.y - 0.14, GUEST.z);
      this.#crew.pose(guest, this.#pose);
      this.#shield(guest, bone.rotation.y, up);
      this.#crew.feel(guest, hand.wave > 0.3 ? 'happy' : 'calm', time, away);
    });
    this.#umbrellas.end();
    this.object.visible = nearest < Infinity;
    this.#fleet.setShadow(nearest < FOLK_CONFIG.shadow);
    this.#crew.setDetail(nearest < FOLK_CONFIG.shadow, nearest < FOLK_CONFIG.shadow);
  }

  /** Where the tip of a blade is in the world, as it was last drawn. */
  bladeAt(index: number, side: 0 | 1, out: Vector3): Vector3 | null {
    const bone = this.#oarOf(index, side);
    if (!bone) return null;
    return bone.localToWorld(out.set(0, OAR.length - OAR.blade / 2, 0));
  }

  dispose(): void {
    this.#fleet.dispose();
    this.#crew.dispose();
    this.#umbrellas.dispose();
    this.#tones.dispose();
  }

  #oarOf(index: number, side: number) {
    return this.#fleet.bones[this.#hands.length + index * OARS + side];
  }

  /** At the oars or by the sheet, or standing about while the boat lies at a landing. */
  #poseHelm(hand: Hand, index: number, stroke: number, clock: number, near: boolean): void {
    const { boat, helm, grip } = hand;
    const bone = this.#fleet.bones[index];
    if (!bone) return;
    const pose = this.#pose;
    travelling(STANDING, pose, clock);
    const rows = boat.plan.craft === 'market';
    const up = MathUtils.smoothstep(hand.shielded, 0, 1);
    const busy = rows && !boat.moored && up === 0;
    if (busy) {
      const at = pose.headYaw;
      rowing(pose, stroke);
      pose.headYaw = at * 0.4;
      grip?.hold(pose);
      if (hand.wave > 0.2) grip?.ship(1);
    } else {
      grip?.ship(-1);
      grip?.ship(1);
    }
    if (!rows) seatedInBoat(pose, 0.1, clock, 1);
    else if (up > 0) seatedInBoat(pose, 0.12, clock, up);
    [-1, 1].forEach((side, place) => {
      const oar = this.#oarOf(index, place);
      if (!oar) return;
      oar.scale.setScalar(rows ? 1 : 0);
      const at = grip?.places[side as -1 | 1];
      if (!at) return;
      oar.position.copy(at.position);
      oar.quaternion.copy(at.quaternion);
    });
    bone.updateMatrixWorld(true);
    if (!near) {
      this.#crew.hide(helm);
      return;
    }
    this.#greet(hand, bone.rotation.y);
    const { y, z } = rows ? MARKET_OARS.stern : SAIL_BOAT_STERN;
    if (up > 0) holdUmbrella(pose, clock, up);
    this.#seat(helm, bone, rows ? 0 : 0.1, y, z);
    this.#crew.pose(helm, pose);
    this.#shield(helm, bone.rotation.y, up);
  }

  /** Puts an umbrella into the hand of somebody who has just been posed. */
  #shield(index: number, yaw: number, open: number): void {
    if (open < 0.02) return;
    this.#crew.object.updateWorldMatrix(true, true);
    this.#crew.spotOn(index, 'left-forearm', UMBRELLA_GRIP, this.#spot);
    this.#umbrellas.hold(index, this.#spot, yaw, this.#time, open);
  }

  /** Whoever has been waved at looks there and waves. */
  #greet({ boat, wave: share }: Hand, yaw: number): void {
    if (share < 0.01) return;
    const pose: FolkPose = this.#pose;
    const { x, z } = boat.greeter;
    const aside = wrapAngle(Math.atan2(boat.x - x, boat.z - z) - yaw);
    const { twist, head } = FOLK_CONFIG.greet;
    const turn = MathUtils.clamp(aside, -twist, twist) * share;
    pose.twist += turn;
    pose.headYaw = pose.headYaw * (1 - share) + MathUtils.clamp(aside - turn, -head, head) * share;
    wave({ wave: share, clock: this.#time, hold: 'none' }, pose);
  }

  /** Puts somebody where they belong in their boat, however it rolls. */
  #seat(
    index: number,
    bone: { localToWorld: (v: Vector3) => Vector3 } & { rotation: { y: number; z: number } },
    x: number,
    y: number,
    z: number,
  ): void {
    const spot = bone.localToWorld(this.#spot.set(x, y, z));
    this.#crew.place(index, spot.x, spot.y, spot.z, bone.rotation.y, bone.rotation.z);
  }
}
