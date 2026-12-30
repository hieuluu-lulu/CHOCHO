// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { BikesView, GameBoard } from '../../src/game/GameplayHud';
import { BikesPanel } from '../../src/ui/components/BikesPanel';

const NAMES = ['Bi', 'Tí', 'chú Bảy', 'Bờm', 'Na'];

function show(finish: readonly number[], order: readonly number[]): string[] {
  const bikes: BikesView = {
    ...{ course: 'hall', count: null, steady: false, place: 1, of: 5, lap: 1, laps: 1 },
    ...{ gate: 12, gates: 12, clock: 50, breath: 1, puffed: false, sheltered: false, off: false },
    ...{ closing: finish.length > 0, time: null, best: null, record: false, order },
    finish: finish.map((who, index) => ({
      ...{ who, name: NAMES[who] ?? '', me: who === 0, place: index + 1, time: 49 + index },
    })),
  };
  const board: GameBoard = {
    ...{
      game: 'bikes',
      phase: 'race',
      seconds: 20,
      blind: null,
      rope: null,
      race: null,
      choi: null,
      heist: null,
      bikes,
    },
    roster: NAMES.map((name, who) => ({ who, name, role: 'rides', points: 0, me: who === 0 })),
  };
  render(<BikesPanel board={board} bikes={bikes} />);
  return within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .map((line) => `${line.children[0]?.textContent ?? ''} ${line.children[1]?.textContent ?? ''}`);
}

describe('the board of the bicycle race', () => {
  afterEach(cleanup);

  it('ranks whoever is on the way behind those who are home', () => {
    expect(show([1, 0], [4, 2, 3])).toEqual(['1 Tí', '2 Bi', '3 Na', '4 chú Bảy', '5 Bờm']);
  });

  it('never counts anybody twice who has come in since the order was looked at', () => {
    expect(show([1, 0, 2, 3], [0, 3, 4])).toEqual(['1 Tí', '2 Bi', '3 chú Bảy', '4 Bờm', '5 Na']);
  });

  it('gives nobody a place before the start', () => {
    expect(show([], [])).toEqual(NAMES.map((name) => `– ${name}`));
  });
});
