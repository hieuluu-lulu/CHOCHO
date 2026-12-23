import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGameStore, createHudStore } from '../../src/app/gameStore';
import { EMPTY_HUD, type GameplayHud } from '../../src/game/GameplayHud';
import type { GameStatus } from '../../src/game/GameStatus';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { App } from '../../src/ui/App';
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

function renderApp(initial?: GameStatus) {
  const store = createGameStore();
  if (initial) store.setStatus(initial);
  const actions = {
    onPause: vi.fn(),
    onResume: vi.fn(),
    onRespawn: vi.fn(),
    onErase: vi.fn(),
    onRetry: vi.fn(),
    onReload: vi.fn(),
  };
  const controls = { setStick: vi.fn(), setSprint: vi.fn(), press: vi.fn() };
  const hud = createHudStore();
  const progress = new ProgressSystem();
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
      progress={progress}
      onWear={(id) => {
        progress.wear(id);
      }}
      {...actions}
    />,
  );
  return { store, controls, hud, progress, play, ...actions };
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
    // The loading screen is gone; the HUD's own announcements have nothing to say yet.
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/ngoài đời/)).toBeNull();
    const regions = screen.getAllByRole('status');
    expect(regions).toHaveLength(2);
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
    expect(regions).toHaveLength(2);
    for (const region of regions) expect(region.textContent).toBe('');
    play({ score: 250 });
    expect(screen.getByText('Điểm: 250')).toBeTruthy();
    expect(badge()?.querySelector('span[aria-hidden="true"]')?.textContent).toBe('250');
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
      { outcome: 'escaped-safe', dog: 'Vàng', score: 100, points: 100, best: 100 },
      /An toàn rồi!.*Vàng không đuổi ra khỏi cổng làng.*\+100 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'escaped-tired', dog: 'Vàng', score: 110, points: 0, best: 130 },
      /Thoát rồi!.*Được 110 điểm\. Kỷ lục của bạn vẫn là 130/,
      'toast--won',
    ],
    [
      { outcome: 'escaped-tired', dog: 'Vàng', score: 145, points: 15, best: 145 },
      /Thoát rồi!.*\+15 điểm.*Kỷ lục mới: 145 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'escaped-lost', dog: 'Vàng', score: 100, points: 100, best: 100 },
      /Cắt đuôi thành công!.*Vàng tìm mãi không thấy.*\+100 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'escaped-outran', dog: 'Vàng', score: 100, points: 100, best: 100 },
      /Chạy nhanh quá!.*Vàng không dám đuổi xa nhà.*\+100 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'escaped-distracted', dog: 'Vàng', score: 105, points: 105, best: 105 },
      /Dép bay cứu nguy!.*Vàng mải ngửi chiếc dép.*\+105 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'caught', dog: 'Vàng', score: 0, points: 0, best: 0 },
      /Bị Vàng tóm rồi!.*chỉ dọa thôi/,
      'toast--lost',
    ],
    [
      { outcome: 'pursuit-complete', dog: 'Mực', score: 150, points: 150, best: 150 },
      /Theo kịp Mực rồi!.*\+150 điểm/,
      'toast--won',
    ],
    [
      { outcome: 'pursuit-timeout', dog: 'Mực', score: 0, points: 0, best: 0 },
      /Hết giờ mất rồi!/,
      'toast--lost',
    ],
    [
      { outcome: 'pursuit-left', dog: 'Mực', score: 0, points: 0, best: 0 },
      /Bỏ cuộc giữa chừng.*Mực thôi không chơi nữa/,
      'toast--lost',
    ],
    [
      { outcome: 'forfeit', dog: 'Mực', score: 0, points: 0, best: 0 },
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
    const card = screen.getByRole('region', { name: 'Bảng tin Xóm Nhỏ' });
    expect(card.querySelectorAll('li')).toHaveLength(8);
    expect(card.textContent).toContain('cổng làng');
    // The one rule that matters most about the sandals.
    expect(card.textContent).toContain('không bao giờ trúng chó');
    expect(card.className).toBe('notice-card');
    play({ notice: 'no-such-notice' });
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('hangs the notice clear of the on-screen controls on a touch screen', () => {
    coarsePointer = true;
    const { play } = renderApp({ phase: 'running' });
    play({ notice: 'village-board' });
    const card = screen.getByRole('region', { name: 'Bảng tin Xóm Nhỏ' });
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
      objective: { mission: 'first-steps', done: 0, total: 5, lesson: 'walk' },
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
  const objective = { mission: 'first-steps', done: 1, total: 5, lesson: 'look' } as const;

  it('points to the current mission, and says how for the device in use', () => {
    const { play } = renderApp({ phase: 'running' });
    play({ objective });
    const panel = screen.getByRole('region', { name: 'Nhiệm vụ' });
    expect(panel.textContent).toMatch(/Làm quen với xóm.*Bấm chuột.*1\/5/);
    firePointer(document.body, 'pointerdown', { pointerType: 'touch' });
    expect(panel.textContent).toMatch(/Kéo màn hình/);
    // One thing to do needs no count.
    play({ objective: { mission: 'follow-muc', done: 0, total: 1, lesson: null } });
    expect(screen.getByRole('region', { name: 'Nhiệm vụ' }).textContent).not.toContain('0/1');
  });

  it.each<Partial<GameplayHud>>([
    { warning: { dog: 'Vàng', teased: false } },
    { encounter: { kind: 'escape', dog: 'Vàng', secondsLeft: 9 } },
    { result: { outcome: 'caught', dog: 'Vàng', score: 0, points: 0, best: 0 } },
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

  it('lists everything in the journal, and hides the names of what is not found', () => {
    openJournal();
    const dialog = screen.getByRole('dialog', { name: 'Sổ tay Xóm Nhỏ' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Quay lại' }));
    const section = (name: string): string =>
      screen.getByRole('region', { name }).textContent.replace(/\s+/g, ' ');
    // The story first: where it has got to, and the chapters that are still to come.
    expect(section('Câu chuyện')).toMatch(/Mở đầu — Nghỉ hè rồi!.*Đang làm.*0\/2/);
    expect(section('Câu chuyện')).toMatch(/Chương 1 — Cả xóm thức giấc.*Chưa mở.*0\/3/);
    expect(section('Câu chuyện')).toMatch(/Chương 5 — Trước giờ cơm tối.*Sắp có$/);
    expect(section('Nhiệm vụ')).toMatch(/Nghỉ hè rồi!.*Đang làm.*\+50 điểm/);
    expect(section('Nhiệm vụ')).toMatch(/Dạo một vòng.*Đã xong.*\+50 điểm/);
    expect(section('Nhiệm vụ')).toMatch(/Kỷ vật tuổi thơ.*Đang làm.*1\/5/);
    expect(section('Nhiệm vụ')).toMatch(/Nhà sưu tầm nhí.*Chưa mở/);
    expect(section('Kỷ vật (1/10)')).toContain('Diều giấy');
    expect(section('Kỷ vật (1/10)')).not.toContain('Bi ve');
    expect(section('Địa điểm (4/13)')).toContain('Tạp hóa');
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

  it('erases only after asking, with the safe answer in focus', () => {
    const { onErase } = openJournal();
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
