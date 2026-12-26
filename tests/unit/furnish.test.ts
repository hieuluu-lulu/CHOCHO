// @vitest-environment jsdom
import { Box3, Mesh } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOME_LOOKS } from '../../shared/village';
import {
  choicesAt,
  FURNISH_CONFIG,
  FURNISHING_DIGIT,
  FURNISHING_IDS,
  FURNISHING_SPOTS,
  FURNISHINGS,
  furnishedCode,
  furnishedFrom,
  priceOf,
  spotOf,
  UNFURNISHED,
  type Furnished,
} from '../../src/data/furnishings';
import { createFurnishingGeometry } from '../../src/game/entities/Home/furnishingModels';
import { HomeView } from '../../src/game/entities/Home/HomeView';
import { Furnish } from '../../src/game/pastimes/Furnish';
import { isInside } from '../../src/game/pastimes/HomePlaces';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { Furnishings } from '../../src/game/systems/Furnishings';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { Purse } from '../../src/game/systems/Purse';
import { SaveStore } from '../../src/game/save/SaveStore';
import { NEIGHBORHOOD_HOME } from '../../src/game/world/neighborhood/home';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { en } from '../../src/ui/strings/en';
import { vi as viStrings } from '../../src/ui/strings/vi';
import { reportWith } from './fakeRoom';
import { createFakeStorage } from './fakeStorage';
import { createNeighborhoodNav, roam } from './neighborhoodMap';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { DT, together } from './roomPlay';
import { Child } from './trading';

vi.setConfig({ testTimeout: 120_000 });

const { furnishings: PLACES } = NEIGHBORHOOD_HOME;
const FLOOR = NEIGHBORHOOD_HOME.floor;

describe('what there is for the house', () => {
  it('is a few things for every spot, each with a price and a name of its own', () => {
    expect(new Set(FURNISHING_IDS).size).toBe(FURNISHINGS.length);
    for (const spot of FURNISHING_SPOTS) {
      const choices = choicesAt(spot);
      expect(choices.length, spot).toBeGreaterThanOrEqual(3);
      expect(choices.length, spot).toBeLessThan(FURNISHING_DIGIT);
      // The dearer the later.
      const prices = choices.map(priceOf);
      expect(prices, spot).toEqual([...prices].sort((a, b) => a - b));
      for (const id of choices) expect(spotOf(id), id).toBe(spot);
    }
    for (const { price } of FURNISHINGS) {
      expect(price).toBeGreaterThanOrEqual(20_000);
      expect(price % 5_000).toBe(0);
    }
  });

  it('has words for every thing and every spot, in both languages', () => {
    for (const strings of [viStrings, en]) {
      const { about, spots } = strings.play.pastimes;
      const lines: Readonly<Record<string, string>> = about.furnish.lines;
      for (const id of [...FURNISHING_IDS, 'bare', 'guest', 'bought', 'short']) {
        expect(lines[id], id).toBeTruthy();
        expect((lines[id] ?? '').length, id).toBeLessThanOrEqual(80);
      }
      const names: Readonly<Record<string, string>> = spots;
      for (const spot of FURNISHING_SPOTS) expect(names[spot], spot).toBeTruthy();
    }
  });

  it('tells a home as one number, and reads it back', () => {
    expect(HOME_LOOKS).toBe(FURNISHING_DIGIT ** FURNISHING_SPOTS.length);
    expect(furnishedCode(UNFURNISHED)).toBe(0);
    const full: Furnished = {
      wall: 'clock',
      sideboard: 'television',
      bed: 'peacock-blanket',
      floor: 'brocade-rug',
      ceiling: 'silk-lantern',
    };
    expect(furnishedCode(full)).toBeLessThan(HOME_LOOKS);
    expect(furnishedFrom(furnishedCode(full))).toEqual(full);
    const some: Furnished = { ...UNFURNISHED, bed: 'flower-mat', ceiling: 'star-lantern' };
    expect(furnishedFrom(furnishedCode(some))).toEqual(some);
    // Nonsense leaves the house bare, or the spot.
    for (const code of [-1, 0.5, Number.NaN, HOME_LOOKS * 7])
      expect(Object.values(furnishedFrom(code)).filter((id) => id !== null).length).toBeLessThan(5);
    expect(furnishedFrom(-1)).toEqual(UNFURNISHED);
  });
});

