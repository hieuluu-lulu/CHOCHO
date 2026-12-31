import { STOCK_CONFIG as CONFIG, type CareDeed, type FowlId } from '../../../data/livestock';
import { SOAK, type SoakLevel } from '../../../data/ditch';
import type { PastimeAction } from '../../../data/pastimes';
import type { Livestock } from '../../systems/Livestock';
import type { PastimeEvent, Performer } from '../Pastime';
import type { DeedPlan } from './Deed';
import type { Yard } from './yardDeeds';

/** What has come of it, for whoever says so. */
export type YardNote =
  | ('uncage' | 'fed' | 'eggs' | 'full' | 'brood' | 'washed' | 'caged' | 'fled' | 'helped')
  | ('left' | 'strayed' | 'home' | 'late');

export interface YardWorkHooks {
  readonly livestock: Livestock;
  readonly soil: (level: SoakLevel) => void;
  readonly emit: (event: PastimeEvent) => void;
  readonly note: (note: YardNote) => void;
  /** Something has been done for the animals of a friend. */
  readonly help: (yard: Yard, deed: CareDeed) => void;
  /** The bucket is in the player's hands, with bran in it or without; or back in its place. */
  readonly bucket: (state: 'full' | 'empty' | 'away') => void;
  /** The rope is round the pig in that place, or off it. */
  readonly rope: (player: Performer, slot: number, on: boolean) => void;
}

/** Whom it is about: which fowls, and which place among its kind. */
export interface Whom {
  readonly fowl: FowlId;
  readonly slot: number;
}

const FEEDS = { chicken: 'feed-chicken', duck: 'feed-duck', pig: 'feed-pig' } as const;
/** The cage is put down so far before one's feet. */
const AHEAD = 0.7;
/** She may have gone so far by the time that one's hands close. */
const GRASP = 1.8;

/**
 * How everything is done that takes both hands in a yard: where one stands for it, for how long, and
 * what comes of it at which instant: when the hands of whoever is drawn there get to it, see
 * `stockPoses.ts`. At a friend's the friend is told, and does it for real.
 */
export class YardWork {
  readonly #hooks: YardWorkHooks;

  constructor(hooks: YardWorkHooks) {
    this.#hooks = hooks;
  }

  /** What an action comes to here; null for one that is not done with one's hands in a yard. */
  plan(action: PastimeAction, yard: Yard, player: Performer, whom: Whom): DeedPlan | null {
    const plans: Partial<Record<PastimeAction, () => DeedPlan | null>> = {
      openCage: () => this.#open(yard, player),
      strewHens: () => this.#strew(yard, 'chicken'),
      strewDucks: () => this.#strew(yard, 'duck'),
      takeBran: () => this.#ladle(yard),
      pourBran: () => this.#pour(yard),
      gatherEggs: () => this.#gather(yard, whom.fowl),
      leaveEggs: () => this.#brood(yard),
      washPig: () => this.#wash(yard, whom.slot),
      scratchPig: () => this.#scratch(yard, whom.slot),
      cageFowl: () => this.#catch(yard, whom),
      leadPig: () => this.#tie(yard, whom.slot, true),
      letIn: () => this.#tie(yard, whom.slot, false),
    };
    return plans[action]?.() ?? null;
  }

