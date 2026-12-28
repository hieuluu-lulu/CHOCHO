// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { FIRST_KID, HIDE_RULES, isKid } from '../../shared/hideAndSeek';
import type { HideRole } from '../../shared/hideAndSeek';
import { MARKET_HIDING as place } from '../../src/game/world/neighborhood/marketHiding';
import { twoWindows, type GameWindow } from './twoWindows';

const PRESS = { interactPressed: true };
const { x, z } = place.meeting;
/** Two who start here both stand close to the children. */
const SPAWN = { x: x + 0.1, y: 0, z: z + 0.2, yaw: 0 };

const ask = ({ scene }: GameWindow, name: string): unknown => scene.debugInfo()[name];
const phase = (window: GameWindow): string => String(ask(window, 'hide.phase'));
const roleOf = (window: GameWindow, who: number): HideRole | undefined =>
  window.hud().hiding?.roster.find((one) => one.who === who)?.role;
const cues = (window: GameWindow, from: number): string[] =>
  window.sounds.slice(from).map(({ cue }) => cue);

describe('trốn tìm in a room', () => {
  it('has one count while the other dresses up, unnamed and off the compass, until found', async () => {
    const { ti, na, run, until, dispose } = await twoWindows({ spawn: SPAWN });
    run(0.4);
    run(1 / 60, PRESS);
    until('Na hears of it', () => na.hud().pastime?.line === 'called', 2);
    expect(na.hud().pastime?.subject).toBe('Tí');
    expect(na.hud().prompt?.action).toBe('joinHide');
    run(1 / 60, {}, PRESS);
    until('both of them play, and nobody waits any longer', () => phase(na) === 'count', 3);
    until('and so for Tí', () => phase(ti) === 'count', 1);

    // Whoever called first counts; the children hide along with Na, in the same places.
    expect([roleOf(ti, 0), roleOf(ti, 1)]).toEqual(['seeks', 'hides']);
    expect(ti.hud().hiding?.blind).toBe(5);
    expect(na.hud().hiding?.blind).toBeNull();
    expect(na.hud().prompt?.action).toBe('disguise');
    expect(ti.hud().hiding?.roster.filter(({ who }) => isKid(who)).length).toBeGreaterThan(0);
    run(1, {}, na.towards(65, -4.6));
    run(1 / 60, {}, PRESS);
    expect(Number(ask(na, 'hide.guise'))).toBeGreaterThan(0);
    run(0.4);
    expect(Number(ask(na, 'hide.guise'))).toBeGreaterThan(0);
    expect(ask(ti, 'friend1.guise')).toBe(ask(na, 'hide.guise'));
    expect(ask(ti, 'friend1.nameless')).toBe(true);
    // Na sees well enough who counts there.
    expect(ask(na, 'friend0.nameless')).toBe(false);
    const friend = ti.scene.scene
      .getObjectByName('company')
      ?.children.find(({ name }) => name === 'friend');
    const seen = friend?.children.filter(({ visible }) => visible).map(({ name }) => name) ?? [];
    expect(seen).not.toContain('player');

    until('Tí opens his eyes', () => phase(ti) === 'seek', HIDE_RULES.count.people + 2);
    run(0.3);
    expect(ask(ti, 'hide.spots')).toBe(ask(na, 'hide.spots'));
    expect(ti.hud().pastime).toMatchObject({ line: 'seek', count: 0 });
    expect(na.hud().pastime?.line).toBe('hidden');
    expect(na.hud().prompt?.action).toBe('toot');
    const [heard, blown] = [ti.sounds.length, na.sounds.length];
    run(1 / 60, {}, PRESS);
    run(0.5);
    expect(cues(na, blown)).toContain('toot');
    expect(cues(ti, heard)).toContain('toot');
    expect(ti.hud().hiding?.roster.find(({ who }) => who === 1)?.points).toBe(1);

    // Up to Na, and a finger at her.
    const [nx, nz] = [na.read('x'), na.read('z')];
    until(
      'Tí is there',
      () => ti.distanceTo(nx, nz) < 1.3,
      12,
      () => ti.towards(nx, nz),
    );
    const found = (): boolean => roleOf(ti, 1) === 'found';
    for (let tries = 0; tries < 8 && !found(); tries += 1) {
      run(0.1, ti.towards(nx, nz));
      run(1 / 60, PRESS);
      run(1);
    }
    expect(found()).toBe(true);
    until('Na knows', () => roleOf(na, 1) === 'found', 1);
    expect(ask(na, 'hide.guise')).toBe(0);
    run(0.4);
    expect(ask(ti, 'friend1.guise')).toBe(0);
    expect(ask(ti, 'friend1.nameless')).toBe(false);
    expect(ti.hud().hiding?.roster.find(({ me }) => me)?.points).toBe(HIDE_RULES.points.found);
    dispose();
  }, 60_000);

  it('goes on without whoever leaves, and is over with nobody left', async () => {
    const { ti, na, run, until, dispose } = await twoWindows({ spawn: SPAWN });
    run(0.4);
    run(1 / 60, PRESS, PRESS);
    until('both of them play', () => phase(ti) === 'count' && phase(na) === 'count', 3);
    expect(FIRST_KID).toBeGreaterThan(1);
    // Whoever is put back at the spawn has given it up; without anybody who seeks it is off.
    const seeker = roleOf(ti, 0) === 'seeks' ? ti : na;
    const other = seeker === ti ? na : ti;
    seeker.scene.respawnPlayer();
    until('the round is off', () => phase(other) === 'gather', 2);
    expect(other.hud().pastime?.line).toBe('brokenOff');
    expect(seeker.hud().hiding).toBeNull();
    other.scene.respawnPlayer();
    until('nobody plays', () => ti.room.hide === null && na.room.hide === null, 2);
    dispose();
  }, 60_000);
});
