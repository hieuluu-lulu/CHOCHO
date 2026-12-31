import { Box3, Group, Vector3 } from 'three';
import { createFolkLook } from '../../data/folk';
import { cageCode, type Cage, type StockId } from '../../data/livestock';
import { restingArms } from '../../game/entities/Figure/dealPoses';
import { FigureCrew } from '../../game/entities/Figure/FigureCrew';
import { Hands } from '../../game/entities/Figure/Hands';
import { Folk } from '../../game/entities/Folk/Folk';
import { folkMember } from '../../game/entities/Folk/folkFace';
import { feelingOf } from '../../game/entities/Folk/folkFeelings';
import { poseFolk } from '../../game/entities/Folk/folkPoses';
import { createPose } from '../../game/entities/Player/PlayerAnimator';
import { StockBody } from '../../game/entities/Livestock/StockBody';
import type { Exchange } from '../../game/pastimes/Exchange';
import { addBreederStall } from '../../game/world/kit/breederStall';
import { STOCK_STALL_FOLK } from '../../game/world/neighborhood/stockStall';
import { WorldBuilder } from '../../game/world/WorldBuilder';
import { StallShow } from '../../scenes/stock/StallShow';
import { createRandom } from '../../utils/createRandom';
import { pigOut } from './beasts';
import { Herd } from './herd';
import type { Kit } from './kit';
import { disposeShapes, type StudioModel } from './model';

/** O Lành at her stall, with somebody before it who is not to be seen. */

/** What whoever stands there is about, `time` seconds into it. */
export interface Customer {
  /** What they look at; null while they pay, or when they have gone. */
  readonly shown: StockId | null;
  /** What goes from hand to hand just now, and who hands it over. */
  readonly passes?: 'notes' | 'cage' | 'rope';
  readonly from?: 'player' | 'dealer';
  readonly gone?: boolean;
}

const SEED = 1950;
/** Where a pig stops that has been given to her, with its head beside her knee. */
const BY_HER = { x: 0.64, z: -0.86, yaw: 3.0 } as const;
/** From where a customer stands, under her board: from above nobody sees her face. */
const VIEW = {
  box: new Box3(new Vector3(-1.1, 0, -0.9), new Vector3(1.2, 1.4, 0.4)),
  from: new Vector3(-0.32, 0.2, -1).normalize(),
} as const;
const HERE = { x: 0, z: 0, yaw: 0 } as const;
const BEFORE = { x: 0, z: -1.5 } as const;
/** So long before one first sees them everybody has settled down, in seconds. */
const SETTLED = 0.5;
const BOUGHT: Cage = { id: 'chicken', grown: false, count: 1 };

export function sellerModel(
  { tones, materials }: Kit,
  customer: (time: number) => Customer,
  /** Whether a pig stands beside her that is hers now. */
  withPig = false,
): StudioModel {
  const [person] = STOCK_STALL_FOLK.people;
  if (!person) throw new Error('Nobody sells animals');
  const placement = { ...person, ...HERE };
  const look = createFolkLook(placement);
  const crew = new FigureCrew('seller', [folkMember(look)], tones);
  crew.place(0, 0, 0, 0, 0);
  const folk = new Folk(placement, createRandom(SEED), () => 0);
  const hands = new Hands(look.scale);
  const pose = createPose();
  const visitor = { ...BEFORE, facing: Math.PI, speed: 0, riding: false };

  let now: Customer = { shown: null };
  const deal = {
    ...{ goods: 'notes' as const, amount: 0, from: 'player' as const },
    ...{ lift: 1, given: 0.5, stow: 0 },
  };
  const exchange: Pick<Exchange, 'dealer' | 'passing' | 'theirs'> = {
    dealer: folk,
    theirs: restingArms(),
    get passing() {
      const { passes, from = 'player' } = now;
      return passes ? { ...deal, goods: passes, from, amount: cageCode(BOUGHT) } : null;
    },
  };
  const show = new StallShow({
    ...{ seller: HERE, stall: BEFORE, exchange, cage: () => null },
    shop: {
      get active() {
        return now.gone !== true;
      },
      get shown() {
        return now.shown;
      },
    },
    dealerAt: () => folk,
    handsOf: () => hands,
  });
  const world = new WorldBuilder();
  addBreederStall(world, HERE);
  const object = new Group();
  const pig = new StockBody('pig', BY_HER.x, 0, BY_HER.z, BY_HER.yaw);
  const herd = new Herd(tones, withPig ? [pigOut(pig, () => ({ doing: 'stands' }))] : []);
  object.add(world.build('stall', materials), crew.object, show.object, herd.object);

  let time = 0;
  const step = (dt: number): void => {
    time += dt;
    now = customer(Math.max(time - SETTLED, 0));
    show.step(dt);
    folk.update(dt, visitor);
    poseFolk(folk, pose, time, 0);
    crew.pose(0, pose);
    crew.feel(0, feelingOf(folk), time, 0, false);
    hands.take(pose);
    show.update(1, time, hands.object.position);
    herd.step({ time, deed: null, at: 0, lean: 0 }, dt);
  };
  for (let settling = 0; settling < SETTLED; settling += 1 / 30) step(1 / 30);
  return {
    object,
    focus: VIEW,
    step,
    dispose() {
      show.dispose();
      herd.dispose();
      crew.dispose();
      disposeShapes(object);
    },
  };
}
