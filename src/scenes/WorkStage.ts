import { Group } from 'three';
import type { LessonId } from '../data/missions';
import { CHEAPEST_GIFT, CREEL_ROOM } from '../data/work';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import { JobMarker } from '../game/entities/Markers/JobMarker';
import { BackLoad, type Load } from '../game/entities/Player/BackLoad';
import { HipCreel } from '../game/entities/Player/HipCreel';
import type { Spot } from '../game/navigation/Spot';
import { Delivery } from '../game/pastimes/Delivery';
import type { Exchange } from '../game/pastimes/Exchange';
import { FishTrade } from '../game/pastimes/FishTrade';
import { ProduceTrade, type Produce } from '../game/pastimes/ProduceTrade';
import type { OnPastime, Pastime } from '../game/pastimes/Pastime';
import type { RicePlanting } from '../game/pastimes/RicePlanting';
import { RingLending } from '../game/pastimes/RingLending';
import { TeaPicking } from '../game/pastimes/TeaPicking';
import type { Purse } from '../game/systems/Purse';
import type { Area } from '../game/world/Area';
import { createRandom } from '../utils/createRandom';

/** Fixes who sends for a parcel, and how plucked leaves fly. */
const WORK_SEED = 57;
/** Young tea leaves. */
const LEAVES = '#A9C94A';

export type WorkLesson = Extract<LessonId, 'sell-fish' | 'pick-tea' | 'deliver-parcel'>;

export interface WorkSources {
  readonly area: Area;
  readonly purse: Purse;
  /** The basket with what the player has grown at home. */
  readonly produce: Produce;
  /** The plot of rice that is planted for wages; null where there is none. */
  readonly paddy: RicePlanting | null;
  /** Whether the player is in water too deep to stand in. */
  readonly isAfloat: () => boolean;
  /** By which everything goes from hand to hand. */
  readonly exchange: Exchange;
  readonly emit: OnPastime;
}

/** The middle of the plot in which rice is planted. */
export function plotOf({ planting }: Area['pastimes']): readonly Spot[] {
  if (!planting) return [];
  const { minX, maxX, minZ, maxZ } = planting.plot;
  return [{ x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 }];
}

/**
 * The jobs in a scene by which money is earned: selling fish and what grows in the garden, picking
 * tea and delivering parcels, with what the player has on their back for it, and the sign over
 * whoever waits for a parcel. A swim ring is worn instead of any of that, and so it is lent here as well.
 */
export class WorkStage {
  readonly object = new Group();
  /** To be hung on the player's back. */
  readonly back = new BackLoad();
  /** To be hung on the player's hip. */
  readonly creel = new HipCreel();
  /** The jobs, in the order in which the player is told of them. */
  readonly pastimes: readonly Pastime[];
  readonly #sources: WorkSources;
  readonly #tea: TeaPicking | null;
  readonly #delivery: Delivery | null;
  readonly #rings: RingLending | null;
  readonly #marker: JobMarker;
  readonly #leaves = new DustPuffs(createRandom(WORK_SEED + 1), LEAVES);

