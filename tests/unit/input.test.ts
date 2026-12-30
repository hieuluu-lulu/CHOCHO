// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONTROLS_CONFIG } from '../../src/data/controlsConfig';
import { EMOTES } from '../../src/data/emotes';
import { ActionState } from '../../src/game/input/ActionState';
import { InputManager } from '../../src/game/input/InputManager';
import { joystickVector } from '../../src/utils/joystickVector';

describe('ActionState', () => {
  let state: ActionState;

  beforeEach(() => {
    state = new ActionState();
    state.setEnabled(true);
  });

  it('normalises diagonals but keeps partial stick deflection', () => {
    state.hold('KeyW', 'forward');
    state.hold('KeyD', 'right');
    const diagonal = state.consume();
    expect(Math.hypot(diagonal.moveX, diagonal.moveY)).toBeCloseTo(1);
    expect(diagonal.moveX).toBeCloseTo(diagonal.moveY);

    state.clear();
    state.setStick(0.3, 0.2);
    expect(state.consume()).toMatchObject({ moveX: 0.3, moveY: 0.2 });

    state.hold('KeyW', 'forward');
    const combined = state.consume();
    expect(Math.hypot(combined.moveX, combined.moveY)).toBeCloseTo(1);
  });

  it('counts two keys for one direction once and cancels opposites', () => {
    state.hold('KeyW', 'forward');
    state.hold('ArrowUp', 'forward');
    expect(state.consume().moveY).toBe(1);
    state.release('KeyW');
    expect(state.consume().moveY).toBe(1);
    state.hold('KeyS', 'back');
    expect(state.consume().moveY).toBe(0);
  });

  it('delivers presses and look motion to exactly one step', () => {
    state.press('jump');
    state.addLook(0.1, 0.2);
    state.addLook(0.1, 0);
    expect(state.consume()).toMatchObject({ jumpPressed: true, lookX: 0.2, lookY: 0.2 });
    expect(state.consume()).toMatchObject({ jumpPressed: false, lookX: 0, lookY: 0 });
    // A throw is a press like any other, from a key or from the button on the screen.
    state.press('throw');
    expect(state.consume()).toMatchObject({ throwPressed: true, interactPressed: false });
    expect(state.consume().throwPressed).toBe(false);
  });

  it('ignores input while disabled and comes back neutral', () => {
    state.hold('KeyW', 'forward');
    state.setSprint(true);
    state.setEnabled(false);
    state.hold('KeyD', 'right');
    state.press('jump');
    state.setStick(1, 0);
    state.addLook(1, 1);
    state.setEnabled(true);
    expect(state.consume()).toMatchObject({
      moveX: 0,
      moveY: 0,
      lookX: 0,
      sprint: false,
      jumpPressed: false,
    });
  });
});

