// @vitest-environment jsdom
import { Box3, type Mesh } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GARDEN_LOOKS } from '../../shared/village';
import {
  BARE_BEDS,
  BASKET_ROOM,
  BED_COUNT,
  BED_LOOKS,
  BED_SIZE,
  CROP_IDS,
  CROP_STAGES,
  CROPS,
  cropOf,
  GARDEN_CONFIG,
  gardenCode,
  gardenFrom,
  PRODUCE_TRADE_CONFIG,
  type BedLook,
  type GardenLook,
} from '../../src/data/garden';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { EXCHANGE_CONFIG } from '../../src/data/work';
import {
  BED_TOP,
  createBedGeometry,
  createCropGeometry,
} from '../../src/game/entities/Garden/cropModels';
import { GardenView } from '../../src/game/entities/Garden/GardenView';
import { Gardening } from '../../src/game/pastimes/Gardening';
import { isInside } from '../../src/game/pastimes/HomePlaces';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { ProduceTrade } from '../../src/game/pastimes/ProduceTrade';
import { SaveStore } from '../../src/game/save/SaveStore';
import { Garden } from '../../src/game/systems/Garden';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { Purse } from '../../src/game/systems/Purse';
import { isDug, NEIGHBORHOOD_HOME } from '../../src/game/world/neighborhood/home';
import { NEIGHBORHOOD_FINDS } from '../../src/game/world/neighborhood/neighborhoodFinds';
import { en } from '../../src/ui/strings/en';
import { vi as viStrings } from '../../src/ui/strings/vi';
import { reportWith } from './fakeRoom';
import { createFakeStorage } from './fakeStorage';
import { createNeighborhoodNav, roam } from './neighborhoodMap';
import { DT, together } from './roomPlay';
import { Child, finish, STILL, trading } from './trading';

vi.setConfig({ testTimeout: 120_000 });

const { beds: BEDS } = NEIGHBORHOOD_HOME.garden;
const bedAt = (index: number): { readonly x: number; readonly z: number } =>
  BEDS[index] ?? { x: 0, z: 0 };

describe('what grows in the garden', () => {
  it('takes the longer the more it brings, and begins with seed that costs nothing', () => {
    expect(new Set(CROP_IDS).size).toBe(CROPS.length);
    expect(CROPS[0].seed).toBe(0);
    const perDay = CROPS.map(({ days, seed, price }) => (price - seed) / days);
    expect(perDay).toEqual([...perDay].sort((a, b) => a - b));
    expect(CROPS.map(({ days }) => days)).toEqual([1, 2, 3]);
    for (const { seed, price } of CROPS) {
      expect(price).toBeGreaterThan(seed * 2);
      expect([seed % 1_000, price % 1_000]).toEqual([0, 0]);
    }
    // A basket of the best is worth an afternoon's work, and no fortune.
    expect(BASKET_ROOM).toBeGreaterThanOrEqual(BED_COUNT);
    expect(cropOf('pumpkin').price * BED_COUNT).toBeLessThan(200_000);
  });

  it('has a name for every crop and words for all that is done, in both languages', () => {
    for (const strings of [viStrings, en]) {
      const names: Readonly<Record<string, string>> = strings.play.pastimes.crops;
      for (const id of CROP_IDS) expect(names[id], id).toBeTruthy();
      for (const action of [
        'seeds',
        'nextSeed',
        'sow',
        'water',
        'harvest',
        'sellProduce',
      ] as const) {
        expect(strings.play.prompt[action], action).toBeTruthy();
        expect(strings.hud.interactShort[action], action).toBeTruthy();
      }
      // The other key says what it does by itself: no name is filled in there.
      expect(strings.play.prompt.sow).not.toContain('{');
      expect(strings.progress.news.payFor.garden).toBeTruthy();
      expect(strings.play.basket).toContain('{count}');
    }
  });

  it('is told as one number, and read back', () => {
    expect(GARDEN_LOOKS).toBe(BED_LOOKS ** BED_COUNT);
    expect(gardenCode(BARE_BEDS)).toBe(0);
    const all: BedLook[] = CROP_IDS.flatMap((crop) => [
      ...(['sprout', 'half'] as const).flatMap((stage) =>
        [false, true].map((wet) => ({ crop, stage, wet })),
      ),
      { crop, stage: 'ripe', wet: false },
    ]);
    expect(all).toHaveLength(BED_LOOKS - 1);
    // Every look there is, at every bed.
    for (let first = 0; first < all.length; first += 1) {
      const look: GardenLook = BARE_BEDS.map((_, bed) =>
        bed % 2 === 0 ? (all[(first + bed * 7) % all.length] ?? null) : null,
      );
      const code = gardenCode(look);
      expect(code).toBeLessThan(GARDEN_LOOKS);
      expect(gardenFrom(code)).toEqual(look);
    }
    const full: GardenLook = BARE_BEDS.map(() => ({ crop: 'pumpkin', stage: 'ripe', wet: false }));
    expect(gardenCode(full)).toBe(GARDEN_LOOKS - 1);
    expect(gardenFrom(GARDEN_LOOKS - 1)).toEqual(full);
    for (const code of [-1, 0.5, Number.NaN, Infinity]) expect(gardenFrom(code)).toEqual(BARE_BEDS);
    expect(gardenFrom(GARDEN_LOOKS * 3)).toHaveLength(BED_COUNT);
  });
});