  #open({ barn }: Yard, { position, facing }: Performer): DeedPlan {
    const { livestock, emit, note } = this.#hooks;
    const at = {
      x: position.x - Math.sin(facing) * AHEAD,
      z: position.z - Math.cos(facing) * AHEAD,
    };
    const opens = (): void => {
      emit('uncage');
      livestock.open();
      // Right away, so that they are seen to come out of it.
      barn.show(livestock.look, at);
      note('uncage');
    };
    return { deed: 'uncage', seconds: CONFIG.uncage, at, beats: [{ at: 0.38, happens: opens }] };
  }

  #strew(yard: Yard, id: FowlId): DeedPlan {
    const { barn } = yard;
    const { strew, pan, pond } = barn.place;
    const [stand, at] = id === 'chicken' ? [strew, pan] : [pond.stand, pond.bank];
    const flies = (): void => {
      this.#hooks.emit('strew');
      barn.strew(id, at, CONFIG.meal);
      this.#feed(yard, id);
    };
    return {
      ...{ deed: 'strew', seconds: CONFIG.strew, stand, at },
      beats: [{ at: 0.5, happens: flies }],
    };
  }

  #ladle({ barn }: Yard): DeedPlan {
    const { bran } = barn.place;
    const { emit, bucket } = this.#hooks;
    const scoops = (): void => {
      emit('ladle');
    };
    return {
      ...{ deed: 'ladle', seconds: CONFIG.ladle, stand: bran, at: ahead(bran) },
      beats: [
        { at: 0.4, happens: scoops },
        { at: 0.79, happens: scoops },
        {
          at: 1,
          happens: () => {
            bucket('full');
          },
        },
      ],
    };
  }

  #pour(yard: Yard): DeedPlan {
    const { stand, trough } = yard.barn.place.sty;
    const pours = (): void => {
      this.#hooks.emit('bran');
      this.#hooks.bucket('empty');
      yard.barn.fill(CONFIG.meal);
      this.#feed(yard, 'pig');
    };
    return {
      ...{ deed: 'pour', seconds: CONFIG.pour, stand, at: trough },
      beats: [{ at: 0.34, happens: pours }],
    };
  }

  #gather({ barn }: Yard, id: FowlId): DeedPlan {
    const { livestock, emit, note } = this.#hooks;
    const { stand, nest } = id === 'chicken' ? barn.place.coop : barn.place.hut;
    let many = 0;
    const takes = (): void => {
      many = livestock.gather(id);
      note(many > 0 ? 'eggs' : 'full');
      if (many > 0) emit('egg');
    };
    const another = (from: number) => (): void => {
      if (many >= from) emit('egg');
    };
    return {
      ...{ deed: 'gather', seconds: CONFIG.gather, stand, at: nest },
      beats: [
        { at: 0.38, happens: takes },
        { at: 0.5, happens: another(2) },
        { at: 0.62, happens: another(3) },
      ],
    };
  }

  #brood({ barn }: Yard): DeedPlan {
    const { livestock, emit, note } = this.#hooks;
    const { stand, nest } = barn.place.coop;
    const leaves = (): void => {
      if (livestock.brood() === 0) return;
      emit('egg');
      note('brood');
    };
    return {
      ...{ deed: 'brood', seconds: CONFIG.brood, stand, at: nest },
      beats: [{ at: 0.55, happens: leaves }],
    };
  }

  /** Water, a scrub, and then the pig shakes itself: all over whoever stands there. */
  #wash(yard: Yard, slot: number): DeedPlan {
    const { livestock, emit, soil, help, note } = this.#hooks;
    const { barn, host } = yard;
    const { stand, trough } = barn.place.sty;
    const scrubs = (): void => {
      emit('scrub');
    };
    return {
      ...{ deed: 'wash', seconds: CONFIG.wash, stand, at: trough, slot },
      beats: [
        {
          at: 0.02,
          happens: () => {
            barn.tend(slot, 'wash', CONFIG.wash);
          },
        },
        { at: 0.3, happens: scrubs },
        { at: 0.47, happens: scrubs },
        {
          at: 0.64,
          happens: () => {
            scrubs();
            if (host) help(yard, 'wash-pig');
            else livestock.wash();
          },
        },
        {
          at: 0.82,
          happens: () => {
            emit('shakeOff');
            soil(SOAK.wet);
            note(host ? 'helped' : 'washed');
          },
        },
      ],
    };
  }

  #scratch(yard: Yard, slot: number): DeedPlan {
    const { emit, help } = this.#hooks;
    const { barn, host } = yard;
    const { stand, trough } = barn.place.sty;
    const scratches = (): void => {
      emit('scratch');
    };
    return {
      ...{ deed: 'scratch', seconds: CONFIG.scratch, stand, at: trough, slot },
      beats: [
        {
          at: 0.02,
          happens: () => {
            barn.tend(slot, 'scratch', CONFIG.scratch);
          },
        },
        {
          at: 0.2,
          happens: () => {
            scratches();
            if (host) help(yard, 'scratch-pig');
          },
        },
        { at: 0.45, happens: scratches },
        { at: 0.7, happens: scratches },
      ],
    };
  }

  /** Into the cage with her, if she is still there. */
  #catch({ barn }: Yard, { fowl, slot }: Whom): DeedPlan | null {
    const { livestock, emit, note } = this.#hooks;
    const animal = barn.animals.find((each) => each.id === fowl && each.slot === slot);
    if (!animal) return null;
    const { x, z } = animal.body;
    const grabs = ({ position }: Performer): void => {
      const { body } = animal;
      const near = body.distanceTo(position.x, position.z) <= GRASP;
      if (near && livestock.catch(fowl, slot)) {
        emit('uncage');
        note('caged');
      } else note('fled');
    };
    return {
      ...{ deed: 'cage', seconds: CONFIG.cage, at: { x, z }, slot },
      beats: [{ at: 0.5, happens: grabs }],
    };
  }

  #tie({ barn }: Yard, slot: number, on: boolean): DeedPlan {
    const { gap } = barn.place.sty;
    const ties = (player: Performer): void => {
      this.#hooks.emit('take');
      this.#hooks.rope(player, slot, on);
      if (!on) this.#hooks.note('home');
    };
    return {
      ...{ deed: 'tie', seconds: CONFIG.tie, at: gap, slot },
      beats: [{ at: 0.6, happens: ties }],
    };
  }

  #feed(yard: Yard, id: FowlId | 'pig'): void {
    const { livestock, help, note, emit } = this.#hooks;
    if (yard.host) {
      help(yard, FEEDS[id]);
      note('helped');
    } else if (livestock.feed(id)) {
      note('fed');
      emit('done');
    }
  }
}

/** What somebody has before them who stands there. */
function ahead({ x, z, yaw }: { readonly x: number; readonly z: number; readonly yaw: number }) {
  return { x: x - Math.sin(yaw) * AHEAD, z: z - Math.cos(yaw) * AHEAD };
}
