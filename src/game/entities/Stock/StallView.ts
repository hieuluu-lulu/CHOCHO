import {
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshToonMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { STOCK_IDS, type Cage, type StockId } from '../../../data/livestock';
import { createRandom } from '../../../utils/createRandom';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { Stand } from '../../pastimes/HomePlaces';
import { BREEDER_STALL } from '../../world/kit/breederStall';
import { BODY_ORDER, createToneRamp } from '../celShading';
import type { Hands } from '../Figure/Hands';
import { cagedParts } from '../Livestock/cagedAnimals';
import { HandCage } from './HandCage';
import { HeldAnimal } from './HeldAnimal';

/** Nobody makes out a chick from farther away than this; and from there on nobody sees them go. */
const SEEN = 34;
/** The cages are filled in the morning, and empty at night, while whoever looks is so far away. */
const UNSEEN = 26;
/** So many of each kind are for sale. */
const COUNTS: Readonly<Record<StockId, number>> = { chicken: 7, duck: 5, pig: 3 };

/** What goes on around her stool just now. */
export interface StallMoment {
  /** She is there; asleep: it is night, and nobody stirs in the cages that are still full. */
  readonly open: boolean;
  readonly held: StockId | null;
  readonly packs: boolean;
  readonly pack: Cage | null;
  readonly given: Cage | null;
}

/** One of those for sale: where it is in its cage, where it goes to, and what it is about to do. */
interface Tenant {
  x: number;
  z: number;
  yaw: number;
  toX: number;
  toZ: number;
  /** When it makes up its mind again, and how fast it lives. */
  next: number;
  readonly beat: number;
  pecks: boolean;
}

/**
 * Everybody in the cages of o Lành: chicks that trip about and peck, ducklings that huddle, piglets
 * that push one another aside; whoever she has in her hands; and the cages that change owners.
 */
export class StallView {
  readonly object = new Group();
  readonly #seller: Stand;
  readonly #random = createRandom(4177);
  readonly #tones = createToneRamp();
  readonly #material = new MeshToonMaterial({
    vertexColors: true,
    gradientMap: this.#tones,
    side: DoubleSide,
  });
  readonly #pens: ReadonlyMap<StockId, { readonly mesh: InstancedMesh; readonly who: Tenant[] }>;
  readonly #held = new HeldAnimal();
  readonly #pack = new HandCage();
  readonly #given = new HandCage();
  readonly #matrix = new Matrix4();
  readonly #at = new Vector3();
  readonly #turn = new Quaternion();
  readonly #angles = new Euler(0, 0, 0, 'YXZ');
  readonly #size = new Vector3(1, 1, 1);
  #full = false;
  #isKnown = false;
  #time = 0;

  constructor(seller: Stand) {
    this.#seller = seller;
    this.object.name = 'stock-stall';
    this.#pens = new Map(
      STOCK_IDS.flatMap((id) => {
        const parts = cagedParts({ id, grown: false, count: 1 });
        if (parts.length === 0) return [];
        const mesh = new InstancedMesh(mergeColoredParts(parts), this.#material, COUNTS[id]);
        mesh.name = `stall-${id}`;
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        mesh.renderOrder = BODY_ORDER;
        mesh.castShadow = true;
        // They stay where they are, but its bounds are taken from where the first one stands.
        mesh.frustumCulled = false;
        this.object.add(mesh);
        const who = Array.from({ length: COUNTS[id] }, () => this.#tenant(id));
        return [[id, { mesh, who }] as const];
      }),
    );
    this.object.add(this.#held.object, this.#pack.object, this.#given.object);
  }

  /** Whether nobody would see it if something changed there now. */
  isUnseen(eye: Readonly<Vector3>): boolean {
    return this.#away(eye) > UNSEEN;
  }

  /** `hands` are hers, as she is drawn; null while she is not there. */
  update(moment: StallMoment, hands: Hands | null, eye: Readonly<Vector3>, time: number): void {
    const dt = Math.min(Math.max(time - this.#time, 0), 0.1);
    this.#time = time;
    const away = this.#away(eye);
    // She brings them along in the morning, and takes them home: when nobody is there to see it.
    if (!this.#isKnown || away > UNSEEN) [this.#full, this.#isKnown] = [moment.open, true];
    this.object.visible = away < SEEN;
    if (!this.object.visible) return;
    for (const [id, { mesh, who }] of this.#pens) {
      mesh.visible = this.#full;
      if (!this.#full) continue;
      for (const [index, one] of who.entries()) {
        if (moment.open) this.#live(id, one, who, dt, time);
        this.#pose(id, one, moment.open ? time : 0, !moment.open);
        mesh.setMatrixAt(index, this.#matrix);
      }
      // One of them is in her hands.
      mesh.count = who.length - (moment.held === id ? 1 : 0);
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.#held.show(hands && moment.held ? { id: moment.held, grown: false } : null);
    if (hands) this.#held.within(hands, hands.object.rotation.y, time, 0.35);
    const { packs, given } = BREEDER_STALL;
    this.#stand(this.#pack, moment.packs, moment.pack, packs, moment.held !== null || !moment.pack);
    this.#stand(this.#given, moment.given !== null, moment.given, given, false);
  }

  dispose(): void {
    for (const { mesh } of this.#pens.values()) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.#held.dispose();
    this.#pack.dispose();
    this.#given.dispose();
    this.#material.dispose();
    this.#tones.dispose();
  }

  #away({ x, z }: Readonly<Vector3>): number {
    return Math.hypot(this.#seller.x - x, this.#seller.z - z);
  }

  #stand(
    cage: HandCage,
    shown: boolean,
    inside: Cage | null,
    { x, z }: { readonly x: number; readonly z: number },
    open: boolean,
  ): void {
    cage.object.visible = shown;
    if (!shown) return;
    cage.fill(inside);
    const { x: atX, y, z: atZ } = this.#place(x, 0, z);
    cage.stand(atX, y, atZ, this.#seller.yaw + 0.5);
    cage.open = open ? 1 : 0;
  }

  /** A spot in the world, from one about her stool. */
  #place(x: number, y: number, z: number): Vector3 {
    const { x: atX, z: atZ, yaw } = this.#seller;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    return this.#at.set(atX + x * cos + z * sin, y, atZ - x * sin + z * cos);
  }

  #tenant(id: StockId): Tenant {
    const one: Tenant = {
      ...{ x: 0, z: 0, yaw: this.#random() * 6, toX: 0, toZ: 0, next: 0 },
      ...{ beat: 0.8 + this.#random() * 0.5, pecks: false },
    };
    this.#choose(id, one);
    [one.x, one.z] = [one.toX, one.toZ];
    return one;
  }

  /** Somewhere else in its cage. */
  #choose(id: StockId, one: Tenant): void {
    const { radius } = BREEDER_STALL.pens[id];
    const angle = this.#random() * Math.PI * 2;
    const reach = Math.sqrt(this.#random()) * radius;
    one.toX = Math.cos(angle) * reach * (id === 'pig' ? 1.15 : 1);
    one.toZ = Math.sin(angle) * reach;
  }

  /** A few steps, a look round, and something that might be a grain. */
  #live(id: StockId, one: Tenant, all: readonly Tenant[], dt: number, time: number): void {
    if (time >= one.next || one.next - time > 9) {
      one.next = time + 0.7 + this.#random() * 2.6;
      one.pecks = this.#random() < 0.5;
      if (this.#random() < 0.6) this.#choose(id, one);
    }
    const [dx, dz] = [one.toX - one.x, one.toZ - one.z];
    const distance = Math.hypot(dx, dz);
    if (distance > 0.02) {
      const pace = Math.min((id === 'pig' ? 0.22 : 0.3) * one.beat * dt, distance);
      one.x += (dx / distance) * pace;
      one.z += (dz / distance) * pace;
      const towards = Math.atan2(-dx, -dz);
      const turn = Math.atan2(Math.sin(towards - one.yaw), Math.cos(towards - one.yaw));
      one.yaw += turn * (1 - Math.exp(-8 * dt));
    }
    // Nobody stands in anybody else: they push one another aside.
    const room = id === 'pig' ? 0.21 : 0.115;
    for (const other of all) {
      if (other === one) continue;
      const [x, z] = [one.x - other.x, one.z - other.z];
      const apart = Math.max(Math.hypot(x, z), 1e-3);
      if (apart >= room) continue;
      one.x += (x / apart) * (room - apart) * 0.3;
      one.z += (z / apart) * (room - apart) * 0.3;
    }
    const { radius } = BREEDER_STALL.pens[id];
    const out = Math.hypot(one.x, one.z) / radius;
    if (out > 1) [one.x, one.z] = [one.x / out, one.z / out];
  }

  #pose(id: StockId, one: Tenant, time: number, sleeps: boolean): void {
    const { x, z, floor } = BREEDER_STALL.pens[id];
    const walks = Math.hypot(one.toX - one.x, one.toZ - one.z) > 0.03 && !sleeps;
    const beat = time * 13 * one.beat;
    const pecks = one.pecks && !walks && !sleeps ? Math.max(Math.sin(beat * 0.8), 0) : 0;
    const low = sleeps ? (id === 'pig' ? -0.05 : -0.025) : 0;
    this.#place(x + one.x, floor + low + (walks ? Math.abs(Math.sin(beat)) * 0.008 : 0), z + one.z);
    // Forward and down with all of it: at that size they have no neck to speak of.
    const bows = pecks * (id === 'pig' ? 0.14 : 0.62);
    this.#angles.set(
      -bows,
      this.#seller.yaw + one.yaw + (walks ? 0 : Math.sin(time * 1.3 * one.beat) * 0.25),
      walks ? Math.sin(beat) * 0.09 : 0,
    );
    this.#turn.setFromEuler(this.#angles);
    this.#matrix.compose(this.#at, this.#turn, this.#size);
  }
}