/** A garden in a village whose day the test turns over. */
function planted() {
  const clock = { day: 1 };
  let changes = 0;
  const garden = new Garden(
    () => clock.day,
    () => (changes += 1),
  );
  return { clock, garden, changes: () => changes };
}

describe('a vegetable bed', () => {
  it('grows by a day over the night after each day on which it was watered', () => {
    const { clock, garden, changes } = planted();
    expect([garden.stateOf(0), garden.cropAt(0), garden.isEmpty]).toEqual(['bare', null, true]);
    expect(garden.sow(0, 'tomato')).toBe(true);
    expect([garden.stateOf(0), garden.cropAt(0), garden.nightsLeft(0)]).toEqual([
      'thirsty',
      'tomato',
      2,
    ]);
    // A bed is sown once, and what is not thirsty is not watered.
    expect([
      garden.sow(0, 'spinach'),
      garden.sow(-1, 'spinach'),
      garden.sow(BED_COUNT, 'spinach'),
    ]).toEqual([false, false, false]);
    expect(garden.water(1)).toBe(false);
    expect(garden.water(0)).toBe(true);
    expect([garden.stateOf(0), garden.water(0), garden.harvest(0)]).toEqual([
      'watered',
      false,
      null,
    ]);
    expect(garden.look[0]).toEqual({ crop: 'tomato', stage: 'sprout', wet: true });
    clock.day = 2;
    expect([garden.stateOf(0), garden.nightsLeft(0)]).toEqual(['thirsty', 1]);
    expect(garden.look[0]).toEqual({ crop: 'tomato', stage: 'half', wet: false });
    // Whoever forgets it finds it as it was: it waits, and never withers.
    clock.day = 9;
    expect([garden.stateOf(0), garden.nightsLeft(0)]).toEqual(['thirsty', 1]);
    expect(garden.water(0)).toBe(true);
    expect(garden.stateOf(0)).toBe('watered');
    clock.day = 10;
    expect([garden.stateOf(0), garden.nightsLeft(0)]).toEqual(['ripe', 0]);
    expect(garden.look[0]).toEqual({ crop: 'tomato', stage: 'ripe', wet: false });
    expect(garden.water(0)).toBe(false);
    expect(changes()).toBe(3);
  });

  it('is told the same way until something about it changes, or the day', () => {
    const { clock, garden } = planted();
    garden.sow(2, 'spinach');
    const before = garden.look;
    expect(garden.look).toBe(before);
    expect(garden.code).toBe(gardenCode(before));
    garden.water(2);
    const wet = garden.look;
    expect(wet).not.toBe(before);
    expect(garden.look).toBe(wet);
    clock.day = 2;
    expect(garden.look).not.toBe(wet);
    expect(garden.look[2]).toEqual({ crop: 'spinach', stage: 'ripe', wet: false });
  });

  it('is picked into a basket that holds so much, and is sold all at once', () => {
    const { clock, garden } = planted();
    const grow = (crop: (typeof CROP_IDS)[number]): void => {
      for (let bed = 0; bed < BED_COUNT; bed += 1) garden.sow(bed, crop);
      for (let night = 0; night < cropOf(crop).days; night += 1) {
        for (let bed = 0; bed < BED_COUNT; bed += 1) garden.water(bed);
        clock.day += 1;
      }
    };
    grow('spinach');
    for (let bed = 0; bed < BED_COUNT; bed += 1) expect(garden.harvest(bed)).toBe('spinach');
    expect([garden.produce, garden.room, garden.isEmpty]).toEqual([
      BED_COUNT,
      BASKET_ROOM - BED_COUNT,
      false,
    ]);
    grow('pumpkin');
    for (let bed = 0; bed < BED_COUNT; bed += 1) garden.harvest(bed);
    expect(garden.produce).toBe(Math.min(BED_COUNT * 2, BASKET_ROOM));
    const worth = BED_COUNT * cropOf('spinach').price + BED_COUNT * cropOf('pumpkin').price;
    expect(garden.worth).toBe(worth);
    // With no room left what is ripe stays where it is.
    grow('tomato');
    const full = garden.room === 0;
    expect(garden.harvest(0)).toBe(full ? null : 'tomato');
    if (full) expect(garden.stateOf(0)).toBe('ripe');
    const sum = garden.worth;
    expect(garden.sell()).toBe(sum);
    expect([garden.produce, garden.worth, garden.sell()]).toEqual([0, 0, 0]);
    expect(garden.harvest(1)).toBe('tomato');
  });

  it('is saved, and read back as far as it makes sense', () => {
    const { clock, garden } = planted();
    expect(garden.save()).toEqual({ beds: [], produce: {} });
    garden.sow(1, 'tomato');
    garden.sow(3, 'spinach');
    garden.water(3);
    clock.day = 2;
    garden.water(1);
    garden.harvest(3);
    const saved = garden.save();
    expect(saved).toEqual({
      beds: [null, { cropId: 'tomato', grown: 0, wateredOn: 2 }],
      produce: { spinach: 1 },
    });
    const day = { day: 3 };
    const back = new Garden(() => day.day);
    back.restore(saved);
    expect([back.stateOf(1), back.nightsLeft(1), back.produce]).toEqual(['thirsty', 1, 1]);
    expect(back.code).toBe(gardenCode([null, { crop: 'tomato', stage: 'half', wet: false }]));
    // Crops that there are none of, beds that there are none of, and more than a basket holds.
    back.restore({
      beds: [
        { cropId: 'durian', grown: 1, wateredOn: 1 },
        { cropId: 'pumpkin', grown: 99, wateredOn: 1 },
        ...BARE_BEDS.map(() => null),
        { cropId: 'tomato', grown: 0, wateredOn: 0 },
      ],
      produce: { spinach: 500, rocks: 3 },
    });
    expect(BARE_BEDS.map((_, bed) => back.stateOf(bed))).toEqual([
      'bare',
      'ripe',
      ...BARE_BEDS.slice(2).map(() => 'bare'),
    ]);
    expect(back.produce).toBe(BASKET_ROOM);
  });

  it('is kept by the save of the game, and counts as having begun to play', () => {
    const { storage } = createFakeStorage();
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    expect(progress.getSnapshot()).toMatchObject({ started: false, produce: 0 });
    progress.garden.sow(4, 'spinach');
    progress.garden.water(4);
    expect(progress.getSnapshot().started).toBe(true);
    const next = new ProgressSystem({ store: new SaveStore(storage) });
    expect(next.garden.stateOf(4)).toBe('watered');
    // The night is over: the clock of the game is the garden's.
    next.clock.restore({ day: 2, time: 0 });
    expect(next.garden.harvest(4)).toBe('spinach');
    expect(next.getSnapshot()).toMatchObject({ started: true, produce: 1 });
    next.reset();
    expect([next.garden.isEmpty, next.getSnapshot().started]).toEqual([true, false]);
  });
});

