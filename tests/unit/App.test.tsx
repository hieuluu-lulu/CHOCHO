import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGameStore } from '../../src/app/gameStore';
import type { GameStatus } from '../../src/game/GameStatus';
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
    onRetry: vi.fn(),
    onReload: vi.fn(),
  };
  const controls = { setStick: vi.fn(), setSprint: vi.fn(), press: vi.fn() };
  render(<App status={store} controls={controls} {...actions} />);
  return { store, controls, ...actions };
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
    expect(screen.queryByRole('status')).toBeNull();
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
    expect(screen.getByRole('list').textContent).toMatch(/Esc.*tạm dừng/);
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
