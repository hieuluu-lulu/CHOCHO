import {
  CylinderGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  Vector3,
  type BufferGeometry,
} from 'three';
import { BOWL_DISHES, type BowlDish } from '../../../data/feast';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { Feast } from '../../pastimes/Feast';
import { tube, turned } from '../../world/kit/shapes';
import { lump } from '../../world/kit/streetLife';
import { Hands } from '../Figure/Hands';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** What a helping of each dish looks like in a bowl of rice. */
const HELPINGS: Readonly<Record<BowlDish, readonly [string, string]>> = {
  chicken: ['#E8B94A', '#F3DDA0'],
  rolls: ['#C9792E', '#E0A050'],
  pork: ['#9A4A26', '#E9C9A0'],
  soup: ['#7FB04A', '#CFE3A0'],
  rice: ['#E2572B', '#EA6A36'],
  salad: ['#CFE08A', '#E2572B'],
  tofu: ['#FFFBEF', '#C98A3A'],
};
const BOWL = { radius: 0.105, height: 0.075 } as const;
const STICKS = 0.3;
/** Morsels fly from the dish to the bowl one behind the other, over an arc so high. */
const FLIGHT = { count: 3, apart: 0.16, arc: 0.42 } as const;
/** The dishes stand in a ring round the first, which has the middle; as `addFeastTable` lays them. */
const RING = 0.36;
const UP = new Vector3(0, 1, 0);

/** Whoever eats, as far as anybody can see. */
export type Diner = Readonly<
  Pick<Feast, 'active' | 'spot' | 'dish' | 'dishes' | 'gauge' | 'chewing' | 'served' | 'phase'>
>;

/** Shows the player at the feast: the bowl and chopsticks in their hands, and what gets there. */
export class FeastView {
  readonly object = new Group();
  readonly #feast: Diner;
  readonly #hands: Hands;
  readonly #bowl: Mesh;
  readonly #sticks: Mesh;
  readonly #helpings: Readonly<Record<BowlDish, Mesh>>;
  readonly #morsels: Readonly<Record<BowlDish, readonly Mesh[]>>;
  readonly #from = new Vector3();
  readonly #to = new Vector3();
  readonly #fist = new Vector3();

  /** `scale` is that of whoever eats, with chopsticks or a spoon. */
  constructor(
    feast: Diner,
    scale: number = FIGURE_LOOKS.player.scale,
    eatsWith: 'sticks' | 'spoon' = 'sticks',
  ) {
    this.#feast = feast;
    this.#hands = new Hands(scale);
    this.object.name = 'feast';
    this.object.visible = false;
    const material = new MeshLambertMaterial({ vertexColors: true });
    const show = (geometry: BufferGeometry): Mesh => {
      const mesh = new Mesh(geometry, material);
      this.object.add(mesh);
      return mesh;
    };
    this.#bowl = show(createBowl());
    this.#bowl.castShadow = true;
    this.#sticks = show(eatsWith === 'spoon' ? createSpoon() : createSticks());
    this.#helpings = eachDish((dish) => show(createHelping(HELPINGS[dish])));
    this.#morsels = eachDish((dish) => {
      const morsel = mergeColoredParts([
        { geometry: lump(0.042, 0.032, 0.046), color: HELPINGS[dish][0] },
      ]);
      return Array.from({ length: FLIGHT.count }, () => show(morsel));
    });
  }

  /** Poses it for whoever sits at `seat`, facing `yaw`, in their pose. */
  update(seat: Vector3, yaw: number, pose: PlayerPose): void {
    const feast = this.#feast;
    this.object.visible = feast.active;
    if (!feast.active) return;
    const { object } = this.#hands;
    object.position.copy(seat);
    object.rotation.y = yaw;
    this.#hands.take(pose);
    const bowl = this.#bowl;
    this.#hands.at(-1, bowl.position);
    // On the fingers, and a little towards the middle.
    bowl.position.addScaledVector(this.#from.set(Math.cos(yaw), 0, -Math.sin(yaw)), 0.05);
    bowl.position.y += 0.05;

    const { dish, gauge, chewing, served } = feast;
    for (const each of BOWL_DISHES) {
      const helping = this.#helpings[each];
      helping.visible = each === dish && gauge > 0;
      helping.position.copy(bowl.position);
      helping.scale.set(1, 0.35 + gauge * 0.65, 1);
      for (const morsel of this.#morsels[each]) morsel.visible = false;
    }
    this.#pick(chewing);
    if (feast.phase === 'serving') this.#serve(served);
    else if (chewing > 0) this.#raise(chewing);
  }

  /** The chopsticks point into the bowl, and with a mouthful to the mouth. */
  #pick(chewing: number): void {
    const fist = this.#hands.at(1, this.#fist);
    const lifted = Math.sin(chewing * Math.PI);
    this.#to.copy(this.#bowl.position);
    this.#to.y += BOWL.height + 0.03;
    this.#to.lerp(this.#hands.mouth(this.#from), lifted).sub(fist).normalize();
    this.#sticks.position.copy(fist);
    this.#sticks.quaternion.setFromUnitVectors(UP, this.#to);
  }

  /** A mouthful at the tips of the chopsticks. */
  #raise(chewing: number): void {
    const morsel = this.#morsels[this.#feast.dish][0];
    // Gone once it is in the mouth.
    if (!morsel || chewing < 0.4) return;
    morsel.visible = true;
    morsel.scale.setScalar(1);
    morsel.position.copy(this.#fist).addScaledVector(this.#to, STICKS * 0.72);
  }

  /** One morsel after another, from the dish on the table over an arc into the bowl. */
  #serve(served: number): void {
    const { spot, dish, dishes } = this.#feast;
    if (!spot) return;
    const index = dishes.indexOf(dish);
    const angle = (index / dishes.length) * Math.PI * 2;
    const { table } = spot;
    const reach = index === 0 ? 0 : (table.ring ?? RING);
    this.#from.set(
      table.x + Math.sin(angle) * reach,
      table.y + 0.12,
      table.z + Math.cos(angle) * reach,
    );
    this.#to.copy(this.#bowl.position);
    this.#to.y += BOWL.height;
    this.#morsels[dish].forEach((morsel, number) => {
      const whole = 1 - FLIGHT.apart * (FLIGHT.count - 1);
      const share = MathUtils.clamp((served - number * FLIGHT.apart) / whole, 0, 1);
      morsel.visible = share > 0;
      morsel.position.lerpVectors(this.#from, this.#to, share);
      morsel.position.y += Math.sin(share * Math.PI) * FLIGHT.arc;
      morsel.rotation.set(share * 5 + number, share * 3, 0);
    });
  }
}

