import { Group, Vector3, type Camera } from 'three';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import { FleetView } from '../game/entities/River/FleetView';
import { Hyacinths } from '../game/entities/River/Hyacinths';
import { Wakes, type Plough } from '../game/entities/River/Wakes';
import { WaterRings } from '../game/entities/River/WaterRings';
import type { Spot } from '../game/navigation/Spot';
import { CALLS_BOAT } from '../../shared/motion';
import type { BoatRow } from '../../shared/village';
import { LANDINGS, RIVER_CONFIG as CONFIG, type Landing } from '../data/river';
import type { Boat } from '../game/river/Boat';
import type { Ferry } from '../game/pastimes/Ferry';
import { RiverTraffic } from '../game/river/RiverTraffic';
import type { AreaRiver } from '../game/world/Area';
import { MARKET_BOAT, SAIL_BOAT } from '../game/world/kit/marketBoat';
import { createRandom } from '../utils/createRandom';
import { AT_ONCE, type Works } from '../utils/Works';

/** Fixes how long the boats stay where, and how the drops fly. */
const RIVER_SEED = 7;
/** Half the width of the ferry's hull, and how far ahead of its middle its bow wave begins. */
const FERRY = { beam: 0.95, bow: 2.7 } as const;
/** From farther off than this nobody sees a drop, or hears an oar. */
const CLOSE = 26;
const EARSHOT = 14;
const DROPS = '#DDF0EC';

/** A friend, as far as the boats have to do with them. */
export interface RiverGuest {
  /** In which boat they sit, by its order; null in none. */
  readonly lift: number | null;
  /** How often they have rowed along with their paddle. */
  readonly strokes: number;
  /** For what they call, and from which landing: see `shared/motion`; and where they stand. */
  readonly calls: number;
  readonly feet: Spot;
}

/** Those with whom the player shares the river. */
export interface RiverCompany {
  readonly guests: readonly RiverGuest[];
  /** Where the window that keeps the boats has them now; null if that is this one. */
  readonly told: readonly Readonly<BoatRow>[] | null;
}

interface RiverSources {
  readonly river: AreaRiver;
  readonly ferry: Ferry | null;
  /** Oars go into the water here, close enough to be heard. */
  readonly onStroke: (spot: Spot) => void;
  /** What does not have to be made in the same breath as the rest. */
  readonly works?: Works;
}

/**
 * Everything that moves on the river of a scene besides the ferry itself: the boats on their
 * rounds, the waves that they and the ferry leave behind, the rings where oars dip in, and the
 * water hyacinth that drifts by.
 */
export class RiverStage {
  readonly object = new Group();
  readonly #traffic: RiverTraffic;
  /** Made before anybody looks, see `works`. */
  #fleet!: FleetView;
  readonly #wakes: Wakes;
  readonly #rings = new WaterRings('oar-rings', 48, { time: 1.7, size: 0.8 });
  readonly #drops: DustPuffs;
  readonly #plants: Hyacinths;
  readonly #ferry: Ferry | null;
  readonly #onStroke: RiverSources['onStroke'];
  /** The bows of all boats, and that of the ferry after them. */
  readonly #ploughs: Plough[];
  readonly #blade = new Vector3();
  /** Who has put the oars in since the last picture. */
  readonly #dips = new Set<number>();
  /** Whoever knows of friends who share the river sets this before every step. */
  company: RiverCompany | null = null;
  /** How often each friend had rowed along by the last step. */
  readonly #strokes = new WeakMap<RiverGuest, number>();
  /** Which way the ferry goes, whichever end of it is in front. */
  readonly #course = { x: -1, z: 0 };

