import {
  BufferGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type Camera,
} from 'three';
import { RACE_SIDES, type RaceSide } from '../../../../shared/boatRace';
import { RACE_BOAT, RACE_COLORS } from '../../../data/race';
import { RACE_WATER_LEVEL, type RaceBoat } from '../../pastimes/race/RaceBoat';
import { Later, type Works } from '../../../utils/Works';
import type { BoatSpot } from '../../pastimes/race/raceCourse';
import { ViewCuller } from '../../rendering/ViewCuller';
import { Wakes, type Plough } from '../River/Wakes';
import { carveDragon } from './dragon';
import { createRaceBoat } from './raceBoatModel';

/** From this far their shadows are smaller than the grain of the picture. */
const SHADOW = 55;
const REACH = 5.6;
/** How a boat rides on the river while it lies still. */
const SWELL = { height: 0.012, roll: 0.012 } as const;

/** Both boats on the water, each with the waves that it leaves behind it. */
export class RaceHulls {
  readonly object = new Group();
  readonly #boats: readonly RaceBoat[];
  readonly #hulls: readonly Mesh[];
  readonly #wakes = new Wakes(RACE_SIDES.length);
  readonly #ploughs: readonly Plough[];
  readonly #culler = new ViewCuller();
  readonly #spot: BoatSpot = { x: 0, z: 0, yaw: 0 };
  readonly #middle = new Vector3();
  /** From the boat to the world, for whoever and whatever is in it. */
  readonly #spaces: readonly Matrix4[];
  readonly #turns: readonly Quaternion[];

  constructor(boats: readonly RaceBoat[], works: Works) {
    this.#boats = boats;
    const wood = new MeshLambertMaterial({ vertexColors: true });
    this.#hulls = RACE_SIDES.map((side) => {
      const hull = new Mesh(new BufferGeometry(), wood);
      hull.name = `race-boat-${String(side)}`;
      hull.rotation.order = 'YXZ';
      hull.receiveShadow = true;
      return hull;
    });
    const dragon = new Later(carveDragon);
    works.soon(() => void dragon.get());
    for (const side of RACE_SIDES)
      works.soon(() => {
        const hull = this.#hulls[side];
        if (hull) hull.geometry = createRaceBoat(RACE_COLORS[side], dragon.get());
      });
    this.#spaces = this.#hulls.map(({ matrixWorld }) => matrixWorld);
    this.#turns = this.#hulls.map(({ quaternion }) => quaternion);
    this.#ploughs = boats.map(() => ({ x: 0, z: 0, speed: 0, beam: RACE_BOAT.beam }));
    this.object.name = 'race-boats';
    this.object.add(...this.#hulls, this.#wakes.object);
  }

  /** Call after the camera has been placed. */
  update(alpha: number, time: number, camera: Camera): void {
    this.#culler.set(camera);
    this.#hulls.forEach((hull, side) => {
      const [boat, plough] = [this.#boats[side], this.#ploughs[side]];
      if (!boat || !plough) return;
      const { x, z, yaw } = boat.at(alpha, this.#spot);
      const swell = Math.sin(time * 1.15 + side * 2) * SWELL.height;
      hull.position.set(x, RACE_WATER_LEVEL + swell, z);
      hull.rotation.set(boat.tiltAt(alpha), yaw, Math.sin(time * 0.93 + side) * SWELL.roll);
      hull.updateMatrixWorld(true);
      const away = this.#middle.copy(hull.position).distanceTo(camera.position);
      hull.visible = this.#culler.sees(this.#middle, REACH);
      hull.castShadow = away < SHADOW;
      const bow = RACE_BOAT.bow - 0.55;
      plough.x = x - Math.sin(yaw) * bow;
      plough.z = z - Math.cos(yaw) * bow;
      // Astern it hardly makes a wave.
      plough.speed = Math.max(boat.speed, 0);
    });
    this.#wakes.update(this.#ploughs, time, camera);
  }

  /** From a boat's own space to the world, as drawn last. */
  spaceOf(side: RaceSide): Matrix4 {
    return this.#spaces[side] ?? IDENTITY;
  }

  turnOf(side: RaceSide): Quaternion {
    return this.#turns[side] ?? UNTURNED;
  }
}

const IDENTITY = new Matrix4();
const UNTURNED = new Quaternion();
