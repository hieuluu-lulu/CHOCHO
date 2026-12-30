// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createValueStore } from '../../src/app/gameStore';
import { PHRASES } from '../../src/data/phrases';
import type { GameBoard } from '../../src/game/GameplayHud';
import { NO_COMPANY, type CompanyView } from '../../src/net/CompanyView';
import { GamePanel } from '../../src/ui/components/GamePanel';
import { RaceGauge } from '../../src/ui/components/RaceGauge';
import { RopeGauge } from '../../src/ui/components/RopeGauge';
import { PhraseBox } from '../../src/ui/components/PhraseBox';
import { strings } from '../../src/ui/strings';

afterEach(cleanup);

function open({ touch = false, sent = true, festive = true } = {}) {
  const company = createValueStore<CompanyView>({ ...NO_COMPANY, phase: 'together', open: true });
  const onPhrase = vi.fn(() => sent);
  const controls = { setStick: vi.fn(), setSprint: vi.fn(), press: vi.fn(), emote: vi.fn() };
  render(
    <>
      <PhraseBox
        source={company}
        controls={controls}
        touch={touch}
        festive={festive}
        onPhrase={onPhrase}
      />
      <button type="button">Tạm dừng</button>
    </>,
  );
  const sheet = (): HTMLElement | null => screen.queryByRole('group');
  /** A key, wherever the keys go right now. True if the game may have it as well. */
  const key = (name: string, code = name, more: KeyboardEventInit = {}): boolean => {
    const heard = vi.fn();
    window.addEventListener('keydown', heard);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: name, code, ...more });
    window.removeEventListener('keydown', heard);
    return heard.mock.calls.length > 0;
  };
  return { company, onPhrase, controls, sheet, key };
}

describe('talking to strangers in xóm chung', () => {
  it('opens a sheet of lines with Enter, and says one with its key and its gesture', () => {
    const { onPhrase, controls, sheet, key } = open();
    // With the sheet away the numbers are the gestures of the game.
    expect(key('1', 'Digit1')).toBe(true);
    expect(onPhrase).not.toHaveBeenCalled();

    expect(key('Enter')).toBe(false);
    expect(sheet()?.children).toHaveLength(PHRASES.length);
    expect(key('w', 'KeyW')).toBe(true);
    expect(key('5', 'Digit5')).toBe(false);
    expect(onPhrase).toHaveBeenCalledExactlyOnceWith(4);
    expect(controls.emote).toHaveBeenCalledExactlyOnceWith('beckon');
    expect(sheet()).toBeNull();
  });

  it('has a key for every line, and shows which', () => {
    const { onPhrase, sheet, key } = open();
    const caps = '1234567890-=`';
    const codes = '1234567890'
      .split('')
      .map((digit) => `Digit${digit}`)
      .concat('Minus', 'Equal', 'Backquote');
    for (const [index, code] of codes.entries()) {
      key('Enter');
      expect(sheet()?.children[index]?.querySelector('kbd')?.textContent).toBe(caps.charAt(index));
      key(caps.charAt(index), code);
      expect(onPhrase).toHaveBeenLastCalledWith(index);
    }
    expect(onPhrase).toHaveBeenCalledTimes(PHRASES.length);
  });

  it('has something to say at Tết that it does not say at any other time', () => {
    const { sheet, key, onPhrase } = open({ festive: false });
    key('Enter');
    expect(sheet()?.children).toHaveLength(PHRASES.length - 1);
    expect(screen.queryByText(strings.village.phrases['new-year'])).toBeNull();
    key('`', 'Backquote');
    expect(onPhrase).not.toHaveBeenCalled();
    cleanup();
    const festive = open();
    festive.key('Enter');
    festive.key('`', 'Backquote');
    expect(festive.onPhrase).toHaveBeenCalledExactlyOnceWith(PHRASES.length - 1);
  });

  it('closes again with Enter, which a button with the keys keeps for itself', () => {
    const { sheet, key } = open();
    key('Enter');
    key('Enter', 'Enter', { repeat: true });
    expect(sheet()).not.toBeNull();
    key('Enter');
    expect(sheet()).toBeNull();
    screen.getByRole('button', { name: 'Tạm dừng' }).focus();
    expect(key('Enter')).toBe(true);
    expect(sheet()).toBeNull();
  });

  it('makes no gesture for what could not be said', () => {
    const { onPhrase, controls, key } = open({ sent: false });
    key('Enter');
    key('1', 'Digit1');
    expect(onPhrase).toHaveBeenCalledOnce();
    expect(controls.emote).not.toHaveBeenCalled();
  });

  it('has a button on a touch screen, and lines to press without keys on them', () => {
    const { onPhrase, controls, sheet } = open({ touch: true });
    fireEvent.click(screen.getByRole('button', { name: strings.village.talk.button }));
    expect(sheet()?.querySelector('kbd')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: strings.village.phrases.wait }));
    expect(onPhrase).toHaveBeenCalledExactlyOnceWith(5);
    expect(controls.emote).toHaveBeenCalledExactlyOnceWith('halt');
    expect(sheet()).toBeNull();
  });

  it('shows what was said last', () => {
    const { company } = open();
    act(() => {
      company.set({
        ...company.getSnapshot(),
        lines: [1, 2, 3, 4, 5].map((id) => ({
          id,
          seat: 1,
          name: 'Na',
          text: `câu ${String(id)}`,
          me: false,
        })),
      });
    });
    const log = screen.getByRole('log');
    expect(log.children).toHaveLength(4);
    expect(log.textContent).not.toContain('câu 1');
    expect(log.textContent).toContain('câu 5');
  });
});

