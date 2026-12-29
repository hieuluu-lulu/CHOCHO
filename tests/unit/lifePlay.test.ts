// @vitest-environment jsdom
import { InstancedMesh, Mesh, type Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { TOFU_CONFIG } from '../../src/data/chances';
import { FARM_CONFIG, PATCH_COUNT } from '../../src/data/farm';
import { HERD_CONFIG } from '../../src/data/herd';
import { SCOLD_CONFIG } from '../../src/data/scolding';
import { SWEEPING_CONFIG } from '../../src/data/sweeping';
import type { AreaLife } from '../../src/game/world/AreaLife';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { createFakeAssets } from './fakeAssets';
import { playAlone, type Alone } from './playAlone';

vi.setConfig({ testTimeout: 120_000 });

const { life } = createNeighborhood(createFakeAssets());
const { farm, meal, broom } = life;
if (!farm || !meal || !broom) throw new Error('Something of the village is missing');

const press = ({ run }: Alone): void => {
  run(1 / 60, { interactPressed: true });
};
const prompt = ({ hud }: Alone): string | null => hud().prompt?.action ?? null;

/** Goes to a spot, as straight as that is possible. */
function goTo(game: Alone, x: number, z: number, near = 0.4, limit = 20): void {
  const { read, run, towards } = game;
  for (let time = 0; time < limit; time += 0.1) {
    if (Math.hypot(x - read('x'), z - read('z')) < near) return;
    run(0.1, towards(x, z));
  }
  throw new Error(`Never got to ${String(x)}, ${String(z)}`);
}

/** Whether something is to be seen, with everything it belongs to. */
function seen(game: Alone, name: string): boolean {
  let object: Object3D | null = game.scene.scene.getObjectByName(name) ?? null;
  if (!object) throw new Error(`There is no ${name}`);
  for (; object; object = object.parent) if (!object.visible) return false;
  return true;
}

/** Waits near the player for something that happens by chance. */
function bring(game: Alone, id: Parameters<Alone['scene']['bring']>[0]): void {
  for (let time = 0; time < 30; time += 0.5) {
    if (game.scene.bring(id)) return;
    game.run(0.5);
  }
  throw new Error(`There was never room for ${id}`);
}

const spotOf = (plot: 'greens' | 'rice' | 'tea', patch = 0): { x: number; z: number } => {
  const spot = farm.patches[plot][patch];
  if (!spot) throw new Error('No such patch');
  return spot;
};

/** Somewhere in somebody's greens. */
function greensOf({ cropAt }: AreaLife): { x: number; z: number } {
  for (let x = -40; x < -28; x += 0.25)
    for (let z = -8; z < -1.4; z += 0.25)
      if (cropAt(x, z) === 'greens' && cropAt(x + 2, z) === 'greens') return { x, z };
  throw new Error('No greens');
}

describe('fields of one’s own, in the village', () => {
  it('are dug, planted and watered patch after patch, with the tools for it in hand', () => {
    const first = spotOf('greens');
    const game = playAlone({ x: first.x, z: first.z + 0.6 });
    const { run, ask, until, progress } = game;
    const tools = new Set<unknown>();
    for (let patch = 0; patch < PATCH_COUNT; patch += 1) {
      const { x, z } = spotOf('greens', patch);
      goTo(game, x, z + 0.45, 0.2);
      for (let work = 0; work < 3; work += 1) {
        press(game);
        run(0.2);
        tools.add(ask('life.tool'));
        until('done with it', () => ask('life.tool') === '' && prompt(game) !== 'busy', 3);
        run(FARM_CONFIG.dig);
      }
      expect(progress.farm.stateOf('greens', patch)).toBe('tended');
    }
    expect([...tools].sort()).toEqual(['', 'can', 'hoe']);
    // Nobody minds that one stands on one's own bed.
    expect(game.read('scold.level')).toBe(0);
  });
});

describe('trampling somebody’s vegetables', () => {
  it('gets one told off, and is all right again once one has said sorry', () => {
    const { x, z } = greensOf(life);
    const game = playAlone({ x, z });
    const { run, ask, read, hud, until, sounds } = game;
    let way = 1;
    until('somebody shouts', () => {
      if (Math.abs(read('x') - x) > 1.5) way = read('x') > x ? -1 : 1;
      run(0.05, game.towards(read('x') + way * 3, z));
      return read('scold.level') === 1;
    });
    expect(ask('scold.about')).toBe('greens');
    expect(hud().word).toMatchObject({ line: 'greens', tone: 'cross' });
    expect(sounds.some(({ cue }) => cue === 'alert')).toBe(true);
    // Out of the bed, and over to whoever it was.
    until('close enough', () => {
      run(0.1, game.towards(read('scold.x'), read('scold.z')));
      return (
        Math.hypot(read('scold.x') - read('x'), read('scold.z') - read('z')) <
        SCOLD_CONFIG.sorry.reach - 0.3
      );
    });
    // One is startled for a moment.
    run(SCOLD_CONFIG.startle + 0.1);
    expect(prompt(game)).toBe('sorry');
    press(game);
    until('forgiven', () => hud().word?.line === 'forgiven', 6);
    expect(read('scold.level')).toBe(0);
    until('said', () => hud().word === null, 8);
  });
});

describe('dinner at home', () => {
  it('is eaten with mother by whoever is worn out, who can run again after it', () => {
    const [stool] = meal.stools;
    if (!stool) throw new Error('No stool');
    const game = playAlone({ x: stool.x, z: stool.z - 0.7, y: stool.floor ?? 0 });
    const { run, ask, read, hud, until } = game;
    expect(hud().hunger).toBeNull();
    // A whole day of play, in which nothing else happens.
    for (let hours = 0; hours < 40 && read('life.fullness') > 0; hours += 1) run(20);
    expect(read('life.fullness')).toBe(0);
    expect(hud().hunger).toBe(0);
    until('the table is offered', () => {
      run(0.1, game.towards(stool.x, stool.z));
      return Math.hypot(stool.x - read('x'), stool.z - read('z')) < 0.8;
    });
    press(game);
    until('mother sits there as well', () => ask('meal.company') === true, 25);
    expect(ask('meal.mother')).toBe(true);
    for (let bite = 0; bite < 40 && read('life.fullness') < 1; bite += 1) {
      press(game);
      run(0.6);
    }
    expect(read('life.fullness')).toBeGreaterThan(0.99);
    run(1, { moveY: 1 });
    until('mother is back at her place', () => ask('meal.mother') === false, 40);
    expect(hud().hunger).toBeNull();
  });
});

describe('a red cloth and a buffalo', () => {
  /** On the pasture, a few steps from a grown one. */
  function pasture(): Alone {
    const game = playAlone({ x: 78, z: -112 });
    const { run, hud, until } = game;
    let angle = 0;
    until(
      'one is near enough',
      () => {
        angle += 0.02;
        run(0.1, game.towards(78 + Math.cos(angle) * 9, -114 + Math.sin(angle) * 7));
        return hud().prompt?.action === 'taunt';
      },
      90,
    );
    return game;
  }

  it('end with a flight into the grass for whoever stands there, unhurt', () => {
    const game = pasture();
    const { run, ask, read, until } = game;
    press(game);
    run(0.3);
    expect(ask('life.tool')).toBe('cloth');
    expect(ask('herd.phase')).toBe('warns');
    let highest = 0;
    until('it has had its say', () => {
      highest = Math.max(highest, read('y'));
      return !['warns', 'runs'].includes(String(ask('herd.phase')));
    });
    for (let time = 0; time < 2; time += 0.1) {
      run(0.1);
      highest = Math.max(highest, read('y'));
    }
    expect(game.hud().pastime?.line).toBe('tossed');
    expect(highest).toBeGreaterThan(0.7);
    // Up and about again.
    run(HERD_CONFIG.toss.dazed + HERD_CONFIG.sore);
    const [x, z] = [read('x'), read('z')];
    run(1, { moveY: 1 });
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeGreaterThan(1);
    until('it grazes again', () => ask('herd.phase') === '', 20);
  });
});

describe('the leaves of the pagoda', () => {
  it('are swept with the broom from the banyan, at a walk, and it is leaned back', () => {
    const { x, z, yaw } = broom;
    const game = playAlone({ x: x + Math.sin(yaw) * 1.2, z: z + Math.cos(yaw) * 1.2, yaw });
    const { run, ask, read, hud } = game;
    run(0.2);
    expect(prompt(game)).toBe('takeBroom');
    press(game);
    run(0.3);
    expect(ask('life.tool')).toBe('broom');
    const before = read('sweep.brought');
    run(1.5, { moveY: -1, sprint: true });
    expect(read('speed')).toBeLessThan(SWEEPING_CONFIG.pace.run + 0.1);
    // From one side of the court to the heap, again and again.
    let out = true;
    for (let time = 0, turn = 0; time < 45; time += 0.1) {
      const [hx, hz] = [139.2, -46.2];
      const far = Math.hypot(read('x') - hx, read('z') - hz);
      if (out && far > 5) out = false;
      if (!out && far < 1.1) [out, turn] = [true, turn + 1];
      const angle = 0.3 + (turn % 6) * 0.35;
      run(
        0.1,
        game.towards(out ? hx + Math.sin(angle) * 6 : hx, out ? hz + Math.cos(angle) * 6 : hz),
      );
    }
    expect(read('sweep.brought')).toBeGreaterThan(before + 10);
    expect(hud().pastime?.id).toBe('sweep');
    press(game);
    run(0.2);
    expect(ask('life.tool')).toBe('');
  });
});

describe('what comes along by chance', () => {
  it('a hat flies off, is caught, and goes back to whose it is', () => {
    const game = playAlone({ x: 35, z: -3, yaw: Math.PI });
    const { run, ask, read, hud, until } = game;
    run(1);
    bring(game, 'hat');
    until('the hat is gone', () => {
      run(0.1, game.towards(read('favour.x'), read('favour.z')));
      return ask('hat.state') === 'moving';
    });
    expect(hud().word?.line).toBe('hat');
    expect(seen(game, 'loose-hat')).toBe(true);
    const owner = [read('favour.x'), read('favour.z')] as const;
    until(
      'it is caught',
      () => {
        run(0.1, game.towards(read('hat.x'), read('hat.z')));
        if (prompt(game) === 'pickHat') press(game);
        return ask('hat.state') === 'held';
      },
      60,
    );
    expect(seen(game, 'loose-hat')).toBe(true);
    // Round whoever stands in the way.
    goTo(game, 37, -5);
    until(
      'it is given back',
      () => {
        run(0.1, game.towards(...owner));
        if (prompt(game) === 'giveHat') press(game);
        return hud().word?.line === 'hat-back';
      },
      60,
    );
    // On its owner's head.
    run(0.2);
    expect(seen(game, 'loose-hat')).toBe(true);
    expect(ask('chance.on')).toBe('');
  });

  it('the tofu seller comes, sells a bowl, and goes on her way', () => {
    const game = playAlone({ x: 20, z: 5 });
    const { run, ask, read, hud, until, progress } = game;
    progress.purse.earn('garden', 20_000);
    run(1);
    bring(game, 'tofu');
    run(0.2);
    expect(seen(game, 'tofu')).toBe(true);
    until('she has put it down', () => ask('tofu.phase') === 'stays', 60);
    expect(hud().word?.line).toBe('tofu');
    until('she is near enough', () => {
      run(0.1, game.towards(read('tofu.x'), read('tofu.z')));
      return prompt(game) === 'buyTofu';
    });
    press(game);
    until('one eats', () => prompt(game) === 'spoon', 12);
    expect(progress.purse.money).toBe(20_000 - TOFU_CONFIG.price);
    until('it is eaten', () => {
      if (prompt(game) === 'spoon') press(game);
      run(0.5);
      return hud().pastime?.line === 'eaten';
    });
    run(1, { moveY: -1 });
    until('she goes', () => ask('tofu.phase') === 'leaves', TOFU_CONFIG.stays + 10);
    until('she is gone', () => ask('chance.on') === '', 120);
    expect(seen(game, 'tofu')).toBe(false);
  });

  it('it rains with the sun out, and there is a rainbow, and then there is none', () => {
    const game = playAlone({ x: 20, z: 5 });
    const { run, ask, hud, until } = game;
    run(1);
    bring(game, 'shower');
    until('it rains', () => Number(ask('shower.rain')) > 0.9, 6);
    expect(hud().word?.line).toBe('rain');
    until('there is a rainbow', () => Number(ask('shower.rainbow')) > 0.9, 40);
    until('it is over', () => ask('chance.on') === '', 90);
    expect([ask('shower.rain'), ask('shower.rainbow')]).toEqual([0, 0]);
  });

  it('leaves nothing behind when everything begins anew', () => {
    const game = playAlone({ x: 20, z: 5 });
    const { run, scene, ask } = game;
    run(1);
    bring(game, 'shower');
    run(3);
    scene.restart();
    run(0.1);
    expect([ask('chance.on'), ask('shower.rain'), ask('life.word')]).toEqual(['', 0, '']);
  });
});

describe('being kind to animals', () => {
  it('strokes a cat, which stays where it is', () => {
    const game = playAlone({ x: -19.7, z: -22.6 });
    const { run, hud, until, read } = game;
    run(0.3);
    expect(prompt(game)).toBe('petCat');
    press(game);
    run(1.2);
    expect(hud().pastime).toMatchObject({ id: 'cat', line: 'pet' });
    expect(Math.hypot(read('x') + 20.8, read('z') + 22.6)).toBeCloseTo(0.62, 1);
    until('it purrs', () => hud().pastime?.line === 'purr', 6);
  });

  it('feeds the hens, which come for the grain', () => {
    const game = playAlone({ x: 47, z: -26 });
    const { run, hud, ask, until } = game;
    until('there are some', () => {
      run(0.2);
      return prompt(game) === 'feedHens';
    });
    press(game);
    run(0.3);
    expect([ask('hens.fed'), seen(game, 'grain')]).toEqual([true, true]);
    run(2);
    expect(hud().pastime?.line).toBe('peck');
    until('it is eaten up', () => ask('hens.fed') === false, 12);
    expect(seen(game, 'grain')).toBe(false);
  });
});

describe('hens in the way', () => {
  it('are not chased by whoever stands there when they come by', () => {
    const game = playAlone({ x: 47, z: -26 });
    game.run(90);
    expect(game.read('scold.level')).toBe(0);
  });

  it('are when somebody runs at them again and again, and their owner minds', () => {
    const game = playAlone({ x: 47, z: -26 });
    const { read, run, towards } = game;
    for (let time = 0; time < 60 && read('scold.level') === 0; time += 1)
      run(0.8, {
        ...towards(47 + (time % 2 === 0 ? 5 : -5), -26 + ((time % 3) - 1) * 4),
        sprint: true,
      });
    expect(read('scold.level')).toBeGreaterThan(0);
  });
});

it('adds little to what has to be drawn: a few thousand triangles, most of them hidden', () => {
  const game = playAlone({ x: 20, z: 5 });
  game.run(0.2);
  const count = (visible: boolean): number => {
    let triangles = 0;
    const root = game.scene.scene.getObjectByName('life');
    if (!root) throw new Error('There is no life');
    const walk = (object: Object3D): void => {
      if (visible && !object.visible) return;
      if (object instanceof Mesh) {
        const { geometry } = object as Mesh;
        const copies = object instanceof InstancedMesh ? object.count : 1;
        const corners = geometry.index?.count ?? geometry.getAttribute('position').count;
        triangles += (corners / 3) * copies;
      }
      object.children.forEach(walk);
    };
    walk(root);
    return triangles;
  };
  expect(count(true)).toBeLessThan(8_000);
});
