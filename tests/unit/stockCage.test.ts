import { Group, PerspectiveCamera, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { createMotion, type Motion } from '../../shared/motion';
import { cageCode, type Cage, type StockId } from '../../src/data/livestock';
import { restingArms, type Arms } from '../../src/game/entities/Figure/dealPoses';
import { FriendCage } from '../../src/game/entities/Friend/FriendCage';
import { COCK } from '../../src/game/entities/Livestock/stockParts';
import { cagedParts } from '../../src/game/entities/Livestock/cagedAnimals';
import { TOOLS } from '../../src/game/entities/Player/HandTools';
import { createPose, type PlayerPose } from '../../src/game/entities/Player/PlayerAnimator';
import { StockGestures, type YardDeed } from '../../src/game/entities/Player/StockGestures';
import { CarriedCage, type CageBearer } from '../../src/game/entities/Stock/CarriedCage';
import type { Dealer, Exchange } from '../../src/game/pastimes/Exchange';
import { Selling, type SellingSources } from '../../src/scenes/stock/Selling';

const STEP = 1 / 60;
const CHICKS: Cage = { id: 'chicken', grown: false, count: 3 };
const HEN: Cage = { id: 'chicken', grown: true, count: 1 };

/** Somebody at the origin who looks towards -Z, and does one thing after the other. */
class Bearer implements CageBearer {
  readonly feet = new Vector3();
  readonly eye = new Vector3(0, 2, 3);
  readonly yaw = 0;
  readonly pose = createPose();
  readonly floorAt = (): number => 0;
  readonly #gestures = new StockGestures();
  cage: Cage | null = null;
  purpose: CageBearer['purpose'] = null;
  basket: Object3D | null = null;
  away = false;
  coats?: number[];
  time = 0;
  readonly view = new CarriedCage();

  /** For so many seconds, from one share of a deed to another. */
  does(seconds: number, deed: YardDeed | null, from = 0, to = 1): void {
    for (let gone = 0; gone < seconds; gone += STEP) {
      this.time += STEP;
      const at = from + ((to - from) * gone) / seconds;
      const caged = this.view.inHand;
      const nothing = { high: 0.5, aside: 1, carries: null, taut: 0, caged };
      this.#gestures.step(STEP, { deed, at, ...nothing }, 0);
      Object.assign(this.pose, createPose());
      this.#gestures.pose(this.pose, 0);
      this.view.update(this, this.time);
    }
  }
}

const parts = (view: CarriedCage): { cage: Object3D; caught: Object3D } => {
  const [cage, caught] = view.object.children;
  if (!cage || !caught) throw new Error('No cage');
  return { cage, caught };
};
const lidOf = (view: CarriedCage): number =>
  parts(view).cage.getObjectByName('cage-lid')?.rotation.x ?? 0;
const insideOf = (view: CarriedCage): Object3D | undefined =>
  parts(view).cage.getObjectByName('cage-inside');

describe('the bamboo cage', () => {
  it('hangs from the left hand, and is not there before anybody sits in it', () => {
    const who = new Bearer();
    who.does(0.2, null);
    expect(parts(who.view).cage.visible).toBe(false);
    who.cage = CHICKS;
    who.does(0.5, null);
    const { cage } = parts(who.view);
    expect(cage.visible).toBe(true);
    expect(cage.position.x).toBeLessThan(-0.15);
    // Clear of the ground, and not swung about.
    expect(cage.position.y).toBeGreaterThan(0.03);
    expect(cage.position.y).toBeLessThan(0.2);
    expect(insideOf(who.view)).toBeDefined();
    who.away = true;
    who.does(0.1, null);
    expect(cage.visible).toBe(false);
  });

  it('stands before whoever lets them out, opens under their hand, and is empty after that', () => {
    const who = new Bearer();
    who.cage = CHICKS;
    who.does(0.5, null);
    who.purpose = 'opens';
    who.does(0.7, 'uncage', 0, 0.34);
    const { cage } = parts(who.view);
    expect(cage.position.y).toBeCloseTo(0, 2);
    expect(cage.position.z).toBeLessThan(-0.4);
    who.does(0.7, 'uncage', 0.34, 0.7);
    expect(lidOf(who.view)).toBeGreaterThan(1.8);
    who.cage = null;
    who.does(0.6, 'uncage', 0.7, 1);
    who.purpose = null;
    who.does(0.5, null);
    // It stays there with its lid open for as long as somebody is near.
    expect(cage.visible).toBe(true);
    expect(insideOf(who.view)).toBeUndefined();
    who.eye.set(60, 2, 0);
    who.does(0.1, null);
    expect(cage.visible).toBe(false);
  });

  it('has somebody who is caught in both hands first, and in it then, in the same colours', () => {
    const who = new Bearer();
    who.purpose = 'catches';
    who.does(1, 'cage', 0, 0.5);
    const { cage, caught } = parts(who.view);
    expect(cage.visible).toBe(true);
    expect(caught.visible).toBe(false);
    [who.purpose, who.cage, who.coats] = [null, HEN, [2]];
    who.does(0.4, 'cage', 0.5, 0.68);
    expect(caught.visible).toBe(true);
    expect(insideOf(who.view)).toBeUndefined();
    expect(caught.position.y).toBeGreaterThan(0.35);
    who.does(0.8, 'cage', 0.68, 0.95);
    expect(caught.visible).toBe(false);
    expect(insideOf(who.view)).toBeDefined();
  });

  it('draws a hen that was caught brown if she is brown, and a cock with his tail', () => {
    const triangles = (coat?: number): number =>
      cagedParts(HEN, [coat]).reduce(
        (sum, { geometry }) => sum + geometry.getAttribute('position').count,
        0,
      );
    expect(triangles()).toBe(triangles(0));
    expect(triangles(COCK)).not.toBe(triangles(0));
    // How light the feathers are, on the whole.
    const light = (coat: number): number =>
      cagedParts(HEN, [coat]).reduce((sum, { geometry }) => {
        const { color } = geometry.attributes;
        for (let index = 0; index < (color?.count ?? 0); index += 1) sum += color?.getZ(index) ?? 0;
        return sum;
      }, 0);
    expect(Math.abs(light(2) - light(0))).toBeGreaterThan(1);
  });

  it('rides in the basket of a bicycle', () => {
    const who = new Bearer();
    const basket = new Group();
    basket.position.set(4, 0.9, -7);
    basket.updateMatrixWorld(true);
    [who.cage, who.basket] = [CHICKS, basket];
    who.does(0.2, null);
    const { cage } = parts(who.view);
    expect(cage.visible).toBe(true);
    expect(Math.hypot(cage.position.x - 4, cage.position.z + 7)).toBeLessThan(0.1);
  });
});

describe('the cage of a friend', () => {
  const see = (motion: Partial<Motion>, ground = 0): FriendCage => {
    const pose = createPose();
    const cage = new FriendCage(new Vector3(), pose);
    cage.cull(new PerspectiveCamera());
    for (let time = 0; time < 0.5; time += STEP)
      cage.update({ ...createMotion(), ...motion }, null, ground, time);
    return cage;
  };

  it('is made only for whoever has one, and shows whom their window tells of', () => {
    expect(see({}).object.children).toHaveLength(0);
    const carried = see({ cage: cageCode({ id: 'duck', grown: false, count: 2 }) });
    const cage = carried.object.getObjectByName('hand-cage');
    expect(cage?.visible).toBe(true);
    expect(cage?.getObjectByName('cage-inside')).toBeDefined();
    // Whoever hides as a jar has no cage in their hand.
    const hidden = see({ cage: cageCode(CHICKS), guise: 1 });
    expect(hidden.object.getObjectByName('hand-cage')?.visible).toBe(false);
    carried.dispose();
  });

  it('stands beside them while they hold out a few grains', () => {
    const bait = see({ tool: TOOLS.indexOf('bait') + 1 });
    const cage = bait.object.getObjectByName('hand-cage');
    expect(cage?.visible).toBe(true);
    expect(cage?.position.y).toBeCloseTo(0, 2);
  });
});

describe('o Lành', () => {
  interface Stage {
    readonly selling: Selling;
    readonly arms: Arms;
    shown: StockId | null;
    active: boolean;
    cage: Cage | null;
    passing: Exchange['passing'];
  }
  const createStage = (): Stage => {
    const arms = restingArms();
    const dealer = { deal: (now: Arms) => Object.assign(arms, now) } as unknown as Dealer;
    const stage = {
      ...{ arms, shown: null, active: true, cage: null, passing: null },
    } as unknown as { -readonly [Key in keyof Stage]: Stage[Key] };
    const sources: SellingSources = {
      exchange: {
        dealer,
        theirs: restingArms(),
        get passing() {
          return stage.passing;
        },
      },
      shop: {
        get active() {
          return stage.active;
        },
        get shown() {
          return stage.shown;
        },
      },
      cage: () => stage.cage,
    };
    stage.selling = new Selling(sources);
    return stage;
  };
  const run = ({ selling }: Stage, seconds: number): void => {
    for (let time = 0; time < seconds; time += STEP) selling.step(STEP);
  };
  const passing = (goods: 'notes' | 'cage' | 'rope', from: 'player' | 'dealer') => ({
    ...{ goods, from, amount: 1, lift: 1, given: 0.5, stow: 0 },
  });

  it('takes one out of its cage, and puts it back for another kind', () => {
    const stage = createStage();
    stage.shown = 'chicken';
    run(stage, 0.1);
    expect(stage.selling.held).toBeNull();
    expect(stage.arms.dip).toBeGreaterThan(0);
    run(stage, 0.8);
    expect(stage.selling.held).toBe('chicken');
    expect(stage.arms.hold).toBe(1);
    // Whoever has brought no cage gets one of hers, which stands beside her foot.
    expect(stage.selling.packs).toBe(true);
    stage.shown = 'pig';
    run(stage, 0.4);
    expect(stage.selling.held).toBeNull();
    run(stage, 1);
    expect(stage.selling.held).toBe('pig');
  });

  it('puts whoever is paid for into the cage, and hands that over', () => {
    const stage = createStage();
    stage.shown = 'duck';
    run(stage, 1);
    [stage.shown, stage.passing] = [null, passing('notes', 'player')];
    run(stage, 1.2);
    expect(stage.selling.held).toBeNull();
    expect(stage.selling.pack).toEqual({ id: 'duck', grown: false, count: 1 });
    stage.passing = passing('cage', 'dealer');
    run(stage, 0.1);
    expect(stage.selling.packs).toBe(false);
    expect(stage.selling.pack).toBeNull();
  });

  it('puts them back if nothing comes of it', () => {
    const stage = createStage();
    stage.shown = 'duck';
    run(stage, 1);
    [stage.shown, stage.active] = [null, false];
    run(stage, 1);
    expect(stage.selling.held).toBeNull();
    expect(stage.arms.hold).toBe(0);
  });

  it('strokes a pig that she has been given, for a while', () => {
    const stage = createStage();
    stage.passing = passing('rope', 'player');
    run(stage, 0.5);
    [stage.passing, stage.active] = [null, false];
    run(stage, 1);
    expect(stage.arms.stroke).toBe(1);
    expect(stage.arms.dip).toBeGreaterThan(0.5);
    // Her hand does not lie still.
    const beat = stage.arms.beat;
    run(stage, 0.2);
    expect(stage.arms.beat).toBeGreaterThan(beat);
    run(stage, 3);
    const pose: PlayerPose = createPose();
    expect(pose.lean).toBe(0);
    expect(stage.arms.stroke).toBeLessThan(0.05);
  });
});