  constructor(sources: WorkSources) {
    this.#sources = sources;
    const { area, purse, produce, exchange, isAfloat, emit } = sources;
    const { fishBuyers, produceBuyers, tea, delivery, bathing } = area.pastimes;
    // One thing at a time is enough on anybody's back.
    this.#tea = tea
      ? new TeaPicking(tea, purse, () => this.#delivery?.customer != null, exchange, emit)
      : null;
    this.#delivery = delivery
      ? new Delivery(
          delivery,
          createRandom(WORK_SEED),
          purse,
          () => this.#tea?.load != null,
          exchange,
          emit,
        )
      : null;
    const isLaden = (): boolean => this.#delivery?.customer != null || this.#tea?.load != null;
    this.#rings = bathing ? new RingLending(bathing, isLaden, isAfloat, exchange, emit) : null;
    this.pastimes = [
      new FishTrade(fishBuyers, purse, exchange, emit),
      new ProduceTrade(produceBuyers, produce, purse, exchange, emit),
      this.#delivery,
      this.#tea,
      this.#rings,
    ].filter((job) => job !== null);
    this.#marker = new JobMarker((x, z) => Math.max(area.world.terrainHeight(x, z), 0));
    this.object.name = 'work';
    this.object.add(this.#marker.object, this.#leaves.object);
  }

  /** What the player has on their back; null with nothing, and while it goes from hand to hand. */
  get load(): Load | null {
    if (this.#sources.exchange.involves('parcel', 'dented', 'basket', 'ring')) return null;
    if (this.#delivery?.customer) return this.#delivery.dented ? 'dented' : 'parcel';
    if (this.#tea?.load != null) return 'basket';
    return this.#rings?.worn === true ? 'ring' : null;
  }

  /** How full it is, from 0 to 1. */
  get share(): number {
    return this.#tea?.load ?? 0;
  }

  /** Where a job that has been begun leads next; null with none, nowhere while the hands are busy. */
  get errand(): readonly Spot[] | null {
    const customer = this.#delivery?.customer;
    if (customer) return [customer];
    const wages = this.#sources.paddy?.wages;
    if (wages) return [wages];
    const tea = this.#tea;
    if (tea?.load == null) return null;
    if (tea.full) return [tea.stand];
    return tea.load === 0 ? [tea.hedges] : [];
  }

  /**
   * Where there is money to be had for a gift: where fish are bought, if those in the creel are
   * enough for it, or else wherever there is work.
   */
  get wages(): readonly Spot[] {
    const { area, purse, produce, paddy } = this.#sources;
    const { fishing, fishBuyers, produceBuyers } = area.pastimes;
    if (purse.fish > 0 && purse.money + purse.worth >= CHEAPEST_GIFT) return fishBuyers;
    if (purse.money + produce.worth >= CHEAPEST_GIFT) return produceBuyers;
    return [
      ...(this.#delivery ? [this.#delivery.depot] : []),
      ...(this.#tea ? [this.#tea.stand] : []),
      ...(paddy?.open === true ? plotOf(area.pastimes) : []),
      ...(purse.fish < CREEL_ROOM ? fishing : fishBuyers),
    ];
  }

  /** Where one goes to learn a job. */
  spotsFor(lesson: WorkLesson): readonly Spot[] {
    const { area, purse } = this.#sources;
    switch (lesson) {
      case 'sell-fish':
        // First there must be something to sell.
        return purse.fish > 0 ? area.pastimes.fishBuyers : area.pastimes.fishing;
      case 'pick-tea':
        return this.#tea ? (this.errand ?? [this.#tea.stand]) : [];
      case 'deliver-parcel':
        return this.#delivery ? [this.#delivery.customer ?? this.#delivery.depot] : [];
    }
  }

  /** The visit starts over: whatever is on the player's back now is what the purse knows of. */
  restart(): void {
    this.#sources.exchange.drop();
    this.#sources.paddy?.resume();
    this.#tea?.resume();
    this.#delivery?.resume();
  }

  /** A dog has had the player by the shorts: a box on their back does not come out of it well. */
  dent(): void {
    this.#delivery?.dent();
  }

  /** A handful has been plucked: leaves fly. */
  scatter(): void {
    if (!this.#tea) return;
    const { x, y, z } = this.#tea.spot;
    this.#leaves.burst(x, y, z, 4, 0.09);
  }

  step(dt: number): void {
    this.#leaves.step(dt);
  }

  update(time: number): void {
    this.back.show(this.load, this.share);
    const { purse, exchange } = this.#sources;
    this.creel.object.visible = purse.fish > 0 && !exchange.involves('creel');
    this.#marker.update(this.#delivery?.customer ?? null, time);
    this.#leaves.update();
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['work.load'] = this.load ?? '';
    info['work.customer'] = this.#delivery?.customer?.id ?? '';
  }

  dispose(): void {
    this.back.dispose();
    this.creel.dispose();
  }
}
