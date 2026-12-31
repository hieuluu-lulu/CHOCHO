// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { YardBoard } from '../../src/game/GameplayHud';
import { PurseBadge } from '../../src/ui/components/PlayPanels';
import { YardPanel } from '../../src/ui/components/YardPanel';
import { stringsOf } from '../../src/ui/strings';

const copy = stringsOf('vi').play.yard;
const MINE: YardBoard = {
  host: null,
  pens: [
    { id: 'chicken', count: 3, room: 5, hungry: true, eggs: 2, nights: 1 },
    { id: 'duck', count: 0, room: 5, hungry: false, eggs: 0, nights: null },
    { id: 'pig', count: 2, room: 2, hungry: false, eggs: 0, nights: null },
  ],
  ...{ brood: null, clean: false, cage: null, tired: null },
};
const show = (more: Partial<YardBoard> = {}, chased = false) =>
  render(<YardPanel board={{ ...MINE, ...more }} chased={chased} />);
const rows = () => screen.getAllByRole('listitem');

describe('the panel of a back yard', () => {
  afterEach(cleanup);

  it('says of each kind how many there are, whether they are hungry, and what lies in the straw', () => {
    show();
    expect(screen.getByRole('complementary', { name: copy.title })).not.toBeNull();
    expect(rows().map((row) => row.querySelector('.visually-hidden')?.textContent)).toEqual([
      'Gà: 3 con, đủ chỗ cho 5. Đang đói. Có 2 trứng trong ổ. 1 đêm nữa lớn.',
      'Vịt: chưa nuôi con nào, đủ chỗ cho 5.',
      'Heo: 2 con, đủ chỗ cho 2. Ăn no rồi. Lớn hết rồi.',
    ]);
    // What is seen is not read out a second time.
    for (const row of rows())
      for (const child of [...row.children].slice(1))
        expect(child.getAttribute('aria-hidden')).toBe('true');
  });

  it('tells the hungry ones from the others by more than their colour', () => {
    show();
    const states = rows().map((row) => row.querySelector('.yard-pen__state')?.textContent);
    expect(states).toEqual([copy.hungry, copy.none, copy.fed]);
    expect(rows()[1]?.querySelector('.yard-pen__age')).toBeNull();
    expect(rows()[1]?.querySelector('.yard-pen__eggs')).toBeNull();
  });

  it('bears the name of the friend whose yard it is, and does not claim to know the age of theirs', () => {
    show({ host: 'Bé Rơm', pens: MINE.pens.map((pen) => ({ ...pen, nights: null })) });
    expect(screen.getByRole('complementary', { name: 'Sân sau nhà Bé Rơm' })).not.toBeNull();
    expect(document.querySelector('.yard-pen__age')).toBeNull();
    expect(rows()[0]?.textContent).not.toContain(copy.spoken.grown);
  });

  it('has a line for a hen that sits on her eggs, and one for pigs that were washed', () => {
    show({ brood: { eggs: 3, nights: 2 }, clean: true });
    expect(screen.queryByText('Ấp 3 trứng, 2 đêm nữa nở')).not.toBeNull();
    expect(screen.queryByText(copy.clean)).not.toBeNull();
    cleanup();
    show({ clean: true, pens: MINE.pens.map((pen) => ({ ...pen, count: 0 })) });
    expect(screen.queryByText(copy.clean)).toBeNull();
  });

  it('shows how tired the pig is that is out, unless that is told already', () => {
    show({ tired: 0.4 });
    expect(screen.getByRole('meter', { name: copy.tired }).getAttribute('aria-valuenow')).toBe(
      '40',
    );
    cleanup();
    show({ tired: 0.4 }, true);
    expect(screen.queryByRole('meter')).toBeNull();
  });
});

describe('the cage beside the purse', () => {
  afterEach(cleanup);
  const purse = (cage: YardBoard['cage']) =>
    render(<PurseBadge amount={5000} fish={0} produce={0} cage={cage} />);

  it('says what is in it, and is not there without one', () => {
    const { container } = purse({ id: 'duck', grown: false, count: 4 });
    expect(within(container).queryByText('Trong lồng: 4 vịt con')).not.toBeNull();
    cleanup();
    purse({ id: 'pig', grown: true, count: 1 });
    expect(screen.queryByText('Trong lồng: 1 con heo lớn')).not.toBeNull();
    cleanup();
    expect(purse(null).container.querySelector('.purse-badge__cage')).toBeNull();
  });
});