describe('what has been bought for the house', () => {
  it('is theirs for good, and stands at its spot until something else does', () => {
    let changes = 0;
    const furnishings = new Furnishings(() => (changes += 1));
    expect([furnishings.count, furnishings.code, furnishings.placed]).toEqual([0, 0, UNFURNISHED]);
    furnishings.add('calendar');
    furnishings.add('clock');
    expect(furnishings.placed.wall).toBe('clock');
    expect([furnishings.owns('calendar'), furnishings.owns('painting')]).toEqual([true, false]);
    // What is not theirs, or belongs elsewhere, is not put anywhere.
    expect(furnishings.put('wall', 'painting')).toBe(false);
    expect(furnishings.put('bed', 'calendar')).toBe(false);
    expect(furnishings.placed.wall).toBe('clock');
    expect(furnishings.put('wall', 'calendar')).toBe(true);
    expect(furnishings.put('wall', null)).toBe(true);
    expect(furnishings.placed).toEqual(UNFURNISHED);
    expect(furnishings.count).toBe(2);
    expect(changes).toBe(4);
    // Nothing has changed: nobody is told.
    furnishings.put('wall', null);
    expect(changes).toBe(4);
  });

  it('is saved, and read back as far as it makes sense', () => {
    const furnishings = new Furnishings();
    furnishings.add('television');
    furnishings.add('red-rug');
    furnishings.put('floor', null);
    const saved = furnishings.save();
    expect(saved).toEqual({
      ownedIds: ['television', 'red-rug'],
      placed: { sideboard: 'television' },
    });
    const back = new Furnishings();
    back.restore(saved);
    expect([back.count, back.code]).toEqual([2, furnishings.code]);
    // Things that there are no longer, that were never bought, or that stand in the wrong place.
    back.restore({
      ownedIds: ['clock', 'jukebox', 'fan'],
      placed: { wall: 'painting', bed: 'clock', sideboard: 'fan', floor: 'jukebox' },
    });
    expect(back.count).toBe(2);
    expect(back.placed).toEqual({ ...UNFURNISHED, sideboard: 'fan' });
  });

  it('is kept by the save of the game, with the money that is left', () => {
    const { storage } = createFakeStorage();
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    progress.purse.earn('fish', 100_000);
    expect(progress.purse.spend(priceOf('fan'))).toBe(true);
    progress.furnishings.add('fan');
    expect(progress.purse.spend(1_000_000)).toBe(false);
    expect(progress.purse.spend(-5)).toBe(false);
    const next = new ProgressSystem({ store: new SaveStore(storage) });
    expect(next.purse.money).toBe(100_000 - priceOf('fan'));
    expect(next.furnishings.placed.sideboard).toBe('fan');
    // Whoever has spent everything on the house has still begun to play.
    next.purse.spend(next.purse.money);
    expect(next.getSnapshot().started).toBe(true);
    next.reset();
    expect([next.furnishings.count, next.getSnapshot().started]).toEqual([0, false]);
  });
});

/** Somebody in the house with so much money, at a spot; among friends they may be a guest. */
function furnishing(money: number, visiting = false) {
  const purse = new Purse();
  if (money > 0) purse.earn('fish', money);
  const decor = new Furnishings();
  const hosts = { visiting };
  const events: PastimeEvent[] = [];
  const furnish = new Furnish(NEIGHBORHOOD_HOME, decor, purse, hosts, (event) =>
    events.push(event),
  );
  const child = new Child();
  const goTo = (spot: { readonly x: number; readonly z: number }): number => {
    child.position.set(spot.x, FLOOR, spot.z);
    return furnish.distanceFrom(child.position, false);
  };
  const wait = (seconds: number): void => {
    for (let step = 0; step < Math.round(seconds / DT); step += 1) furnish.update(DT, child);
  };
  return { purse, decor, hosts, events, furnish, child, goTo, wait };
}

