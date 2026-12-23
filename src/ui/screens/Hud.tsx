import type { GameplayHudSource } from '../../app/gameStore';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { DialogueBox } from '../components/DialogueBox';
import { Icon } from '../components/Icon';
import { Keys } from '../components/Keys';
import {
  EncounterBanner,
  InteractionPrompt,
  KitHint,
  NoticeCard,
  OutcomePanel,
  ScoreBadge,
} from '../components/PlayPanels';
import { ObjectivePanel } from '../components/ProgressPanels';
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
  // The objective stands back while anything else has something to say.
  const { objective, dialogue } = hud;
  const quiet =
    !hud.warning &&
    !hud.encounter &&
    !hud.result &&
    !hud.news &&
    hud.notice === null &&
    dialogue === null;
  return (
    <div className="hud">
      <ScoreBadge score={hud.score} keepsakes={hud.keepsakes} />
      <button
        type="button"
        className="pause-button"
        aria-label={strings.hud.pause}
        onClick={onPause}
      >
        <Icon name="pause" />
      </button>
      <EncounterBanner warning={hud.warning} encounter={hud.encounter} />
      <OutcomePanel result={hud.result} news={hud.news} />
      {quiet && objective && <ObjectivePanel objective={objective} touch={touch} />}
      <NoticeCard notice={hud.notice} touch={touch} />
      <InteractionPrompt prompt={hud.prompt} touch={touch} />
      {dialogue && <DialogueBox dialogue={dialogue} touch={touch} controls={controls} />}
      {touch ? (
        <TouchControls
          controls={controls}
          action={hud.prompt?.action ?? null}
          riding={hud.riding}
          sandals={hud.sandals}
          hidden={dialogue !== null}
        />
      ) : dialogue ? null : (
        <>
          <ul className="hud-hint">
            {strings.hud.desktopHint.map(([inputs, effect]) => (
              <li key={effect}>
                <Keys keys={inputs} />
                {effect}
              </li>
            ))}
          </ul>
          <KitHint sandals={hud.sandals} riding={hud.riding} />
        </>
      )}
    </div>
  );
}
