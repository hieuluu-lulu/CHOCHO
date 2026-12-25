import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FERRY_CONFIG } from '../../src/data/pastimes';
import type { Cargo } from '../../src/game/pastimes/Cargo';
import { Ferry, type FerryOptions } from '../../src/game/pastimes/Ferry';
import type { PastimeEvent, Performer } from '../../src/game/pastimes/Pastime';
import { LANDING } from '../../src/game/world/neighborhood/buildRiverside';
import { MEADOW } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';

const DT = 1 / 60;
const placed = NEIGHBORHOOD_PASTIMES.ferry;
if (!placed) throw new Error('There is no ferry');
const PLACEMENT = placed;
const { village, islet } = PLACEMENT;

const NO_CARGO: Cargo = {
  riding: false,
  bicycle: null,
  load: () => undefined,
  carry: () => undefined,
  unload: () => undefined,
  lend: () => undefined,
};

class Walker implements Performer {
  readonly position = new Vector3();
  facing = 0;
  readonly horizontalSpeed = 0;
  face(facing: number): void {
    this.facing = facing;
  }
  carry(position: Vector3, _velocity: Vector3, facing: number): void {
    this.placeAt(position, facing);
  }
  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
  }
}

/** The ferry, and somebody who stands wherever they are put. */
function aRiver(options: Partial<FerryOptions> = {}) {
  const heard: PastimeEvent[] = [];
  const ferry = new Ferry(PLACEMENT, NO_CARGO, {
    isTight: () => true,
    emit: (event) => heard.push(event),
    ...options,
  });
  const walker = new Walker();
  /** Steps until something is so. Returns after how many seconds; it fails if it never is. */
  const until = (what: () => boolean, most = 120, each?: () => void): number => {
    for (let step = 0; step < most / DT; step += 1) {
      if (what()) return step * DT;
      ferry.distanceFrom(walker.position);
      ferry.update(DT, walker);
      each?.();
    }
    throw new Error('Never happened');
  };
  const run = (seconds: number, each?: () => void): void => {
    let left = Math.round(seconds / DT) + 1;
    until(() => (left -= 1) <= 0, seconds + 1, each);
  };
  const goTo = ({ x, z }: { x: number; z: number }): void => {
    walker.position.set(x, 0, z);
    ferry.distanceFrom(walker.position);
  };
  return { ferry, walker, heard, until, run, goTo };
}

const atIslet = (ferry: Ferry) => (): boolean => !ferry.crossing && ferry.side === 'islet';
const atVillage = (ferry: Ferry) => (): boolean => !ferry.crossing && ferry.side === 'village';
const underWay = (ferry: Ferry) => (): boolean => ferry.crossing;

describe('the ferry by itself', () => {
  it('goes back and forth between the two landings, with a stay at either', () => {
    const { ferry, until, heard } = aRiver();
    const left = until(underWay(ferry));
    expect(left).toBeLessThan(FERRY_CONFIG.stay + 1);
    const over = until(atIslet(ferry));
    expect(over).toBeGreaterThan(12);
    expect(over).toBeLessThan(28);
    const stay = until(underWay(ferry));
    expect(stay).toBeGreaterThan(8);
    until(atVillage(ferry));
    expect(ferry.position.x).toBeCloseTo(village.boat.x);
    until(underWay(ferry));
    // The player has nothing to do with it: no water, nothing learned, nobody carried.
    expect(heard).not.toContain('done');
    expect(heard).not.toContain('bail');
    expect([ferry.active, ferry.water, ferry.carries]).toEqual([false, 0, null]);
  });

  it('moves and turns without a jolt, and turns round clear of the landing', () => {
    const { ferry, run } = aRiver();
    const last = ferry.position.clone();
    let heading = ferry.headingAt(1);
    let sharpest = 0;
    run(90, () => {
      expect(ferry.position.distanceTo(last)).toBeLessThan(FERRY_CONFIG.speed * DT * 1.6);
      sharpest = Math.max(sharpest, Math.abs(ferry.headingAt(1) - heading));
      last.copy(ferry.position);
      heading = ferry.headingAt(1);
      // Neither end of it ever is where the boards are.
      for (const end of [-3.1, 3.1]) {
        const x = ferry.position.x + Math.sin(heading) * end;
        const z = ferry.position.z + Math.cos(heading) * end;
        const over = x > MEADOW.west - LANDING.length && Math.abs(z - LANDING.z) < 1.2;
        expect(over).toBe(false);
      }
    });
    expect(sharpest / DT).toBeLessThan(1.6);
  });

  it('waits a while for whoever stands there, but not for ever', () => {
    const { ferry, goTo, until } = aRiver();
    goTo(village.board);
    const left = until(underWay(ferry));
    expect(left).toBeGreaterThan(FERRY_CONFIG.stay);
    expect(left).toBeLessThan(FERRY_CONFIG.stay + FERRY_CONFIG.patience + 1);
  });

  it('never leaves in the middle of a talk', () => {
    let talking = true;
    const { ferry, run, until } = aRiver({ isBusy: () => talking });
    run(60);
    expect(ferry.crossing).toBe(false);
    talking = false;
    expect(until(underWay(ferry))).toBeLessThan(ferry.crew.settledAfter + 0.1);
  });
});

