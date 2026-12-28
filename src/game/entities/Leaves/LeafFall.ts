import { LEAF_CONFIG as CONFIG, type LeafKind } from '../../../data/leaves';
import { createRandom } from '../../../utils/createRandom';
import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';

const LEAF_SEED = 1108;
const TAU = Math.PI * 2;

/** A tree that sheds its leaves: how far its crown reaches, and from which heights they fall. */
export interface LeafTree extends Spot {
  readonly kind: LeafKind;
  readonly reach: number;
  readonly from: number;
  readonly to: number;
  /** This close to its middle no leaf comes to lie. */
  readonly trunk: number;
}

/** Trees, and the ground under them. */
export interface LeafGround {
  readonly trees: readonly LeafTree[];
  /** Where they are swept together. */
  readonly heap: Spot & { readonly radius: number; readonly height: number };
  /** Where none comes to lie, such as a pond. */
  readonly clear: readonly Bounds[];
}

/** `heaped`: swept onto the heap. `fading`: about to be gone, and to fall anew. */
export type LeafState = 'falling' | 'lying' | 'stirred' | 'heaped' | 'fading';

/** One leaf. `yaw` is the way it points; `pitch` and `roll` are how it is tilted. */
export interface Leaf {
  readonly kind: LeafKind;
  /** Its colour and size, from 0 to 1. */
  readonly tone: number;
  state: LeafState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** 1 while it is there, 0 when it is gone. */
  size: number;
  previousX: number;
  previousY: number;
  previousZ: number;
  /** Counts the steps in which it moved, so that whoever draws it knows when to. */
  moves: number;
}

/** Everything about a leaf that nobody else needs to know. */
interface Course extends Leaf {
  tree: LeafTree;
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  /** How far down it is, how long it takes, and where its swing begins. */
  along: number;
  lasts: number;
  phase: number;
  since: number;
  /** Whether it was the player's broom that sent it off last. */
  helped: boolean;
}

/** Whoever goes through the leaves; the player does. */
export interface Walker extends Spot {
  readonly speed: number;
  readonly facing: number;
  readonly riding: boolean;
  readonly grounded: boolean;
}

/** The tips of a broom, and how fast they move. */
export interface Broom extends Spot {
  readonly velocityX: number;
  readonly velocityZ: number;
  /** How far from its tips it takes leaves along, if not as far as any other. */
  readonly radius?: number;
  /** Whether it is the player's. */
  readonly own?: boolean;
}

/** What a step has come to: leaves stirred up by the walker, and how many of them off the heap. */
export interface Stir {
  readonly stirred: number;
  readonly undone: number;
}

/**
 * The leaves of old trees. They sail down one after another and lie about; a broom takes them
 * along, a stroke at a time, until they are on the heap; and whoever runs or rides through sends
 * them flying. There are always as many: what has lain longest is gone and falls anew. With
 * chance from a seed, in fixed steps. Simulation only.
 */
export class LeafFall {
  readonly leaves: readonly Leaf[];
  readonly #leaves: readonly Course[];
  readonly #ground: LeafGround;
  readonly #floorAt: (x: number, z: number) => number;
  readonly #random = createRandom(LEAF_SEED);
  readonly #middle: Spot;
  #time = 0;
  #untilNext = 0;
  /** The next leaf to be looked at when one is to fall. */
  #turn = 0;
  #heaped = 0;
  #brought = 0;