/** Somebody in the yard with so much money; among friends they may be a guest. */
function gardening(money: number, visiting = false) {
  const purse = new Purse();
  if (money > 0) purse.earn('fish', money);
  const { clock, garden } = planted();
  const hosts = { visiting };
  const events: PastimeEvent[] = [];
  const tending = new Gardening(BEDS, garden, purse, hosts, (event) => events.push(event));
  const child = new Child();
  const goTo = (spot: { readonly x: number; readonly z: number }, riding = false): number => {
    child.position.set(spot.x, 0, spot.z);
    tending.update(DT, child);
    return tending.distanceFrom(child.position, riding);
  };
  const wait = (seconds: number): void => {
    for (let step = 0; step < Math.round(seconds / DT); step += 1) tending.update(DT, child);
  };
  return { purse, clock, garden, hosts, events, tending, child, goTo, wait };
}

describe('tending the beds', () => {
  it('is done on foot, at the bed that is nearest, and tells how it stands', () => {
    const { tending, garden, goTo } = gardening(0);
    for (let bed = 0; bed < BED_COUNT; bed += 1) {
      expect(goTo(bedAt(bed)), String(bed)).toBe(0);
      expect([tending.action, tending.target, tending.line, tending.attended]).toEqual([
        'seeds',
        '',
        'bare',
        true,
      ]);
    }
    expect(goTo(bedAt(0), true)).toBe(Infinity);
    expect(tending.attended).toBe(false);
    const { x, z } = bedAt(0);
    expect(goTo({ x: x + GARDEN_CONFIG.reach + 0.1, z: z - GARDEN_CONFIG.reach })).toBe(Infinity);
    expect([tending.attended, tending.action]).toEqual([false, null]);
    // Between two beds the nearer one is meant.
    const [one, two] = [bedAt(1), bedAt(2)];
    garden.sow(2, 'pumpkin');
    goTo({ x: one.x + (two.x - one.x) * 0.6, z: one.z + (two.z - one.z) * 0.6 });
    expect([tending.action, tending.target]).toEqual(['water', 'pumpkin']);
  });

  it('shows one kind of seed after the other, and sows the one that is paid for', () => {
    const { tending, garden, purse, events, child, goTo, wait } = gardening(5_000);
    goTo(bedAt(4));
    tending.interact(child);
    expect([tending.active, tending.bed, tending.seed]).toEqual([true, 4, 'spinach']);
    expect([tending.action, tending.other, tending.line, tending.count, tending.total]).toEqual([
      'nextSeed',
      'sow',
      'spinach',
      5_000,
      0,
    ]);
    // They look at what they are about.
    const { x, z } = bedAt(4);
    child.position.set(x + 0.4, 0, z + 0.3);
    tending.interact(child);
    const [dx, dz] = [x - child.position.x, z - child.position.z];
    expect(-Math.sin(child.facing) * dx - Math.cos(child.facing) * dz).toBeGreaterThan(0.45);
    tending.interact(child);
    expect([tending.seed, tending.total]).toEqual(['pumpkin', cropOf('pumpkin').seed]);
    // Too dear: nothing is sown, and it is said why.
    tending.interactOther();
    expect([tending.line, tending.active, garden.stateOf(4), purse.money]).toEqual([
      'short',
      true,
      'bare',
      5_000,
    ]);
    wait(GARDEN_CONFIG.told + 0.1);
    expect(tending.line).toBe('pumpkin');
    tending.interact(child);
    tending.interact(child);
    expect(tending.seed).toBe('tomato');
    tending.interactOther();
    expect([tending.active, garden.cropAt(4), purse.money]).toEqual([false, 'tomato', 1_000]);
    expect(events).toEqual(['take', 'take', 'take', 'ask', 'take', 'take', 'sow', 'coins']);
    // The seed they took last is the first they are shown at the next bed, and it costs nothing
    // to look.
    goTo(bedAt(5));
    tending.interact(child);
    expect([tending.seed, purse.money]).toEqual(['tomato', 1_000]);
    tending.interactOther();
    expect([tending.line, garden.stateOf(5)]).toEqual(['short', 'bare']);
  });

  it('waters what grows once a day, and picks what is ripe', () => {
    const { tending, garden, clock, events, child, goTo, wait } = gardening(0);
    goTo(bedAt(0));
    tending.interact(child);
    tending.interactOther();
    // Seed that costs nothing changes no money.
    expect(events).toEqual(['take', 'sow']);
    expect(goTo(bedAt(0))).toBe(0);
    expect([tending.action, tending.target, tending.line]).toEqual(['water', 'spinach', 'thirsty']);
    tending.interact(child);
    expect(events.at(-1)).toBe('water');
    // Nothing more to do today: they are told when it will be ready, and the key is free.
    expect(goTo(bedAt(0))).toBe(Infinity);
    expect([tending.action, tending.attended, tending.line]).toEqual([null, true, 'tomorrow']);
    tending.interact(child);
    expect(events).toHaveLength(3);
    garden.sow(1, 'pumpkin');
    garden.water(1);
    goTo(bedAt(1));
    expect(tending.line).toBe('later');
    clock.day = 2;
    expect(goTo(bedAt(0))).toBe(0);
    expect([tending.action, tending.target, tending.line]).toEqual(['harvest', 'spinach', 'ripe']);
    tending.interact(child);
    expect([garden.produce, garden.stateOf(0), events.at(-1)]).toEqual([1, 'bare', 'harvest']);
    expect([tending.active, tending.action]).toEqual([false, 'seeds']);
    wait(0.1);
    expect(tending.line).toBe('bare');
  });

  it('leaves what is ripe where it is while the basket is full', () => {
    const { tending, garden, clock, events, child, goTo } = gardening(0);
    for (let round = 0; round < BASKET_ROOM / BED_COUNT; round += 1) {
      for (let bed = 0; bed < BED_COUNT; bed += 1) garden.sow(bed, 'spinach');
      for (let bed = 0; bed < BED_COUNT; bed += 1) garden.water(bed);
      clock.day += 1;
      for (let bed = 0; bed < BED_COUNT; bed += 1) garden.harvest(bed);
    }
    expect(garden.room).toBe(0);
    garden.sow(3, 'spinach');
    garden.water(3);
    clock.day += 1;
    goTo(bedAt(3));
    tending.interact(child);
    expect([tending.line, garden.stateOf(3), events.at(-1)]).toEqual(['full', 'ripe', 'ask']);
  });

  it('gives up the choice of seed for whoever walks on, or is told to stop', () => {
    const { tending, child, goTo, wait } = gardening(0);
    goTo(bedAt(1));
    tending.interact(child);
    // While they choose, nothing else that is near gets the key.
    const { x, z } = bedAt(1);
    expect(goTo({ x: x + 0.3, z: z + 0.3 })).toBe(0);
    wait(0.1);
    expect(tending.active).toBe(true);
    // Until they stand at another bed: then that one is meant.
    goTo(bedAt(2));
    expect([tending.active, tending.bed]).toEqual([false, null]);
    tending.interact(child);
    expect(tending.bed).toBe(2);
    tending.leave();
    expect(tending.active).toBe(false);
    tending.interact(child);
    goTo({ x: x + 30, z });
    expect(tending.active).toBe(false);
    tending.interact(child);
    expect(tending.active).toBe(false);
    tending.reset();
    expect([tending.attended, tending.line]).toEqual([false, 'bare']);
  });

  it("is not for a guest: the beds are the host's", () => {
    const { tending, garden, purse, hosts, events, child, goTo } = gardening(50_000, true);
    garden.sow(0, 'spinach');
    expect(goTo(bedAt(0))).toBe(Infinity);
    expect([tending.action, tending.attended, tending.line]).toEqual([null, true, 'guest']);
    tending.interact(child);
    tending.interactOther();
    expect([garden.stateOf(0), tending.active, purse.money, events]).toEqual([
      'thirsty',
      false,
      50_000,
      [],
    ]);
    // And whoever was choosing seed when the host came leaves it be.
    hosts.visiting = false;
    goTo(bedAt(1));
    tending.interact(child);
    expect(tending.active).toBe(true);
    hosts.visiting = true;
    goTo(bedAt(1));
    expect(tending.active).toBe(false);
  });
});

