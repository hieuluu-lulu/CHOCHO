import { Color, Group, MathUtils, Vector3, type Camera } from 'three';
import { createFolkLook, FOLK_CONFIG as CONFIG } from '../../../data/folk';
import { QUALITY_PRESETS } from '../../../data/settings';
import type { Spot } from '../../navigation/Spot';
import { ViewCuller } from '../../rendering/ViewCuller';
import type { FolkSystem } from '../../systems/FolkSystem';
import type { Later, Works } from '../../../utils/Works';
import type { Surf } from '../../world/Area';
import { createToneRamp } from '../celShading';
import { wrapAngle } from '../Fauna/AnimalBody';
import { FigureCrew } from '../Figure/FigureCrew';
import { AFLOAT } from './bathing';
import type { Folk } from './Folk';
import { feelingOf, recites } from './folkFeelings';
import { folkMember } from './folkFace';
import { createFolkPose, poseFolk } from './folkPoses';
import { lookUp } from './lookUp';
import { UMBRELLA_GRIP, Umbrellas } from '../Weather/Umbrellas';
import { pourOf, SPRINKLER } from './watering';
import { WaterSpray } from './WaterSpray';

/** Somebody who is left out is under the ground. */
const OUT_OF_SIGHT = -40;
/** From farther away than this nobody sees drops of water, which fall to this height. */
const SPRAY = { reach: 34, floor: 0.16 } as const;
/** More umbrellas than these are never in the picture at once. */
const UMBRELLAS = 72;
const NO_LAMP = new Color(1, 1, 1);
/** Room round where they stand for all that they are and hold. */
const ALL_ROUND = 1.8;

