// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createCompassStore,
  createGameStore,
  createHudStore,
  createValueStore,
} from '../../src/app/gameStore';
import { EMPTY_HUD, type GameplayHud, type PastimeView } from '../../src/game/GameplayHud';
import type { GameStatus } from '../../src/game/GameStatus';
import { LESSON_IDS } from '../../src/data/missions';
import type { QualityLevel } from '../../src/data/settings';
import { STORY_FLAGS } from '../../src/data/storyFlags';
import { SettingsStore } from '../../src/game/settings/SettingsStore';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { NO_COMPANY, type CompanyView } from '../../src/net/CompanyView';
import { App } from '../../src/ui/App';
import { strings } from '../../src/ui/strings';
import { ErrorBoundary } from '../../src/ui/components/ErrorBoundary';

let coarsePointer = false;

beforeEach(() => {
  coarsePointer = false;
  vi.stubGlobal('matchMedia', () => ({ matches: coarsePointer }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderApp(
  initial?: GameStatus,
  { invite = null, playerName = 'Bi' }: { invite?: string | null; playerName?: string } = {},
) {
  const store = createGameStore();
  if (initial) store.setStatus(initial);
  const actions = {
    onPlay: vi.fn(),
    onNewGame: vi.fn(),
    onTitle: vi.fn(),
    onPause: vi.fn(),
    onResume: vi.fn(),
    onRespawn: vi.fn(),
    onSay: vi.fn(() => true),
    onPhrase: vi.fn(() => true),
    onStroll: vi.fn(),
    onErase: vi.fn(),
    onRetry: vi.fn(),
    onReload: vi.fn(),
    onCreateRoom: vi.fn(),
    onJoinRoom: vi.fn(),
    onLeaveRoom: vi.fn(),
  };
  const company = createValueStore<CompanyView>(NO_COMPANY);
  const names = createValueStore(playerName);
  /** What the room would tell the UI. */
  const meet = (view: Partial<CompanyView>): void => {
    act(() => {
      company.set({ ...NO_COMPANY, ...view });
    });
  };
  const controls = { setStick: vi.fn(), setSprint: vi.fn(), press: vi.fn(), emote: vi.fn() };
  const hud = createHudStore();
  const compass = createCompassStore();
  const progress = new ProgressSystem();
  // Settings as the game keeps them, without a browser to store them in.
  const settings = new SettingsStore(null);
  const quality = { level: 'high' as QualityLevel, listeners: new Set<() => void>() };
  /** The level of quality that `auto` has settled on changes. */
  const useQuality = (level: QualityLevel): void => {
    act(() => {
      quality.level = level;
      for (const listener of quality.listeners) listener();
    });
  };
  /** Publishes what the game would: the given parts of the play, the rest as at the start. */
  const play = (parts: Partial<GameplayHud>): void => {
    act(() => {
      hud.setHud({ ...EMPTY_HUD, ...parts });
    });
  };
  render(
    <App
      status={store}
      controls={controls}
      hud={hud}
      compass={compass}
      company={company}
      invite={invite}
      playerName={names}
      onRename={(name) => {
        names.set(name);
      }}
      progress={progress}
      settings={settings}
      quality={{
        getSnapshot: () => quality.level,
        subscribe: (listener) => {
          quality.listeners.add(listener);
          return () => quality.listeners.delete(listener);
        },
      }}
      onWear={(id) => {
        progress.wear(id);
      }}
      onRenamePuppy={(name) => {
        progress.puppy.rename(name);
      }}
      onSettings={(change) => {
        settings.update(change);
      }}
      {...actions}
    />,
  );
  return { store, controls, hud, compass, progress, settings, useQuality, play, meet, ...actions };
}

describe('App', () => {
  it('follows the store from booting through loading to running', () => {
    const { store } = renderApp();
    // Booting already shows the bar, still empty.
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
    expect(screen.getByText('0%')).toBeTruthy();

    act(() => {
      store.setStatus({ phase: 'loading', progress: 0.25 });
    });
    const progress = screen.getByRole('progressbar', { name: 'Đang dọn đường vào xóm…' });
    expect(progress.getAttribute('aria-valuenow')).toBe('25');
    expect(progress.getAttribute('aria-valuemin')).toBe('0');
    expect(progress.getAttribute('aria-valuemax')).toBe('100');
    expect(progress.querySelector<HTMLElement>('.progress__fill')?.style.width).toBe('25%');
    expect(screen.getByText('25%')).toBeTruthy();
    expect(screen.getByText(/ngoài đời hãy để các bạn chó yên bình/)).toBeTruthy();

    // The number is a whole percentage, and it is the bar that speaks for it.
    act(() => {
      store.setStatus({ phase: 'loading', progress: 0.676 });
    });
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('68');
    expect(screen.getByText('68%').getAttribute('aria-hidden')).toBe('true');

    act(() => {
      store.setStatus({ phase: 'loading', progress: 1 });
    });
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
    expect(screen.getByText('100%')).toBeTruthy();

    act(() => {
      store.setStatus({ phase: 'running' });
    });
    // The loading screen is gone; the HUD's own announcements, the people of the village who may
    // call something out, the camera and the postcards have nothing to say yet.
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/ngoài đời/)).toBeNull();
    const regions = screen.getAllByRole('status');
    expect(regions).toHaveLength(5);
    for (const region of regions) expect(region.textContent).toBe('');
  });

  it('offers a focused resume button when paused', () => {
    const { onResume, onRespawn } = renderApp({ phase: 'paused' });
    const button = screen.getByRole('button', { name: 'Tiếp tục' });
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(onResume).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Về điểm an toàn' }));
    expect(onRespawn).toHaveBeenCalledOnce();
  });

  it('lists the controls of the input device in use', () => {
    renderApp({ phase: 'paused' });
    const list = screen.getByLabelText('Điều khiển');
    expect([...list.querySelectorAll('kbd')].slice(0, 4).map((key) => key.textContent)).toEqual([
      'W',
      'A',
      'S',
      'D',
    ]);
    expect(list.textContent).toContain('Về điểm an toàn');
  });

  it('keeps its hints while open, so no button moves away from under a press', () => {
    const { store } = renderApp({ phase: 'paused' });
    const hints = (): string => screen.getByLabelText('Điều khiển').textContent;
    firePointer(screen.getByRole('button', { name: 'Tiếp tục' }), 'pointerdown', {
      pointerType: 'touch',
    });
    expect(hints()).toContain('Space');

    // The next time it opens, it lists the controls of the device used last.
    act(() => {
      store.setStatus({ phase: 'running' });
    });
    act(() => {
      store.setStatus({ phase: 'paused' });
    });
    expect(hints()).toContain('Cần trái');
    expect(hints()).not.toContain('Space');
  });

  it('hints at the desktop controls while playing', () => {
    renderApp({ phase: 'running' });
    expect(document.querySelector('.hud-hint')?.textContent).toMatch(/Esc.*tạm dừng/);
  });

  it('shows the key that throws and how many sandals are left, and the saddle keys when riding', () => {
    const { play } = renderApp({ phase: 'running' });
    play({ sandals: 2 });
    const kit = (): string => document.querySelector('.kit')?.textContent ?? '';
    expect(kit()).toBe('FNém dép×2Ném dép, còn 2 chiếc');
    expect(document.querySelector('.kit__spent')).toBeNull();
    play({ sandals: 0, riding: true });
    expect(kit()).toMatch(/^SpaceXuống xeEChuôngFNém dép×0/);
    expect(document.querySelector('.kit__spent')).not.toBeNull();
  });

  it('always offers a pause button and shows touch controls only for touch', () => {
    const { onPause } = renderApp({ phase: 'running' });
    fireEvent.click(screen.getByRole('button', { name: 'Tạm dừng' }));
    expect(onPause).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Nhảy' })).toBeNull();

    firePointer(document.body, 'pointerdown', { pointerType: 'touch' });
    expect(screen.getByRole('button', { name: 'Nhảy' })).toBeTruthy();
    firePointer(document.body, 'pointerdown', { pointerType: 'mouse' });
    expect(screen.queryByRole('button', { name: 'Nhảy' })).toBeNull();
  });

  it('offers a reload while the graphics context recovers', () => {
    const { onReload } = renderApp({ phase: 'recovering' });
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại trang' }));
    expect(onReload).toHaveBeenCalledOnce();
  });

  it.each<[GameStatus, RegExp]>([
    [{ phase: 'error', failure: { kind: 'webgl-unavailable' } }, /WebGL 2/],
    [{ phase: 'error', failure: { kind: 'asset', path: 'textures/a.png' } }, /textures\/a\.png/],
    [{ phase: 'error', failure: { kind: 'unexpected', message: 'boom' } }, /boom/],
  ])('explains failure %j and offers a retry', (status, text) => {
    const { onRetry } = renderApp(status);
    expect(screen.getByRole('alertdialog').textContent).toMatch(text);
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe('play HUD', () => {
  it('shows the points and says nothing else while nothing is going on', () => {
    const { play } = renderApp({ phase: 'running' });
    const badge = (): Element | null => document.querySelector('.score-badge');
    // The sentence is for a screen reader, the bare number for the eye. A paragraph cannot be
    // given a name with aria-label, so the badge does not try.
    expect(screen.getByText('Điểm: 0').className).toBe('visually-hidden');
    expect(badge()?.getAttribute('aria-label')).toBeNull();
    expect(badge()?.querySelector('span[aria-hidden="true"]')?.textContent).toBe('0');
    const regions = screen.getAllByRole('status');
    expect(regions).toHaveLength(5);
    for (const region of regions) expect(region.textContent).toBe('');
    play({ score: 250 });
    expect(screen.getByText('Điểm: 250')).toBeTruthy();
    expect(badge()?.querySelector('span[aria-hidden="true"]')?.textContent).toBe('250');
  });

  it('has people call out to the player, and shows a bowl that empties once they are hungry', () => {
    const { play } = renderApp({ phase: 'running' });
    expect(document.querySelector('.hunger-badge')).toBeNull();
    play({ word: { who: 'ba', line: 'greens', tone: 'cross' }, hunger: 0.4 });
    expect(document.querySelector('.word--cross')?.textContent).toMatch(/^Bà cụ.*rau/);
    expect(document.querySelector('.hunger-badge')?.textContent).toContain('40');
    play({ word: null, hunger: null });
    expect(document.querySelector('.word')).toBeNull();
    expect(document.querySelector('.hunger-badge')).toBeNull();
  });

  it('prompts with the key and what it does to whom', () => {
    const { play } = renderApp({ phase: 'running' });
    expect(document.querySelector('.prompt')).toBeNull();
    play({ prompt: { action: 'tease', target: 'Vàng' } });
    const prompt = document.querySelector('.prompt');
    expect(prompt?.textContent).toBe('EChọc Vàng');
    expect(prompt?.querySelector('kbd')?.textContent).toBe('E');
    play({ prompt: { action: 'read', target: 'village-board' } });
    expect(document.querySelector('.prompt')?.textContent).toBe('EĐọc bảng tin');
  });

  it('turns the touch interact button into what it would do', () => {
    coarsePointer = true;
    const { play, controls } = renderApp({ phase: 'running' });
    expect(screen.getByRole('button', { name: 'Chào' })).toBeTruthy();
    play({ prompt: { action: 'tease', target: 'Mực' } });
    expect(screen.queryByRole('button', { name: 'Chào' })).toBeNull();
    const button = screen.getByRole('button', { name: 'Chọc' });
    // No key to press on a touch screen: the prompt only names whom.
    expect(document.querySelector('.prompt')?.textContent).toBe('Chọc Mực');
    firePointer(button, 'pointerdown', {});
    expect(controls.press).toHaveBeenCalledWith('interact');
    play({ prompt: { action: 'close', target: 'village-board' } });
    expect(screen.getByRole('button', { name: 'Đóng' })).toBeTruthy();
    play({ prompt: { action: 'mount', target: 'bicycle' } });
    expect(screen.getByRole('button', { name: 'Lên xe' })).toBeTruthy();
    expect(document.querySelector('.prompt')?.textContent).toBe('Lên xe đạp');
  });

  it('says what the buttons do from the saddle, and how many sandals are left to throw', () => {
    coarsePointer = true;
    const { play, controls } = renderApp({ phase: 'running' });
    play({ sandals: 2 });
    const thrower = screen.getByRole('button', { name: 'Ném dép, còn 2 chiếc' });
    expect(thrower.textContent).toBe('Ném2');
    expect(thrower.className).not.toContain('touch-button--empty');
    firePointer(thrower, 'pointerdown', {});
    expect(controls.press).toHaveBeenLastCalledWith('throw');
    // No keys on a touch screen, so no list of them either.
    expect(document.querySelector('.kit')).toBeNull();

    play({ sandals: 0, riding: true });
    expect(screen.getByRole('button', { name: 'Ném dép, còn 0 chiếc' }).className).toContain(
      'touch-button--empty',
    );
    // The jump button gets the rider off, and the wave is a ring of the bell.
    expect(screen.queryByRole('button', { name: 'Nhảy' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Chào' })).toBeNull();
    firePointer(screen.getByRole('button', { name: 'Xuống xe' }), 'pointerdown', {});
    expect(controls.press).toHaveBeenLastCalledWith('jump');
    firePointer(screen.getByRole('button', { name: 'Chuông' }), 'pointerdown', {});
    expect(controls.press).toHaveBeenLastCalledWith('interact');
    play({ sandals: 0, riding: true, prompt: { action: 'ring', target: 'Vàng' } });
    expect(screen.getByRole('button', { name: 'Chuông' }).className).toContain(
      'touch-button--ready',
    );
    expect(document.querySelector('.prompt')?.textContent).toBe('Bấm chuông chọc Vàng');
  });

  it("passes on a dog's warning, then announces the chase with its time", () => {
    const { play } = renderApp({ phase: 'running' });
    play({ warning: { dog: 'Vàng', teased: false } });
    const [status] = screen.getAllByRole('status');
    expect(status?.textContent).toMatch(/Vàng đang gầm gừ.*Lùi ra xa/);
    // Teased, it comes whatever the player does: the banner no longer says that backing off helps.
    play({ warning: { dog: 'Vàng', teased: true } });
    expect(status?.textContent).toMatch(/Vàng đang gầm gừ.*chạy ngay đi/);
    expect(status?.textContent).not.toContain('Lùi ra xa');

    play({ encounter: { kind: 'escape', dog: 'Vàng', secondsLeft: 9 } });
    expect(status?.textContent).toMatch(/Vàng đuổi kìa! Chạy đi!.*cổng làng.*Còn 9 giây/);
    play({ encounter: { kind: 'escape', dog: 'Vàng', secondsLeft: 8 } });
    expect(status?.textContent).toContain('Còn 8 giây');
    // The countdown itself is not read out every second.
    expect(status?.querySelector('[aria-live="off"]')?.textContent).toBe('Còn 8 giây');
  });

  it('counts the markers of a dog being followed', () => {
    const { play } = renderApp({ phase: 'running' });
    play({
      encounter: { kind: 'pursuit', dog: 'Mực', secondsLeft: 21, collected: 3, total: 8 },
    });
    const [status] = screen.getAllByRole('status');
    expect(status?.textContent).toMatch(
      /Đuổi theo Mực!.*dấu chân vàng.*Dấu chân 3\/8.*Còn 21 giây/,
    );
  });

  it.each<[GameplayHud['result'], RegExp, string]>([
    [
      { outcome: 'escaped-safe', dog: 'Vàng', run: null, score: 100, points: 100, best: 100 },
      /An toàn rồi!.*Vàng không đuổi ra khỏi cổng làng.*\+100 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'escaped-tired', dog: 'Vàng', run: null, score: 110, points: 0, best: 130 },
      /Thoát rồi!.*Được 110 điểm\. Kỷ lục của bạn vẫn là 130/,
      'toast--won',
    ],
    [
      { outcome: 'escaped-tired', dog: 'Vàng', run: null, score: 145, points: 15, best: 145 },
      /Thoát rồi!.*\+15 điểm.*Kỷ lục mới: 145 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'escaped-lost', dog: 'Vàng', run: null, score: 100, points: 100, best: 100 },
      /Cắt đuôi thành công!.*Vàng tìm mãi không thấy.*\+100 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'escaped-outran', dog: 'Vàng', run: null, score: 100, points: 100, best: 100 },
      /Chạy nhanh quá!.*Vàng không dám đuổi xa nhà.*\+100 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'escaped-distracted', dog: 'Vàng', run: null, score: 105, points: 105, best: 105 },
      /Dép bay cứu nguy!.*Vàng mải ngửi chiếc dép.*\+105 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'caught', dog: 'Vàng', run: null, score: 0, points: 0, best: 0 },
      /Bị Vàng đớp rách quần rồi!.*chỉ đớp cái quần/,
      'toast--lost',
    ],
    [
      { outcome: 'pursuit-complete', dog: 'Mực', run: null, score: 150, points: 150, best: 150 },
      /Theo kịp Mực rồi!.*\+150 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'pursuit-timeout', dog: 'Mực', run: null, score: 0, points: 0, best: 0 },
      /Hết giờ mất rồi!/,
      'toast--lost',
    ],
    [
      { outcome: 'pursuit-left', dog: 'Mực', run: null, score: 0, points: 0, best: 0 },
      /Bỏ cuộc giữa chừng.*Mực thôi không chơi nữa/,
      'toast--lost',
    ],
    [
      { outcome: 'forfeit', dog: 'Mực', run: null, score: 0, points: 0, best: 0 },
      /Về điểm an toàn.*không tính điểm/,
      'toast--lost',
    ],
  ])('tells how an encounter ended: %j', (result, text, tone) => {
    const { play } = renderApp({ phase: 'running' });
    play({ result });
    const toast = document.querySelector('.toast');
    expect(toast?.textContent).toMatch(text);
    expect(toast?.className).toContain(tone);
    expect(toast?.textContent.includes('+') ?? false).toBe((result?.points ?? 0) > 0);
    play({ result: null });
    expect(document.querySelector('.toast')).toBeNull();
  });

  it('opens the notice the player reads, and nothing for one it does not know', () => {
    const { play } = renderApp({ phase: 'running' });
    play({ notice: 'village-board' });
    const card = screen.getByRole('region', { name: 'Bảng tin Xóm Quẹo' });
    expect(card.querySelectorAll('li')).toHaveLength(13);
    expect(card.textContent).toContain('cổng làng');
    // The one rule that matters most about the sandals.
    expect(card.textContent).toContain('không bao giờ trúng chó');
    expect(card.className).toBe('notice-card');
    play({ notice: 'no-such-notice' });
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('shows the postcard with its picture, signed, and says how to put it away', () => {
    const { play } = renderApp({ phase: 'running' });
    play({ notice: 'postcard', prompt: { action: 'close', target: 'postcard' } });
    const card = screen.getByRole('region', { name: 'Xóm Quẹo, một chiều hè' });
    expect(card.className).toBe('notice-card notice-card--postcard');
    expect(card.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(card.textContent).toMatch(/Mai lại qua hí!Bác Tư, Tí và Na$/);
    expect(document.querySelector('.prompt')?.textContent).toBe('ECất vào sổ tay');
  });

  it('offers a run by its name, counts its markers and says how it went', () => {
    const { play } = renderApp({ phase: 'running' });
    play({ prompt: { action: 'run', target: 'shortcut-run' } });
    expect(document.querySelector('.prompt')?.textContent).toBe('EXuất phát: Chạy đường tắt');
    const [status] = screen.getAllByRole('status');
    const run = { kind: 'run', secondsLeft: 31, total: 10 } as const;
    play({ encounter: { ...run, run: 'shortcut-run', collected: 4 } });
    expect(status?.textContent).toMatch(/Chạy đường tắt!.*lá cờ vàng.*Cờ 4\/10.*Còn 31 giây/);
    play({
      encounter: { ...run, run: 'bell-ride', collected: 2 },
      prompt: { action: 'bell', target: 'bell-ride' },
    });
    expect(status?.textContent).toMatch(/Thử chuông.*bấm chuông.*Chuông 2\/10/);
    expect(document.querySelector('.prompt')?.textContent).toBe('EBấm chuông!');
    const result = { dog: '', run: 'bell-ride', score: 160, points: 160, best: 160 } as const;
    play({ result: { ...result, outcome: 'run-complete' } });
    const toast = document.querySelector('.toast');
    expect(toast?.className).toContain('toast--won');
    expect(toast?.textContent).toMatch(/Về đích rồi!Thử chuông xe đạp: .*\+160 điểm/);
    play({ result: { ...result, outcome: 'run-timeout', score: 0, points: 0, best: 0 } });
    expect(document.querySelector('.toast')?.textContent).toMatch(/Hết giờ mất rồi!.*cột cờ/);
  });

  it('names the key that winds in the kite, and has a button for it on a touch screen', () => {
    const kite: PastimeView = {
      id: 'kite',
      line: 'climb',
      count: 9,
      total: 12,
      gauge: 0.2,
      other: 'reel',
    };
    const desktop = renderApp({ phase: 'running' });
    desktop.play({ pastime: kite });
    expect(document.querySelector('.banner__other')?.textContent).toBe('FCuốn dây thu diều về');
    desktop.play({ pastime: { ...kite, line: 'reel', other: null } });
    expect(document.querySelector('.banner__other')).toBeNull();
    cleanup();

    coarsePointer = true;
    const { play, controls } = renderApp({ phase: 'running' });
    play({ pastime: kite });
    // No key to name there: the button of the sandals does it.
    expect(document.querySelector('.banner__other')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Ném dép/ })).toBeNull();
    firePointer(screen.getByRole('button', { name: 'Thu diều' }), 'pointerdown', {});
    expect(controls.press).toHaveBeenLastCalledWith('throw');
  });

  it('has touch buttons that start a run and ring the bell at its markers', () => {
    coarsePointer = true;
    const { play, controls } = renderApp({ phase: 'running' });
    play({ prompt: { action: 'run', target: 'shortcut-run' } });
    const start = screen.getByRole('button', { name: 'Xuất phát' });
    expect(start.className).toContain('touch-button--ready');
    firePointer(start, 'pointerdown', {});
    expect(controls.press).toHaveBeenLastCalledWith('interact');
    play({ riding: true, prompt: { action: 'bell', target: 'bell-ride' } });
    expect(screen.getByRole('button', { name: 'Chuông' }).className).toContain(
      'touch-button--ready',
    );
  });

  it('hangs the notice clear of the on-screen controls on a touch screen', () => {
    coarsePointer = true;
    const { play } = renderApp({ phase: 'running' });
    play({ notice: 'village-board' });
    const card = screen.getByRole('region', { name: 'Bảng tin Xóm Quẹo' });
    expect(card.className).toBe('notice-card notice-card--touch');
  });

  it('keeps the play out of the pause menu', () => {
    const { play, store } = renderApp({ phase: 'running' });
    play({ score: 100, encounter: { kind: 'escape', dog: 'Vàng', secondsLeft: 5 } });
    act(() => {
      store.setStatus({ phase: 'paused' });
    });
    expect(screen.queryByText('Điểm: 100')).toBeNull();
    expect(screen.queryAllByRole('status')).toHaveLength(0);
    // Back in the game, it is all still there.
    act(() => {
      store.setStatus({ phase: 'running' });
    });
    expect(screen.getByText('Điểm: 100')).toBeTruthy();
    expect(screen.getAllByRole('status')[0]?.textContent).toContain('Vàng đuổi kìa');
  });
});

describe('the compass', () => {
  const turnOf = (selector: string): number => {
    const turn = document.querySelector(selector)?.getAttribute('transform') ?? '';
    return Number(/rotate\(([-\d.]+)/.exec(turn)?.[1]);
  };

  it('is a dial with north on it, and nothing more while the mission leads nowhere', () => {
    renderApp({ phase: 'running' });
    const dial = screen.getByRole('img', { name: 'La bàn' });
    expect(dial.querySelector('.compass__north')?.textContent).toBe('B');
    expect(dial.querySelector('.compass__target')).toBeNull();
    expect(dial.querySelector('.compass__distance')).toBeNull();
  });

  it('turns north with the camera and points at where the mission leads, with the distance', () => {
    const { compass } = renderApp({ phase: 'running' });
    // Looking west, with the target due north, 25 m off: north and the target are to the right.
    act(() => {
      compass.setCompass({
        heading: Math.PI / 2,
        target: { bearing: 0, distance: 25 },
        home: null,
        friends: [],
      });
    });
    const dial = screen.getByRole('img', { name: 'La bàn: mục tiêu ở bên phải, cách 25 mét' });
    expect(turnOf('.compass g')).toBeCloseTo(90);
    expect(turnOf('.compass__target')).toBeCloseTo(90);
    expect(dial.querySelector('.compass__distance')?.textContent).toBe('25 m');

    // Looking north, with the target behind and to the left.
    act(() => {
      compass.setCompass({
        heading: 0,
        target: { bearing: (Math.PI * 3) / 4, distance: 7 },
        home: null,
        friends: [],
      });
    });
    expect(screen.getByRole('img', { name: /phía sau bên trái, cách 7 mét/ })).toBeTruthy();
    expect(turnOf('.compass g')).toBeCloseTo(0);
    expect(turnOf('.compass__target')).toBeCloseTo(-135);
  });

  it('has a house on its rim towards home, and says how far that is while nothing else leads', () => {
    const { compass } = renderApp({ phase: 'running' });
    const show = (target: { bearing: number; distance: number } | null): void => {
      act(() => {
        // Home lies due west, and the player looks north: a quarter turn to the left.
        compass.setCompass({
          ...{ heading: 0, friends: [], target },
          home: { bearing: Math.PI / 2, distance: 40 },
        });
      });
    };
    show(null);
    const dial = screen.getByRole('img', { name: 'La bàn. Nhà mình ở bên trái, cách 40 mét' });
    const house = dial.querySelector('.compass__home');
    expect(house?.parentElement?.getAttribute('transform')).toBe('rotate(-90 24 24)');
    // It stands upright all the same.
    expect(house?.getAttribute('transform')).toContain('rotate(90 24');
    expect(dial.querySelector('.compass__distance')?.textContent).toBe('40 m');
    expect(dial.querySelector('.compass__house')).toBeTruthy();

    show({ bearing: 0, distance: 25 });
    expect(dial.getAttribute('aria-label')).toBe(
      'La bàn: mục tiêu ở phía trước, cách 25 mét. Nhà mình ở bên trái, cách 40 mét',
    );
    expect(dial.querySelector('.compass__distance')?.textContent).toBe('25 m');
    expect(dial.querySelector('.compass__house')).toBeNull();
    expect(dial.querySelectorAll('.compass__home')).toHaveLength(1);
  });

  it('names all eight ways, and belongs to the game alone', () => {
    const { compass, store } = renderApp({ phase: 'running' });
    const ways: string[] = [];
    for (let eighth = 0; eighth < 8; eighth += 1) {
      act(() => {
        compass.setCompass({
          heading: 0,
          friends: [],
          target: { bearing: (eighth * Math.PI) / 4, distance: 9 },
          home: null,
        });
      });
      ways.push(document.querySelector('.compass')?.getAttribute('aria-label') ?? '');
    }
    expect(new Set(ways).size).toBe(8);
    expect(ways[0]).toContain('phía trước, cách');
    expect(ways[6]).toContain('bên phải, cách');
    act(() => {
      store.setStatus({ phase: 'paused' });
    });
    expect(document.querySelector('.compass')).toBeNull();
  });
});

describe('a talk', () => {
  const line = { speaker: 'ti', line: 'intro-1', emotion: 'happy', last: false } as const;

  it('offers to talk to somebody by their name', () => {
    const { play } = renderApp({ phase: 'running' });
    play({ prompt: { action: 'talk', target: 'bac-tu' } });
    expect(document.querySelector('.prompt')?.textContent).toBe('ENói chuyện với Bác Tư');
  });

  it('shows who speaks and what they say, with the keys that go on and skip', () => {
    const { play, controls } = renderApp({ phase: 'running' });
    expect(document.querySelector('.dialogue')).toBeNull();
    play({
      dialogue: line,
      objective: { mission: 'first-steps', done: 0, total: 5, lesson: 'walk', waits: false },
    });
    const box = document.querySelector('.dialogue');
    expect(box?.className).toContain('dialogue--ti');
    expect(box?.querySelector('.dialogue__name')?.textContent).toBe('Tí nói:');
    expect(box?.querySelector('.dialogue__line')?.textContent).toContain('Xóm Mình Có Gì Vui?');
    // Read out as it changes, the buttons are not.
    expect(box?.querySelector('[aria-live="polite"]')?.textContent).toContain('Tí nói:');
    expect(box?.querySelector('.portrait')?.getAttribute('aria-hidden')).toBe('true');
    // The talk has the screen: no mission, no list of keys for walking about.
    expect(document.querySelector('.objective')).toBeNull();
    expect(document.querySelector('.hud-hint')).toBeNull();
    expect(document.querySelector('.kit')).toBeNull();

    // The keycaps are for the eye: a screen reader hears what the buttons do.
    const next = screen.getByRole('button', { name: 'Tiếp' });
    expect(next.querySelector('kbd')?.textContent).toBe('E');
    fireEvent.click(next);
    expect(controls.press).toHaveBeenLastCalledWith('interact');
    const skip = screen.getByRole('button', { name: 'Bỏ qua' });
    expect(skip.querySelector('kbd')?.textContent).toBe('Q');
    fireEvent.click(skip);
    expect(controls.press).toHaveBeenLastCalledWith('skip');

    play({ dialogue: { speaker: 'na', line: 'intro-6', emotion: 'worried', last: true } });
    expect(document.querySelector('.dialogue--na .dialogue__name')?.textContent).toBe('Na nói:');
    expect(screen.getByRole('button', { name: 'Xong' })).toBeTruthy();
    play({});
    expect(document.querySelector('.dialogue')).toBeNull();
    expect(document.querySelector('.hud-hint')).not.toBeNull();
  });

  it('draws a face for everybody who speaks, in every mood', () => {
    const { play } = renderApp({ phase: 'running' });
    const faces = new Set<string>();
    for (const speaker of ['ti', 'na', 'bac-tu'] as const) {
      for (const emotion of [
        'happy',
        'worried',
        'surprised',
        'annoyed',
        'curious',
        null,
      ] as const) {
        // Drawn anew each time: what is only changed keeps its attributes in another order.
        play({ dialogue: null });
        play({ dialogue: { ...line, speaker, emotion } });
        faces.add(document.querySelector('.portrait')?.innerHTML ?? '');
      }
    }
    // No mood without a face of its own; no mood at all looks friendly.
    expect(faces.size).toBe(15);
    expect(faces.has('')).toBe(false);
  });

  it("puts the game's buttons away on a touch screen, and has its own without keys", () => {
    coarsePointer = true;
    const { play, controls } = renderApp({ phase: 'running' });
    const pad = (): Element | null => document.querySelector('.touch-controls');
    expect(pad()?.hasAttribute('hidden')).toBe(false);
    play({ dialogue: line });
    expect(pad()?.hasAttribute('hidden')).toBe(true);
    expect(document.querySelector('.dialogue kbd')).toBeNull();
    // Like the game's buttons they answer the touch itself, once, not its release.
    const next = screen.getByRole('button', { name: 'Tiếp' });
    firePointer(next, 'pointerdown', {});
    fireEvent.click(next, { detail: 1 });
    expect(controls.press.mock.calls).toEqual([['interact']]);
    firePointer(screen.getByRole('button', { name: 'Bỏ qua' }), 'pointerdown', {});
    expect(controls.press).toHaveBeenLastCalledWith('skip');
    // The sprint toggle survives the talk: the buttons were hidden, not thrown away.
    play({});
    expect(pad()?.hasAttribute('hidden')).toBe(false);
    play({ prompt: { action: 'talk', target: 'na' } });
    expect(screen.getByRole('button', { name: 'Nói' })).toBeTruthy();
    expect(document.querySelector('.prompt')?.textContent).toBe('Nói chuyện với Na');
  });
});

describe('progress', () => {
  const objective = {
    mission: 'first-steps',
    done: 1,
    total: 5,
    lesson: 'look',
    waits: false,
  } as const;

  it('points to the current mission, and says how for the device in use', () => {
    const { play } = renderApp({ phase: 'running' });
    play({ objective });
    const panel = screen.getByRole('region', { name: 'Nhiệm vụ' });
    expect(panel.textContent).toMatch(/Làm quen với xóm.*Bấm chuột.*1\/5/);
    firePointer(document.body, 'pointerdown', { pointerType: 'touch' });
    expect(panel.textContent).toMatch(/Kéo màn hình/);
    // One thing to do needs no count.
    const next = { mission: 'follow-muc', done: 0, total: 1, lesson: null, waits: false };
    play({ objective: next });
    expect(panel.textContent).not.toContain('0/1');
    // One that goes on tomorrow sends the player home to bed.
    play({ objective: { ...next, mission: 'story-photo', total: 2, waits: true } });
    expect(panel.textContent).toMatch(/Hết một ngày rồi.*Về nhà ngủ/);
    expect(panel.textContent).not.toContain('0/2');
  });

  it('shows what time of the day it is, and tells of a new one', () => {
    const { play } = renderApp({ phase: 'running' });
    expect(document.querySelector('.time-badge')).toBeNull();
    play({ time: { part: 'morning', day: 1, fair: false } });
    const badge = document.querySelector('.time-badge');
    expect(badge?.textContent).toBe('SángNgày 1');
    play({
      time: { part: 'night', day: 2, fair: false },
      news: { kind: 'day', turn: 'night', day: 2 },
    });
    expect(badge?.textContent).toBe('ĐêmNgày 2');
    expect(badge?.className).toContain('time-badge--dark');
    expect(document.querySelector('.toast--news')?.textContent).toMatch(
      /Khuya rồi.*vào tận nhà mà gọi/,
    );
    play({ news: { kind: 'day', turn: 'morning', day: 3 } });
    expect(document.querySelector('.toast--news')?.textContent).toMatch(/Sáng rồi.*Ngày thứ 3/);
  });

  it.each<Partial<GameplayHud>>([
    { warning: { dog: 'Vàng', teased: false } },
    { encounter: { kind: 'escape', dog: 'Vàng', secondsLeft: 9 } },
    { result: { outcome: 'caught', dog: 'Vàng', run: null, score: 0, points: 0, best: 0 } },
    { news: { kind: 'place', id: 'shop', points: 10 } },
    { notice: 'village-board' },
  ])('takes the mission off while something else speaks: %j', (parts) => {
    const { play } = renderApp({ phase: 'running' });
    play({ objective, ...parts });
    expect(screen.queryByRole('region', { name: 'Nhiệm vụ' })).toBeNull();
  });

  it.each<[GameplayHud['news'], RegExp]>([
    [
      { kind: 'keepsake', id: 'kite', points: 20, found: 3, total: 10 },
      /Nhặt được Diều giấy!.*Kỷ vật 3\/10.*\+20 điểm/,
    ],
    [{ kind: 'place', id: 'lotus-pond', points: 10 }, /Khám phá: Ao sen.*\+10 điểm/],
    [{ kind: 'mission', id: 'keepsakes', points: 100 }, /Xong nhiệm vụ: Kỷ vật tuổi thơ.*\+100/],
    [{ kind: 'outfit', id: 'lotus' }, /Có đồ mới: Nón lá sen/],
    [{ kind: 'save', health: 'recovered' }, /Bản lưu bị hỏng một phần/],
    [{ kind: 'save', health: 'unavailable' }, /không cho lưu/],
    [{ kind: 'save', health: 'newer' }, /phiên bản mới hơn/],
  ])('announces %j', (news, text) => {
    const { play } = renderApp({ phase: 'running' });
    play({ news });
    expect(screen.getAllByRole('status')[1]?.textContent).toMatch(text);
  });

  it('counts the keepsakes beside the points', () => {
    const { play } = renderApp({ phase: 'running' });
    play({ keepsakes: { found: 3, total: 10 } });
    expect(screen.getByText('Kỷ vật: 3 trên 10')).toBeTruthy();
  });

  function openJournal() {
    const app = renderApp({ phase: 'paused' });
    act(() => {
      app.progress.collect('kite');
      for (const id of ['shop', 'banyan', 'tea-stall', 'village-gate'] as const)
        app.progress.discover(id);
      app.progress.recordChallenge('vang', 130);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sổ tay' }));
    return app;
  }

  it('gives the puppy another name, from the journal', () => {
    const { progress } = openJournal();
    expect(screen.queryByRole('region', { name: 'Thú cưng' })).toBeNull();
    act(() => {
      progress.puppy.adopt('inky', 'dau');
    });
    expect(screen.getByRole('region', { name: 'Thú cưng' }).textContent).toContain('Đậu');
    fireEvent.click(screen.getByRole('button', { name: 'Đổi tên' }));
    screen.getByRole('dialog', { name: 'Đổi tên cho Đậu' });
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Tên mới của bé' });
    expect([input.value, document.activeElement]).toEqual(['Đậu', input]);
    const done = screen.getByRole<HTMLButtonElement>('button', { name: 'Gọi vậy nha' });
    fireEvent.change(input, { target: { value: '  ' } });
    expect(done.disabled).toBe(true);
    fireEvent.change(input, { target: { value: 'Bông Xù' } });
    fireEvent.click(done);
    // Back in the journal, which knows already.
    expect(screen.getByRole('region', { name: 'Thú cưng' }).textContent).toContain('Bông Xù');
    expect(progress.puppy.name).toBe('Bông Xù');
  });

  it('asks for a name while playing with it, and goes on with the game after that', () => {
    const { store, progress, onResume } = renderApp({ phase: 'running' });
    act(() => {
      progress.puppy.adopt('golden', 'khoai');
      store.setStatus({ phase: 'paused', naming: true });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Bưởi' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gọi vậy nha' }));
    expect([progress.puppy.name, onResume.mock.calls.length]).toEqual(['Bưởi', 1]);
    fireEvent.click(screen.getByRole('button', { name: 'Thôi, giữ tên cũ' }));
    expect([progress.puppy.name, onResume.mock.calls.length]).toEqual(['Bưởi', 2]);
  });

  it('lists everything in the journal, and hides the names of what is not found', () => {
    openJournal();
    const dialog = screen.getByRole('dialog', { name: 'Sổ tay Xóm Quẹo' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Quay lại' }));
    const section = (name: string): string =>
      screen.getByRole('region', { name }).textContent.replace(/\s+/g, ' ');
    // The story first: where it has got to, and the chapters that are still to come.
    expect(section('Câu chuyện')).toMatch(/Mở đầu — Nghỉ hè rồi!.*Đang làm.*0\/2/);
    expect(section('Câu chuyện')).toMatch(/Chương 1 — Cả xóm thức giấc.*Chưa mở.*0\/3/);
    expect(section('Câu chuyện')).toMatch(
      /Chương 5 — Trước giờ cơm tối.*Chưa mở.*0\/4.*Kết phần 1 — Chuyện kể đầu ngõ.*Chưa mở.*0\/1/,
    );
    expect(section('Nhiệm vụ')).toMatch(/Nghỉ hè rồi!.*Đang làm.*\+50 điểm/);
    expect(section('Nhiệm vụ')).toMatch(/Dạo một vòng.*Đã xong.*\+50 điểm/);
    expect(section('Nhiệm vụ')).toMatch(/Kỷ vật tuổi thơ.*Đang làm.*1\/5/);
    expect(section('Nhiệm vụ')).toMatch(/Nhà sưu tầm nhí.*Chưa mở/);
    expect(section('Kỷ vật (1/16)')).toContain('Diều giấy');
    expect(section('Kỷ vật (1/16)')).not.toContain('Bi ve');
    expect(section('Địa điểm (4/29)')).toContain('Tạp hóa');
    expect(section('Kỷ lục')).toMatch(/Thoát khỏi Vàng130 điểm.*Theo kịp MựcChưa có/);
    expect(dialog.textContent).toContain('không gửi đi đâu');

    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
    expect(screen.getByRole('dialog', { name: 'Tạm dừng' })).toBeTruthy();
  });

  it('changes clothes, but only into what is unlocked', () => {
    const { progress } = openJournal();
    const outfit = (name: RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
    expect(outfit(/Áo số 10/).getAttribute('aria-pressed')).toBe('true');
    expect(outfit(/Đêm trăng/).disabled).toBe(true);
    expect(outfit(/Đêm trăng/).textContent).toContain('Nhà sưu tầm nhí');
    fireEvent.click(outfit(/Áo đỏ ngày hội/));
    expect(progress.outfit).toBe('festival');
    expect(outfit(/Áo đỏ ngày hội/).getAttribute('aria-pressed')).toBe('true');
    expect(outfit(/Áo số 10/).getAttribute('aria-pressed')).toBe('false');
  });

  it('keeps the postcard in the journal once the story has been told', () => {
    const { progress } = openJournal();
    const story = screen.getByRole('region', { name: 'Câu chuyện' });
    expect(story.querySelector('.postcard')).toBeNull();
    act(() => {
      for (const lesson of LESSON_IDS) progress.learn(lesson);
      for (const id of ['marbles', 'spinning-top', 'star-lantern'] as const) progress.collect(id);
      for (const challenge of ['shortcut-run', 'bong']) progress.recordChallenge(challenge, 100);
      for (const flag of STORY_FLAGS) progress.mark(flag);
    });
    const card = story.querySelector('.postcard');
    expect(card?.querySelector('h3')?.textContent).toBe('Xóm Quẹo, một chiều hè');
    expect(card?.querySelector('svg')).toBeTruthy();
    expect(card?.textContent).toMatch(/Bác Tư, Tí và Na$/);
  });

  it('has nothing in the journal that could lose anything', () => {
    openJournal();
    expect(screen.queryByRole('button', { name: 'Xóa tiến trình' })).toBeNull();
  });
});

describe('the title', () => {
  const press = (name: string): void => {
    fireEvent.click(screen.getByRole('button', { name }));
  };

  it('plays with one press: "Chơi ngay" for whoever is new, with nothing to continue yet', () => {
    const { onPlay, onNewGame } = renderApp({ phase: 'title' });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('CHỌC CHÓTHE GREAT CHASE');
    const play = screen.getByRole('button', { name: 'Chơi ngay' });
    expect(document.activeElement).toBe(play);
    const resume = screen.getByRole<HTMLButtonElement>('button', { name: 'Tiếp tục' });
    expect(resume.disabled).toBe(true);
    // Why it cannot be pressed is said, and tied to it.
    const hint = screen.getByText('Chưa có lần chơi nào được lưu.');
    expect(resume.getAttribute('aria-describedby')).toBe(hint.id);
    expect(screen.queryByRole('button', { name: 'Chơi mới' })).toBeNull();
    fireEvent.click(resume);
    expect(onPlay).not.toHaveBeenCalled();
    fireEvent.click(play);
    expect(onPlay).toHaveBeenCalledOnce();
    expect(onNewGame).not.toHaveBeenCalled();
    // No HUD and no pause menu at the title.
    expect(document.querySelector('.hud')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks whoever has no name for one before the first game, and once only', () => {
    const { onPlay } = renderApp({ phase: 'title' }, { playerName: '' });
    press('Chơi ngay');
    expect(onPlay).not.toHaveBeenCalled();
    const field = screen.getByLabelText<HTMLInputElement>('Tên của bạn');
    expect(document.activeElement).toBe(field);
    const enter = screen.getByRole<HTMLButtonElement>('button', { name: 'Vào xóm chơi' });
    expect(enter.disabled).toBe(true);
    fireEvent.change(field, { target: { value: '   ' } });
    expect(enter.disabled).toBe(true);
    // An idea can be taken, and changed.
    press('Bống');
    expect(field.value).toBe('Bống');
    expect(screen.getByRole('button', { name: 'Bống' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.change(field, { target: { value: ' Bống  Bang ' } });
    fireEvent.click(enter);
    expect(onPlay).toHaveBeenCalledOnce();
    // The settings know it now, and the next game begins at once.
    press('Quay lại');
    press('Chơi ngay');
    expect(onPlay).toHaveBeenCalledTimes(2);
    press('Cài đặt');
    const setting = screen.getByLabelText<HTMLInputElement>('Tên');
    expect(setting.value).toBe('Bống Bang');
    fireEvent.change(setting, { target: { value: 'Tèo' } });
    press('Quay lại');
    press('Chơi cùng bạn');
    expect(screen.getByLabelText<HTMLInputElement>('Tên của bạn').value).toBe('Tèo');
  });

  it('has everybody call the player by that name', () => {
    const { store, play } = renderApp({ phase: 'running' }, { playerName: 'Bống' });
    play({ dialogue: { speaker: 'ti', line: 'intro-1', emotion: null, last: false } });
    expect(document.querySelector('.dialogue__line')?.textContent).toMatch(/^A, Bống đây rồi!/);
    play({ notice: 'postcard' });
    expect(screen.getByText('Gửi Bống của xóm,')).toBeTruthy();
    expect(store.getSnapshot().phase).toBe('running');
  });

  it('continues for whoever has played, and starts over only after asking', () => {
    const { progress, onPlay, onNewGame } = renderApp({ phase: 'title' });
    act(() => {
      progress.discover('shop');
    });
    const resume = screen.getByRole<HTMLButtonElement>('button', { name: 'Tiếp tục' });
    expect([resume.disabled, document.activeElement === resume]).toEqual([false, true]);
    expect(screen.queryByRole('button', { name: 'Chơi ngay' })).toBeNull();
    expect(screen.queryByText('Chưa có lần chơi nào được lưu.')).toBeNull();
    fireEvent.click(resume);
    expect(onPlay).toHaveBeenCalledOnce();

    press('Chơi mới');
    expect(screen.getByRole('alertdialog', { name: 'Chơi lại từ đầu?' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Giữ lại' }));
    press('Giữ lại');
    expect(onNewGame).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeTruthy();
    press('Chơi mới');
    press('Xóa và chơi mới');
    expect(onNewGame).toHaveBeenCalledOnce();
  });

  it('opens the collection, the settings and the credits, and comes back from each', () => {
    const { progress } = renderApp({ phase: 'title' });
    act(() => {
      progress.collect('kite');
    });
    press('Bộ sưu tập');
    expect(screen.getByRole('dialog', { name: 'Sổ tay Xóm Quẹo' }).textContent).toContain(
      'Diều giấy',
    );
    press('Quay lại');
    press('Cài đặt');
    expect(screen.getByRole('dialog', { name: 'Cài đặt' })).toBeTruthy();
    press('Xong');
    press('Giới thiệu');
    const credits = screen.getByRole('dialog', { name: 'Giới thiệu' });
    expect(credits.textContent).toContain('Xóm Mình Có Gì Vui?');
    expect(credits.textContent).toContain('ngoài đời hãy để các bạn chó yên bình');
    fireEvent.keyDown(credits, { key: 'Escape' });
    expect(screen.getByRole('navigation', { name: 'Màn hình chính' })).toBeTruthy();
  });
});

describe('settings', () => {
  function openSettings(initial: GameStatus = { phase: 'title' }) {
    const app = renderApp(initial);
    fireEvent.click(screen.getByRole('button', { name: 'Cài đặt' }));
    return app;
  }
  const slider = (name: string): HTMLInputElement => screen.getByRole('slider', { name });
  const set = (name: string, value: number): void => {
    fireEvent.change(slider(name), { target: { value: String(value) } });
  };

  it('opens at its top, with the way out in focus', () => {
    openSettings();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Quay lại' }));
    expect(screen.getByText(/có hiệu lực ngay/)).toBeTruthy();
  });

  it('sets the three volumes and the sensitivity, each at once and in percent', () => {
    const { settings } = openSettings();
    expect(slider('Âm lượng chung').value).toBe('80');
    expect(slider('Âm lượng chung').getAttribute('aria-valuetext')).toBe('80%');
    set('Âm lượng chung', 35);
    set('Nhạc', 0);
    set('Hiệu ứng', 100);
    set('Độ nhạy camera', 150);
    expect(settings.getSnapshot()).toMatchObject({
      masterVolume: 0.35,
      musicVolume: 0,
      sfxVolume: 1,
      sensitivity: 1.5,
    });
    // What was set is what is shown.
    expect(slider('Nhạc').value).toBe('0');
    expect(screen.getByText('150%')).toBeTruthy();
    expect([slider('Độ nhạy camera').min, slider('Độ nhạy camera').max]).toEqual(['40', '200']);
  });

  it('switches the camera round and the key hints off', () => {
    const { settings } = openSettings();
    const invert = screen.getByRole<HTMLInputElement>('switch', { name: /Đảo chiều lên xuống/ });
    const hints = screen.getByRole<HTMLInputElement>('switch', {
      name: 'Hiện gợi ý phím khi chơi',
    });
    expect([invert.checked, hints.checked]).toEqual([false, true]);
    fireEvent.click(invert);
    fireEvent.click(hints);
    expect(settings.getSnapshot()).toMatchObject({ invertY: true, controlHints: false });
    expect([invert.checked, hints.checked]).toEqual([true, false]);
  });

  it('chooses the quality, and says which level "auto" is using', () => {
    const { settings, useQuality } = openSettings();
    const choice = (name: string): HTMLInputElement => screen.getByRole('radio', { name });
    expect(choice('Tự động').checked).toBe(true);
    expect(screen.getByText(/Đang dùng mức cao/)).toBeTruthy();
    useQuality('medium');
    expect(screen.getByText(/Đang dùng mức vừa/)).toBeTruthy();
    fireEvent.click(choice('Thấp'));
    expect(settings.getSnapshot().graphicsQuality).toBe('low');
    expect(screen.getByText(/Không có bóng đổ/)).toBeTruthy();
    expect(screen.queryByText(/Đang dùng mức/)).toBeNull();
    fireEvent.click(choice('Cao'));
    expect(settings.getSnapshot().graphicsQuality).toBe('high');
  });

  it('offers Vietnamese and English, and says that changing reloads the page', () => {
    const { settings } = openSettings();
    const language = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Ngôn ngữ' });
    const options = [...language.options].map(({ text, disabled }) => [text, disabled]);
    expect(options).toEqual([
      ['Tiếng Việt', false],
      ['English', false],
    ]);
    expect(language.value).toBe('vi');
    expect(screen.getByText('Đổi ngôn ngữ sẽ tải lại trang.')).toBeTruthy();
    fireEvent.change(language, { target: { value: 'en' } });
    expect(settings.getSnapshot().language).toBe('en');
    // A language there is not is not chosen.
    fireEvent.change(language, { target: { value: 'tlh' } });
    expect(settings.getSnapshot().language).toBe('en');
  });

  it('sizes the joystick where there is one', () => {
    openSettings();
    expect(screen.queryByRole('radio', { name: 'Lớn' })).toBeNull();
    cleanup();
    coarsePointer = true;
    const { settings, store } = openSettings();
    fireEvent.click(screen.getByRole('radio', { name: 'Lớn' }));
    expect(settings.getSnapshot().joystickSize).toBe('large');
    act(() => {
      store.setStatus({ phase: 'running' });
    });
    const stick = screen.getByRole('group', { name: 'Cần di chuyển' });
    expect(stick.style.getPropertyValue('--stick-scale')).toBe('1.2');
  });

  it('takes the key hints off the HUD when they are switched off', () => {
    const { settings, store } = renderApp({ phase: 'running' });
    expect(document.querySelector('.hud-hint')).not.toBeNull();
    expect(document.querySelector('.kit')).not.toBeNull();
    act(() => {
      settings.update({ controlHints: false });
    });
    expect(document.querySelector('.hud-hint')).toBeNull();
    expect(document.querySelector('.kit')).toBeNull();
    // What a press would do here is still said, and the pause menu still lists the keys.
    act(() => {
      store.setStatus({ phase: 'paused' });
    });
    expect(screen.getByLabelText('Điều khiển').textContent).toContain('Di chuyển');
  });

  it('erases the progress only after asking, with the safe answer in focus', () => {
    const { onErase } = openSettings();
    expect(screen.getByText(/Tên và cài đặt được giữ nguyên/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Xóa tiến trình' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Xóa hết tiến trình?' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Giữ lại' }));
    fireEvent.click(screen.getByRole('button', { name: 'Giữ lại' }));
    expect(onErase).not.toHaveBeenCalled();
    expect(dialog.isConnected).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Xóa tiến trình' }));
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(onErase).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Xóa tiến trình' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xóa và chơi lại từ đầu' }));
    expect(onErase).toHaveBeenCalledOnce();
    // Back in the settings, which were not touched.
    expect(screen.getByRole('dialog', { name: 'Cài đặt' })).toBeTruthy();
  });
});

describe('the pause menu', () => {
  const chase = { kind: 'escape', dog: 'Vàng', secondsLeft: 9 } as const;

  it('leads to the settings and to the title, and back', () => {
    const { onTitle, onRespawn, settings } = renderApp({ phase: 'paused' });
    const names = screen.getAllByRole('button').map((button) => button.textContent);
    expect(names).toEqual([
      'Tiếp tục',
      'Về điểm an toàn',
      'Sổ tay',
      'Cài đặt',
      'Về màn hình chính',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Cài đặt' }));
    fireEvent.click(screen.getByRole('switch', { name: /Đảo chiều lên xuống/ }));
    expect(settings.getSnapshot().invertY).toBe(true);
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Cài đặt' }), { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Tạm dừng' })).toBeTruthy();
    // With no game running there is nothing to lose: no question is asked.
    fireEvent.click(screen.getByRole('button', { name: 'Về màn hình chính' }));
    expect(onTitle).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Về điểm an toàn' }));
    expect(onRespawn).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it.each([
    ['Về màn hình chính', 'onTitle'],
    ['Về điểm an toàn', 'onRespawn'],
  ] as const)('asks before "%s" gives up a game that is running', (name, action) => {
    const app = renderApp({ phase: 'running' });
    app.play({ encounter: chase });
    act(() => {
      app.store.setStatus({ phase: 'paused' });
    });
    fireEvent.click(screen.getByRole('button', { name }));
    const question = screen.getByRole('alertdialog', { name: 'Bỏ cuộc chơi đang dở?' });
    expect(question.textContent).toContain('không được tính điểm');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Chơi tiếp' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chơi tiếp' }));
    expect(app[action]).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Tạm dừng' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name }));
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ cuộc' }));
    expect(app[action]).toHaveBeenCalledOnce();
  });
});

describe('loading tips', () => {
  it('begin with the reminder and go on to the next while the wait lasts', () => {
    vi.useFakeTimers();
    renderApp({ phase: 'loading', progress: 0.2 });
    const tip = (): string => document.querySelector('.tip')?.textContent ?? '';
    expect(tip()).toMatch(/ngoài đời hãy để các bạn chó yên bình/);
    act(() => {
      vi.advanceTimersByTime(3300);
    });
    expect(tip()).toMatch(/cổng làng/);
    // Five tips, then the reminder again.
    act(() => {
      vi.advanceTimersByTime(3300 * 4);
    });
    expect(tip()).toMatch(/ngoài đời/);
    vi.useRealTimers();
  });
});

/** jsdom has no PointerEvent, so build one from a MouseEvent. */
function firePointer(
  target: Element,
  type: string,
  init: { pointerId?: number; pointerType?: string; clientX?: number; clientY?: number },
): void {
  const event = new MouseEvent(type, {
    bubbles: true,
    clientX: init.clientX ?? 0,
    clientY: init.clientY ?? 0,
  });
  Object.assign(event, {
    pointerId: init.pointerId ?? 1,
    pointerType: init.pointerType ?? 'touch',
  });
  fireEvent(target, event);
}

describe('touch controls', () => {
  function renderTouch() {
    coarsePointer = true;
    const app = renderApp({ phase: 'running' });
    return { ...app, joystick: screen.getByRole('group', { name: 'Cần di chuyển' }) };
  }

  it('deflects the stick with one finger and centers it on release', () => {
    const { controls, joystick } = renderTouch();
    firePointer(joystick, 'pointerdown', { pointerId: 7 });
    firePointer(joystick, 'pointermove', { pointerId: 7, clientX: 300, clientY: 0 });
    expect(controls.setStick.mock.lastCall?.[0]).toBeCloseTo(1);

    controls.setStick.mockClear();
    firePointer(joystick, 'pointerdown', { pointerId: 8, clientX: -300 });
    firePointer(joystick, 'pointermove', { pointerId: 8, clientX: -300 });
    firePointer(joystick, 'pointerup', { pointerId: 8 });
    expect(controls.setStick).not.toHaveBeenCalled();

    firePointer(joystick, 'pointerup', { pointerId: 7 });
    expect(controls.setStick).toHaveBeenLastCalledWith(0, 0);
  });

  it.each(['pointercancel', 'lostpointercapture'])('centers the stick on %s', (type) => {
    const { controls, joystick } = renderTouch();
    firePointer(joystick, 'pointerdown', { clientX: 300 });
    firePointer(joystick, type, {});
    expect(controls.setStick).toHaveBeenLastCalledWith(0, 0);

    firePointer(joystick, 'pointerdown', { pointerId: 2, clientX: 300 });
    expect(controls.setStick.mock.lastCall?.[0]).toBeCloseTo(1);
  });

  it('neutralises stick and sprint when the HUD disappears mid-press', () => {
    const { store, controls, joystick } = renderTouch();
    firePointer(joystick, 'pointerdown', { clientX: 300 });
    firePointer(screen.getByRole('button', { name: 'Chạy' }), 'pointerdown', { pointerId: 2 });
    expect(controls.setSprint).toHaveBeenLastCalledWith(true);

    act(() => {
      store.setStatus({ phase: 'paused' });
    });
    expect(controls.setStick).toHaveBeenLastCalledWith(0, 0);
    expect(controls.setSprint).toHaveBeenLastCalledWith(false);
  });

  it('fires actions on touch-down once, and on keyboard clicks', () => {
    const { controls } = renderTouch();
    const jump = screen.getByRole('button', { name: 'Nhảy' });
    firePointer(jump, 'pointerdown', {});
    fireEvent.click(jump, { detail: 1 });
    expect(controls.press.mock.calls).toEqual([['jump']]);

    fireEvent.click(screen.getByRole('button', { name: 'Chào' }), { detail: 0 });
    expect(controls.press.mock.calls).toEqual([['jump'], ['interact']]);
  });

  it('toggles sprint and exposes its state', () => {
    renderTouch();
    const sprint = screen.getByRole('button', { name: 'Chạy' });
    expect(sprint.getAttribute('aria-pressed')).toBe('false');
    firePointer(sprint, 'pointerdown', {});
    expect(sprint.getAttribute('aria-pressed')).toBe('true');
    firePointer(sprint, 'pointerdown', {});
    expect(sprint.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('ErrorBoundary', () => {
  it('replaces a crashed UI with a reload prompt', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const onReload = vi.fn();
    const Broken = (): never => {
      throw new Error('ui bug');
    };
    render(
      <ErrorBoundary onReload={onReload}>
        <Broken />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại trang' }));
    expect(onReload).toHaveBeenCalledOnce();
  });
});

describe('playing together', () => {
  const room: Partial<CompanyView> = {
    phase: 'together',
    code: 'K7MWQ',
    members: [{ seat: 0, name: 'Tí', away: false, me: true }],
  };

  it('is one press away on the title, and one back', () => {
    const { onCreateRoom, onPlay, meet } = renderApp({ phase: 'title' }, { playerName: 'Tí' });
    fireEvent.click(screen.getByRole('button', { name: 'Chơi cùng bạn' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tạo phòng mới' }));
    expect(onCreateRoom).toHaveBeenCalledWith('Tí');
    meet(room);
    fireEvent.click(screen.getByRole('button', { name: 'Vào chơi' }));
    expect(onPlay).toHaveBeenCalledOnce();
    meet({});
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Chơi ngay' })).toBeTruthy();
  });

  it('greets whoever was invited with the room, but only before they have played', () => {
    const { store } = renderApp({ phase: 'title' }, { invite: 'K7MWQ' });
    expect(screen.getByRole('dialog', { name: 'Chơi cùng bạn' })).toBeTruthy();
    act(() => {
      store.setStatus({ phase: 'running' });
    });
    act(() => {
      store.setStatus({ phase: 'title' });
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Chơi cùng bạn' })).toBeTruthy();
  });

  it('goes into xóm chung with one press, and into nothing at all without a name', () => {
    const { onStroll, onLeaveRoom, meet } = renderApp({ phase: 'title' }, { playerName: 'Tí' });
    fireEvent.click(screen.getByRole('button', { name: 'Xóm chung' }));
    expect(onStroll).toHaveBeenCalledOnce();
    expect(screen.getByRole('dialog', { name: 'Xóm chung' }).textContent).toMatch(
      /bao nhiêu người cũng được.*địa chỉ IP/,
    );
    // Nobody answers: it says so, and can be tried again.
    meet({ phase: 'knocking' });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Vào xóm' }).disabled).toBe(true);
    meet({ problem: 'unreachable' });
    expect(screen.getByRole('alert').textContent).not.toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Vào xóm' }));
    expect(onStroll).toHaveBeenCalledTimes(2);
    // Whoever goes back while it is still being tried does not end up there later.
    meet({ phase: 'knocking' });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onLeaveRoom).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();

    const nameless = renderApp({ phase: 'title' }, { playerName: '' });
    fireEvent.click(screen.getByRole('button', { name: 'Xóm chung' }));
    expect(nameless.onStroll).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Tèo' } });
    fireEvent.submit(screen.getByRole('textbox'));
    expect(nameless.onStroll).toHaveBeenCalledOnce();
  });

  it('lists the nearest of xóm chung only, and has ready-made lines instead of a line to write', () => {
    const { store, compass, meet, onPhrase, controls } = renderApp({ phase: 'running' });
    const members = Array.from({ length: 9 }, (_, seat) => ({
      ...{ seat, name: seat === 0 ? 'Tí' : `Bạn ${String(seat)}`, away: false, me: seat === 0 },
    }));
    meet({ ...room, open: true, members });
    act(() => {
      compass.setCompass({
        ...compass.getSnapshot(),
        friends: [
          { seat: 4, bearing: 0, distance: 30 },
          { seat: 7, bearing: 1, distance: 12 },
        ],
      });
    });
    expect(screen.getByText('Xóm chung: 9 người')).toBeTruthy();
    const listed = screen.getByRole('list', { name: strings.together.members });
    expect([...listed.children].map(({ textContent }) => textContent)).toEqual([
      expect.stringContaining('Bạn 7'),
      expect.stringContaining('Bạn 4'),
    ]);
    // There is no line to write on: Enter opens the sheet, and a number says one of them.
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.keyDown(document.body, { key: '2', code: 'Digit2' });
    expect(onPhrase).toHaveBeenCalledWith(1);
    expect(controls.emote).toHaveBeenCalledWith('sneak');
    act(() => {
      store.setStatus({ phase: 'paused' });
    });
    expect(screen.getByText('Rủ bạn bè vào đúng xóm này')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Rời xóm, về màn hình chính' })).toBeTruthy();
  });

  it('shows the code while playing and in the pause menu, whose way out leaves the room', () => {
    const { store, meet, onTitle } = renderApp({ phase: 'running' });
    meet(room);
    expect(screen.getByText('Phòng K7MWQ')).toBeTruthy();
    act(() => {
      store.setStatus({ phase: 'paused' });
    });
    expect(screen.getByRole('region', { name: 'Mã phòng' }).textContent).toContain('K7MWQ');
    fireEvent.click(screen.getByRole('button', { name: 'Rời phòng, về màn hình chính' }));
    expect(onTitle).toHaveBeenCalledOnce();
  });
});
