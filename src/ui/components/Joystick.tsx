import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import { CONTROLS_CONFIG } from '../../data/controlsConfig';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { capturePointer } from '../../utils/capturePointer';
import { joystickVector } from '../../utils/joystickVector';

interface JoystickProps {
  readonly label: string;
  readonly controls: VirtualControls;
  /** Its size against the one the layouts were made for; the knob's travel grows with it. */
  readonly scale?: number;
}

/**
 * Fixed virtual joystick. It follows the one finger that started on it, wherever that finger goes,
 * and moves the knob directly in the DOM so dragging does not re-render React.
 */
export function Joystick({ label, controls, scale = 1 }: JoystickProps) {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const activePointer = useRef<number | null>(null);

  // Hiding the HUD mid-drag must not leave the player running.
  useEffect(
    () => () => {
      controls.setStick(0, 0);
    },
    [controls],
  );

  const deflect = (event: PointerEvent): void => {
    if (!base.current || !knob.current) return;
    const { deadZone } = CONTROLS_CONFIG.joystick;
    const radius = CONTROLS_CONFIG.joystick.radius * scale;
    const box = base.current.getBoundingClientRect();
    const x = event.clientX - (box.left + box.width / 2);
    const y = event.clientY - (box.top + box.height / 2);
    const limit = Math.min(radius / Math.max(Math.hypot(x, y), 1), 1);
    knob.current.style.transform = `translate(${String(x * limit)}px, ${String(y * limit)}px)`;
    const stick = joystickVector(x, y, radius, deadZone);
    controls.setStick(stick.x, stick.y);
  };

  const start = (event: PointerEvent): void => {
    if (activePointer.current !== null) return;
    activePointer.current = event.pointerId;
    capturePointer(event.currentTarget, event.pointerId);
    deflect(event);
  };

  const move = (event: PointerEvent): void => {
    if (event.pointerId === activePointer.current) deflect(event);
  };

  const end = (event: PointerEvent): void => {
    if (event.pointerId !== activePointer.current) return;
    activePointer.current = null;
    if (knob.current) knob.current.style.transform = '';
    controls.setStick(0, 0);
  };

  return (
    <div
      className="joystick"
      style={{ '--stick-scale': scale } as CSSProperties}
      role="group"
      aria-label={label}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <div className="joystick__base" ref={base}>
        <div className="joystick__knob" ref={knob} />
      </div>
    </div>
  );
}
