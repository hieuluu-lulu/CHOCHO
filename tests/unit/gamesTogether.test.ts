// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { RAID_RULES } from '../../shared/gardenRaid';
import { TUG_RULES } from '../../shared/tugOfWar';
import { RAID_CONFIG } from '../../src/data/raid';
import { TUG_CONFIG } from '../../src/data/tug';
import type { GameBoard } from '../../src/game/GameplayHud';
import { GARDEN_RAID as garden } from '../../src/game/world/countryside/gardenRaid';
import { TUG_GROUND as yard } from '../../src/game/world/neighborhood/tugGround';
import { twoWindows, type GameWindow } from './twoWindows';

const PRESS = { interactPressed: true };
const ask = ({ scene }: GameWindow, name: string): unknown => scene.debugInfo()[name];
const board = (window: GameWindow): GameBoard | null => window.hud().game;
const roleOf = (window: GameWindow, who: number): string | undefined =>
  board(window)?.roster.find((one) => one.who === who)?.role;

describe('hái trộm rau in a room', () => {
  it('has one shut their eyes on the bed while the other sneaks in, and is caught', async () => {
    const { meeting } = garden;
    const { ti, na, run, until, dispose } = await twoWindows({
      spawn: { x: meeting.x, y: 0, z: meeting.z, yaw: 0 },
    });
    run(0.4);
    run(1 / 60, PRESS);
    until('Na hears of it', () => na.hud().pastime?.line === 'called', 2);
    expect(na.hud().prompt?.action).toBe('joinRaid');
    run(1 / 60, {}, PRESS);
    until('both of them play', () => board(ti)?.phase === 'doze' && board(na) !== null, 3);
    const roles = [roleOf(ti, 0), roleOf(ti, 1)];
    expect([...roles].sort()).toEqual(['guards', 'picks']);
    // Nobody of the village plays where people watch over each other.
    expect(board(ti)?.roster).toHaveLength(2);
    const [guard, thief] = roles[0] === 'guards' ? [ti, na] : [na, ti];
    const both = (forGuard: object, forThief: object): [object, object] =>
      guard === ti ? [forGuard, forThief] : [forThief, forGuard];
    until('the garden is open', () => board(ti)?.phase === 'raid', RAID_RULES.doze + 1);
    // Whoever watches has got to the bed by then, whatever they press.
    const { x, z } = garden.bench.guard;
    expect(guard.distanceTo(x, z)).toBeLessThan(0.3);
    until('and for Na', () => board(na)?.phase === 'raid', 1);
    expect(board(guard)?.blind).toBeNull();

    // In, and something comes out of the earth.
    const ripe = garden.ripe.find((spot) => spot.stand.x < -33 && spot.z < -5);
    if (!ripe) throw new Error('Nothing is ripe');
    const go = (spot: { x: number; z: number }, reach: number): void => {
      until(
        `to ${JSON.stringify(spot)}`,
        () => thief.distanceTo(spot.x, spot.z) < reach,
        25,
        () => both({}, thief.towards(spot.x, spot.z))[0],
        () => both({}, thief.towards(spot.x, spot.z))[1],
      );
    };
    go({ x: -33.2, z: 1 }, 0.6);
    go({ x: -33.2, z: ripe.stand.z }, 0.5);
    go(ripe.stand, 0.6);
    run(1 / 60, ...both({}, PRESS));
    until('it is seen in both windows', () => ask(ti, 'raid.load') !== ask(na, 'raid.load'), 1);
    expect(Number(ask(thief, 'raid.load'))).toBe(1);

    // Up to them, and got you.
    until(
      'the guard is there',
      () => guard.hud().prompt?.action === 'nab',
      15,
      () => both(guard.towards(thief.read('x'), thief.read('z')), {})[0],
      () => both(guard.towards(thief.read('x'), thief.read('z')), {})[1],
    );
    run(1 / 60, ...both(PRESS, {}));
    until('caught', () => ask(thief, 'raid.role') === 'sorry', 1);
    until('and told so', () => guard.hud().pastime?.line === 'nabbed', 1);
    expect(thief.hud().pastime?.line).toBe('sorry');
    expect(board(guard)?.roster.find(({ me }) => me)?.points).toBe(RAID_RULES.points.caught);
    run(RAID_CONFIG.sorry + 0.2);
    expect(thief.hud().pastime?.line).toBe('backToBasket');
    dispose();
  }, 90_000);
});

describe('kéo co in a room', () => {
  it('sets both on the rope, each on their own side, and goes to whoever keeps the beat', async () => {
    const { meeting } = yard;
    const { ti, na, run, until, dispose } = await twoWindows({
      spawn: { x: meeting.x, y: 0, z: meeting.z, yaw: Math.PI },
    });
    run(0.4);
    run(1 / 60, PRESS);
    until('Na hears of it', () => na.hud().prompt?.action === 'joinTug', 2);
    run(1 / 60, {}, PRESS);
    until('Na is in', () => board(na) !== null, 1);
    expect(na.hud().pastime?.other).toBe('changeSide');
    // Over to the others and back again.
    run(1 / 60, {}, { throwPressed: true });
    run(0.3);
    run(1 / 60, {}, { throwPressed: true });
    until('they take up the rope', () => board(ti)?.phase === 'ready', 8);
    until('the drum', () => board(ti)?.phase === 'pull' && board(na)?.phase === 'pull', 6);
    const sides = [Number(ask(ti, 'tug.side')), Number(ask(na, 'tug.side'))];
    expect([...sides].sort()).toEqual([0, 1]);
    expect(Math.sign(ti.read('x') - yard.middle.x)).toBe(sides[0] === 0 ? -1 : 1);
    expect(board(ti)?.roster).toHaveLength(6);

    // Tí pulls on `ta!`, Na does nothing at all.
    let [beat, since, pulled] = [0, 0, -1];
    const limit = TUG_RULES.beats * TUG_RULES.beat + 3;
    for (let time = 0; time < limit && board(ti)?.phase === 'pull'; time += 1 / 60) {
      const now = Number(ask(ti, 'tug.beat'));
      if (now !== beat) [beat, since] = [now, 0];
      const pulls = since / TUG_RULES.beat >= TUG_CONFIG.call - 0.05 && pulled !== beat;
      if (pulls) pulled = beat;
      run(1 / 60, pulls ? PRESS : {});
      since += 1 / 60;
    }
    until('both know', () => board(na)?.phase === 'gather' && board(ti)?.phase === 'gather', 1);
    expect(ti.hud().pastime?.line).toBe('won');
    expect(na.hud().pastime?.line).toBe('lost');
    expect(ask(ti, 'tug.kids')).toBe(ask(na, 'tug.kids'));
    dispose();
  }, 90_000);
});