describe('furnishing the house', () => {
  it('is begun at a spot of the room, on foot, and not from outside', () => {
    const { furnish, goTo, child } = furnishing(0);
    for (const spot of FURNISHING_SPOTS) {
      expect(goTo(PLACES[spot].stand), spot).toBe(0);
      expect([furnish.action, furnish.target, furnish.active]).toEqual(['furnish', spot, false]);
    }
    expect(furnish.distanceFrom(child.position, true)).toBe(Infinity);
    child.position.y = FLOOR - 2;
    expect(furnish.distanceFrom(child.position, false)).toBe(Infinity);
    const { room } = NEIGHBORHOOD_HOME;
    expect(goTo({ x: room.minX - 3, z: room.minZ - 3 })).toBe(Infinity);
    // With nothing near, the key does nothing.
    furnish.interact(child);
    expect(furnish.active).toBe(false);
  });

  it('holds up one thing after the other, and puts what is theirs there at once', () => {
    const { furnish, decor, goTo, child, events, wait } = furnishing(0);
    decor.add('painting');
    decor.put('wall', null);
    goTo(PLACES.wall.stand);
    const seen: string[] = [];
    for (let press = 0; press < 5; press += 1) {
      furnish.interact(child);
      seen.push(`${furnish.line}:${String(furnish.other)}:${String(decor.placed.wall)}`);
    }
    expect(seen).toEqual([
      'calendar:buy:null',
      'family-photo:buy:null',
      'painting:null:painting',
      'clock:buy:painting',
      'bare:null:null',
    ]);
    expect([furnish.active, furnish.action, furnish.target]).toEqual([true, 'rearrange', 'wall']);
    expect(events.filter((event) => event === 'take')).toHaveLength(5);
    // While they are at it, nothing else that is near gets the key.
    const { stand } = PLACES.wall;
    expect(goTo({ x: stand.x + 0.3, z: stand.z + 0.3 })).toBe(0);
    expect(furnish.target).toBe('wall');
    wait(0.1);
    expect(furnish.active).toBe(true);
    // Until they stand at another spot: then that one is meant.
    goTo(PLACES.sideboard.stand);
    wait(0.1);
    expect(furnish.active).toBe(false);
    expect(goTo(PLACES.sideboard.stand)).toBe(0);
    expect(furnish.target).toBe('sideboard');
    // They look at what they are about.
    goTo(PLACES.wall.stand);
    furnish.interact(child);
    const { x, z } = PLACES.wall;
    const [dx, dz] = [x - child.position.x, z - child.position.z];
    expect(-Math.sin(child.facing) * dx - Math.cos(child.facing) * dz).toBeGreaterThan(0.9);
    wait(0.5);
    expect(furnish.active).toBe(true);
  });

  it('sells what is held up for its price, once, and not for less', () => {
    const { furnish, decor, purse, goTo, child, events, wait } = furnishing(100_000);
    goTo(PLACES.sideboard.stand);
    furnish.interact(child);
    expect([furnish.line, furnish.count, furnish.total]).toEqual(['fan', 100_000, priceOf('fan')]);
    expect(furnish.forSale).toBe(true);
    furnish.interactOther();
    expect([purse.money, decor.placed.sideboard]).toEqual([100_000 - priceOf('fan'), 'fan']);
    expect([furnish.line, furnish.other, furnish.count, furnish.forSale]).toEqual([
      'bought',
      null,
      null,
      false,
    ]);
    // Bought is bought: the key buys nothing a second time.
    furnish.interactOther();
    expect(purse.money).toBe(100_000 - priceOf('fan'));
    wait(FURNISH_CONFIG.told + 0.1);
    expect(furnish.line).toBe('fan');
    // The next one is too dear for what is left.
    furnish.interact(child);
    expect([furnish.line, furnish.total]).toEqual(['radio', priceOf('radio')]);
    furnish.interactOther();
    expect([furnish.line, decor.owns('radio'), purse.money]).toEqual(['short', false, 30_000]);
    expect(events.slice(-2)).toEqual(['take', 'ask']);
    expect(events).toContain('coins');
    // What was only looked at is gone again when they walk away; what is theirs stays.
    goTo(PLACES.bed.stand);
    wait(0.1);
    expect([furnish.active, furnish.spot, decor.placed.sideboard]).toEqual([false, null, 'fan']);
  });

  it('is over for whoever leaves the house, or is told to stop', () => {
    const { furnish, goTo, child, wait } = furnishing(0);
    goTo(PLACES.floor.stand);
    furnish.interact(child);
    expect(furnish.active).toBe(true);
    furnish.leave();
    expect(furnish.active).toBe(false);
    furnish.interact(child);
    child.position.y = FLOOR - 3;
    wait(0.1);
    expect(furnish.active).toBe(false);
    furnish.reset();
    expect([furnish.attended, furnish.line]).toEqual([false, 'bare']);
  });

  it('is not for a guest: the house is as the host has it', () => {
    const { furnish, decor, purse, hosts, goTo, child, wait } = furnishing(500_000, true);
    const { room } = NEIGHBORHOOD_HOME;
    goTo({ x: room.maxX + 2, z: room.minZ });
    wait(0.1);
    expect(furnish.attended).toBe(false);
    // On the way in they are told whose taste it is; and there is nothing for them to set about.
    expect(goTo(PLACES.ceiling.stand)).toBe(Infinity);
    wait(0.1);
    expect([furnish.active, furnish.attended, furnish.line]).toEqual([false, true, 'guest']);
    furnish.interact(child);
    furnish.interactOther();
    expect([furnish.active, decor.count, purse.money]).toEqual([false, 0, 500_000]);
    wait(FURNISH_CONFIG.told + 0.1);
    expect(furnish.attended).toBe(false);
    // And whoever was at it when the host came in leaves it be.
    hosts.visiting = false;
    expect(goTo(PLACES.ceiling.stand)).toBe(0);
    furnish.interact(child);
    expect(furnish.active).toBe(true);
    hosts.visiting = true;
    wait(0.1);
    expect(furnish.active).toBe(false);
  });
});

