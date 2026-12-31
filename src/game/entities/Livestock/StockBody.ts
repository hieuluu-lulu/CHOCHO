import type { Growth, StockId } from '../../../data/livestock';
import { AnimalBody } from '../Fauna/AnimalBody';

/** What there is to be drawn of those behind the houses: a shape of its own for every age. */
export type StockShape =
  ('chick' | 'pullet' | 'hen') | ('duckling' | 'youngDuck' | 'duck') | ('piglet' | 'shoat' | 'pig');

const SHAPES: Readonly<Record<StockId, Readonly<Record<Growth, StockShape>>>> = {
  chicken: { young: 'chick', half: 'pullet', grown: 'hen' },
  duck: { young: 'duckling', half: 'youngDuck', grown: 'duck' },
  pig: { young: 'piglet', half: 'shoat', grown: 'pig' },
};

/** How much higher its voice is than that of a grown one. */
const VOICES: Readonly<Record<StockShape, number>> = {
  ...{ chick: 1, pullet: 1.25, hen: 1 },
  ...{ duckling: 1, youngDuck: 1.3, duck: 1 },
  ...{ piglet: 1.55, shoat: 1.18, pig: 0.95 },
};

export const shapeOf = (id: StockId, growth: Growth): StockShape => SHAPES[id][growth];

/** One that lives behind a house, and what it does with itself that no other animal does. */
export class StockBody extends AnimalBody {
  /** Other than for whoever is grown for good, these change as it grows. */
  declare scale: number;
  declare coat: number;
  /** Which of the shapes it has; it changes as it grows. */
  shape: StockShape;
  /** Thrown over onto its side, legs out: 0 not at all, 1 altogether. Its left one for more than 0. */
  flop = 0;
  /** With its forefeet up on something: 0 on all fours, 1 as high as it gets. */
  rear = 0;
  /** Whether it has shut its eyes. */
  shut = false;
  /** How much the tail goes, whatever the rest does; and the whole body, to get the water off. */
  wag = 0;
  shake = 0;
  /** Feathers puffed up, against the cold or in the dust. */
  fluff = 0;
  /** Head under water and tail up. */
  dip = 0;
  /** Off at a gallop, forelegs together and hind legs together: 0 at a walk. */
  gallop = 0;
  /** All legs in the air, going at nothing: in somebody's arms. */
  kick = 0;
  /** What sticks to it: mud, and the lather with which it is washed; from 0 to 1. */
  mud = 0;
  foam = 0;

  constructor(
    shape: StockShape,
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale = 1,
    coat = 0,
  ) {
    super(x, y, z, yaw, scale, coat);
    this.shape = shape;
    this.voice = VOICES[shape];
  }

  /** It has grown. */
  become(shape: StockShape): void {
    this.shape = shape;
    this.voice = VOICES[shape];
  }

  /** It is here now, and has not come from anywhere. */
  put(x: number, y: number, z: number, yaw: number): void {
    [this.x, this.y, this.z, this.yaw] = [x, y, z, yaw];
    this.remember();
  }
}
