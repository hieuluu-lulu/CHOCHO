import type { GameplayHudSource } from '../../app/gameStore';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { Icon } from '../components/Icon';
import { Keys } from '../components/Keys';
import {
  EncounterBanner,
  InteractionPrompt,
  NoticeCard,
  ResultToast,
  ScoreBadge,
} from '../components/PlayPanels';
import { TouchControls } from '../components/TouchControls';
import { useGameplayHud } from '../hooks/useGameStatus';
import { strings } from '../strings';

interface HudProps {
  readonly touch: boolean;
  readonly controls: VirtualControls;
  readonly hud: GameplayHudSource;
  readonly onPause: () => void;
}

/** Overlay during play. Only its controls take pointer events; the rest reaches the canvas. */
export function Hud({ touch, controls, hud: source, onPause }: HudProps) {
  const hud = useGameplayHud(source);
  return (
    <div className="hud">
      <ScoreBadge score={hud.score} />
      <button
        type="button"
        className="pause-button"
        aria-label={strings.hud.pause}
        onClick={onPause}
      >
        <Icon name="pause" />
      </button>
      <EncounterBanner warning={hud.warning} encounter={hud.encounter} />
      <ResultToast result={hud.result} />
      <NoticeCard notice={hud.notice} touch={touch} />
      <InteractionPrompt prompt={hud.prompt} touch={touch} />
      {touch ? (
        <TouchControls controls={controls} action={hud.prompt?.action ?? null} />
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
