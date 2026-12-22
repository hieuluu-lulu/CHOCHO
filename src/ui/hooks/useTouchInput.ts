import { useEffect, useState } from 'react';

/**
 * Whether the player is using touch. Starts from the primary pointer and then follows the pointer
 * used last, so hybrid laptops and tablets with a mouse get the right controls.
 */
export function useTouchInput(): boolean {
  const [touch, setTouch] = useState(() => window.matchMedia('(pointer: coarse)').matches);

  useEffect(() => {
    const update = (event: PointerEvent): void => {
      setTouch(event.pointerType !== 'mouse');
    };
    window.addEventListener('pointerdown', update, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', update, { capture: true });
    };
  }, []);

  return touch;
}
