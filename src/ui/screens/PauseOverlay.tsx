import { ControlHints } from '../components/ControlHints';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { strings } from '../strings';

interface PauseOverlayProps {
  readonly touch: boolean;
  readonly onResume: () => void;
  readonly onRespawn: () => void;
}

export function PauseOverlay({ touch, onResume, onRespawn }: PauseOverlayProps) {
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
        hints={touch ? strings.controls.touch : strings.controls.desktop}
      />
    </Dialog>
  );
}