describe('the things for the house', () => {
  const { radius, height, stepHeight } = PLAYER_CONFIG;

  it('have a place each where one can stand, in the room, apart from one another', () => {
    const { world } = createNeighborhoodNav();
    const land = roam(world, stepHeight, { minX: -18, maxX: 3, minZ: -20, maxZ: 6 });
    const stands = FURNISHING_SPOTS.map((spot) => PLACES[spot].stand);
    for (const [index, { x, z }] of stands.entries()) {
      const name = FURNISHING_SPOTS[index] ?? '';
      const y = world.groundHeight(x, z, radius, 0.5);
      expect(world.isCircleFree(x, z, radius, y + 0.1, y + height), name).toBe(true);
      expect(isInside(NEIGHBORHOOD_HOME, { x, y, z }), name).toBe(true);
      expect(land.reaches(x, z, y), name).toBe(true);
      for (const other of stands.slice(index + 1))
        expect(Math.hypot(other.x - x, other.z - z), name).toBeGreaterThan(0.85);
      // Nor right where one gets something out of the wardrobe, or gets up.
      const { wardrobe, bed, mat } = NEIGHBORHOOD_HOME;
      for (const other of [wardrobe, bed.out, mat.out])
        expect(Math.hypot(other.x - x, other.z - z), name).toBeGreaterThan(0.7);
    }
  });

  it('leave whoever wants a word with mother to her, by day and by night', () => {
    const mother = NEIGHBORHOOD_STORY.villagers.find(({ id }) => id === 'mother');
    if (!mother) throw new Error('She is not at home');
    const stands = FURNISHING_SPOTS.map((spot) => PLACES[spot].stand);
    // Before her, where she looks, and just inside the door, where her hammock is at night.
    const before = {
      x: mother.x - Math.sin(mother.facing) * 0.9,
      z: mother.z - Math.cos(mother.facing) * 0.9,
    };
    const { room } = NEIGHBORHOOD_HOME;
    const door = { x: room.maxX - 0.8, z: (room.minZ + room.maxZ) / 2 + 0.75 };
    // And two steps straight in from there.
    const inside = { x: room.maxX - 1.45, z: (room.minZ + room.maxZ) / 2 };
    for (const spot of [door, inside])
      expect(isInside(NEIGHBORHOOD_HOME, { ...spot, y: FLOOR })).toBe(true);
    for (const spot of [before, door, inside])
      for (const stand of stands)
        expect(Math.hypot(stand.x - spot.x, stand.z - spot.z)).toBeGreaterThan(
          FURNISH_CONFIG.reach + 0.2,
        );
  });

  it('are each made in one piece, and of a size for where they go', () => {
    const size = (id: (typeof FURNISHING_IDS)[number]): Box3 => {
      const geometry = createFurnishingGeometry(id);
      expect(geometry.getAttribute('color').count, id).toBe(
        geometry.getAttribute('position').count,
      );
      expect(geometry.getAttribute('position').count, id).toBeGreaterThan(100);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox?.clone() ?? new Box3();
      geometry.dispose();
      return box;
    };
    for (const id of choicesAt('wall')) {
      const { min, max } = size(id);
      // Against the wall, not in it; and no bigger than a child can carry home.
      expect(max.z, id).toBeLessThanOrEqual(0.001);
      expect(min.z, id).toBeGreaterThan(-0.2);
      expect(
        [max.x - min.x, max.y - min.y].every((side) => side > 0.3 && side < 0.8),
        id,
      ).toBe(true);
    }
    for (const id of choicesAt('sideboard')) {
      const { min, max } = size(id);
      expect(min.y, id).toBeGreaterThanOrEqual(-0.001);
      expect(
        [max.x, -min.x].every((side) => side < 0.45),
        id,
      ).toBe(true);
      expect(
        [max.z, -min.z].every((side) => side <= 0.21),
        id,
      ).toBe(true);
    }
    for (const id of choicesAt('bed')) {
      const { min, max } = size(id);
      expect([min.y > 0, max.y < 0.16, max.x - min.x < 1.9, max.z - min.z < 0.85], id).toEqual([
        true,
        true,
        true,
        true,
      ]);
    }
    for (const id of choicesAt('floor')) {
      const { min, max } = size(id);
      expect([min.y > 0, max.y < 0.03], id).toEqual([true, true]);
      expect(
        [max.x - min.x, max.z - min.z].every((side) => side > 1.2 && side < 2.3),
        id,
      ).toBe(true);
    }
    for (const id of choicesAt('ceiling')) {
      const { min, max } = size(id);
      // It hangs from the ridge, and nobody bumps their head on it.
      expect(max.y, id).toBeLessThanOrEqual(0.001);
      expect(PLACES.ceiling.y - FLOOR + min.y, id).toBeGreaterThan(1.65);
    }
  });

  it('are shown where they stand, and taken away again', () => {
    const view = new HomeView(NEIGHBORHOOD_HOME);
    const shown = (): string[] => {
      const names: string[] = [];
      view.object.traverseVisible((object) => {
        if (object instanceof Mesh && object.name.startsWith('home-')) names.push(object.name);
      });
      return names.sort();
    };
    view.stock(() => false);
    view.furnish(UNFURNISHED, null, 0);
    expect(shown()).toEqual([]);
    view.furnish({ ...UNFURNISHED, wall: 'clock', floor: 'red-rug' }, null, 0);
    expect(shown()).toEqual(['home-floor', 'home-wall']);
    const wall = view.object.getObjectByName('home-wall');
    expect(wall?.position.y).toBeCloseTo(PLACES.wall.y);
    // What is only tried out does not keep still.
    view.furnish({ ...UNFURNISHED, wall: 'painting' }, 'wall', 0.1);
    expect(shown()).toEqual(['home-wall']);
    expect(wall?.scale.x).not.toBe(1);
    view.furnish({ ...UNFURNISHED, wall: 'painting' }, null, 0.1);
    expect(wall?.scale.x).toBe(1);
    view.dispose();
  });
});

