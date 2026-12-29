import { describe, expect, it } from 'vitest';
import { createFolkLook, FOLK_CONFIG, type FolkGroup } from '../../src/data/folk';
import { wrapAngle, yawTowards, type Visitor } from '../../src/game/entities/Fauna/AnimalBody';
import type { Folk } from '../../src/game/entities/Folk/Folk';
import { createFolkGeometry } from '../../src/game/entities/Folk/folkModel';
import { createFolkPose, poseFolk } from '../../src/game/entities/Folk/folkPoses';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { FolkSystem } from '../../src/game/systems/FolkSystem';
import { isRiceLand } from '../../src/game/world/neighborhood/buildBackdrop';
import { FIELD_FOLK, FIELD_LINES } from '../../src/game/world/neighborhood/fieldFolk';
import { ROADS } from '../../src/game/world/neighborhood/homeRoads';
import { NEIGHBORHOOD_DOGS } from '../../src/game/world/neighborhood/neighborhoodDogs';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { createNeighborhoodNav } from './neighborhoodMap';

const DT = 1 / 60;
const NOBODY: Visitor = { x: 60, z: 0, facing: 0, speed: 0, riding: false };
const { radius, height, greet, polite } = FOLK_CONFIG;

function street(people: FolkGroup['people']) {
  const world = new CollisionWorld([], { minX: -99, maxX: 99, minZ: -99, maxZ: 99 });
  const folk = new FolkSystem(world, [{ id: 'street', people }]);
  const run = (seconds: number, visitor: Visitor = NOBODY): void => {
    for (let i = 0; i < seconds / DT; i += 1) folk.update(DT, visitor);
  };
  const [first] = folk.groups[0]?.people ?? [];
  if (!first) throw new Error('nobody there');
  return { world, folk, run, first };
}

// A family in its own house is at another place at every time of the day: it counts once.
const everybody = NEIGHBORHOOD_FOLK.flatMap(({ people }) => people).filter(
  ({ when }) => when === undefined,
);

