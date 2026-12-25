import type { CompanySource, CompassSource, GameplayHudSource } from '../../app/gameStore';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { CompanyPanel } from '../components/CompanyPanel';
import { Compass } from '../components/Compass';
import { DialogueBox } from '../components/DialogueBox';
import { Icon } from '../components/Icon';
import { Keys } from '../components/Keys';
import { NoticeCard } from '../components/NoticeCard';
import {
  EncounterBanner,
  InteractionPrompt,
  KitHint,
  OutcomePanel,
  PastimePanel,
  PurseBadge,
  ScoreBadge,
  TimeBadge,
  type Seat,
} from '../components/PlayPanels';
import { ObjectivePanel } from '../components/ProgressPanels';
import { TouchControls } from '../components/TouchControls';
import { useGameplayHud } from '../hooks/useGameStatus';
import { strings } from '../strings';

interface HudProps {
  readonly touch: boolean;
  /** Whether the keys are listed while playing, and how large the joystick is: both settings. */
  readonly hints: boolean;
  readonly joystickScale: number;
  readonly controls: VirtualControls;
  readonly hud: GameplayHudSource;
  readonly compass: CompassSource;
  readonly company: CompanySource;
  readonly onPause: () => void;
}

/** Overlay during play. Only its controls take pointer events; the rest reaches the canvas. */
export function Hud({
  touch,
  hints,
  joystickScale,
  controls,
  hud: source,
  compass,
  company,
  onPause,
}: HudProps) {
  const hud = useGameplayHud(source);
  // The objective stands back while anything else has something to say.
  const { objective, dialogue, pastime } = hud;
  const seat: Seat = hud.riding ? 'saddle' : hud.pillion ? 'rack' : null;
  const quiet =
    !hud.warning &&
    !hud.encounter &&
    !pastime &&
    !hud.result &&
    !hud.news &&
    hud.notice === null &&
    dialogue === null;
  return (
    <div className="hud">
      <Compass source={compass} />
      <CompanyPanel source={company} compass={compass} plight={hud.plight} />
      <ScoreBadge score={hud.score} keepsakes={hud.keepsakes} />
      <PurseBadge amount={hud.money} fish={hud.fish} />
      {hud.time && <TimeBadge time={hud.time} />}
      <button
        type="button"
        className="pause-button"
        aria-label={strings.hud.pause}
        onClick={onPause}
      >
        <Icon name="pause" />
      </button>
      <EncounterBanner warning={hud.warning} encounter={hud.encounter} seat={seat} />
      {pastime && !hud.warning && !hud.encounter && (
        <PastimePanel pastime={pastime} touch={touch} />
      )}
      <OutcomePanel result={hud.result} news={hud.news} />
      {quiet && objective && <ObjectivePanel objective={objective} touch={touch} />}
      <NoticeCard notice={hud.notice} touch={touch} />
      <InteractionPrompt prompt={hud.prompt} touch={touch} />
      {dialogue && <DialogueBox dialogue={dialogue} touch={touch} controls={controls} />}
      {touch ? (
        <TouchControls
          controls={controls}
          action={hud.prompt?.action ?? null}
          other={pastime?.other ?? null}
          seat={seat}
          sandals={hud.sandals}
          hidden={dialogue !== null}
          joystickScale={joystickScale}
        />
      ) : dialogue || !hints ? null : (
        <>
          <ul className="hud-hint">
            {strings.hud.desktopHint.map(([inputs, effect]) => (
              <li key={effect}>
                <Keys keys={inputs} />
                {effect}
              </li>
            ))}
          </ul>
          {!pastime?.other && <KitHint sandals={hud.sandals} seat={seat} />}
        </>
      )}
    </div>
  );
}