describe('calling for it', () => {
  it('brings it over at once from the other side', () => {
    const { ferry, walker, goTo, until } = aRiver();
    until(atIslet(ferry));
    goTo(village.board);
    expect([ferry.action, ferry.attended, ferry.line]).toEqual(['call', true, 'away']);
    ferry.interact(walker);
    expect(ferry.line).toBe('called');
    // Nothing is offered while there is nothing to do but wait.
    expect(ferry.distanceFrom(walker.position)).toBe(Infinity);
    expect(until(underWay(ferry))).toBeLessThan(ferry.crew.settledAfter + 0.1);
    expect(ferry.line).toBe('coming');
    until(atVillage(ferry));
    expect(ferry.distanceFrom(walker.position)).toBeLessThan(1);
    expect([ferry.action, ferry.target, ferry.attended]).toEqual(['ferry', 'islet', false]);
  });

  it('is heard out on the river, too: it turns back as soon as it has landed', () => {
    const { ferry, walker, goTo, until, run } = aRiver();
    until(underWay(ferry));
    run(3);
    goTo(village.board);
    expect(ferry.action).toBe('call');
    ferry.interact(walker);
    until(atIslet(ferry));
    expect(until(underWay(ferry))).toBeLessThan(ferry.crew.settledAfter + 0.1);
    // And the one who called has been heard once, not for ever.
    until(atVillage(ferry));
    goTo({ x: 0, z: 0 });
    expect(until(underWay(ferry))).toBeGreaterThan(8);
  });

  it('is offered on either side of the river', () => {
    const { ferry, goTo } = aRiver();
    goTo(islet.board);
    expect([ferry.action, ferry.sideOf(new Vector3(islet.board.x, 0, islet.board.z))]).toEqual([
      'call',
      'islet',
    ]);
  });
});

describe('the people of the ferry', () => {
  it('gives the ferryman time on his landing, and has him aboard before it goes', () => {
    const { ferry, until } = aRiver();
    const { crew } = ferry;
    expect(crew.home).toBe(true);
    until(underWay(ferry));
    expect([crew.home, crew.ferryman.aboard]).toEqual([false, true]);
    until(atIslet(ferry));
    // Over there he stays with the boat.
    until(underWay(ferry), 30, () => {
      expect(crew.ferryman.aboard).toBe(true);
    });
    until(atVillage(ferry));
    until(() => crew.home, 6);
    expect(crew.ferryman.position.x).toBeCloseTo(PLACEMENT.ferryman.x);
    expect(crew.ferryman.position.z).toBeCloseTo(PLACEMENT.ferryman.z);
  });

  it('has somebody get off and somebody get on at every landing, all of them on foot', () => {
    const { ferry, run, until } = aRiver();
    const { passengers } = ferry.crew;
    const aboard = (): number[] =>
      passengers.flatMap((person, index) => (person.aboard ? [index] : []));
    const parties: string[] = [];
    for (let crossing = 0; crossing < 4; crossing += 1) {
      until(underWay(ferry));
      parties.push(aboard().join(','));
      until(() => !ferry.crossing);
    }
    // Three parties take turns; the fourth crossing is the first one's again.
    expect(parties).toEqual(['0,1', '2,3', '4,5', '0,1']);

    const last = passengers.map(({ position }) => position.clone());
    run(80, () => {
      passengers.forEach((person, index) => {
        const before = last[index];
        if (!before) return;
        expect(person.position.distanceTo(before)).toBeLessThan(FERRY_CONFIG.speed * DT * 2);
        before.copy(person.position);
        // In the way ashore, and in nobody's way in the boat.
        if (person.aboard) expect(person.solid.maxY).toBeLessThan(-1);
      });
    });
  });

  it('waits until they sit before it takes the player along', () => {
    const { ferry, walker, goTo, until } = aRiver();
    until(atIslet(ferry));
    until(atVillage(ferry));
    goTo(village.board);
    ferry.interact(walker);
    expect([ferry.active, ferry.line]).toEqual([true, 'board']);
    const waited = until(underWay(ferry));
    expect(waited).toBeGreaterThan(2);
    expect(waited).toBeLessThan(ferry.crew.settledAfter + 0.1);
    expect(ferry.line).toBe('leave');
    until(atIslet(ferry));
    expect(walker.position.x).toBeCloseTo(islet.ashore.x);
  });
});