describe('the list of a big game of trốn tìm', () => {
  const board = (count: number): GameBoard => ({
    ...{ game: 'hide', phase: 'seek', seconds: 60 },
    ...{ blind: null, rope: null, race: null, bikes: null, choi: null, heist: null },
    roster: Array.from({ length: count }, (_, who) => ({
      ...{ who, name: who === 1 ? '' : `Bạn ${String(who)}`, role: 'hides' as const },
      ...{ points: who === 1 ? 0 : who, me: who === 1 },
    })),
  });

  it('names everybody while they are few', () => {
    render(<GamePanel board={board(7)} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(7);
  });

  it('names the player and whoever leads among many, and counts the rest', () => {
    render(<GamePanel board={board(16)} />);
    const rows = screen.getAllByRole('listitem').map(({ textContent }) => textContent);
    expect(rows).toHaveLength(7);
    expect(rows[0]).toContain(strings.play.games.me);
    expect(rows[1]).toContain('Bạn 15');
    expect(rows[6]).toBe('và 10 bạn nữa');
  });
});

describe('the rope of kéo co', () => {
  const { efforts, leads } = strings.play.games.tug;

  it('says whose side it is on, and how well the player pulled', () => {
    const { rerender } = render(<RopeGauge rope={{ beat: 0, lead: 0, effort: null }} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain(leads.even);
    expect(screen.getByText(efforts.none)).toBeTruthy();
    rerender(<RopeGauge rope={{ beat: 3, lead: 0.5, effort: 96 }} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain(leads.ahead);
    expect(screen.getByText(efforts.great)).toBeTruthy();
    // Theirs is always the left side.
    expect(document.querySelector<HTMLElement>('.rope-gauge__cloth')?.style.left).toBe('27%');
    rerender(<RopeGauge rope={{ beat: 4, lead: -0.5, effort: 12 }} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain(leads.behind);
    expect(screen.getByText(efforts.poor)).toBeTruthy();
  });
});

describe('the course of đua ghe', () => {
  const { efforts, leads, together } = strings.play.games.race;
  const race = { beat: 0, effort: null, side: 1, mine: 0, theirs: 0, together: false } as const;

  it('says which boat is ahead, and how well the player rowed', () => {
    const { rerender } = render(<RaceGauge race={race} />);
    const course = (): string => screen.getByRole('img').getAttribute('aria-label') ?? '';
    expect(course()).toContain(leads.even);
    expect(screen.getByText(efforts.none)).toBeTruthy();
    rerender(<RaceGauge race={{ ...race, beat: 9, mine: 0.3, theirs: 0.2, effort: 91 }} />);
    expect(course()).toContain(leads.ahead);
    expect(screen.getByText(efforts.great)).toBeTruthy();
    const boats = [...document.querySelectorAll<SVGElement>('.race-gauge__boat')];
    // The player's own is the last one, over the other.
    expect(boats.map(({ style }) => style.left)).toEqual(['20%', '30%']);
    rerender(<RaceGauge race={{ ...race, beat: 10, mine: 0.3, theirs: 0.4, effort: 12 }} />);
    expect(course()).toContain(leads.behind);
    expect(screen.getByText(efforts.poor)).toBeTruthy();
    rerender(<RaceGauge race={{ ...race, beat: 11, effort: 88, together: true }} />);
    expect(screen.getByText(together)).toBeTruthy();
  });
});
