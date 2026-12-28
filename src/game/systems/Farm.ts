import {
  FARM_ROOM,
  farmCode,
  lookOf,
  PATCH_COUNT,
  PLOT_CROPS,
  PLOT_IDS,
  type FarmLook,
  type PatchState,
  type PlotId,
} from '../../data/farm';
import type { SavedFarm } from '../save/saveSchema';

/** Ground that has been broken; `grown` is null until something is planted in it. */
interface Patch {
  readonly grown: number | null;
  /** The day on which it was looked after last; 0 for never. */
  readonly tended: number;
}

type Plots = Record<PlotId, (Patch | null)[]>;

const wildPlots = (): Plots => ({
  greens: Array.from({ length: PATCH_COUNT }, () => null),
  rice: Array.from({ length: PATCH_COUNT }, () => null),
  tea: Array.from({ length: PATCH_COUNT }, () => null),
});

/**
 * The player's own vegetables, rice and tea, as a farmer has them: the ground is broken, planted,
 * looked after every day, and what is ripe is brought in, into a basket for the market. Greens and
 * rice are planted anew after that; tea comes again by itself. Nothing withers that is forgotten.
 */
export class Farm {
  readonly #today: () => number;
  readonly #onChange: () => void;
  #plots = wildPlots();
  readonly #basket: Record<PlotId, number> = { greens: 0, rice: 0, tea: 0 };
  #look: FarmLook | null = null;
  #lookOn = 0;

  /** `today` is the day of the village, counted from 1. */
  constructor(today: () => number, onChange: () => void = () => undefined) {
    this.#today = today;
    this.#onChange = onChange;
  }

  /** How everything looks today. The same object until something about it changes. */
  get look(): FarmLook {
    const today = this.#today();
    if (this.#look && this.#lookOn === today) return this.#look;
    this.#lookOn = today;
    const looks = (plot: PlotId) =>
      this.#plots[plot].map((patch) => {
        if (!patch) return lookOf('wild');
        const grown = this.#grown(plot, patch);
        if (grown === null) return lookOf('dug');
        if (grown >= PLOT_CROPS[plot].days) return lookOf('ripe');
        return lookOf(grown > 0 ? 'half' : 'sprout', patch.tended === today);
      });
    this.#look = { greens: looks('greens'), rice: looks('rice'), tea: looks('tea') };
    return this.#look;
  }

  /** The same as one number, for friends who come by. */
  get code(): number {
    return farmCode(this.look);
  }

  get produce(): number {
    return PLOT_IDS.reduce((sum, plot) => sum + this.#basket[plot], 0);
  }

  get room(): number {
    return FARM_ROOM - this.produce;
  }

  get worth(): number {
    return PLOT_IDS.reduce((sum, plot) => sum + this.#basket[plot] * PLOT_CROPS[plot].price, 0);
  }

  /** Whether nobody has done anything here yet. */
  get isEmpty(): boolean {
    return this.produce === 0 && PLOT_IDS.every((plot) => this.#plots[plot].every((p) => !p));
  }

  stateOf(plot: PlotId, index: number): PatchState {
    const patch = this.#plots[plot][index];
    if (!patch) return 'wild';
    const grown = this.#grown(plot, patch);
    if (grown === null) return 'dug';
    if (grown >= PLOT_CROPS[plot].days) return 'ripe';
    return patch.tended === this.#today() ? 'tended' : 'thirsty';
  }

  /** How many more nights until it is ripe, if it is looked after every day. */
  nightsLeft(plot: PlotId, index: number): number {
    const patch = this.#plots[plot][index];
    if (!patch) return 0;
    return PLOT_CROPS[plot].days - (this.#grown(plot, patch) ?? 0);
  }

  /** Does whatever a patch needs. Returns what was done; null if there was nothing, or no room. */
  tend(plot: PlotId, index: number): Exclude<PatchState, 'tended'> | null {
    if (index < 0 || index >= PATCH_COUNT) return null;
    const state = this.stateOf(plot, index);
    const patches = this.#plots[plot];
    const before = patches[index];
    switch (state) {
      case 'wild':
        patches[index] = { grown: null, tended: 0 };
        break;
      case 'dug':
        patches[index] = { grown: 0, tended: 0 };
        break;
      case 'thirsty':
        patches[index] = {
          grown: before ? this.#grown(plot, before) : 0,
          tended: this.#today(),
        };
        break;
      case 'ripe': {
        if (this.room <= 0) return null;
        const { days, regrows } = PLOT_CROPS[plot];
        this.#basket[plot] += 1;
        patches[index] = { grown: regrows > 0 ? days - regrows : null, tended: 0 };
        break;
      }
      case 'tended':
        return null;
    }
    this.#changed();
    return state;
  }

  /** The basket is emptied at the market. Returns what it was worth. */
  sell(): number {
    const { worth } = this;
    if (this.produce === 0) return 0;
    for (const plot of PLOT_IDS) this.#basket[plot] = 0;
    this.#changed();
    return worth;
  }

  /** Takes over what a save says, as far as it makes sense. Nobody is told. */
  restore({ plots, produce }: SavedFarm): void {
    this.#plots = wildPlots();
    for (const plot of PLOT_IDS) {
      const saved = plots[plot] ?? [];
      for (let index = 0; index < PATCH_COUNT; index += 1) {
        const patch = saved[index];
        if (!patch) continue;
        const grown = patch.grown === null ? null : Math.min(patch.grown, PLOT_CROPS[plot].days);
        this.#plots[plot][index] = { grown, tended: patch.tendedOn };
      }
      this.#basket[plot] = 0;
    }
    for (const plot of PLOT_IDS) this.#basket[plot] = Math.min(produce[plot] ?? 0, this.room);
    this.#look = null;
  }

  save(): SavedFarm {
    const plots: Record<string, SavedFarm['plots'][string]> = {};
    for (const plot of PLOT_IDS) {
      if (this.#plots[plot].every((patch) => patch === null)) continue;
      plots[plot] = this.#plots[plot].map(
        (patch) => patch && { grown: patch.grown, tendedOn: patch.tended },
      );
    }
    const basket = PLOT_IDS.filter((plot) => this.#basket[plot] > 0);
    return {
      plots,
      produce: Object.fromEntries(basket.map((plot) => [plot, this.#basket[plot]])),
    };
  }

  /** A day on which it was looked after counts once the night is over. */
  #grown(plot: PlotId, { grown, tended }: Patch): number | null {
    if (grown === null) return null;
    const slept = tended > 0 && tended !== this.#today() ? 1 : 0;
    return Math.min(grown + slept, PLOT_CROPS[plot].days);
  }

  #changed(): void {
    this.#look = null;
    this.#onChange();
  }
}