describe('selling what was picked', () => {
  it('hands over the basket, and is paid for everything in it', () => {
    const purse = new Purse();
    const { clock, garden } = planted();
    const { exchange, events, emit } = trading();
    const trade = new ProduceTrade([{ x: 0, z: 0 }], garden, purse, exchange, emit);
    const child = new Child();
    expect(trade.distanceFrom(child.position)).toBe(Infinity);
    for (const [bed, crop] of CROP_IDS.entries()) garden.sow(bed, crop);
    for (let night = 0; night < 3; night += 1) {
      for (let bed = 0; bed < CROP_IDS.length; bed += 1) garden.water(bed);
      clock.day += 1;
    }
    for (let bed = 0; bed < CROP_IDS.length; bed += 1) garden.harvest(bed);
    const worth = CROPS.reduce((sum, { price }) => sum + price, 0);
    expect([trade.distanceFrom(child.position), trade.action, trade.amount]).toEqual([
      0,
      'sellProduce',
      worth,
    ]);
    child.goTo({ x: PRODUCE_TRADE_CONFIG.reach + 0.1, z: 0 });
    expect(trade.distanceFrom(child.position)).toBe(Infinity);
    child.goTo({ x: 1, z: 0 });
    trade.interact(child);
    expect([trade.active, trade.action, trade.line, purse.money]).toEqual([true, null, 'weigh', 0]);
    expect(exchange.involves('greens')).toBe(true);
    // It is looked through before it is paid for.
    expect(finish(trade, child)).toBeGreaterThan(EXCHANGE_CONFIG.weigh + 1);
    expect([purse.money, garden.produce, trade.attended, trade.line]).toEqual([
      worth,
      0,
      true,
      'sold',
    ]);
    expect(events).toEqual(['take', 'coins']);
    // There is nothing to be had for an empty basket.
    trade.interact(child);
    expect([trade.active, purse.money]).toEqual([false, worth]);
    trade.update(PRODUCE_TRADE_CONFIG.thanks + 0.1, child, STILL);
    expect(trade.attended).toBe(false);
  });

  it('is not done where nobody is at their stall', () => {
    const { garden, clock } = planted();
    const { exchange, emit } = trading({ isOut: () => true });
    const trade = new ProduceTrade([{ x: 0, z: 0 }], garden, new Purse(), exchange, emit);
    garden.sow(0, 'spinach');
    garden.water(0);
    clock.day = 2;
    garden.harvest(0);
    expect(trade.distanceFrom(new Child().position)).toBe(Infinity);
  });
});