  constructor(ground: LeafGround, floorAt: (x: number, z: number) => number) {
    this.#ground = ground;
    this.#floorAt = floorAt;
    const { trees } = ground;
    this.#middle = {
      x: trees.reduce((sum, { x }) => sum + x, 0) / trees.length,
      z: trees.reduce((sum, { z }) => sum + z, 0) / trees.length,
    };
    this.#leaves = Array.from({ length: CONFIG.count }, (_, index) => this.#create(index));
    this.leaves = this.#leaves;
  }

  /** Where all of this is, for whoever wants to know how far off they are. */
  get middle(): Spot {
    return this.#middle;
  }

  /** Where the heap is, and how large it has grown, from 0 to 1. */
  get heap(): LeafGround['heap'] {
    return this.#ground.heap;
  }

  get grown(): number {
    return Math.cbrt(this.#heaped / CONFIG.heap.full);
  }

  /** How many lie on the heap. */
  get heaped(): number {
    return this.#heaped;
  }

  /** How many of them the player's broom has ever brought there. */
  get brought(): number {
    return this.#brought;
  }

  /** One step, after the walker and the brooms have moved. */
  update(dt: number, walker: Walker, brooms: readonly Broom[]): Stir {
    const away = Math.hypot(walker.x - this.#middle.x, walker.z - this.#middle.z);
    if (away > CONFIG.reach) return NOTHING;
    this.#time += dt;
    this.#untilNext -= dt;
    if (this.#untilNext <= 0) {
      this.#untilNext += CONFIG.every * (0.5 + this.#random());
      this.#retire();
    }
    for (const leaf of this.#leaves) {
      leaf.previousX = leaf.x;
      leaf.previousY = leaf.y;
      leaf.previousZ = leaf.z;
      if (leaf.state === 'lying') continue;
      this.#move(dt, leaf);
    }
    for (const broom of brooms) this.#sweep(broom);
    return this.#stir(walker);
  }

  #create(index: number): Course {
    const { trees, heap } = this.#ground;
    const tree = trees[index % trees.length];
    if (!tree) throw new Error('Leaves need a tree to fall from');
    const leaf: Course = {
      kind: tree.kind,
      tree,
      tone: this.#random(),
      state: 'lying',
      ...{ x: heap.x, y: 0, z: heap.z, previousX: 0, previousY: 0, previousZ: 0 },
      ...{ yaw: this.#random() * TAU, pitch: 0, roll: 0, size: 1, moves: 1 },
      ...{ fromX: 0, fromY: 0, fromZ: 0, toX: 0, toY: 0, toZ: 0 },
      ...{ velocityX: 0, velocityY: 0, velocityZ: 0 },
      ...{ along: 0, lasts: 1, phase: this.#random() * TAU, since: -this.#random() * 60 },
      helped: false,
    };
    if (index < CONFIG.heap.start) {
      this.#join(leaf);
      [leaf.x, leaf.y, leaf.z] = [leaf.toX, leaf.toY, leaf.toZ];
    } else {
      this.#aim(leaf);
      [leaf.x, leaf.z] = [leaf.toX, leaf.toZ];
      this.#lie(leaf);
    }
    [leaf.previousX, leaf.previousY, leaf.previousZ] = [leaf.x, leaf.y, leaf.z];
    return leaf;
  }

  #move(dt: number, leaf: Course): void {
    leaf.moves += 1;
    if (leaf.state === 'fading') {
      leaf.size = Math.max(leaf.size - dt / CONFIG.fade, 0);
      if (leaf.size === 0) this.#drop(leaf);
    } else if (leaf.state === 'falling') this.#sail(dt, leaf);
    else if (leaf.state === 'stirred') this.#fly(dt, leaf);
    else {
      // It slides to its place on the heap, and is at rest there.
      const share = Math.min(CONFIG.heap.settle * dt, 1);
      leaf.x += (leaf.toX - leaf.x) * share;
      leaf.y += (leaf.toY - leaf.y) * share;
      leaf.z += (leaf.toZ - leaf.z) * share;
      if (Math.abs(leaf.toX - leaf.x) + Math.abs(leaf.toZ - leaf.z) < 1e-3) leaf.moves -= 1;
    }
  }

  /** Down from the crown to its spot, from side to side like a boat, and flat at last. */
  #sail(dt: number, leaf: Course): void {
    leaf.along = Math.min(leaf.along + dt / leaf.lasts, 1);
    leaf.size = Math.min(leaf.size + dt * 3, 1);
    const { along, phase } = leaf;
    const loose = Math.min((1 - along) * 5, 1);
    const swing = Math.sin(this.#time * 2.3 + phase);
    const reach = CONFIG.swing * loose;
    const [cos, sin] = [Math.cos(phase), Math.sin(phase)];
    leaf.x = leaf.fromX + (leaf.toX - leaf.fromX) * along + cos * swing * reach;
    leaf.z = leaf.fromZ + (leaf.toZ - leaf.fromZ) * along + sin * swing * reach;
    // At the ends of its swing it hangs for a moment, and in between it slips down.
    const slip = Math.cos(this.#time * 4.6 + phase * 2) * 0.09 * loose;
    leaf.y = leaf.fromY + (leaf.toY - leaf.fromY) * along + slip;
    leaf.yaw += dt * 0.8 * loose;
    leaf.roll = Math.cos(this.#time * 2.3 + phase) * 0.85 * loose;
    leaf.pitch = Math.sin(this.#time * 1.7 + phase) * 0.4 * loose;
    if (along >= 1) this.#lie(leaf);
  }

  /** Sent up by feet or by a broom, it tumbles and comes down again. */
  #fly(dt: number, leaf: Course): void {
    const drag = Math.exp(-CONFIG.drag * dt);
    leaf.velocityX *= drag;
    leaf.velocityZ *= drag;
    leaf.velocityY = leaf.velocityY * drag - CONFIG.flutter * dt;
    leaf.x += leaf.velocityX * dt;
    leaf.y += leaf.velocityY * dt;
    leaf.z += leaf.velocityZ * dt;
    leaf.yaw += dt * 5;
    leaf.roll = Math.sin(this.#time * 9 + leaf.phase) * 0.9;
    leaf.pitch = Math.cos(this.#time * 7 + leaf.phase) * 0.7;
    if (leaf.velocityY > 0 || leaf.y > this.#floorAt(leaf.x, leaf.z)) return;
    const { heap } = this.#ground;
    const near = Math.hypot(leaf.x - heap.x, leaf.z - heap.z);
    if (near < heap.radius + CONFIG.heap.joins && this.#heaped < CONFIG.heap.full) this.#join(leaf);
    else if (this.#isClear(leaf.x, leaf.z)) leaf.state = 'fading';
    else this.#lie(leaf);
  }

  /** It comes to rest where it is. */
  #lie(leaf: Course): void {
    leaf.state = 'lying';
    leaf.moves += 1;
    leaf.since = this.#time;
    leaf.y = this.#floorAt(leaf.x, leaf.z) + 0.012 + leaf.tone * 0.012;
    leaf.roll = (leaf.tone - 0.5) * 0.3;
    leaf.pitch = Math.sin(leaf.phase) * 0.14;
    leaf.size = 1;
  }

  /** It gets a place on the heap, which grows with it. */
  #join(leaf: Course): void {
    const { heap } = this.#ground;
    this.#heaped += 1;
    if (leaf.helped) this.#brought += 1;
    leaf.helped = false;
    leaf.state = 'heaped';
    leaf.since = this.#time;
    leaf.size = 1;
    const { grown } = this;
    const [out, angle] = [this.#random() ** 0.62, this.#random() * TAU];
    const reach = heap.radius * (0.45 + 0.55 * grown) * out;
    leaf.toX = heap.x + Math.cos(angle) * reach;
    leaf.toZ = heap.z + Math.sin(angle) * reach;
    const height = heap.height * grown * (1 - out * out);
    leaf.toY = this.#floorAt(leaf.toX, leaf.toZ) + 0.015 + height * (0.4 + this.#random() * 0.6);
    // On the slope of the heap it lies askew.
    leaf.yaw = this.#random() * TAU;
    leaf.roll = (this.#random() - 0.5) * 1.1;
    leaf.pitch = (this.#random() - 0.5) * 0.9;
  }

  /** The one that has lain longest makes room for a new one; the heap gives first when full. */
  #retire(): void {
    const full = this.#heaped >= CONFIG.heap.full * 0.92;
    let oldest: Course | null = null;
    // A few are enough to choose from: over time everybody's turn comes.
    for (let look = 0; look < 60; look += 1) {
      const leaf = this.#leaves[this.#turn % this.#leaves.length];
      this.#turn += 1;
      if (leaf?.state !== (full ? 'heaped' : 'lying')) continue;
      if (leaf.since < (oldest?.since ?? Infinity)) oldest = leaf;
    }
    if (!oldest) return;
    if (oldest.state === 'heaped') this.#heaped -= 1;
    oldest.state = 'fading';
  }

  /** It is a new leaf now, high up in the crown of its tree. */
  #drop(leaf: Course): void {
    const { tree } = leaf;
    this.#aim(leaf);
    leaf.toY = this.#floorAt(leaf.toX, leaf.toZ);
    leaf.fromY = leaf.toY + tree.from + (tree.to - tree.from) * this.#random();
    leaf.lasts = (leaf.fromY - leaf.toY) / (CONFIG.sink * (0.8 + this.#random() * 0.4));
    const [windX, windZ] = CONFIG.drift;
    // From inside the crown, wherever the wind will take it.
    const off = Math.hypot(leaf.toX - tree.x, leaf.toZ - tree.z);
    const share = Math.min((tree.reach * 0.9) / Math.max(off, 1e-3), 1);
    leaf.fromX = tree.x + (leaf.toX - tree.x) * share - windX;
    leaf.fromZ = tree.z + (leaf.toZ - tree.z) * share - windZ;
    leaf.along = 0;
    leaf.size = 0;
    leaf.state = 'falling';
    [leaf.x, leaf.y, leaf.z] = [leaf.fromX, leaf.fromY, leaf.fromZ];
    [leaf.previousX, leaf.previousY, leaf.previousZ] = [leaf.x, leaf.y, leaf.z];
  }

  /** Picks where a leaf will lie: most of them under the tree, fewer farther out. */
  #aim(leaf: Course): void {
    const { tree } = leaf;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const out = tree.reach * CONFIG.spread * this.#random() ** 0.62;
      const angle = this.#random() * TAU;
      leaf.toX = tree.x + Math.cos(angle) * out;
      leaf.toZ = tree.z + Math.sin(angle) * out;
      if (out > tree.trunk && !this.#isClear(leaf.toX, leaf.toZ)) return;
    }
  }

  #isClear(x: number, z: number): boolean {
    return this.#ground.clear.some(
      ({ minX, maxX, minZ, maxZ }) => x > minX && x < maxX && z > minZ && z < maxZ,
    );
  }

  /** A stroke of the broom: along with it, and always a little towards the heap. */
  #sweep({ x, z, velocityX, velocityZ, own = false, ...broom }: Broom): void {
    const { pace, push, up } = CONFIG.broom;
    const radius = broom.radius ?? CONFIG.broom.radius;
    const speed = Math.hypot(velocityX, velocityZ);
    if (speed < pace) return;
    const { heap } = this.#ground;
    const [toX, toZ] = [heap.x - x, heap.z - z];
    const left = Math.max(Math.hypot(toX, toZ), 1e-3);
    // Backwards it is lifted.
    if (velocityX * toX + velocityZ * toZ < 0) return;
    for (const leaf of this.#leaves) {
      if (leaf.state !== 'lying') continue;
      if (Math.abs(leaf.x - x) > radius || Math.abs(leaf.z - z) > radius) continue;
      const [along, home] = push;
      const spread = 0.75 + this.#random() * 0.5;
      leaf.velocityX = ((velocityX / speed) * along + (toX / left) * home) * spread;
      leaf.velocityZ = ((velocityZ / speed) * along + (toZ / left) * home) * spread;
      leaf.velocityY = up * spread;
      leaf.state = 'stirred';
      leaf.helped = own;
    }
  }

  /** Whoever runs or rides through sends them up, forwards and to both sides. */
  #stir({ x, z, speed, facing, riding, grounded }: Walker): Stir {
    const { radius, wheels, pace, along, up, aside } = CONFIG.feet;
    if (!grounded || speed < pace) return NOTHING;
    const reach = riding ? wheels : radius;
    const [aheadX, aheadZ] = [-Math.sin(facing), -Math.cos(facing)];
    let [stirred, undone] = [0, 0];
    for (const leaf of this.#leaves) {
      if (leaf.state !== 'lying' && leaf.state !== 'heaped') continue;
      const [dx, dz] = [leaf.x - x, leaf.z - z];
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      const apart = Math.hypot(dx, dz);
      if (apart > reach) continue;
      stirred += 1;
      if (leaf.state === 'heaped') {
        undone += 1;
        this.#heaped -= 1;
      }
      const out = (aside * (0.6 + this.#random() * 0.9)) / Math.max(apart, 0.15);
      const on = speed * along * (0.5 + this.#random() * 0.8);
      leaf.velocityX = aheadX * on + dx * out;
      leaf.velocityZ = aheadZ * on + dz * out;
      leaf.velocityY = up[0] + this.#random() * up[1];
      leaf.state = 'stirred';
      leaf.helped = false;
    }
    return stirred === 0 ? NOTHING : { stirred, undone };
  }
}

const NOTHING: Stir = { stirred: 0, undone: 0 };