/** Shows the crowd: every group is one crew, two draw calls, and is left out when out of sight. */
export class FolkView {
  readonly object = new Group();
  /** What there is to see in the sky, over there; null while there is nothing. */
  sight: Spot | null = null;
  readonly #folk: FolkSystem;
  /** The sea that some of them bathe in. */
  readonly #surf: Surf | null;
  readonly #crews: readonly {
    /** Shaped when somebody first sees them, unless there was time before that. */
    readonly crew: Later<FigureCrew>;
    readonly scales: readonly number[];
    /** Whether there is a light on them that is out again in the next frame. */
    lit: boolean;
  }[];
  readonly #tones = createToneRamp();
  readonly #culler = new ViewCuller();
  readonly #pose = createFolkPose();
  readonly #around = { center: new Vector3(), radius: 0 };
  readonly #spray: WaterSpray;
  readonly #umbrellas: Umbrellas;
  readonly #hand = new Vector3();
  readonly #rose = new Vector3();
  readonly #ahead = new Vector3();
  readonly #nearest = new Vector3();
  #outlineDistance: number = QUALITY_PRESETS.high.outlineDistance;

  /** Whoever is in sight of `opening`, where the game begins, is there from the first moment. */
  constructor(folk: FolkSystem, surf: Surf | null, works: Works, opening: Spot) {
    this.#folk = folk;
    this.#surf = surf;
    this.object.name = 'folk';
    this.#crews = folk.groups.map(({ group, people }) => {
      const looks = group.people.map((person) => createFolkLook(person));
      const crew = works.later(() => {
        const members = looks.map((look) => folkMember(look));
        const shaped = new FigureCrew(`folk-${group.id}`, members, this.#tones);
        this.object.add(shaped.object);
        return shaped;
      });
      const { center, radius } = this.#gather(people);
      const away = Math.hypot(center.x - opening.x, center.z - opening.z) - radius;
      if (away < CONFIG.draw && !group.household) works.soon(() => void crew.get());
      return { crew, scales: looks.map(({ scale }) => scale), lit: false };
    });
    this.#spray = new WaterSpray(folk.doing('water').length);
    this.#umbrellas = new Umbrellas(UMBRELLAS, this.#tones);
    this.object.add(this.#spray.object, this.#umbrellas.object);
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  /**
   * Poses whoever the camera can see, `alpha` of the way between the last two steps. `lightAt` knows
   * the lamps of the houses; if `everywhere`, it lights those out of doors as well.
   */
  update(
    alpha: number,
    time: number,
    camera: Camera,
    lightAt: ((spot: Vector3) => Color) | null = null,
    everywhere = false,
  ): void {
    const { lerp } = MathUtils;
    this.#culler.set(camera);
    this.#spray.begin();
    this.#umbrellas.begin();
    this.#folk.groups.forEach(({ group, people }, index) => {
      const shown = this.#crews[index];
      if (!shown) return;
      const { scales } = shown;
      const { center, radius } = this.#gather(people);
      const away = Math.max(center.distanceTo(camera.position) - radius, 0);
      const draw = group.household === true ? CONFIG.indoors : CONFIG.draw;
      const seen = radius > 0 && away < draw && this.#culler.sees(center, radius);
      if (seen || shown.crew.ready) shown.crew.get().object.visible = seen;
      if (!seen) return;
      const crew = shown.crew.get();
      crew.setDetail(away < this.#outlineDistance * 0.6, away < CONFIG.shadow);
      if (lightAt && everywhere) crew.setLight(lightAt(this.#nearestTo(camera, people)));
      else if (group.household === true && lightAt) crew.setLight(lightAt(center));
      else if (shown.lit) crew.setLight(NO_LAMP);
      shown.lit = everywhere;
      people.forEach((person, number) => {
        const yaw = person.previousYaw + wrapAngle(person.yaw - person.previousYaw) * alpha;
        const x = lerp(person.previousX, person.x, alpha);
        const y = lerp(person.previousY, person.y, alpha);
        const z = lerp(person.previousZ, person.z, alpha);
        const { position: eye } = camera;
        const crowded =
          Math.hypot(x - eye.x, z - eye.z) < CONFIG.crowding && Math.abs(y + 0.8 - eye.y) < 1.6;
        const hidden = crowded || person.home;
        crew.place(number, x, hidden ? OUT_OF_SIGHT : y, z, yaw);
        const deep = this.#waterOver(person, x, y, z, time) / (scales[number] ?? 1);
        poseFolk(person, this.#pose, time, deep);
        const { sight } = this;
        if (sight) lookUp(person, this.#pose, sight.x, sight.z, 1);
        crew.pose(number, this.#pose);
        if (!hidden) {
          const near = Math.hypot(x - eye.x, y + 1 - eye.y, z - eye.z);
          crew.feel(number, feelingOf(person), time, near, recites(person));
        }
        if (away < SPRAY.reach && !hidden) this.#sprinkle(crew, number, person, y);
        if (person.shielded > 0.02 && !hidden) {
          crew.spotOn(number, 'left-forearm', UMBRELLA_GRIP, this.#hand);
          const { placement, shielded } = person;
          this.#umbrellas.hold(placement.seed, this.#hand, yaw, time, shielded);
        }
      });
    });
    this.#spray.end();
    this.#umbrellas.end();
  }

  /** Where the one of them is who is nearest to the camera. */
  #nearestTo({ position }: Camera, people: readonly Folk[]): Vector3 {
    const nearest = this.#nearest.setScalar(OUT_OF_SIGHT);
    let least = Infinity;
    for (const { home, x, y, z } of people) {
      const away = Math.hypot(x - position.x, z - position.z);
      if (home || away >= least) continue;
      least = away;
      nearest.set(x, y, z);
    }
    return nearest;
  }

  /** Round whoever of a group is to be seen, as high up a hill as they are; nothing if nobody is. */
  #gather(people: readonly Folk[]): { readonly center: Vector3; readonly radius: number } {
    let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
    let [minZ, maxZ] = [Infinity, -Infinity];
    for (const { home, x, y, z } of people) {
      if (home) continue;
      [minX, maxX] = [Math.min(minX, x), Math.max(maxX, x)];
      [minY, maxY] = [Math.min(minY, y), Math.max(maxY, y)];
      [minZ, maxZ] = [Math.min(minZ, z), Math.max(maxZ, z)];
    }
    const around = this.#around;
    around.center.set((minX + maxX) / 2, (minY + maxY) / 2 + 0.9, (minZ + maxZ) / 2);
    around.radius =
      minX > maxX ? 0 : Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) / 2 + ALL_ROUND;
    return around;
  }

  /** How high the sea stands over the feet of somebody who bathes. */
  #waterOver({ placement }: Folk, x: number, y: number, z: number, time: number): number {
    if (!this.#surf || !AFLOAT.includes(placement.task)) return 0;
    return Math.max(this.#surf.heightAt(x, z, time) - y, 0);
  }

  /** Whoever waters the garden: the drops come out of the can wherever the hand holds it. */
  #sprinkle(crew: FigureCrew, number: number, person: Folk, floor: number): void {
    const share = pourOf(person);
    if (share <= 0) return;
    const { rose, neck } = SPRINKLER;
    crew.spotOn(number, 'right-forearm', rose, this.#rose);
    crew.spotOn(number, 'right-forearm', neck, this.#ahead);
    this.#ahead.subVectors(this.#rose, this.#ahead).normalize();
    this.#spray.pour(this.#rose, this.#ahead, floor + SPRAY.floor, share, person.clock);
  }

  dispose(): void {
    for (const { crew } of this.#crews) if (crew.ready) crew.get().dispose();
    this.#umbrellas.dispose();
    this.#tones.dispose();
  }
}
