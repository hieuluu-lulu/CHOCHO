// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CARE_DEEDS,
  PIG_DOINGS,
  yardCode,
  yardFrom,
  type CareDeed,
  type YardLook,
} from '../../src/data/livestock';
import type { Spot } from '../../src/game/navigation/Spot';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { HOME_PLANS } from '../../src/game/world/neighborhood/homePlans';
import { reportWith } from './fakeRoom';
import { DT, together } from './roomPlay';
import { farmyard } from './stockYard';
import { twoWindows } from './twoWindows';

vi.setConfig({ testTimeout: 180_000 });

const open: (() => void)[] = [];
afterEach(() => {
  for (const close of open.splice(0)) close();
});

const yardOf = (house: number) => {
  const plan = HOME_PLANS[house];
  if (!plan) throw new Error(`No house ${String(house)}`);
  return plan.places.backyard;
};
const standAt = ({ x, z }: Spot, yaw = 0) => ({ x, y: 0, z, yaw });

/** Hungry hens, and a pig: six days old, all of them. */
function hungryYard(): YardLook {
  const { livestock, keep, raise } = farmyard();
  keep('chicken', 2);
  keep('pig');
  raise(5);
  return livestock.look;
}

/** The player of a room, behind one of the houses. */
function behind(seat: number | null, spawn: Spot) {
  const game = together(seat, standAt(spawn));
  open.push(() => {
    game.scene.dispose();
  });
  const { scene, run, huds, invite } = game;
  const ask = (name: string): unknown => scene.debugInfo()[name];
  const prompt = (): string | undefined => huds.at(-1)?.prompt?.action;
  const press = (seconds = 0.1): void => {
    run(DT, { interactPressed: true });
    run(seconds);
  };
  /** Everybody in a room starts out a little beside the others: from there they walk. */
  const walk = ({ x, z }: Spot): void => {
    for (let step = 0; step < 4 / DT; step += 1) {
      const [dx, dz] = [x - Number(ask('x')), z - Number(ask('z'))];
      const length = Math.hypot(dx, dz);
      if (length < 0.25) break;
      const yaw = Number(ask('cameraYaw'));
      run(DT, {
        moveX: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / length,
        moveY: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / length,
      });
    }
    run(0.1);
  };
  /** Na, with this behind their house, standing at a spot; told anew as time goes by. */
  const na = (at: number, look: YardLook, spot: Spot = { x: 0, z: 0 }) => {
    const guest = invite(at, 'Na');
    let time = 1;
    const tell = (code: number, { x, z }: Spot, more = {}): void => {
      for (let turn = 0; turn < 4; turn += 1) {
        guest.track.push(reportWith({ time, x, z, yard: code, ...more }));
        time += 0.2;
        run(0.2);
      }
    };
    tell(yardCode(look), spot);
    return { tell };
  };
  return { ...game, ask, prompt, press, walk, na };
}

