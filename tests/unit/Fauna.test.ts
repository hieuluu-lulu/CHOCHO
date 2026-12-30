import { InstancedMesh, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { ANIMAL_CONFIG, type AnimalPlacement } from '../../src/data/animals';
import { DAY_LENGTH } from '../../src/data/day';
import { BIRDS_HOME, BIRDS_LINGER, COCK_CROW } from '../../src/data/evening';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import type { AnimalCall, Visitor } from '../../src/game/entities/Fauna/AnimalBody';
import { duckRoute } from '../../src/game/entities/Fauna/DuckLine';
import { FaunaView } from '../../src/game/entities/Fauna/FaunaView';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { CockCrow } from '../../src/game/systems/CockCrow';
import { FaunaSystem } from '../../src/game/systems/FaunaSystem';
import { NEIGHBORHOOD_ANIMALS } from '../../src/game/world/neighborhood/neighborhoodAnimals';
import { NEIGHBORHOOD_BOUNDS } from '../../src/game/world/neighborhood/layout';
import { COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { createNeighborhoodNav } from './neighborhoodMap';

const DT = 1 / 60;
const FIELD = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
const NOBODY: Visitor = { x: 60, z: 0, facing: 0, speed: 0, riding: false };

function field(placements: readonly AnimalPlacement[], solids: readonly Solid[] = []) {
  const world = new CollisionWorld(solids, { minX: -99, maxX: 99, minZ: -99, maxZ: 99 });
  const calls: AnimalCall[] = [];
  const fauna = new FaunaSystem(world, placements, (call) => calls.push(call));
  const run = (seconds: number, visitor: Visitor | ((time: number) => Visitor) = NOBODY): void => {
    for (let i = 0; i < seconds / DT; i += 1)
      fauna.update(DT, typeof visitor === 'function' ? visitor(i * DT) : visitor);
  };
  return { world, fauna, calls, run };
}

/** How near an animal of a kind came to somebody who moves straight along X through the origin. */
function closest(
  { fauna, run }: ReturnType<typeof field>,
  kind: 'chicken' | 'duck',
  speed: number,
  riding: boolean,
): number {
  let least = Infinity;
  run(16 / speed, (time) => {
    const visitor = { x: -8 + time * speed, z: 0, facing: -Math.PI / 2, speed, riding };
    for (const body of fauna.of(kind)) least = Math.min(least, body.distanceTo(visitor.x, 0));
    return visitor;
  });
  return least;
}

describe('buffaloes', () => {
  const HERD: AnimalPlacement = {
    kind: 'buffalo',
    range: { minX: -14, maxX: 14, minZ: -11, maxZ: 11 },
    members: [
      { x: -8, z: 0, scale: 1 },
      { x: 8, z: 4, scale: 1 },
      { x: 0, z: -8, scale: 0.6 },
    ],
  };

  it('graze, move on and never walk into each other or out of their pasture', () => {
    const { fauna, run } = field([HERD]);
    const herd = fauna.of('buffalo');
    const from = herd.map(({ x, z }) => ({ x, z }));
    const farthest = herd.map(() => 0);
    for (let second = 0; second < 180; second += 1) {
      run(1);
      herd.forEach((body, index) => {
        const start = from[index] ?? body;
        farthest[index] = Math.max(farthest[index] ?? 0, body.distanceTo(start.x, start.z));
        expect(Math.abs(body.x)).toBeLessThanOrEqual(14);
        expect(Math.abs(body.z)).toBeLessThanOrEqual(11);
        for (const other of herd)
          if (other !== body) expect(body.distanceTo(other.x, other.z)).toBeGreaterThan(1.8);
      });
    }
    for (const distance of farthest) expect(distance).toBeGreaterThan(3);
  });

  it('are solid wherever they have got to, and stand still with somebody close by', () => {
    const { fauna, run, world } = field([HERD]);
    run(60);
    const [body] = fauna.of('buffalo');
    if (!body) throw new Error('No buffalo');
    const { radius, height } = PLAYER_CONFIG;
    expect(world.isCircleFree(body.x, body.z, radius, 0, height)).toBe(false);
    expect(world.isCircleFree(body.x + 2.6, body.z + 2.6, radius, 0, height)).toBe(true);
    const [x, z] = [body.x, body.z];
    run(40, { x: x + 2, z, facing: 0, speed: 0, riding: false });
    expect(body.distanceTo(x, z)).toBeLessThan(1e-6);
    // It looked up at whoever came.
    expect(Math.abs(body.look)).toBeLessThan(0.9);
    run(40);
    expect(body.distanceTo(x, z)).toBeGreaterThan(0.5);
  });
});

describe('hens', () => {
  const YARD: AnimalPlacement = { kind: 'chicken', range: FIELD, count: 40, rooster: true };

  it('peck and strut about their yard, and stay in it', () => {
    const { fauna, run, calls } = field([{ ...YARD, range: { ...FIELD, maxX: -8 }, count: 12 }]);
    const hens = fauna.of('chicken');
    const from = hens.map(({ x, z }) => ({ x, z }));
    let bowed = false;
    for (let second = 0; second < 60; second += 1) {
      run(1);
      for (const { x, z, bow } of hens) {
        expect(x).toBeLessThanOrEqual(-8);
        expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(20);
        bowed ||= bow > 0.6;
      }
    }
    expect(bowed).toBe(true);
    const moved = hens.filter(({ x, z }, index) => {
      const start = from[index] ?? { x, z };
      return Math.hypot(x - start.x, z - start.z) > 1;
    });
    expect(moved.length).toBeGreaterThan(8);
    expect(calls).toContain('cluck');
    expect(calls).not.toContain('cackle');
  });

  it.each([
    ['walks', 3, false],
    ['runs', 6, false],
    ['rides a bicycle', 9, true],
  ])('get out from under whoever %s through them', (_how, speed, riding) => {
    const yard = field([YARD]);
    expect(closest(yard, 'chicken', speed, riding)).toBeGreaterThanOrEqual(0.4);
    expect(yard.calls).toContain('cackle');
  });
});

describe('a cock', () => {
  const FLOCK = (x: number): AnimalPlacement => ({
    kind: 'chicken',
    range: { minX: x - 3, maxX: x + 3, minZ: -3, maxZ: 3 },
    count: 3,
    rooster: true,
  });

  it('stands still for a crow, with his head back and his wings beating', () => {
    const { fauna, calls, run } = field([FLOCK(0)]);
    const [cock] = fauna.of('chicken');
    if (!cock) throw new Error('No cock');
    let crows = 0;
    for (let second = 0; second < 300 && crows < 2; second += 1) {
      for (let step = 0; step < 60; step += 1) {
        const before = calls.filter((call) => call === 'crow').length;
        run(DT);
        if (calls.filter((call) => call === 'crow').length === before) continue;
        crows += 1;
        const { x, z } = cock;
        run(0.5);
        expect(cock.wings).toBeGreaterThan(0.5);
        run(0.8);
        expect([cock.x, cock.z]).toEqual([x, z]);
        expect(cock.bow).toBeLessThan(-0.4);
        run(1.4);
        expect([cock.bow > -0.2, cock.wings < 0.2]).toEqual([true, true]);
      }
    }
    expect(crows).toBe(2);
  });

  it('begins while it is dark, is answered by the others, and the morning is full of it', () => {
    const { fauna } = field([]);
    expect(fauna.of('chicken')).toHaveLength(0);
    const world = new CollisionWorld([], { minX: -999, maxX: 999, minZ: -99, maxZ: 99 });
    const heard: { at: number; x: number; hidden: boolean }[] = [];
    let time = 940;
    const flocks = new FaunaSystem(
      world,
      [0, 40, 80, 120, 160, 200, 400].map(FLOCK),
      (call, { x, away }) => {
        if (call === 'crow') heard.push({ at: time, x, hidden: away });
      },
    );
    // They have been in their coops since the evening.
    const listener = { ...NOBODY, x: 42, z: 10 };
    flocks.update(DT, listener, { time: 800, wakeful: false });
    flocks.update(DT, listener, { time: 940, wakeful: false });
    heard.length = 0;
    for (; time < 1140; time += DT)
      flocks.update(DT, listener, { time: time % DAY_LENGTH, wakeful: false });
    const [first] = heard;
    expect(first?.at).toBeGreaterThan(COCK_CROW.from);
    // The nearest of them, from his coop, long before the sun.
    expect(first?.at).toBeLessThan(1005);
    expect(first).toMatchObject({ hidden: true });
    expect(Math.abs((first?.x ?? 0) - 40)).toBeLessThan(4);
    const between = (from: number, to: number) =>
      heard.filter(({ at }) => at >= from && at < to).length;
    expect(between(1050, 1080)).toBeGreaterThan(between(996, 1026) + 2);
    expect(between(1050, 1080)).toBeGreaterThan(between(1110, 1140) + 2);
    // Several of them, and never one right after himself.
    const voices = heard.filter(({ at }) => at < 1080).map(({ x }) => Math.round(x / 40));
    expect(new Set(voices).size).toBeGreaterThanOrEqual(4);
    expect(voices.slice(1).every((voice, index) => voice !== voices[index])).toBe(true);
  });

  it('is not heard all at once by whoever has slept through the morning', () => {
    const crowed: number[] = [];
    const morning = new CockCrow([{ x: 0, z: 0 }]);
    const crow = (cock: number): void => {
      crowed.push(cock);
    };
    const step = (time: number): void => {
      morning.step(time, { x: 0, z: 0 }, crow);
    };
    step(900);
    step(2);
    expect(crowed).toEqual([]);
    step(990);
    for (let time = 990; time < 1000; time += DT) step(time);
    // Alone he answers nobody, and crows all the same.
    expect(crowed).toEqual([0]);
  });
});

describe('ducks', () => {
  const LINE: AnimalPlacement = {
    kind: 'duck',
    route: [
      [6, 0],
      [0, 5],
      [-6, 0],
      [0, -5],
    ],
    count: 7,
  };

  it('go round their route one behind the other', () => {
    const { fauna, run } = field([LINE]);
    const ducks = fauna.of('duck');
    const quarters = new Set<string>();
    for (let second = 0; second < 90; second += 1) {
      run(1);
      const [first] = ducks;
      if (first) quarters.add(`${String(first.x > 0)}${String(first.z > 0)}`);
      ducks.slice(1).forEach((body, index) => {
        const before = ducks[index] ?? body;
        const apart = body.distanceTo(before.x, before.z);
        expect(apart).toBeGreaterThan(0.4);
        expect(apart).toBeLessThan(0.8);
      });
    }
    expect(quarters.size).toBe(4);
  });

  it.each([
    ['walks', 3, false],
    ['rides a bicycle', 9, true],
  ])('make way for whoever %s across their line', (_how, speed, riding) => {
    expect(closest(field([LINE]), 'duck', speed, riding)).toBeGreaterThanOrEqual(0.4);
  });
});

describe('egrets', () => {
  const EGRET: AnimalPlacement = {
    kind: 'egret',
    spots: [
      [0, 0],
      [30, 0],
      [-30, 10],
    ],
  };

  it('fly up when somebody comes too close, and land well away from them', () => {
    const { fauna, run, calls } = field([EGRET]);
    const [body] = fauna.of('egret');
    if (!body) throw new Error('No egret');
    run(1, { ...NOBODY, x: 12 });
    expect([body.x, body.y, body.z]).toEqual([0, 0, 0]);
    const visitor = { ...NOBODY, x: 6, speed: 3 };
    run(1.5, visitor);
    expect(calls).toEqual(['flap']);
    expect(body.y).toBeGreaterThan(2);
    expect(body.wings).toBeGreaterThan(0.8);
    run(10, visitor);
    expect([body.x, body.y, body.z]).toEqual([-30, 0, 10]);
    expect(body.wings).toBeLessThan(0.1);
  });

  it('may ride on the back of a buffalo until they are disturbed', () => {
    const { fauna, run } = field([
      {
        kind: 'buffalo',
        range: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
        members: [{ x: 0, z: 0, scale: 1 }],
      },
      { ...EGRET, riding: 0 },
    ]);
    run(70);
    const [mount] = fauna.of('buffalo');
    const [body] = fauna.of('egret');
    if (!body || !mount) throw new Error('Nobody there');
    expect(body.distanceTo(mount.x, mount.z)).toBeLessThan(0.05);
    expect(body.y).toBeGreaterThan(1.2);
    run(9, { ...NOBODY, x: mount.x + 4, z: mount.z });
    expect(body.y).toBeLessThan(0.1);
  });
});

describe('egrets that keep together', () => {
  const FLOCK: AnimalPlacement = {
    kind: 'egret',
    count: 5,
    spots: [
      [0, 0],
      [40, 0],
    ],
  };

  it('wade about their place on slow steps, and never far from it', () => {
    const { fauna, run } = field([{ ...FLOCK, spots: [[0, 0]] }]);
    const before = fauna.of('egret').map(({ x, z }) => [x, z]);
    let steps = 0;
    for (let second = 0; second < 30; second += 1) {
      run(1);
      for (const body of fauna.of('egret')) {
        expect(body.y).toBe(0);
        expect(body.distanceTo(0, 0)).toBeLessThan(9);
        if (body.pace > 0.3) steps += 1;
      }
    }
    expect(steps).toBeGreaterThan(20);
    const moved = fauna.of('egret').filter((body, index) => {
      const [x = 0, z = 0] = before[index] ?? [];
      return body.distanceTo(x, z) > 0.4;
    });
    expect(moved.length).toBeGreaterThanOrEqual(4);
  });

  it('move on by themselves within half a minute, all of them, in wide bows', () => {
    const { fauna, run, calls } = field([FLOCK]);
    let widest = 0;
    let gliding = 0;
    for (let tick = 0; tick < 36 * 4; tick += 1) {
      run(0.25);
      for (const body of fauna.of('egret')) {
        if (body.y > 1) widest = Math.max(widest, Math.abs(body.z));
        if (body.y > 1 && body.glide > 0.8) gliding += 1;
      }
    }
    expect(calls.length).toBeGreaterThanOrEqual(5);
    expect(widest).toBeGreaterThan(4);
    expect(gliding).toBeGreaterThan(5);
  });

  it('all fly up when somebody comes near one of them', () => {
    const { fauna, run } = field([FLOCK]);
    run(3, { ...NOBODY, x: 6, speed: 3 });
    for (const body of fauna.of('egret')) expect(body.y).toBeGreaterThan(1);
    run(14, { ...NOBODY, x: 6, speed: 3 });
    for (const body of fauna.of('egret')) expect(body.distanceTo(40, 0)).toBeLessThan(9);
  });
});

describe('a skein of egrets', () => {
  it('crosses the sky in a V, however far off the player is', () => {
    const { fauna, run } = field([
      {
        kind: 'skein',
        count: 7,
        height: 16,
        route: [
          [-300, -200],
          [300, -200],
          [300, 200],
          [-300, 200],
        ],
      },
    ]);
    const [leader, ...others] = fauna.of('egret');
    if (!leader) throw new Error('No egret');
    const { x, z } = leader;
    run(5, { ...NOBODY, x: 900 });
    expect(leader.distanceTo(x, z)).toBeGreaterThan(25);
    others.forEach((body, index) => {
      const rank = Math.ceil((index + 1) / 2);
      expect(body.y).toBeGreaterThan(15);
      const away = body.distanceTo(leader.x, leader.z);
      expect(away).toBeGreaterThan(rank * 1.5);
      expect(away).toBeLessThan(rank * 2.4);
    });
  });
});

describe('the animals of the hamlet', () => {
  const { solids } = createNeighborhoodNav();
  const world = new CollisionWorld(solids, NEIGHBORHOOD_BOUNDS, COUNTRY_LANDSCAPE);

  it('have ways that lead through nothing solid', () => {
    const blocked = NEIGHBORHOOD_ANIMALS.flatMap((placement) => {
      if (placement.kind !== 'duck') return [];
      return duckRoute(placement.route).flatMap(({ x, z }) => {
        const y = placement.water ?? Math.max(world.terrainHeight(x, z), 0);
        const free = world.isCircleFree(x, z, 0.18, y + 0.05, y + 0.4);
        // Over the pond nobody but a duck gets: its barrier is not in their way.
        return free || placement.afloat === true ? [] : [`${x.toFixed(1)},${z.toFixed(1)}`];
      });
    });
    expect(blocked).toEqual([]);
  });

  it('all find room, keep to their places for a minute, and cost little to draw', () => {
    const fauna = new FaunaSystem(world, NEIGHBORHOOD_ANIMALS, () => undefined);
    expect(fauna.of('buffalo')).toHaveLength(4);
    expect(fauna.of('chicken').length).toBeGreaterThan(30);
    expect(fauna.of('duck').length).toBeGreaterThan(20);
    expect(fauna.of('egret').length).toBeGreaterThan(12);
    for (const [x, z] of [
      [-7, -28],
      [92, -80],
      [210, -30],
    ] as const) {
      for (let i = 0; i < 20 / DT; i += 1) fauna.update(DT, { ...NOBODY, x, z });
    }
    for (const kind of ['buffalo', 'chicken'] as const) {
      for (const { x, z } of fauna.of(kind)) {
        const y = world.terrainHeight(x, z);
        if (kind === 'chicken')
          expect(
            world.isCircleFree(x, z, ANIMAL_CONFIG.chicken.radius - 0.03, y + 0.05, y + 0.4),
          ).toBe(true);
        expect(world.isMire({ x, y, z })).toBe(false);
      }
    }
    const view = new FaunaView(fauna);
    const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 200);
    camera.position.set(92, 3, -66);
    camera.lookAt(92, 0, -80);
    view.update(1, 1, camera);
    const meshes = view.object.children.filter(
      (child): child is InstancedMesh => child instanceof InstancedMesh,
    );
    const drawn = meshes.filter(({ visible }) => visible);
    // At most eight parts to a kind, or to a coat of the cats; a wing is drawn folded or spread.
    expect(meshes.length).toBeLessThanOrEqual(62);
    expect(drawn.length).toBeLessThanOrEqual(42);
    expect(drawn.length).toBeGreaterThan(3);
    const triangles = drawn.reduce(
      (sum, { count, geometry }) => sum + (count * geometry.getAttribute('position').count) / 3,
      0,
    );
    // By chance there are a few more or fewer of them in the picture, whenever any flock is moved.
    expect(triangles).toBeLessThan(80_000);
    view.dispose();
  });
});

describe('cattle', () => {
  it('graze like buffaloes, have a voice of their own, and nobody rides them', () => {
    const { fauna, calls, run } = field([
      {
        kind: 'cow',
        range: { minX: -14, maxX: 14, minZ: -11, maxZ: 11 },
        members: [
          { x: -8, z: 0, scale: 1 },
          { x: 8, z: 4, scale: 0.6 },
        ],
      },
    ]);
    const before = fauna.of('cow').map(({ x, z }) => ({ x, z }));
    run(90);
    expect(
      fauna.of('cow').some((cow, i) => cow.distanceTo(before[i]?.x ?? 0, before[i]?.z ?? 0) > 2),
    ).toBe(true);
    const [cow, calf] = fauna.of('cow');
    expect(cow && calf && cow.distanceTo(calf.x, calf.z)).toBeGreaterThan(2);
    expect(new Set(calls)).toEqual(new Set(['low']));
    expect(fauna.buffaloes).toEqual([]);
  });
});

describe('cats', () => {
  const CAT: AnimalPlacement = {
    kind: 'cat',
    home: [0, 0],
    range: { minX: -8, maxX: 8, minZ: -8, maxZ: 8 },
    coat: 1,
  };

  it('sleep, wander about their yard, sit and wash', () => {
    const { fauna, run } = field([CAT]);
    const [cat] = fauna.of('cat');
    if (!cat) throw new Error('No cat');
    expect([cat.lie, cat.bow]).toEqual([1, 1]);
    const seen = { lying: 0, sitting: 0, walking: 0, away: 0 };
    run(400, () => {
      if (cat.lie > 0.9) seen.lying += 1;
      if (cat.sit > 0.9) seen.sitting += 1;
      if (cat.pace > 0.6) seen.walking += 1;
      seen.away = Math.max(seen.away, Math.abs(cat.x), Math.abs(cat.z));
      return NOBODY;
    });
    for (const what of ['lying', 'sitting', 'walking'] as const)
      expect(seen[what], what).toBeGreaterThan(60);
    expect(seen.away).toBeGreaterThan(1);
    expect(seen.away).toBeLessThanOrEqual(8);
  });

  it('come up to whoever stands still, sit down before them, and say so', () => {
    const { fauna, calls, run } = field([CAT]);
    const [cat] = fauna.of('cat');
    if (!cat) throw new Error('No cat');
    const friend: Visitor = { x: 3, z: 2, facing: 0, speed: 0, riding: false };
    run(8, friend);
    expect(cat.distanceTo(friend.x, friend.z)).toBeLessThan(1.1);
    expect(cat.sit).toBeGreaterThan(0.9);
    expect(calls).toContain('meow');
    // And have enough of it after a while.
    let farthest = 0;
    run(30, () => {
      farthest = Math.max(farthest, cat.distanceTo(friend.x, friend.z));
      return friend;
    });
    expect(farthest).toBeGreaterThan(1.1);
  });

  it('make off from under the feet of whoever comes running, or riding', () => {
    for (const [speed, riding] of [
      [5.6, false],
      [7, true],
      [2, false],
    ] as const) {
      const { fauna, run } = field([CAT]);
      const [cat] = fauna.of('cat');
      if (!cat) throw new Error('No cat');
      let least = Infinity;
      run(16 / speed, (time) => {
        const visitor = { x: -8 + time * speed, z: 0, facing: -Math.PI / 2, speed, riding };
        least = Math.min(least, cat.distanceTo(visitor.x, 0));
        return visitor;
      });
      expect(least).toBeGreaterThan(0.3);
    }
  });

  it('live on dry ground or a floor in the village, with room to wander, and every coat is there', () => {
    const { world } = createNeighborhoodNav();
    const fauna = new FaunaSystem(world, NEIGHBORHOOD_ANIMALS, () => undefined);
    const all = fauna.of('cat');
    const before = all.map(({ x, z }) => ({ x, z }));
    const roamed = all.map(() => 0);
    for (let i = 0; i < 150 / DT; i += 1) {
      // Each in turn has somebody far off to be moved for.
      const near = all[Math.floor((i * DT) / 2) % all.length];
      fauna.update(DT, { ...NOBODY, x: (near?.x ?? 0) + 60, z: near?.z ?? 0 });
      all.forEach((cat, index) => {
        const { x = 0, z = 0 } = before[index] ?? {};
        roamed[index] = Math.max(roamed[index] ?? 0, cat.distanceTo(x, z));
        expect(world.isMire(cat)).toBe(false);
      });
    }
    for (const meters of roamed) expect(meters).toBeGreaterThan(1);
    expect(new Set(all.map(({ coat }) => coat))).toEqual(new Set([0, 1, 2, 3]));
  }, 30000);
});

describe('birds in the evening', () => {
  const BIRDS: readonly AnimalPlacement[] = [
    { kind: 'chicken', range: { minX: -6, maxX: 6, minZ: -6, maxZ: 6 }, count: 3, rooster: true },
    {
      kind: 'duck',
      count: 3,
      route: [
        [8, 8],
        [14, 8],
        [14, 14],
        [8, 14],
      ],
    },
    {
      kind: 'egret',
      count: 3,
      spots: [
        [-10, 0],
        [-10, 12],
      ],
    },
    {
      kind: 'roost',
      count: 4,
      perches: [0, 1, 2, 3, 4, 5].map((index) => [30 + index * 2, 6, -30] as const),
      shore: [
        [30, -20],
        [38, -20],
      ],
    },
    {
      kind: 'skein',
      count: 5,
      height: 15,
      route: [
        [-20, -20],
        [20, -20],
        [20, 20],
        [-20, 20],
      ],
    },
  ];
  const SOMEBODY: Visitor = { x: 0, z: 30, facing: 0, speed: 0, riding: false };
  const NIGHT = { time: BIRDS_HOME[0] + BIRDS_LINGER + 1, wakeful: false };

  it('sit in their trees at night, or are nowhere to be seen, and none is on the wing', () => {
    const { fauna, calls } = field(BIRDS);
    for (let i = 0; i < 40 / DT; i += 1) fauna.update(DT, SOMEBODY, NIGHT);
    calls.length = 0;
    for (let i = 0; i < 40 / DT; i += 1) {
      fauna.update(DT, { ...SOMEBODY, x: 34, z: -30, speed: 6 }, NIGHT);
      for (const body of fauna.of('egret')) expect(body.away || body.wings < 0.3).toBe(true);
    }
    expect(fauna.of('egret').filter(({ away }) => !away)).toHaveLength(4);
    for (const kind of ['chicken', 'duck'] as const)
      expect(fauna.of(kind).every(({ away }) => away)).toBe(true);
    expect(calls).toEqual([]);
  });

  it('fly home before the eyes of whoever watches, and nothing vanishes there', () => {
    const { fauna } = field(BIRDS);
    const flock = fauna.of('egret').slice(0, 3);
    let [flew, most] = [false, 0];
    for (let i = 0; i < 30 / DT; i += 1) {
      fauna.update(DT, SOMEBODY, NIGHT, () => true);
      for (const body of flock) {
        flew ||= body.y > 6;
        const [dx, dz] = [body.x - body.previousX, body.z - body.previousZ];
        most = Math.max(most, Math.hypot(dx, dz));
      }
    }
    expect(flew).toBe(true);
    expect(most).toBeLessThan(0.4);
    for (const kind of ['chicken', 'duck', 'egret'] as const)
      expect(fauna.of(kind).some(({ away }) => away)).toBe(false);
    for (const body of flock) expect(Math.hypot(body.x - 35, body.z + 30)).toBeLessThan(6);
  });

  it('go in when it storms, all but the ducks, and are out again after it', () => {
    const { fauna } = field(BIRDS);
    const day = { time: 200, wakeful: false };
    const pass = (seconds: number, storm: boolean): void => {
      for (let i = 0; i < seconds / DT; i += 1) fauna.update(DT, SOMEBODY, day, () => false, storm);
    };
    const out = (kind: 'chicken' | 'duck' | 'egret'): boolean =>
      fauna.of(kind).some(({ away }) => !away);
    pass(5, true);
    expect([out('chicken'), out('duck')]).toEqual([false, true]);
    pass(25, false);
    expect([out('chicken'), out('duck'), out('egret')]).toEqual([true, true, true]);
  });

  it('come back also if only some of them had gone, and none leaps before the eyes of anybody', () => {
    const { fauna } = field(BIRDS);
    const flock = fauna.of('egret').slice(0, 3);
    const [watched] = flock;
    if (!watched) throw new Error('No egret');
    const seesOne = (x: number, z: number): boolean =>
      Math.hypot(x - watched.x, z - watched.z) < 0.01;
    for (let i = 0; i < 3 / DT; i += 1) fauna.update(DT, SOMEBODY, NIGHT, seesOne);
    expect(flock.map(({ away }) => away)).toEqual([false, true, true]);
    // All at once it is day, as for whoever joins friends.
    const day = { time: 20, wakeful: false };
    for (let i = 0; i < 3 / DT; i += 1) {
      fauna.update(DT, SOMEBODY, day, seesOne);
      const leap = Math.hypot(watched.x - watched.previousX, watched.z - watched.previousZ);
      expect(leap).toBeLessThan(0.4);
    }
    for (let i = 0; i < 20 / DT; i += 1) fauna.update(DT, SOMEBODY, day);
    expect(flock.map(({ away }) => away)).toEqual([false, false, false]);
  });

  it('are all back in the morning, where nobody looks', () => {
    const { fauna, calls } = field(BIRDS);
    for (let i = 0; i < 5 / DT; i += 1) fauna.update(DT, SOMEBODY, NIGHT);
    for (let i = 0; i < 5 / DT; i += 1)
      fauna.update(DT, SOMEBODY, { time: 20, wakeful: false }, () => true);
    expect(fauna.of('chicken').every(({ away }) => away)).toBe(true);
    for (let i = 0; i < 20 / DT; i += 1) fauna.update(DT, SOMEBODY, { time: 20, wakeful: false });
    for (const kind of ['chicken', 'duck', 'egret'] as const)
      expect(fauna.of(kind).some(({ away }) => away)).toBe(false);
    for (const body of fauna.of('egret').slice(0, 3)) expect(body.x).toBeLessThan(0);
    expect(calls.length).toBeGreaterThan(0);
  });
});
