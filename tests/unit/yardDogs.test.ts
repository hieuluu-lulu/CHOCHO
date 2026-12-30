import { describe, expect, it } from 'vitest';
import { BICYCLE_CONFIG } from '../../src/data/bicycle';
import { DOG_LOOKS } from '../../src/data/dogLooks';
import { DOG_PROFILES, YARD_DOGS } from '../../src/data/dogs';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { EncounterSystem, NO_ENCOUNTER_RULES } from '../../src/game/systems/EncounterSystem';
import {
  DOG_YARD,
  DOG_YARD_GATE,
  HEIST_PLACE,
} from '../../src/game/world/countryside/dogYardLayout';
import { COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { DT, YardWindow } from './packField';

/** The middle path from the hamlet to the paddies behind the yard. */
const PATH = (() => {
  const { plan, stations } = COUNTRY_LANDSCAPE;
  const path = stations[plan.ways.findIndex(({ id }) => id === 'middle')] ?? [];
  const by = path.filter(({ z }) => Math.abs(z - DOG_YARD_GATE.z) < 30);
  return by[0] && by[0].z > DOG_YARD_GATE.z ? by : [...by].reverse();
})();

/** The dogs as they are while no game goes on, and what they have to do with somebody who goes by. */
function goBy(way: readonly { x: number; z: number }[], speed: number, riding: boolean, seed = 4) {
  const yard = new YardWindow(seed);
  yard.scene = null;
  yard.run(3);
  const [first] = way;
  if (!first) throw new Error('No way');
  yard.put(first);
  yard.player.riding = riding;
  const left = [...way];
  yard.run(40, () => {
    while (left[0] && yard.walk(left[0], speed)) left.shift();
  });
  return { yard, barks: yard.log.filter((entry) => entry.endsWith('>BARK_REACT')) };
}

describe('the dogs of ông Cửu while nobody plays', () => {
  it('let everybody go by on the middle path, on foot and on a bicycle', () => {
    expect(PATH.length).toBeGreaterThan(5);
    for (const seed of [1, 2, 3, 4]) {
      expect(goBy(PATH, BICYCLE_CONFIG.sprintSpeed, true, seed).barks).toEqual([]);
      expect(goBy(PATH, PLAYER_CONFIG.walkSpeed, false, seed).barks).toEqual([]);
    }
    for (const id of YARD_DOGS) expect('ambush' in DOG_PROFILES[id], id).toBe(false);
  });

  it('bark at whoever rides in by the gate, and run them out again', () => {
    const { lure } = HEIST_PLACE;
    const into = [lure, { x: -10, z: lure.z }, { x: -11, z: -72 }, { x: -7, z: lure.z }, lure];
    const { yard, barks } = goBy([...into, { x: 1, z: -65 }, { x: 2, z: -20 }], 3.2, true);
    expect(barks.length).toBeGreaterThan(0);
    yard.run(20);
    for (const id of YARD_DOGS) {
      const { x, z } = yard.dog(id).body.position;
      expect(x > DOG_YARD.minX && x < DOG_YARD.maxX, id).toBe(true);
      expect(z > DOG_YARD.minZ && z < DOG_YARD.maxZ, id).toBe(true);
    }
  });

  it('count like any other dog for whoever gets away from them', () => {
    const results: string[] = [];
    const ledger = {
      recordChallenge: (_id: string, score: number) => ({ points: score, best: score }),
    };
    const encounters = new EncounterSystem(NO_ENCOUNTER_RULES, ledger, ({ outcome }) =>
      results.push(outcome),
    );
    const yard = new YardWindow(4, encounters.onDogTransition);
    yard.scene = null;
    yard.put({ x: -10, z: -67 });
    let out = false;
    yard.run(30, () => {
      if (encounters.kind === 'escape') out = true;
      if (out && yard.walk({ x: -3, z: -65 }, PLAYER_CONFIG.sprintSpeed)) yard.put({ x: 60, z: 0 });
      encounters.update(DT, yard.player.position);
    });
    expect(results[0]).toMatch(/^escaped/);
  });

  it('look like nobody else: stripes and a notch, patches, and a stub that wags the dog', () => {
    const [ven, khoang, coc] = YARD_DOGS.map((id) => DOG_LOOKS[DOG_PROFILES[id].look]);
    expect(ven).toMatchObject({ markings: { kind: 'brindle' }, notch: true, tail: 'curled' });
    expect(khoang).toMatchObject({ markings: { kind: 'pied' }, ears: 'floppy' });
    expect(coc).toMatchObject({ tail: 'stub', wiggle: expect.any(Number) as number });
    expect(Math.min(ven?.scale ?? 0, khoang?.scale ?? 0)).toBeGreaterThan(coc?.scale ?? 1);
  });
});