describe('the beds in the yard', () => {
  const { radius, height, stepHeight } = PLAYER_CONFIG;

  it('lie on open ground before the house, apart from one another', () => {
    const { world } = createNeighborhoodNav();
    const land = roam(world, stepHeight, { minX: -16, maxX: 3, minZ: -20, maxZ: 6 });
    expect(BEDS).toHaveLength(BED_COUNT);
    for (const [index, { x, z }] of BEDS.entries()) {
      const name = `bed ${String(index)}`;
      const ground = world.terrainHeight(x, z);
      const y = world.groundHeight(x, z, radius, 0.5);
      expect(y, name).toBeCloseTo(ground, 1);
      expect(world.isCircleFree(x, z, radius, y + 0.1, y + height), name).toBe(true);
      expect(isInside(NEIGHBORHOOD_HOME, { x, y, z }), name).toBe(false);
      expect(land.reaches(x, z, y), name).toBe(true);
      // One bed is meant at a time, wherever between them one stands.
      for (const other of BEDS.slice(index + 1))
        expect(Math.hypot(other.x - x, other.z - z), name).toBeGreaterThan(
          Math.max(BED_SIZE + 0.1, GARDEN_CONFIG.leave - GARDEN_CONFIG.nearer),
        );
    }
  });

  it('are weeded, and the grass around them is not', () => {
    for (const { x, z } of BEDS) {
      for (const [dx, dz] of [
        [0, 0],
        [1, 1],
        [-1, 1],
      ] as const)
        expect(isDug(x + (dx * BED_SIZE) / 2, z + (dz * BED_SIZE) / 2)).toBe(true);
      expect(isDug(x + 0.7, z)).toBe(false);
    }
  });

  it('leave what lies in the yard to be found where it is', () => {
    const { keepsakes } = NEIGHBORHOOD_FINDS;
    // One of them lies between the two rows.
    const near = keepsakes.filter(({ x, z }) =>
      BEDS.some((bed) => Math.hypot(bed.x - x, bed.z - z) < 1),
    );
    expect(near.map(({ id }) => id)).toEqual(['clay-pig']);
    for (const { id, x, z } of keepsakes)
      for (const bed of BEDS) {
        const [dx, dz] = [Math.abs(bed.x - x), Math.abs(bed.z - z)];
        expect(Math.max(dx, dz), id).toBeGreaterThan(BED_SIZE / 2 + 0.2);
      }
  });

  it('grow each crop in one piece, the bigger the further it is, and on the bed', () => {
    const size = (geometry: ReturnType<typeof createBedGeometry>): Box3 => {
      expect(geometry.getAttribute('color').count).toBe(geometry.getAttribute('position').count);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox?.clone() ?? new Box3();
      geometry.dispose();
      return box;
    };
    const earth = size(createBedGeometry());
    expect([earth.max.x, earth.max.z].every((side) => Math.abs(side - BED_SIZE / 2) < 0.01)).toBe(
      true,
    );
    expect(earth.min.y).toBeLessThan(0);
    expect(earth.max.y).toBeCloseTo(BED_TOP + 0.014, 2);
    const ripe = { spinach: [0.2, 0.45], tomato: [0.5, 0.8], pumpkin: [0.18, 0.4] } as const;
    for (const crop of CROP_IDS) {
      let before = 0;
      for (const stage of CROP_STAGES) {
        const name = `${crop} ${stage}`;
        const { min, max } = size(createCropGeometry(crop, stage));
        const reach = Math.max(max.x, -min.x, max.z, -min.z);
        expect(reach, name).toBeLessThan(BED_SIZE / 2 + 0.07);
        expect(min.y, name).toBeGreaterThan(BED_TOP - 0.03);
        expect(min.y, name).toBeLessThan(BED_TOP + 0.01);
        expect(max.y, name).toBeGreaterThan(before);
        before = max.y;
        if (stage === 'sprout') expect(max.y, name).toBeLessThan(BED_TOP + 0.09);
      }
      const [least, most] = ripe[crop];
      expect(before, crop).toBeGreaterThan(least);
      expect(before, crop).toBeLessThan(most);
    }
  });

  it('are shown as they are: bare, dark with water, grown, or with seed held over them', () => {
    const view = new GardenView(BEDS.map(({ x, z }) => ({ x, y: 0, z, yaw: 0 })));
    const mesh = (name: string): Mesh => {
      const found = view.object.getObjectByName(name) as Mesh | undefined;
      if (found?.isMesh !== true) throw new Error(`No ${name}`);
      return found;
    };
    const crops = (): string[] => {
      const names: string[] = [];
      view.object.traverseVisible((object) => {
        if (object.name.startsWith('garden-crop-')) names.push(object.name);
      });
      return names.sort();
    };
    view.show(BARE_BEDS, null, null, 0);
    expect(crops()).toEqual([]);
    expect(mesh('garden-bed-5').visible).toBe(true);
    const dry = mesh('garden-bed-0').material;
    const look: GardenLook = [
      { crop: 'spinach', stage: 'sprout', wet: true },
      null,
      { crop: 'pumpkin', stage: 'ripe', wet: false },
      { crop: 'spinach', stage: 'sprout', wet: false },
    ];
    view.show(look, null, null, 0);
    expect(crops()).toEqual(['garden-crop-0', 'garden-crop-2', 'garden-crop-3']);
    expect(mesh('garden-bed-0').material).not.toBe(dry);
    expect(mesh('garden-bed-2').material).toBe(dry);
    // The same crop at the same stage is one shape for all beds.
    expect(mesh('garden-crop-0').geometry).toBe(mesh('garden-crop-3').geometry);
    expect(mesh('garden-crop-0').geometry).not.toBe(mesh('garden-crop-2').geometry);
    expect(mesh('garden-crop-2').position.x).toBeCloseTo(bedAt(2).x);
    // Seed that is held over a bed shows what it will be, and does not keep still.
    view.show(look, 1, 'tomato', 0.1);
    expect(crops()).toContain('garden-crop-1');
    expect(mesh('garden-crop-1').scale.x).not.toBe(1);
    view.show(look, null, null, 0.2);
    expect(crops()).not.toContain('garden-crop-1');
    expect(mesh('garden-crop-1').scale.x).toBe(1);
    view.show(BARE_BEDS, null, null, 0.3);
    expect(mesh('garden-bed-0').material).toBe(dry);
    view.dispose();
  });
});