describe('the crowd', () => {
  it('has no two people who look the same', () => {
    const faces = everybody.map((person) => {
      const { face, colors, hair, build } = createFolkLook(person);
      return JSON.stringify([face, colors.skin, colors.hair, hair, build]);
    });
    expect(new Set(faces).size).toBe(everybody.length);
    expect(new Set(everybody.map(({ seed }) => seed)).size).toBe(everybody.length);
  });

  it('keeps each of them to a small number of triangles', () => {
    const sizes = everybody.map((person) => {
      const geometry = createFolkGeometry(createFolkLook(person));
      return (geometry.index?.count ?? geometry.getAttribute('position').count) / 3;
    });
    expect(Math.max(...sizes)).toBeLessThan(2400);
    expect(sizes.reduce((sum, size) => sum + size, 0) / sizes.length).toBeLessThan(1750);
  });

  it('goes on its way between the props, and stands clear of them', () => {
    const { world } = createNeighborhoodNav();
    const blocked: string[] = [];
    for (const { id, people, distant, level } of NEIGHBORHOOD_FOLK) {
      if (distant === true) continue;
      for (const { x, z, route = [], back, seed, task } of people) {
        // Whoever sits is on a stool, behind their mat or in a deckchair; whoever sleeps, in bed.
        if (task === 'sit' || task === 'lounge' || task === 'sleep') continue;
        const corners = route.length === 0 ? [[x, z] as const] : route;
        corners.forEach(([ax, az], index) => {
          const last = index === corners.length - 1;
          const [bx, bz] =
            last && back === true ? [ax, az] : (corners[(index + 1) % corners.length] ?? [ax, az]);
          const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2));
          for (let step = 0; step <= steps; step += 1) {
            const [px, pz] = [ax + ((bx - ax) * step) / steps, az + ((bz - az) * step) / steps];
            const y = level ?? world.groundHeight(px, pz, 0.1, world.terrainHeight(px, pz) + 0.9);
            if (!world.isCircleFree(px, pz, radius, y + 0.32, y + height))
              blocked.push(`${id} ${String(seed)}: ${px.toFixed(1)}, ${pz.toFixed(1)}`);
          }
        });
      }
    }
    expect(
      [...new Set(blocked.map((spot) => spot.split(':')[0]))],
      blocked.slice(0, 12).join('\n'),
    ).toEqual([]);
  });

  it('leaves the places where dogs live alone', () => {
    for (const { x, z, route = [] } of everybody)
      for (const [px, pz] of [[x, z] as const, ...route])
        for (const dog of NEIGHBORHOOD_DOGS)
          expect(Math.hypot(px - dog.x, pz - dog.z), dog.profile.id).toBeGreaterThan(1.5);
  });

  it('walks round its route, or there and back again', () => {
    const { run, first } = street([
      {
        task: 'stroll',
        x: 0,
        z: 0,
        yaw: 0,
        seed: 1,
        back: true,
        route: [
          [0, 0],
          [6, 0],
        ],
      },
    ]);
    let [least, most] = [0, 0];
    for (let second = 0; second < 60; second += 1) {
      run(1);
      least = Math.min(least, first.x);
      most = Math.max(most, first.x);
      expect(Math.abs(first.z)).toBeLessThan(0.3);
    }
    expect(least).toBeGreaterThan(-0.3);
    expect(most).toBeGreaterThan(5.6);
    expect(most).toBeLessThan(6.3);
  });

  it('waits for the player instead of walking into them, and in the end turns round', () => {
    const { run, first } = street([
      {
        task: 'stroll',
        x: 0,
        z: 0,
        yaw: -Math.PI / 2,
        seed: 1,
        back: true,
        route: [
          [0, 0],
          [30, 0],
        ],
      },
    ]);
    run(1);
    const inTheWay = { ...NOBODY, x: first.x + 2.4 };
    let nearest = Infinity;
    let farthest = 0;
    let wentBack = 0;
    for (let step = 0; step < 12 / DT; step += 1) {
      run(DT, inTheWay);
      nearest = Math.min(nearest, Math.hypot(first.x - inTheWay.x, first.z));
      farthest = Math.max(farthest, first.x);
      wentBack = Math.max(wentBack, farthest - first.x);
    }
    expect(nearest).toBeGreaterThan(polite.distance - 0.1);
    expect(wentBack).toBeGreaterThan(0.8);
  });

  it('looks up at whoever comes near, and waves back', () => {
    const { folk, run, first } = street([{ task: 'chat', x: 0, z: 0, yaw: 0, seed: 1 }]);
    run(0.5);
    expect(first.wave).toBe(0);
    // In front of them and to their left.
    const visitor = { ...NOBODY, x: -3, z: -3 };
    run(1, visitor);
    expect(first.headYaw).toBeGreaterThan(0.5);
    folk.hail(-3, -3);
    run(0.6, visitor);
    expect(first.wave).toBeGreaterThan(0.9);
    run(4, visitor);
    expect(first.wave).toBeLessThan(0.05);
    // From far away nobody sees it.
    folk.hail(greet.hail + 1, 0);
    run(0.5, visitor);
    expect(first.wave).toBeLessThan(0.05);
  });

  describe('greeted by the player', () => {
    /** How far somebody faces away from a spot, body, shoulders and head taken together. */
    const missesBy = (person: Folk, x: number, z: number): number =>
      Math.abs(
        wrapAngle(
          yawTowards(x - person.x, z - person.z) - person.yaw - person.twist - person.headYaw,
        ),
      );
    /** One behind them, one to the side, one in front. */
    const SPOTS = [
      [0.5, 4],
      [-4, 0.4],
      [0.2, -3],
    ] as const;

    it.each(['chat', 'sell', 'plant', 'reap', 'pick', 'bundle', 'cook', 'sing', 'sit'] as const)(
      'somebody who is there to %s turns round, waves, and goes back to it',
      (task) => {
        for (const [x, z] of SPOTS) {
          const { folk, run, first } = street([{ task, x: 0, z: 0, yaw: 0, seed: 1 }]);
          run(0.5);
          const visitor = { ...NOBODY, x, z };
          folk.hail(x, z);
          let waved = 0;
          for (let step = 0; step < 1.4 / DT; step += 1) {
            run(DT, visitor);
            waved = Math.max(waved, first.wave);
            // The hand is not up before they look.
            if (first.wave > 0.5) expect(missesBy(first, x, z)).toBeLessThan(0.75);
          }
          expect(waved).toBeGreaterThan(0.9);
          run(0.2, visitor);
          expect(missesBy(first, x, z)).toBeLessThan(0.15);
          run(6);
          expect(Math.cos(first.yaw)).toBeCloseTo(1, 3);
          expect(first.heed).toBeLessThan(0.01);
          expect(first.wave).toBeLessThan(0.01);
        }
      },
    );

    it('somebody on their way stops for it, and walks on', () => {
      const route = [
        [0, 0],
        [30, 0],
      ] as const;
      const { folk, run, first } = street([
        { task: 'stroll', x: 0, z: 0, yaw: -Math.PI / 2, seed: 1, back: true, route },
      ]);
      run(3);
      const behind = [first.x - 4, 0] as const;
      folk.hail(...behind);
      run(1, { ...NOBODY, x: behind[0] });
      const stopped = first.x;
      run(0.6, { ...NOBODY, x: behind[0] });
      expect(first.x).toBeCloseTo(stopped, 3);
      expect(first.wave).toBeGreaterThan(0.9);
      expect(missesBy(first, ...behind)).toBeLessThan(0.1);
      run(5);
      expect(first.x).toBeGreaterThan(stopped + 1);
    });

    it('nobody is disturbed at prayer', () => {
      for (const task of ['pray', 'kneel', 'chant'] as const) {
        const { folk, run, first } = street([{ task, x: 0, z: 0, yaw: 0, seed: 1 }]);
        folk.hail(1, 3);
        run(1.5, { ...NOBODY, x: 1, z: 3 });
        expect(first.wave, task).toBe(0);
        expect(first.yaw, task).toBe(0);
      }
    });

    it('whoever has had their work undone shakes their head instead of waving', () => {
      const { run, first } = street([
        { task: 'sweep', x: 0, z: 0, yaw: 0, seed: 1, child: true, robe: 'monk' },
      ]);
      first.deplore();
      run(1.4, { ...NOBODY, x: 0, z: 3 });
      expect(Math.abs(Math.cos(first.yaw) + 1)).toBeLessThan(0.1);
      expect(first.dismay).toBeGreaterThan(0.8);
      expect(first.wave).toBeLessThan(0.05);
      run(4, { ...NOBODY, x: 0, z: 3 });
      expect(first.dismay).toBeLessThan(0.05);
    });

    it('they wave with a free hand, and monks bow with a palm before the chest', () => {
      const armOf = (person: Partial<FolkGroup['people'][number]>) => {
        const { folk, run, first } = street([
          { task: 'chat', x: 0, z: 0, yaw: 0, seed: 1, ...person },
        ]);
        folk.hail(0, -3);
        run(1, { ...NOBODY, z: -3 });
        const pose = createFolkPose();
        poseFolk(first, pose);
        return pose;
      };
      expect(armOf({}).rightArmSpread).toBeGreaterThan(2);
      expect(armOf({ task: 'reap' }).leftArmSpread).toBeGreaterThan(2);
      expect(armOf({ task: 'reap' }).rightArmSpread).toBeLessThan(1);
      const monk = armOf({ robe: 'monk' });
      expect(monk.rightArmSpread).toBeLessThan(0);
      expect(monk.lean).toBeGreaterThan(0.2);
    });
  });

  it('is solid where somebody can get to it', () => {
    const { world } = street([{ task: 'chat', x: 0, z: 0, yaw: 0, seed: 1 }]);
    expect(world.isCircleFree(0.3, 0, 0.3, 0, 1)).toBe(false);
    expect(world.isCircleFree(1, 0, 0.3, 0, 1)).toBe(true);
  });

  it('has a pose for everything it does, at every moment', () => {
    for (const task of [
      'plant',
      'reap',
      'bundle',
      'carry',
      'stroll',
      'sell',
      'chat',
      'sit',
      'sweep',
      'row',
      'play',
      'cook',
      'serve',
      'sing',
    ] as const) {
      const { run, first } = street([{ task, x: 0, z: 0, yaw: 0, seed: 3 }]);
      const pose = createFolkPose();
      const seen = new Set<string>();
      for (let moment = 0; moment < 40; moment += 1) {
        run(0.25);
        poseFolk(first, pose);
        const text = JSON.stringify(pose);
        expect(text).not.toContain('null');
        seen.add(text);
      }
      // Nobody stands there like a post.
      expect(seen.size, task).toBeGreaterThan(20);
    }
  });
});

