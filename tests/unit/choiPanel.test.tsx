// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ChoiView, GameBoard } from '../../src/game/GameplayHud';
import { ChoiVerse } from '../../src/ui/components/ChoiVerse';
import { GamePanel } from '../../src/ui/components/GamePanel';
import { TimeBadge } from '../../src/ui/components/PlayPanels';
import { stringsOf } from '../../src/ui/strings';

const { cards, rules, struck, barred, roles } = stringsOf('vi').play.games.choi;
const [first, second] = cards.ga.verse;

const QUIET: ChoiView = {
  ...{ card: null, sung: 0, named: false, struck: null, barred: false },
  hand: [
    { card: 'ga', flag: false },
    { card: 'chang', flag: true },
    { card: 'am', flag: false },
  ],
};
const HUTS = ['', 'O Lài', 'Chú Mẹo', 'Bảo'];

function board(phase: GameBoard['phase'], view: Partial<ChoiView>): GameBoard {
  const none = {
    blind: null,
    rope: null,
    score: null,
    race: null,
    bikes: null,
    heist: null,
  } as const;
  return {
    ...{ game: 'choi', phase, seconds: 6, ...none },
    choi: { ...QUIET, ...view },
    roster: HUTS.map((name, who) => ({
      ...{ who, name, points: who, flags: who === 1 ? 2 : who === 0 ? 1 : 0, me: who === 0 },
      role: phase === 'gather' ? 'ready' : who === 3 ? 'waits' : 'plays',
    })),
  };
}

const show = (phase: GameBoard['phase'], view: Partial<ChoiView> = {}) =>
  render(<GamePanel board={board(phase, view)} />);
const paper = (): HTMLElement => screen.getByRole('region', { name: 'Anh Hiệu đang hô' });
const heard = (): string => paper().textContent;

describe('the board of bài chòi', () => {
  afterEach(cleanup);

  it('tells the rules before the first card, to whoever has never played it', () => {
    show('ready');
    for (const words of rules) expect(heard()).toContain(words);
  });

  it('shows a verse line by line, and only then what the card is called', () => {
    const { rerender } = show('call', { card: 'ga', sung: 1 });
    const says = (view: Partial<ChoiView>): string => {
      rerender(<GamePanel board={board('call', { card: 'ga', ...view })} />);
      return heard();
    };
    expect(heard()).toContain(first);
    expect(heard()).not.toContain(second);
    expect(says({ sung: 2 })).toContain(second);
    expect(heard()).not.toContain(cards.ga.name);
    expect(says({ sung: 2, named: true })).toContain(cards.ga.name);
  });

  it('is read out once for each line, not all over again', () => {
    show('call', { card: 'ga', sung: 1 });
    const live = paper().querySelectorAll('[aria-live]');
    expect([...live].map((each) => each.getAttribute('aria-live'))).toEqual(['polite', 'polite']);
    expect([...live].some((each) => each.hasAttribute('aria-atomic'))).toBe(false);
  });

  it('has the three cards of the player, and says which of them have a flag', () => {
    show('call', { card: 'ga', sung: 2 });
    const hand = within(screen.getByRole('list', { name: 'Thẻ của mình' }));
    const names = hand.getAllByRole('img').map((card) => card.getAttribute('aria-label'));
    expect(names).toEqual([
      `${cards.ga.name}, chưa có cờ`,
      `${cards.chang.name}, có cờ rồi`,
      `${cards.am.name}, chưa có cờ`,
    ]);
  });

  it('does not give away that a card is the one that is sung of', () => {
    const { container, rerender } = show('call', { card: 'ga', sung: 2 });
    const called = (): number => container.querySelectorAll('.choi-card--called').length;
    expect(called()).toBe(0);
    rerender(<GamePanel board={board('call', { card: 'ga', sung: 2, named: true })} />);
    expect(called()).toBe(1);
    // Nor does it point to one that is somebody else's, or that has its flag already.
    rerender(<GamePanel board={board('call', { card: 'chang', sung: 2, named: true })} />);
    expect(called()).toBe(0);
  });

  it('says who has struck, and how early', () => {
    const { rerender } = show('call', {
      ...{ card: 'ga', sung: 2 },
      struck: { name: '', me: true, early: true },
    });
    expect(heard()).toContain(struck.me);
    expect(heard()).toContain(struck.early);
    const other = { name: 'O Lài', me: false, early: false };
    rerender(<GamePanel board={board('call', { card: 'ga', sung: 2, struck: other })} />);
    expect(heard()).toContain('O Lài trúng');
    expect(heard()).not.toContain(struck.early);
  });

  it('tells whoever has struck for the wrong card to sit still', () => {
    show('call', { card: 'ga', sung: 1 });
    expect(screen.queryByText(barred)).toBeNull();
    cleanup();
    show('call', { card: 'ga', sung: 1, barred: true });
    expect(screen.queryByText(barred)).not.toBeNull();
  });

  it('counts the flags on every hut, with the hut of the player first', () => {
    show('call', { card: 'ga', sung: 1 });
    const huts = within(screen.getByRole('complementary')).getAllByRole('listitem');
    expect(huts.map((hut) => hut.children[0]?.textContent)).toEqual([
      ...['Mình', 'O Lài', 'Chú Mẹo', 'Bảo'],
    ]);
    const flags = huts.map((hut) => within(hut).queryByRole('img')?.getAttribute('aria-label'));
    expect(flags).toEqual(['1 cờ', '2 cờ', '0 cờ', undefined]);
    expect(huts[3]?.textContent).toContain(roles.waits);
  });

  it('has the list of who plays, with their points, before a round', () => {
    show('gather', { hand: [] });
    const rows = within(screen.getByRole('complementary')).getAllByRole('listitem');
    expect(rows).toHaveLength(HUTS.length);
    expect(rows[1]?.textContent).toBe(`${roles.ready}O Lài1`);
    expect(screen.queryByRole('list', { name: 'Thẻ của mình' })).toBeNull();
  });
});

describe('what is heard from beside the huts', () => {
  afterEach(cleanup);

  it('is the same verse, on a strip of its own', () => {
    const verse = { card: 'am', sung: 2, named: true } as const;
    const { container } = render(<ChoiVerse verse={verse} aside />);
    for (const words of cards.am.verse) expect(heard()).toContain(words);
    expect(heard()).toContain(cards.am.name);
    expect(container.querySelector('.choi-verse--aside')).not.toBeNull();
  });
});

describe('the time of the day', () => {
  afterEach(cleanup);

  it('tells of a fair on the days that have one', () => {
    const time = { part: 'morning', day: 2, fair: true } as const;
    const { rerender } = render(<TimeBadge time={time} />);
    expect(screen.queryByText('Tối nay có hội')).not.toBeNull();
    rerender(<TimeBadge time={{ ...time, day: 3, fair: false }} />);
    expect(screen.queryByText('Tối nay có hội')).toBeNull();
  });
});