function eachDish<T>(make: (dish: BowlDish) => T): Readonly<Record<BowlDish, T>> {
  return Object.fromEntries(BOWL_DISHES.map((dish) => [dish, make(dish)])) as Record<BowlDish, T>;
}

function createBowl(): BufferGeometry {
  const { radius, height } = BOWL;
  return mergeColoredParts([
    {
      geometry: turned(
        [
          [radius * 0.45, 0],
          [radius * 0.5, 0.012],
          [radius, height],
          [radius * 0.9, height],
          [radius * 0.45, 0.02],
          [0, 0.02],
        ],
        14,
      ),
      color: PALETTE.wallWhite,
    },
    {
      geometry: new CylinderGeometry(radius * 0.985, radius * 0.9, 0.014, 14, 1, true),
      color: '#3E7FA8',
      y: height * 0.8,
    },
  ]);
}

/** Two chopsticks along +Y, held a little above their ends. */
function createSticks(): BufferGeometry {
  return mergeColoredParts(
    [-1, 1].map((side) => ({
      geometry: tube([side * 0.016, -0.08, 0], [side * 0.006, STICKS * 0.75, 0], 0.008, 5, 0.005),
      color: PALETTE.woodDark,
    })),
  );
}

function createSpoon(): BufferGeometry {
  const bowl = STICKS * 0.72;
  return mergeColoredParts([
    { geometry: tube([0, -0.05, 0], [0, bowl - 0.03, 0], 0.007, 5), color: PALETTE.steel },
    { geometry: lump(0.026, 0.036, 0.01), color: PALETTE.steel, y: bowl },
  ]);
}

/** Rice up to the rim, and pieces of a dish on it. */
function createHelping([main, second]: readonly [string, string]): BufferGeometry {
  const { radius, height } = BOWL;
  return mergeColoredParts([
    { geometry: lump(radius * 0.88, 0.04, radius * 0.88), color: '#FBF7EA', y: height * 0.9 },
    ...[0.3, 2.3, 4.4].map((angle, index) => ({
      geometry: lump(0.042, 0.03, 0.046),
      color: index === 1 ? second : main,
      x: Math.cos(angle) * 0.045,
      y: height + 0.035,
      z: Math.sin(angle) * 0.045,
    })),
  ]);
}