describe('the animals behind the house in the village', () => {
  it('are bought from o Lành at the market, one after the other', () => {
    const stall = NEIGHBORHOOD_PASTIMES.livestock?.stall;
    if (!stall) throw new Error('Nobody sells any');
    const { progress, prompt, press, run, huds, ask } = behind(null, stall);
    const other = (): unknown => huds.at(-1)?.pastime?.other;
    progress.purse.earn('fish', 25_000);
    run(0.3);
    expect(prompt()).toBe('seeStock');
    press(1.5);
    expect([prompt(), huds.at(-1)?.prompt?.amount, other()]).toEqual([
      ...['buyStock', 10_000, 'nextStock'],
    ]);
    const sandals = ask('sandals');
    run(DT, { throwPressed: true });
    run(0.2);
    expect(huds.at(-1)?.pastime).toMatchObject({ id: 'stock-shop', line: 'duck', total: 12_000 });
    // And no sandal flies.
    expect(ask('sandals')).toBe(sandals);
    press(8);
    press(10);
    expect(progress.livestock.cage).toEqual({ id: 'duck', grown: false, count: 2 });
    expect(progress.purse.money).toBe(1_000);
    expect(prompt()).toBe('seeStock');
  });

  it('get out one day, with their owner there to run after them', () => {
    const { mud } = yardOf(0);
    const { progress, run, ask, huds, scene } = behind(null, { x: mud.x, z: mud.z });
    const { livestock, clock } = progress;
    livestock.buy('pig');
    livestock.open();
    for (let day = 0; day < 2; day += 1) {
      livestock.feed('pig');
      clock.restore({ day: clock.day + 1, time: 60 });
    }
    expect(livestock.restless).toBe(0);
    for (let second = 0; second < 90 && ask('stock.out') !== true; second += 1) run(1);
    expect([ask('stock.out'), ask('stock.pig')]).toEqual([true, 'bolts']);
    expect(huds.at(-1)?.pastime).toMatchObject({ id: 'runaway', subject: 'Ụt' });
    expect(livestock.restless).toBeNull();
    scene.respawnPlayer();
    run(0.1);
    expect(livestock.count('pig')).toBe(1);
  });

  it('are let out of the cage and fed where one lives, and that is what there was to learn', () => {
    const { progress, prompt, press, ask, run } = behind(null, yardOf(0).strew);
    progress.livestock.buy('chicken');
    run(0.3);
    expect(prompt()).toBe('openCage');
    press(3.5);
    expect([ask('stock.cage'), progress.livestock.count('chicken')]).toEqual(['', 1]);
    expect(progress.hasLesson('raise-animals')).toBe(false);
    expect(prompt()).toBe('strewHens');
    press(3.5);
    expect(progress.livestock.isHungry('chicken')).toBe(false);
    expect(progress.hasLesson('raise-animals')).toBe(true);
    expect(prompt()).toBeUndefined();
  });

  it('come along when their owner moves, and are fed over there', () => {
    const { progress, prompt, press, ask, run, room, walk } = behind(null, yardOf(2).strew);
    progress.livestock.buy('chicken');
    progress.livestock.open();
    run(0.3);
    // This is still somebody else’s yard, with none of them in it.
    expect(prompt()).not.toBe('strewHens');
    const { code } = progress.livestock;
    room.seat = 2;
    run(0.5);
    expect(ask('home.house')).toBe('friend-2');
    walk(yardOf(2).strew);
    expect([progress.livestock.code, prompt()]).toEqual([code, 'strewHens']);
    press(3.5);
    expect(progress.livestock.isHungry('chicken')).toBe(false);
  });

  it('are nobody’s but one’s own in xóm chung', () => {
    const { progress, prompt, na, room, walk, ask, cared } = behind(3, yardOf(0).strew);
    room.open = true;
    na(1, hungryYard());
    walk(yardOf(0).strew);
    expect(ask('stock.friends')).toBe('');
    expect(prompt()).not.toBe('strewHens');
    progress.livestock.buy('chicken');
    progress.livestock.open();
    walk(yardOf(0).strew);
    expect(prompt()).toBe('strewHens');
    expect(cared).toEqual([]);
  });
});