describe('InputManager', () => {
  let canvas: HTMLCanvasElement;
  let input: InputManager;
  let lockElement: Element | null;
  const requestPointerLock = vi.fn<() => Promise<void>>();
  const exitPointerLock = vi.fn<() => void>();

  const key = (type: 'keydown' | 'keyup', code: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...init });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event;
  };
  const pointer = (type: string, init: Record<string, unknown>) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true });
    for (const [name, value] of Object.entries({ pointerId: 1, pointerType: 'touch', ...init })) {
      Object.defineProperty(event, name, { value });
    }
    canvas.dispatchEvent(event);
  };
  const setLock = (element: Element | null) => {
    lockElement = element;
    document.dispatchEvent(new Event('pointerlockchange'));
  };

  beforeEach(() => {
    lockElement = null;
    requestPointerLock.mockReset().mockResolvedValue();
    exitPointerLock.mockReset();
    Object.defineProperty(document, 'pointerLockElement', {
      configurable: true,
      get: () => lockElement,
    });
    document.exitPointerLock = exitPointerLock;
    canvas = document.createElement('canvas');
    canvas.requestPointerLock = requestPointerLock;
    canvas.setPointerCapture = vi.fn();
    document.body.append(canvas);
    input = new InputManager(canvas);
    input.enable();
  });

  afterEach(() => {
    input.dispose();
    document.body.replaceChildren();
  });

  it('maps keys to actions and stops the page from scrolling', () => {
    expect(key('keydown', 'KeyW').defaultPrevented).toBe(true);
    key('keydown', 'ShiftLeft');
    expect(key('keydown', 'Space').defaultPrevented).toBe(true);
    expect(key('keydown', 'KeyZ').defaultPrevented).toBe(false);
    expect(input.consume()).toMatchObject({ moveY: 1, sprint: true, jumpPressed: true });
    key('keyup', 'KeyW');
    expect(input.consume()).toMatchObject({ moveY: 0, sprint: true });
    key('keydown', 'KeyF');
    expect(input.consume()).toMatchObject({ throwPressed: true, interactPressed: false });
  });

  it('does not repeat a jump while the key is held', () => {
    key('keydown', 'Space');
    input.consume();
    key('keydown', 'Space', { repeat: true });
    expect(input.consume().jumpPressed).toBe(false);
  });

  it('clears held input on blur', () => {
    key('keydown', 'KeyW');
    key('keydown', 'ShiftLeft');
    input.controls.setStick(1, 0);
    pointer('pointerdown', { clientX: 0, clientY: 0, button: 0 });
    window.dispatchEvent(new Event('blur'));
    pointer('pointermove', { clientX: 50, clientY: 0 });
    expect(input.consume()).toMatchObject({ moveX: 0, moveY: 0, lookX: 0, sprint: false });
  });

  it('releases keys when Command goes down, because their keyup never arrives', () => {
    key('keydown', 'KeyD');
    key('keydown', 'MetaLeft', { metaKey: true });
    expect(input.consume().moveX).toBe(0);
    expect(key('keydown', 'KeyR', { metaKey: true }).defaultPrevented).toBe(false);
    expect(input.consume().resetPressed).toBe(false);
  });

  it('shows off at a press of the keys 1 to 6, once, and the last one counts', () => {
    expect(input.consume().emote).toBeNull();
    key('keydown', 'Digit3');
    expect(input.consume().emote).toBe('cheer');
    expect(input.consume().emote).toBeNull();
    key('keydown', 'Digit2');
    key('keydown', 'Digit6');
    expect(input.consume().emote).toBe('dance');
    key('keydown', 'Digit1', { repeat: true });
    expect(input.consume().emote).toBeNull();
    expect(Object.values(CONTROLS_CONFIG.keys.emotes).sort()).toEqual([...EMOTES].sort());
  });

  it('leaves the keys to whoever types into a field, and lets go of those that were down', () => {
    key('keydown', 'KeyW');
    const field = document.createElement('input');
    document.body.append(field);
    field.focus();
    expect(input.consume().moveY).toBe(0);
    expect(key('keydown', 'Space').defaultPrevented).toBe(false);
    key('keydown', 'KeyE');
    key('keydown', 'KeyD');
    key('keydown', 'Digit3');
    key('keydown', 'Escape');
    expect(input.consume()).toMatchObject({
      moveX: 0,
      jumpPressed: false,
      interactPressed: false,
      pausePressed: false,
      photoPressed: false,
      emote: null,
    });
    field.blur();
    key('keydown', 'KeyD');
    expect(input.consume().moveX).toBe(1);
  });

  it('leaves Space to a focused button but keeps other keys working', () => {
    const button = document.createElement('button');
    document.body.append(button);
    button.focus();
    expect(key('keydown', 'Space').defaultPrevented).toBe(false);
    key('keydown', 'KeyW');
    expect(input.consume()).toMatchObject({ jumpPressed: false, moveY: 1 });
  });

  it('turns the camera with one finger and ignores further ones', () => {
    pointer('pointerdown', { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    pointer('pointerdown', { pointerId: 2, clientX: 0, clientY: 0, button: 0 });
    pointer('pointermove', { pointerId: 2, clientX: 90, clientY: 0 });
    pointer('pointermove', { pointerId: 1, clientX: 110, clientY: 95 });
    const { touch } = CONTROLS_CONFIG.look;
    const { lookX, lookY } = input.consume();
    expect(lookX).toBeCloseTo(10 * touch);
    expect(lookY).toBeCloseTo(-5 * touch);
    expect(requestPointerLock).not.toHaveBeenCalled();
  });

  it.each(['pointerup', 'pointercancel', 'lostpointercapture'])('ends a drag on %s', (type) => {
    pointer('pointerdown', { clientX: 0, clientY: 0, button: 0 });
    pointer(type, {});
    pointer('pointermove', { clientX: 50, clientY: 0 });
    expect(input.consume().lookX).toBe(0);

    pointer('pointerdown', { pointerId: 9, clientX: 0, clientY: 0, button: 0 });
    pointer('pointermove', { pointerId: 9, clientX: 50, clientY: 0 });
    expect(input.consume().lookX).toBeGreaterThan(0);
  });

  it('falls back to mouse dragging when capture is refused', async () => {
    requestPointerLock.mockRejectedValue(new Error('refused'));
    pointer('pointerdown', { pointerType: 'mouse', clientX: 0, clientY: 0, button: 0 });
    await Promise.resolve();
    pointer('pointermove', { pointerType: 'mouse', clientX: 10, clientY: 0 });
    expect(input.consume().lookX).toBeCloseTo(10 * CONTROLS_CONFIG.look.mouse);
  });

  it('looks with a captured mouse and pauses when the browser ends the capture', () => {
    pointer('pointerdown', { pointerType: 'mouse', clientX: 0, clientY: 0, button: 0 });
    expect(requestPointerLock).toHaveBeenCalledOnce();
    setLock(canvas);
    pointer('mousemove', { movementX: 20, movementY: 0 });
    expect(input.consume()).toMatchObject({
      lookX: 20 * CONTROLS_CONFIG.look.mouse,
      pausePressed: false,
      photoPressed: false,
    });
    setLock(null);
    expect(input.consume().pausePressed).toBe(true);

    input.disable();
    input.enable();
    expect(requestPointerLock).toHaveBeenCalledTimes(2);
  });

  it('gives the cursor back on pause without asking for another pause', () => {
    setLock(canvas);
    input.disable();
    expect(exitPointerLock).toHaveBeenCalledOnce();
    setLock(null);
    input.enable();
    expect(input.consume().pausePressed).toBe(false);
    expect(requestPointerLock).toHaveBeenCalledOnce();
  });

  it('rejects a capture that is granted after pausing', () => {
    pointer('pointerdown', { pointerType: 'mouse', clientX: 0, clientY: 0, button: 0 });
    input.disable();
    setLock(canvas);
    expect(exitPointerLock).toHaveBeenCalledOnce();
  });

  it('stops listening after dispose', () => {
    input.dispose();
    input.enable();
    key('keydown', 'KeyW');
    expect(input.consume().moveY).toBe(0);
  });
});

describe('joystickVector', () => {
  it('ignores the dead zone and starts from zero right after it', () => {
    expect(joystickVector(0, 0, 50, 0.2)).toEqual({ x: 0, y: 0 });
    expect(joystickVector(9, 0, 50, 0.2)).toEqual({ x: 0, y: 0 });
    expect(joystickVector(10.5, 0, 50, 0.2).x).toBeCloseTo(0.0125);
  });

  it('points up for a drag towards the top and never exceeds unit length', () => {
    expect(joystickVector(0, -50, 50, 0.2).y).toBeCloseTo(1);
    const { x, y } = joystickVector(400, 400, 50, 0.2);
    expect(Math.hypot(x, y)).toBeCloseTo(1);
    expect(y).toBeLessThan(0);
  });
});
