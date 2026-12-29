import { FARM_CONFIG as CONFIG, PLOT_IDS, type PatchState, type PlotId } from '../../data/farm';
import type { PastimeAction } from '../../data/pastimes';
import type { Tool } from '../entities/Player/HandTools';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Farm } from '../systems/Farm';
import type { Hosts } from './Furnish';
import { away, type OnPastime, type Pastime, type PastimeEvent, type Performer } from './Pastime';

/** Where each patch of each plot has its middle. */
export type FarmPatches = Readonly<Record<PlotId, readonly Spot[]>>;

interface Task {
  readonly action: PastimeAction;
  readonly event: PastimeEvent;
  readonly tool: Tool | null;
}

/** What a patch asks for, and what one does it with. */
const DIGGING: Task = { action: 'dig', event: 'dig', tool: 'hoe' };
const TASKS: Readonly<Record<PlotId, Readonly<Record<Exclude<PatchState, 'tended'>, Task>>>> = {
  greens: {
    wild: DIGGING,
    dug: { action: 'plantGreens', event: 'sow', tool: null },
    thirsty: { action: 'water', event: 'pour', tool: 'can' },
    ripe: { action: 'harvest', event: 'harvest', tool: null },
  },
  rice: {
    wild: DIGGING,
    dug: { action: 'plantRice', event: 'plant', tool: 'seedlings' },
    thirsty: { action: 'weed', event: 'weed', tool: null },
    ripe: { action: 'reap', event: 'reap', tool: 'sickle' },
  },
  tea: {
    wild: DIGGING,
    dug: { action: 'plantTea', event: 'sow', tool: null },
    thirsty: { action: 'water', event: 'pour', tool: 'can' },
    ripe: { action: 'harvest', event: 'harvest', tool: null },
  },
};

interface Place {
  readonly plot: PlotId;
  readonly patch: number;
  readonly spot: Spot;
}

/**
 * Trồng rau, cấy lúa, trồng chè: the player's own patches, worked as the farmers work theirs. The
 * ground is broken with a hoe, planted, looked after once a day and brought in when it is ripe. One
 * stands there for as long as each of it takes; what comes off goes into the basket for the
 * market. Whoever is a guest among friends looks, and leaves it to whoever it belongs to.
 */
export class Farming implements Pastime {
  readonly id = 'farm';
  readonly total = null;
  readonly #places: readonly Place[];
  readonly #farm: Pick<Farm, 'stateOf' | 'nightsLeft' | 'tend' | 'room' | 'produce'>;
  readonly #hosts: Hosts;
  readonly #emit: OnPastime;
  #near: Place | null = null;
  #riding = false;
  #task: (Task & { readonly place: Place; readonly lasts: number }) | null = null;
  #time = 0;
  #note: string | null = null;
  #told = 0;

  constructor(
    patches: FarmPatches,
    farm: Pick<Farm, 'stateOf' | 'nightsLeft' | 'tend' | 'room' | 'produce'>,
    hosts: Hosts,
    emit: OnPastime,
  ) {
    this.#places = PLOT_IDS.flatMap((plot) =>
      patches[plot].map((spot, patch) => ({ plot, patch, spot })),
    );
    this.#farm = farm;
    this.#hosts = hosts;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#task !== null;
  }

  get carries(): 'standing' | null {
    return this.active ? 'standing' : null;
  }

  get attended(): boolean {
    return this.#told > 0 || (this.#near !== null && !this.#riding);
  }

  /** What the player holds for it. */
  get tool(): Tool | null {
    return this.#task?.tool ?? null;
  }

  get action(): PastimeAction | null {
    if (this.active || !this.#near || this.#hosts.visiting) return null;
    const state = this.#farm.stateOf(this.#near.plot, this.#near.patch);
    return state === 'tended' ? null : TASKS[this.#near.plot][state].action;
  }

  get target(): string {
    return (this.#task?.place ?? this.#near)?.plot ?? '';
  }

  get line(): string {
    const place = this.#task?.place ?? this.#near;
    if (this.#told > 0 && this.#note !== null) return this.#note;
    if (this.#hosts.visiting) return 'guest';
    if (!place) return 'wild';
    const { plot, patch } = place;
    const state = this.#farm.stateOf(plot, patch);
    if (state !== 'tended') return `${plot}-${state}`;
    return this.#farm.nightsLeft(plot, patch) <= 1 ? 'tomorrow' : 'later';
  }

  /** What there is in the basket. */
  get count(): number | null {
    return this.#farm.produce > 0 ? this.#farm.produce : null;
  }

  get gauge(): number | null {
    return this.#task ? Math.min(this.#time / this.#task.lasts, 1) : null;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    this.#riding = riding;
    this.#near = this.#placeAt(player);
    if (riding || !this.#near || this.action === null) return Infinity;
    return away(player, this.#near.spot);
  }

  interact(player: Performer): void {
    const place = this.#near;
    if (this.active || !place || this.#hosts.visiting) return;
    const state = this.#farm.stateOf(place.plot, place.patch);
    if (state === 'tended') return;
    if (state === 'ripe' && this.#farm.room <= 0) {
      this.#tell('full');
      this.#emit('ask', this.id);
      return;
    }
    const { position } = player;
    if (away(position, place.spot) > 0.25)
      player.face(Math.atan2(position.x - place.spot.x, position.z - place.spot.z));
    this.#told = 0;
    this.#time = 0;
    const lasts = state === 'wild' ? CONFIG.dig : CONFIG.work;
    this.#task = { ...TASKS[place.plot][state], place, lasts };
    this.#emit(this.#task.event, this.id);
  }

  update(dt: number, player: Performer): void {
    this.#told = Math.max(this.#told - dt, 0);
    this.#near = this.#placeAt(player.position);
    const task = this.#task;
    if (!task) return;
    this.#time += dt;
    if (this.#time < task.lasts) return;
    this.#task = null;
    const { plot, patch } = task.place;
    if (this.#farm.tend(plot, patch) === 'ripe') {
      this.#tell(`${plot}-in`);
      this.#emit('done', this.id);
    }
  }

  /** A dog comes: down go the tools, and whatever was not finished is not done. */
  leave(): void {
    this.#task = null;
  }

  reset(): void {
    this.leave();
    this.#near = null;
    this.#riding = false;
    [this.#told, this.#note] = [0, null];
  }

  #placeAt(player: Point3): Place | null {
    let [nearest, found]: [number, Place | null] = [CONFIG.reach, null];
    for (const place of this.#places) {
      const distance = away(player, place.spot);
      if (distance > nearest) continue;
      [nearest, found] = [distance, place];
    }
    return found;
  }

  #tell(note: string): void {
    this.#note = note;
    this.#told = CONFIG.told;
  }
}