describe('looking after the animals of a friend', () => {
  it('tells them, and shows it here once they have it done', () => {
    const look = hungryYard();
    const { prompt, press, na, cared, progress, ask } = behind(0, yardOf(1).strew);
    const { tell } = na(1, look);
    expect(ask('stock.friends')).toBe(`1:${String(yardCode(look))}`);
    expect(prompt()).toBe('strewHens');
    press(2.4);
    expect(cared).toEqual([{ seat: 1, deed: CARE_DEEDS.indexOf('feed-chicken') }]);
    expect(prompt()).not.toBe('strewHens');
    expect(ask('life.word')).not.toBe('friend:stock-thanks');
    const { pens } = look;
    const fed = { ...look, pens: { ...pens, chicken: { ...pens.chicken, fed: true } } };
    tell(yardCode(fed), { x: 0, z: 0 });
    expect(ask('life.word')).toBe('friend:stock-thanks');
    // None of that is the player's own.
    expect([progress.livestock.isEmpty, progress.hasLesson('raise-animals')]).toEqual([
      true,
      false,
    ]);
    expect(progress.purse.money).toBe(0);
  });

  it('is done for real by the window of the owner, once, and by whoever is there', () => {
    const { progress, helped, na, run, ask } = behind(0, { x: 0, z: 5.5 });
    const { livestock } = progress;
    livestock.buy('chicken');
    livestock.open();
    const { strew } = yardOf(0);
    const { tell } = na(1, yardFrom(0), { x: 0, z: -30 });
    const does = (deed: CareDeed, seat = 1): void => {
      helped.push({ seat, deed: CARE_DEEDS.indexOf(deed) });
      run(0.1);
    };
    // From the other end of the village, or by nobody at all.
    does('feed-chicken');
    does('feed-chicken', 5);
    expect(livestock.isHungry('chicken')).toBe(true);
    tell(0, strew);
    does('feed-duck');
    does('wash-pig');
    expect(ask('life.word')).not.toMatch(/^friend:stock/);
    does('feed-chicken');
    expect(livestock.isHungry('chicken')).toBe(false);
    expect(ask('life.word')).toBe('friend:stock-fed-chicken');
    const { code } = livestock;
    does('feed-chicken');
    helped.push({ seat: 1, deed: 99 });
    run(0.1);
    expect(livestock.code).toBe(code);
    expect(progress.purse.money).toBe(0);
  });

  it('is running after their pig as well: their window says whether one has it', () => {
    const { mud } = yardOf(1);
    const look = hungryYard();
    const { prompt, press, na, cared, ask, huds, run } = behind(0, { x: mud.x, z: mud.z });
    const { tell } = na(1, look);
    const pig = (doing: (typeof PIG_DOINGS)[number], { x, z }: Spot) => ({
      ...{ pig: 1, pigX: x, pigZ: z, pigDoing: PIG_DOINGS.indexOf(doing) },
    });
    const near = { x: mud.x + 0.8, z: mud.z };
    tell(yardCode(look), { x: 0, z: 0 }, pig('bolts', near));
    expect(prompt()).toBe('grabPig');
    expect(huds.at(-1)?.pastime).toMatchObject({ id: 'runaway', line: 'out', subject: 'Ụt' });
    press(0.6);
    expect(cared).toEqual([{ seat: 1, deed: CARE_DEEDS.indexOf('catch-pig') }]);
    tell(yardCode(look), { x: 0, z: 0 }, pig('held', near));
    expect(huds.at(-1)?.pastime).toMatchObject({ id: 'runaway', line: 'held' });
    // Their window has it slip away again.
    tell(yardCode(look), { x: 0, z: 0 }, pig('slips', near));
    expect(huds.at(-1)?.pastime?.line).toBe('slipped');
    run(3);
    expect(ask('pastime')).toBe('runaway');
  });

  it('goes from one window to the other and back', async () => {
    const { strew } = yardOf(0);
    const game = await twoWindows({ spawn: standAt({ x: 0, z: 5.5 }) }, [], {
      spawn: standAt(strew),
    });
    open.push(game.dispose);
    const { ti, na, run, until, step } = game;
    const { livestock } = ti.progress;
    livestock.buy('chicken');
    livestock.open();
    until(
      'Na can feed whoever lives there',
      () => na.hud().prompt?.action === 'strewHens',
      6,
      {},
      () => (na.distanceTo(strew.x, strew.z) < 0.3 ? {} : na.towards(strew.x, strew.z)),
    );
    step({}, { interactPressed: true });
    until('Tí’s hen is fed', () => !livestock.isHungry('chicken'), 4);
    const word = (scene: typeof ti.scene): unknown => scene.debugInfo()['life.word'];
    expect(word(ti.scene)).toBe('friend:stock-fed-chicken');
    until('Na is thanked', () => word(na.scene) === 'friend:stock-thanks', 3);
    run(0.5);
    expect(na.hud().prompt?.action).not.toBe('strewHens');
    expect(na.progress.livestock.isEmpty).toBe(true);
  });
});