  constructor({ river, ferry, onStroke, works = AT_ONCE }: RiverSources) {
    const { placement, fleet, drift } = river;
    this.#traffic = new RiverTraffic(placement, RIVER_SEED, ferry);
    this.#ferry = ferry;
    this.#onStroke = onStroke;
    const { boats } = this.#traffic;
    works.soon(() => {
      this.#fleet = new FleetView(boats, fleet);
      this.object.add(this.#fleet.object);
    });
    this.#ploughs = boats.map(({ plan }) => ({
      x: 0,
      z: 0,
      speed: 0,
      beam: (plan.craft === 'sail' ? SAIL_BOAT : MARKET_BOAT).beam,
    }));
    if (ferry) this.#ploughs.push({ x: 0, z: 0, speed: 0, beam: FERRY.beam });
    this.#wakes = new Wakes(this.#ploughs.length);
    this.#plants = new Hyacinths(drift, CONFIG.current);
    this.#drops = new DustPuffs(createRandom(RIVER_SEED), DROPS);
    this.object.name = 'river-life';
    this.object.add(
      this.#wakes.object,
      this.#plants.object,
      this.#rings.object,
      this.#drops.object,
    );
  }

  /** The boats, for whoever wants a lift. */
  get traffic(): RiverTraffic {
    return this.#traffic;
  }

  get boats(): readonly Boat[] {
    return this.#traffic.boats;
  }

  /**
   * One step, before anybody who sits in a boat is taken along. `listener` is where the player is,
   * and `called` the landing from which they call for a boat.
   */
  step(dt: number, listener: Spot, called: Landing | null = null): void {
    this.#seatGuests();
    if (called) this.#traffic.call(called, listener);
    for (const { calls, feet } of this.company?.guests ?? []) {
      const landing = LANDINGS[calls - CALLS_BOAT];
      if (landing) this.#traffic.call(landing, feet);
    }
    this.#traffic.update(dt, this.company?.told);
    if (this.#ferry) this.#ferry.held = this.#traffic.blocksFerry;
    this.#drops.step(dt);
    this.#traffic.boats.forEach((boat, index) => {
      if (!boat.dips) return;
      const away = Math.hypot(boat.x - listener.x, boat.z - listener.z);
      if (away < CLOSE) this.#dips.add(index);
      if (away < EARSHOT) this.#onStroke(boat);
    });
  }

  /** Poses everything that the camera can see. Call after it has been placed. */
  draw(alpha: number, time: number, camera: Camera): void {
    this.#fleet.update(alpha, time, camera, this.#traffic.pours);
    this.#follow(alpha);
    this.#wakes.update(this.#ploughs, time, camera);
    this.#plants.update(this.#ploughs, time, camera);
    for (const index of this.#dips) this.#splash(index);
    this.#dips.clear();
    this.#rings.update(time);
    this.#drops.update();
  }

  /** The player waves: whoever goes by close enough waves back. */
  hail(x: number, z: number): void {
    this.#traffic.hail(x, z);
  }

  /** The ferry's oars have dipped in here. */
  ripple(x: number, z: number): void {
    this.#rings.add(x, 0.05, z, 1);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { boats } = this.#traffic;
    info['river.boats'] = boats.length;
    info['river.moored'] = boats.filter(({ moored }) => moored).length;
    info['river.resting'] = boats.filter(({ rests, away }) => rests || away).length;
    info['river.waiting'] = boats.filter(({ yields }) => yields).length;
    info['river.called'] = boats.filter(({ errand }) => errand?.fetches).length;
    // Which one it is, counted from 1.
    info['river.fetching'] = boats.findIndex(({ errand }) => errand?.fetches) + 1;
  }

  dispose(): void {
    this.#fleet.dispose();
    this.#rings.object.dispose();
    this.#plants.object.dispose();
  }

  /** Counts who of the friends sits where. Whoever of them rows along helps the boat on. */
  #seatGuests(): void {
    const { boats } = this.#traffic;
    for (const boat of boats) boat.guests = 0;
    for (const guest of this.company?.guests ?? []) {
      const boat = guest.lift === null ? undefined : boats[guest.lift];
      const before = this.#strokes.get(guest);
      this.#strokes.set(guest, guest.strokes);
      if (!boat) continue;
      boat.guests += 1;
      if (before !== undefined && guest.strokes !== before) boat.rush();
    }
  }

  #splash(index: number): void {
    for (const side of [0, 1] as const) {
      const blade = this.#fleet.bladeAt(index, side, this.#blade);
      if (!blade || blade.y > 0.6) continue;
      this.#rings.add(blade.x, 0.05, blade.z, 0.7);
      this.#drops.burst(blade.x, 0.04, blade.z, 2, 0.13);
    }
  }

  /** Where the bows are, `alpha` of the way between the last two steps. */
  #follow(alpha: number): void {
    const { boats } = this.#traffic;
    boats.forEach((boat, index) => {
      const plough = this.#ploughs[index];
      if (!plough) return;
      const { length } = boat.plan.craft === 'sail' ? SAIL_BOAT : MARKET_BOAT;
      const yaw = boat.previousYaw + (boat.yaw - boat.previousYaw) * alpha;
      const bow = length * 0.43;
      plough.x = boat.previousX + (boat.x - boat.previousX) * alpha - Math.sin(yaw) * bow;
      plough.z = boat.previousZ + (boat.z - boat.previousZ) * alpha - Math.cos(yaw) * bow;
      plough.speed = boat.speed * boat.pace;
    });
    const [ferry, plough] = [this.#ferry, this.#ploughs[boats.length]];
    if (!ferry || !plough) return;
    const { position: now, previousPosition: before } = ferry;
    const [dx, dz] = [now.x - before.x, now.z - before.z];
    const step = Math.hypot(dx, dz);
    // It backs off from a landing: the wave is at whichever end goes first.
    if (ferry.crossing && step > 1e-4) {
      this.#course.x += (dx / step - this.#course.x) * 0.2;
      this.#course.z += (dz / step - this.#course.z) * 0.2;
    }
    plough.x = before.x + dx * alpha + this.#course.x * FERRY.bow;
    plough.z = before.z + dz * alpha + this.#course.z * FERRY.bow;
    plough.speed = ferry.crossing ? step * 60 : 0;
  }
}