describe('a garden at home, in the hamlet', () => {
  const open: (() => void)[] = [];
  afterEach(() => {
    for (const close of open.splice(0)) close();
  });
  /** From the crossroads through the gate of the yard. */
  const WAY_IN = [
    [0, -4.05],
    [-4.6, -4.05],
  ] as const;

  function inTheYard(seat: number | null) {
    const game = together(seat);
    open.push(() => {
      game.scene.dispose();
    });
    const info = (): Record<string, number | string | boolean> => game.scene.debugInfo();
    const read = (name: string): number => Number(info()[name]);
    const walk = (x: number, z: number): void => {
      const there = (): boolean => Math.hypot(x - read('x'), z - read('z')) < 0.25;
      for (let i = 0; i < 12 / DT && !there(); i += 1) {
        const [dx, dz] = [x - read('x'), z - read('z')];
        const [length, yaw] = [Math.max(Math.hypot(dx, dz), 1e-6), read('cameraYaw')];
        game.run(DT, {
          moveX: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / length,
          moveY: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / length,
        });
      }
      expect(there(), `${String(x)}, ${String(z)}`).toBe(true);
    };
    const toBed = (index: number): void => {
      for (const [x, z] of WAY_IN) walk(x, z);
      const { x, z } = bedAt(index);
      walk(x, z);
      game.run(0.2);
    };
    const press = (actions: Record<string, boolean>): void => {
      game.run(DT, actions);
      game.run(0.15);
    };
    return { ...game, info, walk, toBed, press };
  }

  it('lets the player sow, water and pick, shows it, and tells the friends', () => {
    const { progress, info, toBed, press, run, told, invite, scene } = inTheYard(0);
    progress.purse.earn('fish', 10_000);
    invite(1);
    toBed(2);
    expect(info()).toMatchObject({ prompt: 'seeds', pastime: 'garden', 'pastime.line': 'bare' });
    press({ interactPressed: true });
    expect(info()).toMatchObject({ prompt: 'nextSeed', 'pastime.line': 'spinach' });
    press({ interactPressed: true });
    expect(info()).toMatchObject({ 'pastime.line': 'tomato', 'garden.code': 0 });
    // Held over the bed to look at: not sown, and not what friends are told.
    expect(scene.scene.getObjectByName('garden-crop-2')?.visible).toBe(true);
    expect(told.at(-1)?.motion.garden).toBe(0);
    press({ throwPressed: true });
    const sown = gardenCode([null, null, { crop: 'tomato', stage: 'sprout', wet: false }]);
    expect(info()).toMatchObject({
      prompt: 'water',
      'prompt.target': 'tomato',
      'pastime.line': 'thirsty',
      'garden.code': sown,
      'garden.shown': sown,
    });
    expect([progress.purse.money, info().sandals]).toEqual([10_000 - cropOf('tomato').seed, 2]);
    press({ interactPressed: true });
    const wet = gardenCode([null, null, { crop: 'tomato', stage: 'sprout', wet: true }]);
    expect(info()).toMatchObject({ 'pastime.line': 'later', 'garden.code': wet });
    expect(info().prompt).not.toBe('water');
    expect(told.at(-1)?.motion.garden).toBe(wet);
    // Two mornings later, watered in between, it is ripe.
    progress.clock.restore({ day: 2, time: 30 });
    run(0.2);
    expect(info()).toMatchObject({ prompt: 'water', 'pastime.line': 'thirsty' });
    press({ interactPressed: true });
    expect(info()['pastime.line']).toBe('tomorrow');
    progress.clock.restore({ day: 3, time: 30 });
    run(0.2);
    expect(info()).toMatchObject({ prompt: 'harvest', 'pastime.line': 'ripe' });
    press({ interactPressed: true });
    expect(info()).toMatchObject({ prompt: 'seeds', 'garden.produce': 1, 'garden.code': 0 });
    expect(scene.scene.getObjectByName('garden-crop-2')?.visible).toBe(false);
    expect(progress.getSnapshot().produce).toBe(1);
  });

  it('shows a guest the beds as the host has them, and lets them tend nothing', () => {
    const { progress, info, toBed, press, run, invite, scene } = inTheYard(1);
    progress.garden.sow(0, 'spinach');
    const own = progress.garden.code;
    const theirs = gardenCode([
      null,
      null,
      { crop: 'pumpkin', stage: 'ripe', wet: false },
      { crop: 'spinach', stage: 'sprout', wet: true },
    ]);
    const host = invite(0);
    const report = (time: number): void => {
      host.track.push(reportWith({ time, x: -9, z: -5.2, grounded: 1, garden: theirs }));
    };
    report(1);
    run(0.3);
    report(1.3);
    run(0.3);
    expect(info()).toMatchObject({ 'garden.shown': theirs, 'garden.code': own });
    expect(scene.scene.getObjectByName('garden-crop-2')?.visible).toBe(true);
    expect(scene.scene.getObjectByName('garden-crop-0')?.visible).toBe(false);
    toBed(2);
    expect(info()).toMatchObject({ pastime: 'garden', 'pastime.line': 'guest' });
    expect(info().prompt).not.toBe('harvest');
    press({ interactPressed: true });
    expect([progress.garden.code, progress.garden.produce]).toEqual([own, 0]);
    expect(info()['garden.shown']).toBe(theirs);
  });
});
