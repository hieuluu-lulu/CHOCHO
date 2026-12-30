import { Group, MathUtils, Vector3, type Camera, type DataTexture } from 'three';
import { BICYCLE_CONFIG } from '../../../data/bicycle';
import { VILLAGE_RIDERS } from '../../../data/bikeRace';
import type { ExpressionId } from '../../../data/expressions';
import { FOLK_CONFIG } from '../../../data/folk';
import { sipAt } from '../../pastimes/bikes/Manner';
import type { Rider } from '../../pastimes/bikes/Rider';
import { ViewCuller } from '../../rendering/ViewCuller';
import { wrapAngle } from '../Fauna/AnimalBody';
import { FigureCrew } from '../Figure/FigureCrew';
import { figureMember } from '../Figure/figureMember';
import { jumpForJoy } from '../Figure/hidePoses';
import { cheerOn } from '../Figure/recessPoses';
import {
  drinkUp,
  READY_CRANK,
  sitInSaddle,
  swayOf,
  type Cycling,
  type Pedalling,
} from '../Figure/saddlePoses';
import { createFolkPose, travelling } from '../Folk/folkPoses';
import type { Gait } from '../Folk/WalkerCrew';
import { NameTag } from '../Friend/NameTag';
import { RaceBicycles, type BicyclePose } from './RaceBicycles';

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

const RADIUS = 1.6;
const STRIDE = 4.6;
/** Names are read from no farther than this, and hang so high over a child's head. */
const NAMES = { reach: 42, up: 1.5 } as const;
/** How fast the fastest of them go, for how far they lean over the bar. */
const FULL = 8;

/** How the race stands, as far as it can be seen of those who ride. */
export interface FieldMoment {
  /** Seconds since the flag; -Infinity without a race. */
  readonly time: number;
  /** Seconds since everybody was called to the podium; null while nobody is. */
  readonly honoured: number | null;
  /** Whether their names are to be read over their heads. */
  readonly named: boolean;
}