describe('a furnished home, in the hamlet', () => {
  const open: (() => void)[] = [];
  afterEach(() => {
    for (const close of open.splice(0)) close();
  });
  /** From the crossroads through the gate of the yard and in at the door. */
  const WAY_HOME = [
    [0, -4.05],
    [-4.6, -4.05],
    [-7.4, -5.65],
    [-9.6, -5.65],
  ] as const;
  const WAY_TO_BED = [
    [-10.9, -4.95],
    [-11.75, -4.5],
    [-13.3, -4.35],
  ] as const;

  function atHome(seat: number | null) {
    const game = together(seat);
    open.push(() => {
      game.scene.dispose();
    });
    const info = (): Record<string, number | string | boolean> => game.scene.debugInfo();
    const read = (name: string): number => Number(info()[name]);
    const walk = (x: number, z: number): void => {
      const there = (): boolean => Math.hypot(x - read('x'), z - read('z')) < 0.3;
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
    const comeIn = (): void => {
      for (const [x, z] of WAY_HOME) walk(x, z);
    };
    return { ...game, info, walk, comeIn };
  }

  it('lets the player buy a television, shows it, and tells the friends', () => {
    const { progress, info, walk, comeIn, run, told, room, invite, scene } = atHome(0);
    progress.purse.earn('fish', 400_000);
    invite(1);
    comeIn();
    const { stand } = PLACES.sideboard;
    walk(stand.x, stand.z);
    run(0.2);
    expect(info()).toMatchObject({ prompt: 'furnish', 'prompt.target': 'sideboard' });
    for (const line of ['fan', 'radio', 'television']) {
      run(DT, { interactPressed: true });
      run(0.1);
      expect(info()).toMatchObject({
        pastime: 'furnish',
        'pastime.line': line,
        prompt: 'rearrange',
      });
    }
    // Held up to look at: not theirs, and not what friends are told.
    const tried = furnishedCode({ ...UNFURNISHED, sideboard: 'television' });
    expect(info()).toMatchObject({ 'home.shown': tried, 'home.code': 0, 'home.visiting': false });
    expect(scene.scene.getObjectByName('home-sideboard')?.visible).toBe(true);
    expect(told.at(-1)?.motion.home).toBe(0);
    run(DT, { throwPressed: true });
    run(0.2);
    expect(info()).toMatchObject({ 'pastime.line': 'bought', 'home.code': tried });
    expect(progress.purse.money).toBe(400_000 - priceOf('television'));
    expect(info().sandals).toBe(2);
    expect(told.at(-1)?.motion.home).toBe(tried);
    // Away from it, it stands there; and alone again it still does.
    const { stand: middle } = PLACES.floor;
    walk(middle.x + 1.4, middle.z);
    run(FURNISH_CONFIG.told + 0.2);
    expect(info()).toMatchObject({ pastime: '', 'home.shown': tried });
    room.friends = [];
    run(0.2);
    expect(info()['home.shown']).toBe(tried);
  });

  it('shows a guest the home as the host has furnished it, and lets them change nothing', () => {
    const { progress, info, walk, comeIn, run, invite } = atHome(1);
    progress.purse.earn('fish', 400_000);
    progress.furnishings.add('calendar');
    const own = progress.furnishings.code;
    const theirs = furnishedCode({ ...UNFURNISHED, wall: 'clock', ceiling: 'star-lantern' });
    const host = invite(0);
    const later = invite(2, 'Tèo');
    const report = (time: number): void => {
      host.track.push(reportWith({ time, x: -9, z: -5.2, y: FLOOR, grounded: 1, home: theirs }));
      later.track.push(reportWith({ time, x: -9, z: -6, y: FLOOR, grounded: 1, home: 7 }));
    };
    report(1);
    run(0.3);
    report(1.3);
    run(0.3);
    expect(info()).toMatchObject({ 'home.shown': theirs, 'home.visiting': true, 'home.code': own });
    comeIn();
    // Told at the door whose taste it is; and nothing in the room is theirs to set about.
    expect(info()).toMatchObject({ pastime: 'furnish', 'pastime.line': 'guest' });
    for (const spot of [...FURNISHING_SPOTS.filter((id) => id !== 'bed'), 'bed'] as const) {
      const { stand } = PLACES[spot];
      // Everything is in the parlour but the bed, which is through the door in the wall.
      if (spot === 'bed') for (const [x, z] of WAY_TO_BED) walk(x, z);
      walk(stand.x, stand.z);
      run(0.1);
      expect(info().prompt, spot).not.toBe('furnish');
    }
    expect(info().pastime).toBe('');
    expect([progress.furnishings.code, progress.purse.money]).toEqual([own, 400_000]);
    expect(info()['home.shown']).toBe(theirs);
  });
});
