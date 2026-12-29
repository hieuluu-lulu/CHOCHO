import { expect, it } from 'vitest';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { playAlone } from './playAlone';

const { board } = NEIGHBORHOOD_PASTIMES;
if (!board) throw new Error('No board to ride at');

/** Seconds until whoever stepped aside is back, at most. */
const BACK = 12;

it('has a whole village that hears the bell of the player, and goes on after it', () => {
  const start = { x: board.x + 9, z: board.z };
  const game = playAlone(start, { bicycle: { x: start.x, z: start.z + 0.8, yaw: Math.PI / 2 } });
  const { ask, read, run, towards, until } = game;
  // Everybody with feet on the ground who is not one of the crowd: the story, games and school.
  expect(read('folk.others')).toBeGreaterThan(50);
  run(1 / 60, { interactPressed: true });
  expect(ask('riding')).toBe(true);
  expect(read('folk.aside')).toBe(0);
  const ahead = (): object => towards(board.x, board.z);
  until('near the board', () => read('x') < board.x + 5, 6, ahead());
  run(1 / 60, { ...ahead(), interactPressed: true });
  // Whoever sits at the board is no longer in the way, and the bicycle gets past the place.
  until('somebody making way', () => read('folk.aside') > 0, 3, ahead());
  run(1 / 60, { jumpPressed: true });
  until('back at their places', () => read('folk.aside') === 0, BACK);
  expect(read('board.keeper')).toBe(1);
});