/** Chú Bảy, Tí, Na and Bờm on their bicycles, beside them, and on the podium. */
export class RidersView {
  readonly object = new Group();
  readonly #riders: readonly Rider[];
  readonly #crew: FigureCrew;
  readonly #bicycles: RaceBicycles;
  readonly #names: readonly NameTag[];
  readonly #gaits: Gait[];
  readonly #culler = new ViewCuller();
  readonly #pose = createFolkPose();
  readonly #spot = new Vector3();
  readonly #cycling: Mutable<Cycling> = {
    ...{ risen: 0, footed: 0, braced: 0, glance: 0, cheer: 0, spent: 0, clock: 0 },
  };
  readonly #pedalling: Mutable<Pedalling> = { crank: 0, steering: 0, effort: 0 };
  readonly #bicycle: BicyclePose = {
    ...{ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, lean: 0, steer: 0, crank: 0, rolled: 0 },
    ...{ parked: false, scale: 1 },
  };
  #outlineDistance = 60;
  #time = 0;

  constructor(riders: readonly Rider[], tones: DataTexture) {
    this.#riders = riders;
    this.#crew = new FigureCrew(
      'race-riders',
      VILLAGE_RIDERS.map(({ look }) => figureMember(look)),
      tones,
    );
    this.#bicycles = new RaceBicycles(
      VILLAGE_RIDERS.map(({ paint }) => paint),
      tones,
    );
    this.#names = VILLAGE_RIDERS.map(({ name, paint }) => new NameTag(name, paint));
    this.#gaits = riders.map(() => ({ stride: 0, pace: 0 }));
    this.object.name = 'race-field';
    this.object.add(this.#crew.object, this.#bicycles.object);
    for (const { object } of this.#names) if (object) this.object.add(object);
    this.object.visible = false;
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  step(dt: number): void {
    this.#time += dt;
    this.#riders.forEach(({ body, onBicycle }, index) => {
      const gait = this.#gaits[index];
      if (!gait) return;
      const step = onBicycle ? 0 : Math.hypot(body.x - body.previousX, body.z - body.previousZ);
      gait.stride += step * STRIDE;
      gait.pace = MathUtils.damp(gait.pace, Math.min(step / dt / 1.6, 1.7), 10, dt);
    });
  }

  /** Poses whoever can be seen. Call after the camera has been placed. */
  update(alpha: number, camera: Camera, moment: FieldMoment): void {
    this.#culler.set(camera);
    let [nearest, bicycle] = [Infinity, Infinity];
    this.#riders.forEach((rider, index) => {
      const look = VILLAGE_RIDERS[index]?.look;
      const tag = this.#names[index]?.object;
      if (tag) tag.visible = false;
      if (!look || rider.mood === 'gone') {
        this.#crew.hide(index);
        this.#bicycles.hide(index);
        return;
      }
      const { lerp } = MathUtils;
      const { body } = rider;
      const x = lerp(body.previousX, body.x, alpha);
      const y = lerp(rider.previousY, rider.y, alpha);
      const z = lerp(body.previousZ, body.z, alpha);
      const yaw = body.previousFacing + wrapAngle(body.facing - body.previousFacing) * alpha;
      const spot = this.#spot.set(x, y + 0.6, z);
      const away = spot.distanceTo(camera.position);
      const seen = away < FOLK_CONFIG.draw && this.#culler.sees(spot, RADIUS);
      const crank = this.#crankOf(rider, alpha, look.scale);
      const sway = rider.onBicycle ? swayOf(crank, rider.risen) : 0;
      const parked = this.#putBicycle(rider, index, { x, y, z, yaw }, crank, sway, look.scale);
      if (seen || parked < FOLK_CONFIG.draw) bicycle = Math.min(bicycle, away);
      if (!seen) {
        this.#crew.hide(index);
        return;
      }
      nearest = Math.min(nearest, away);
      const [roll, pitch] = rider.onBicycle ? [rider.lean + sway, rider.pitch] : [0, 0];
      this.#crew.place(index, x, y, z, yaw, roll, pitch);
      this.#act(rider, index, crank, moment);
      this.#crew.pose(index, this.#pose);
      this.#crew.feel(index, this.#feeling(rider, moment), this.#time, away);
      if (tag && moment.named && away < NAMES.reach) {
        tag.visible = true;
        tag.position.set(x, y + NAMES.up * look.scale + 0.12, z);
      }
    });
    this.object.visible = Math.min(nearest, bicycle) < Infinity;
    this.#crew.object.visible = nearest < Infinity;
    this.#crew.setDetail(nearest < this.#outlineDistance, nearest < FOLK_CONFIG.shadow);
    this.#bicycles.show(bicycle < Infinity, bicycle < 26, bicycle < FOLK_CONFIG.shadow);
    // What they hold, and wear for winning, goes where their bones are now.
    if (nearest < Infinity) this.#crew.object.updateMatrixWorld(true);
  }

  get crew(): FigureCrew {
    return this.#crew;
  }

  dispose(): void {
    this.#crew.dispose();
    for (const name of this.#names) name.dispose();
  }

  /** Their feet go round as the wheels do; to wait, the right one is up and ready. */
  #crankOf({ previousRolled, rolled, footed }: Rider, alpha: number, scale: number): number {
    const turned =
      (MathUtils.lerp(previousRolled, rolled, alpha) * BICYCLE_CONFIG.pedalRatio) / scale;
    return turned + wrapAngle(READY_CRANK - turned) * footed;
  }

  /** On the road under them, or where they have parked it. Returns how far that is from them. */
  #putBicycle(
    rider: Rider,
    index: number,
    at: { x: number; y: number; z: number; yaw: number },
    crank: number,
    sway: number,
    scale: number,
  ): number {
    const pose = this.#bicycle;
    const { onBicycle, parked } = rider;
    if (onBicycle) Object.assign(pose, at);
    else {
      Object.assign(pose, parked);
      pose.y = 0;
    }
    pose.pitch = onBicycle ? rider.pitch : 0;
    pose.lean = rider.lean + sway + rider.footed * 0.035;
    // The bar is turned as far as the bend is sharp; on the pedals it goes from side to side.
    pose.steer = MathUtils.clamp(rider.lean * 1.4, -0.4, 0.4) - sway * 0.8;
    pose.crank = crank;
    pose.rolled = rider.rolled;
    pose.parked = !onBicycle;
    pose.scale = scale;
    this.#bicycles.place(index, pose);
    return onBicycle ? 0 : Math.hypot(at.x - parked.x, at.z - parked.z);
  }

  #act(rider: Rider, index: number, crank: number, { time, honoured }: FieldMoment): void {
    const pose = this.#pose;
    const clock = this.#time + index * 1.7;
    const gait = this.#gaits[index] ?? { stride: 0, pace: 0 };
    travelling(gait, pose, clock);
    if (rider.onBicycle) {
      const how = this.#cycling;
      how.risen = rider.risen;
      how.footed = rider.footed;
      how.braced = time > -3 && time < 0.2 ? 1 : 0;
      how.glance = rider.glance === null ? 0 : Math.sin(rider.glance * Math.PI) ** 0.6;
      how.spent = rider.place !== null && rider.place > 1 ? 0.7 : 0;
      how.clock = clock;
      how.cheer = 0;
      const pedalling = this.#pedalling;
      pedalling.crank = crank;
      pedalling.steering = MathUtils.clamp(rider.lean * 2.4, -1, 1);
      pedalling.effort = Math.min(rider.speed / FULL, 1);
      pose.headYaw = 0;
      sitInSaddle(pose, pedalling, how, 1);
      return;
    }
    if (rider.mood !== 'stands' || honoured === null) return;
    const sip = sipAt(honoured - index * 0.25);
    if (sip !== null) drinkUp(pose, sip, 1);
    else if (rider.place === 1) jumpForJoy(pose, clock);
    else cheerOn(pose, clock * 1.4);
  }

  #feeling(rider: Rider, { time, honoured }: FieldMoment): ExpressionId {
    if (rider.glance !== null) return 'laughing';
    if (rider.mood === 'stands') return honoured !== null && rider.place === 1 ? 'proud' : 'happy';
    if (rider.mood === 'waits') return time > -3.5 ? 'determined' : 'eager';
    if (rider.mood !== 'races') return 'happy';
    // Chú Bảy has all the time in the world.
    if (rider.who === this.#riders[0]?.who) return 'happy';
    return rider.risen > 0.4 ? 'straining' : 'determined';
  }
}
