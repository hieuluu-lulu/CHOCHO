// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { GameBoard, HeistView } from '../../src/game/GameplayHud';
import { GamePanel } from '../../src/ui/components/GamePanel';
import { standsAt } from '../../src/ui/components/HeistLure';
import { stringsOf } from '../../src/ui/strings';

const copy = stringsOf('vi').play.games.heist;
const QUIET: HeistView = {
  ...{ post: 'sneaks', basket: 2, goal: 5, appetite: null, breath: null },
  minds: [],
};
const ROLES = ['sneaks', 'lures', 'sneaks', 'waits'] as const;
const NAMES = ['', 'Bé Rơm', 'An', 'Tí'];

function board(phase: GameBoard['phase'], view: Partial<HeistView>, roles = ROLES): GameBoard {
  const none = { blind: null, rope: null, score: null, race: null, bikes: null, choi: null };
  return {
    ...{ game: 'heist', phase, seconds: 42, ...none },
    heist: { ...QUIET, ...view },
    roster: NAMES.map((name, who) => ({
      ...{ who, name, points: who * 2, me: who === 0 },
      role: phase === 'gather' ? 'ready' : (roles[who] ?? 'waits'),
    })),
  };
}
const show = (phase: GameBoard['phase'], view: Partial<HeistView> = {}) =>
  render(<GamePanel board={board(phase, view)} />);
const panel = () => within(screen.getByRole('complementary', { name: copy.label }));

describe('the board of lấy lại dép', () => {
  afterEach(cleanup);

  it('has a sandal for every pair that has to come back, and tells them in words as well', () => {
    const { container } = show('heist');
    expect(container.querySelectorAll('.heist-panel__pairs i')).toHaveLength(5);
    expect(container.querySelectorAll('.heist-panel__pairs [data-back="true"]')).toHaveLength(2);
    expect(panel().queryByText('Trong rổ 2/5 đôi')).not.toBeNull();
    expect(panel().queryByText('2/5')).not.toBeNull();
  });

  it('says who is at which post, the player first, and that nobody is at one', () => {
    show('heist');
    const posts = panel().getAllByRole('listitem');
    expect(posts.map((post) => post.textContent)).toEqual([
      `${copy.roles.lures}Bé Rơm`,
      `${copy.roles.watches}${copy.nobody}`,
      `${copy.roles.sneaks}Mình, An`,
      `${copy.roles.waits}Tí`,
    ]);
    expect(posts[1]?.className).toContain('heist-post--empty');
    expect(posts[2]?.className).toContain('heist-post--me');
  });

  it('has the list of who plays, with their points, before a round', () => {
    show('gather');
    const rows = panel().getAllByRole('listitem');
    expect(rows[1]?.textContent).toBe(`${copy.roles.ready}Bé Rơm2`);
    expect(panel().queryByText('2/5')).toBeNull();
  });

  it('shows how much the dogs want the fish to whoever has it, and to nobody else', () => {
    const { rerender } = show('heist');
    expect(screen.queryByRole('meter')).toBeNull();
    rerender(<GamePanel board={board('heist', { post: 'lures', appetite: 0.5 })} />);
    const gauge = screen.getByRole('meter', { name: copy.appetite });
    expect(gauge.getAttribute('aria-valuenow')).toBe('50');
    expect(gauge.getAttribute('aria-valuetext')).toBe(copy.wants.good);
    // Two of the three are at the gate by now: the big one wants more than that.
    const dogs = [...gauge.querySelectorAll('.heist-lure__dog')];
    expect(dogs.map((dog) => [dog.textContent, dog.getAttribute('data-comes')])).toEqual([
      ['Vện', 'false'],
      ['Khoang', 'true'],
      ['Cộc', 'true'],
    ]);
  });

  it('tells too little from just right, and just right from one wave too many', () => {
    expect([0, 0.35, 0.36, 0.82, 0.84, 1].map(standsAt)).toEqual([
      ...['few', 'few', 'good', 'good', 'much', 'much'],
    ]);
  });

  it('has the three dogs by name for whoever keeps watch, in words and not by colour alone', () => {
    show('heist', {
      ...{ post: 'watches', breath: 0 },
      minds: [
        { name: 'Vện', mind: 'asleep' },
        { name: 'Khoang', mind: 'begs' },
        { name: 'Cộc', mind: 'listens' },
      ],
    });
    const dogs = within(screen.getByRole('list', { name: copy.dogs })).getAllByRole('listitem');
    expect(dogs.map((dog) => dog.textContent)).toEqual([
      `Vện${copy.minds.asleep}`,
      `Khoang${copy.minds.begs}`,
      `Cộc${copy.minds.listens}`,
    ]);
    expect(dogs.every((dog) => dog.querySelector('svg') !== null)).toBe(true);
    expect(screen.queryByText(copy.whistle.ready)).not.toBeNull();
  });

  it('says how long it takes until there is breath for another whistle', () => {
    show('heist', { post: 'watches', breath: 4 });
    expect(screen.queryByText('Lấy hơi, 4 giây nữa')).not.toBeNull();
  });
});
