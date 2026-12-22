import type { VirtualControls } from '../../game/input/VirtualControls';
import { Icon } from '../components/Icon';
import { Keys } from '../components/Keys';
import { TouchControls } from '../components/TouchControls';
import { strings } from '../strings';

interface HudProps {
  readonly touch: boolean;
  readonly controls: VirtualControls;
  readonly onPause: () => void;
}

/** Overlay during play. Only its controls take pointer events; the rest reaches the canvas. */
export function Hud({ touch, controls, onPause }: HudProps) {
  return (
    <div className="hud">
      <button
        type="button"
        className="pause-button"
        aria-label={strings.hud.pause}
        onClick={onPause}
      >
        <Icon name="pause" />
      </button>
      {touch ? (
        <TouchControls controls={controls} />
      ) : (
        <ul className="hud-hint">
          {strings.hud.desktopHint.map(([inputs, effect]) => (
            <li key={effect}>
              <Keys keys={inputs} />
              {effect}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
