import { useState } from 'react';
import { ControlHints } from '../components/ControlHints';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { strings } from '../strings';

interface PauseOverlayProps {
  /** The input device in use when the game was paused. */
  readonly touch: boolean;
  readonly onResume: () => void;
  readonly onRespawn: () => void;
}

export function PauseOverlay({ touch, onResume, onRespawn }: PauseOverlayProps) {
  // The hints stay as they were when the dialog opened. The two lists differ in height, so swapping
  // them on the first press of another device moved the buttons away from under that very press.
  const [touchHints] = useState(touch);
  return (
    <Dialog role="dialog" tone="pause" title={strings.paused.title}>
      <div className="button-row">
        <button type="button" className="button" onClick={onResume} autoFocus>
          <Icon name="play" />
          {strings.paused.resume}
        </button>
        <button type="button" className="button button--secondary" onClick={onRespawn}>
          <Icon name="home" />
          {strings.paused.respawn}
        </button>
      </div>
      <ControlHints
        label={strings.paused.controls}
        hints={touchHints ? strings.controls.touch : strings.controls.desktop}
      />
    </Dialog>
  );
}