describe('when a bicycle rings', () => {
  const RIDE = 6;
  const SQUARE = { minX: -99, maxX: 99, minZ: -99, maxZ: 99 };
  /** Rides north along x = 0 from z = 14, and says how close anybody's middle came to it. */
  const rideThrough = (
    people: FolkGroup['people'],
    { rings = true, solids = [] as Solid[], speed = RIDE } = {},
  ) => {
    const world = new CollisionWorld(solids, SQUARE);
    const folk = new FolkSystem(world, [{ id: 'street', people }]);
    const crowd = folk.groups[0]?.people ?? [];
    let closest = Infinity;
    let fastest = 0;
    /** Where each of them was farthest from the middle of the road. */
    const outmost = crowd.map(({ x }) => x);
    let z = 14;
    const until = (end: number): void => {
      for (; z > end; z -= speed * DT) {
        const last = crowd.map((person) => [person.x, person.z] as const);
        folk.update(DT, { x: 0, z, facing: 0, speed, riding: true });
        crowd.forEach((person, index) => {
          const [x, atZ] = last[index] ?? [0, 0];
          closest = Math.min(closest, Math.hypot(person.x, person.z - z));
          if (Math.abs(person.x) > Math.abs(outmost[index] ?? 0)) outmost[index] = person.x;
          fastest = Math.max(fastest, Math.hypot(person.x - x, person.z - atZ) / DT);
        });
      }
    };
    until(10);
    if (rings) folk.ring();
    until(-12);
    return { folk, crowd, closest, fastest, outmost };
  };
  const standing = (x: number, seed = 1) =>
    ({ task: 'chat', x, z: 0, yaw: 1, seed }) as const satisfies FolkGroup['people'][number];
  const away: Visitor = { ...NOBODY, x: 60 };

  it('goes aside, each to the side they are on, and back when it has passed', () => {
    const { folk, crowd, closest, fastest, outmost } = rideThrough([
      standing(0.4),
      standing(-0.3, 2),
    ]);
    expect(closest).toBeGreaterThan(1);
    // On their feet, and not all at once: nobody jumps from one place to the other.
    expect(fastest).toBeLessThan(4);
    expect(outmost[0]).toBeGreaterThan(1);
    expect(outmost[1]).toBeLessThan(-1);
    for (let i = 0; i < 6 / DT; i += 1) folk.update(DT, away);
    for (const person of crowd) {
      expect(person.x).toBeCloseTo(person.placement.x, 2);
      expect(person.z).toBeCloseTo(person.placement.z, 2);
      expect(Math.cos(person.yaw - person.placement.yaw)).toBeCloseTo(1, 3);
      expect(person.astir).toBeLessThan(0.01);
    }
  });

  it('comes back to whoever gets off right there, but does not walk into them', () => {
    const seller = { ...standing(0.3), task: 'sell' } as const;
    const stopAt = (x: number, z: number) => {
      const folk = new FolkSystem(new CollisionWorld([], SQUARE), [{ id: 'a', people: [seller] }]);
      const [person] = folk.groups[0]?.people ?? [];
      if (!person) throw new Error('Nobody there');
      folk.ring();
      const riding = { x: 0, z: 1.4, facing: 0, speed: 1, riding: true };
      for (let i = 0; i < 5 / DT; i += 1) folk.update(DT, riding);
      const waiting = person.x;
      let least = Infinity;
      for (let i = 0; i < 5 / DT; i += 1) {
        folk.update(DT, { ...riding, x, z, speed: 0, riding: false });
        least = Math.min(least, Math.hypot(person.x - x, person.z - z));
      }
      return { waiting, x: person.x, least };
    };
    // For as long as there are wheels in front of it they stay beside their place.
    const free = stopAt(0, 1.4);
    expect(free.waiting).toBeGreaterThan(0.7);
    expect(free.x).toBeCloseTo(0.3, 2);
    const barred = stopAt(0.3, 0);
    expect(barred.x).toBeCloseTo(barred.waiting, 2);
    expect(barred.least).toBeGreaterThan(0.45);
  });

  it('stays where it is without the bell', () => {
    expect(rideThrough([standing(0.4)], { rings: false }).closest).toBeLessThan(0.5);
  });

  it('takes the other side where there is no room on this one', () => {
    const wall: Solid = {
      kind: 'box',
      x: 1.1,
      z: 0,
      halfX: 0.2,
      halfZ: 3,
      yaw: 0,
      minY: 0,
      maxY: 3,
    };
    const { outmost, closest } = rideThrough([standing(0.3)], { solids: [wall] });
    expect(closest).toBeGreaterThan(0.75);
    expect(outmost[0]).toBeLessThan(-0.7);
  });

  const busy = ['sell', 'sit', 'cook', 'weave', 'plant', 'reap', 'pick', 'bundle', 'rake'] as const;
  it.each(busy)('has whoever is there to %s get up if it would hit them, and only then', (task) => {
    const placement = { task, x: 0.3, z: 0, yaw: Math.PI, seed: 1 } as const;
    const { folk, crowd, closest } = rideThrough([placement]);
    expect(closest).toBeGreaterThan(0.75);
    for (let i = 0; i < 6 / DT; i += 1) folk.update(DT, away);
    // Back at work, and with their hands on it.
    const [person] = crowd;
    expect([person?.aside.active, (person?.astir ?? 1) < 0.01]).toEqual([false, true]);
    expect(Math.abs((person?.x ?? 9) - placement.x)).toBeLessThan(0.6);
    // The wheel goes by beside them: nobody leaves their work for that.
    const beside = rideThrough([{ ...placement, x: 1.6 }]);
    expect(Math.abs(beside.outmost[0] ?? 9)).toBeLessThan(2.2);
    expect(beside.crowd[0]?.aside.asked).toBe(false);
  });

  it('leaves whoever prays or sleeps where they are, and whoever is behind a counter', () => {
    for (const task of ['kneel', 'chant', 'pray', 'sleep'] as const) {
      const placement = { task, x: 0.4, z: 0, yaw: Math.PI, seed: 1 } as const;
      const { crowd, outmost } = rideThrough([placement]);
      expect([outmost[0], crowd[0]?.aside.active], task).toEqual([0.4, false]);
      expect(crowd[0]?.ease, task).toBe(task === 'sleep' ? null : 'rooted');
    }
    const counter = {
      ...({ kind: 'box', x: 0, z: 1, halfX: 1.5, halfZ: 0.3, yaw: 0, minY: 0, maxY: 0.9 } as const),
    };
    const seller = { task: 'sell', x: 0.3, z: 0, yaw: Math.PI, seed: 1 } as const;
    const { outmost } = rideThrough([seller], { solids: [counter], speed: 5 });
    expect(outmost[0]).toBe(0.3);
  });

  it('startles whoever hears it, for a moment, but nobody in their sleep', () => {
    const at = { x: 3, z: 8, yaw: 0, seed: 1 } as const;
    for (const [task, hears] of [
      ['chat', true],
      ['sell', true],
      ['pray', true],
      ['sleep', false],
    ] as const) {
      const world = new CollisionWorld([], { minX: -99, maxX: 99, minZ: -99, maxZ: 99 });
      const folk = new FolkSystem(world, [{ id: 'street', people: [{ ...at, task }] }]);
      const [person] = folk.groups[0]?.people ?? [];
      const rider: Visitor = { x: 0, z: 14, facing: 0, speed: 0, riding: true };
      folk.update(DT, rider);
      expect(person?.alarmed, task).toBe(false);
      folk.ring();
      folk.update(DT, rider);
      expect(person?.alarmed, task).toBe(hears);
      for (let i = 0; i < 4 / DT; i += 1) folk.update(DT, rider);
      expect(person?.alarmed, task).toBe(false);
    }
  });

  it('sends whoever has a wall on either side a little further along the road', () => {
    const wall = (x: number): Solid => ({
      ...({ kind: 'box', x, z: 1, halfX: 0.2, halfZ: 2, yaw: 0, minY: 0, maxY: 3 } as const),
    });
    const { closest } = rideThrough([standing(0.1)], { solids: [wall(-0.75), wall(0.75)] });
    expect(closest).toBeGreaterThan(0.6);
  });

  it('sends strollers on along their way afterwards', () => {
    const route = [
      [0, -8],
      [0, 8],
    ] as const;
    const stroller = { task: 'stroll', x: 0, z: -8, yaw: Math.PI, seed: 3, back: true, route };
    const { folk, crowd, closest } = rideThrough([stroller as FolkGroup['people'][number]]);
    expect(closest).toBeGreaterThan(1);
    const [person] = crowd;
    if (!person) throw new Error('nobody there');
    for (let i = 0; i < 8 / DT; i += 1) folk.update(DT, away);
    expect(Math.abs(person.x)).toBeLessThan(0.1);
    const before = person.z;
    for (let i = 0; i < 6 / DT; i += 1) folk.update(DT, away);
    expect(Math.abs(person.z - before)).toBeGreaterThan(0.5);
  });

  describe('in the village', () => {
    /** The village without the people in it. */
    const { world: empty } = createNeighborhoodNav();
    const floorAt = (x: number, z: number): number =>
      empty.groundHeight(x, z, 0.1, empty.terrainHeight(x, z) + 0.9);
    /** Rides from one spot straight to another, ringing or not: how many stood in the way. */
    const inTheWay = (
      rings: boolean,
      [fromX, fromZ]: readonly [number, number],
      [toX, toZ]: readonly [number, number],
    ) => {
      const folk = new FolkSystem(createNeighborhoodNav().world, NEIGHBORHOOD_FOLK);
      const length = Math.hypot(toX - fromX, toZ - fromZ);
      const facing = yawTowards(toX - fromX, toZ - fromZ);
      const met = new Set<number>();
      const stuck: string[] = [];
      for (let step = 0; (step * DT * RIDE) / length < 1; step += 1) {
        const share = (step * DT * RIDE) / length;
        const [x, z] = [fromX + (toX - fromX) * share, fromZ + (toZ - fromZ) * share];
        if (rings && step % 72 === 0) folk.ring();
        folk.update(DT, { x, z, facing, speed: RIDE, riding: true });
        for (const { people } of folk.groups)
          for (const person of people) {
            // Only whoever prays, sleeps or is in the water stays there: the rider has to steer.
            const stays = person.ease === null || person.ease === 'rooted';
            const near = !stays && Math.hypot(person.x - x, person.z - z) < 0.55;
            if (near) met.add(person.placement.seed);
            if (!person.aside.active) continue;
            // Wherever they go, they are not in a wall, and on the ground they were on.
            const [low, high] = [person.y + 0.33, person.y + height];
            if (!empty.isCircleFree(person.x, person.z, radius - 0.02, low, high))
              stuck.push(
                `${String(person.placement.seed)}: ${String(person.x)}, ${String(person.z)}`,
              );
          }
      }
      expect(stuck.slice(0, 5)).toEqual([]);
      return met.size;
    };

    it.each([
      ['the street on the cồn', [-198, 6], [-265, 6]],
      ['the aisle of the market', [65, 1], [65, -18]],
      ['the west side of the aisle', [63.9, 1], [63.9, -18]],
      ['the front of the new market', [47, 13.4], [83, 13.4]],
      ['the square at the ferry', [-189.4, -9], [-189.4, 9]],
    ] as const)('lets a bicycle through %s', (_where, from, to) => {
      const [silent, ringing] = [inTheWay(false, from, to), inTheWay(true, from, to)];
      // Without the bell somebody is in the way everywhere; with it, nobody.
      expect(silent).toBeGreaterThan(0);
      expect(ringing).toBe(0);
    });

    it('lets it through every road, lane and street there is, and all are back at their place', () => {
      const step = 1 / 30;
      const folk = new FolkSystem(createNeighborhoodNav().world, NEIGHBORHOOD_FOLK);
      const everybody = folk.groups.flatMap(({ people }) => people);
      const hit = new Set<string>();
      let since = 0;
      for (const road of ROADS)
        road.slice(1).forEach((to, index) => {
          const from = road[index] ?? to;
          const length = Math.hypot(to.x - from.x, to.z - from.z);
          const facing = yawTowards(to.x - from.x, to.z - from.z);
          for (let far = 0; far < length; far += RIDE * step) {
            const share = far / length;
            const [x, z] = [from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share];
            since += step;
            if (since > 1.2) {
              since = 0;
              folk.ring();
            }
            folk.update(step, { x, z, facing, speed: RIDE, riding: true });
            for (const person of everybody) {
              const { ease, placement, y } = person;
              if (Math.abs(person.x - x) > 0.55 || Math.abs(person.z - z) > 0.55) continue;
              if (ease === null || ease === 'rooted' || Math.abs(y - floorAt(x, z)) > 1) continue;
              if (Math.hypot(person.x - x, person.z - z) < 0.55)
                hit.add(`${placement.task} ${String(placement.seed)}`);
            }
          }
        });
      expect([...hit]).toEqual([]);
      // Gone from one moment to the next, and nobody is left standing beside their place for it.
      for (let i = 0; i < 8 / step; i += 1)
        folk.update(step, { x: 0, z: 900, facing: 0, speed: 0, riding: true });
      const out = everybody.filter(({ aside }) => aside.active);
      expect(out.map(({ placement: { seed } }) => seed)).toEqual([]);
    });
  });
});

describe('farmers', () => {
  it('are at work in every plot where work is going on', () => {
    expect(FIELD_FOLK).toHaveLength(FIELD_LINES.length);
    FIELD_LINES.forEach((line, index) => {
      const people = FIELD_FOLK[index]?.people ?? [];
      const row = people.filter(({ task }) => task === 'plant' || task === 'reap');
      expect(row.length).toBeGreaterThan(3);
      for (const { x, z, task } of row) {
        expect(isRiceLand(x, z), `${String(x)}, ${String(z)}`).toBe(true);
        expect(z).toBeGreaterThan(line.minZ);
        expect(z).toBeLessThan(line.maxZ);
        // Who plants stands where nothing is planted yet; who reaps, where it is cut already.
        expect(task === 'plant' ? x - line.front : line.front - x).toBeGreaterThan(0);
        expect(Math.abs(x - line.front)).toBeLessThan(1);
      }
      expect(people.some(({ task }) => task === 'carry')).toBe(true);
    });
  });
});
