import type { CompanySource, CompassSource, GameplayHudSource } from '../../app/gameStore';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { ChatBox } from '../components/ChatBox';
import { CompanyPanel } from '../components/CompanyPanel';
import { Compass } from '../components/Compass';
import { DialogueBox } from '../components/DialogueBox';
import { EyesShut, GamePanel } from '../components/GamePanel';
import { GestureBoard } from '../components/GestureBoard';
import { Icon } from '../components/Icon';
import { Keys } from '../components/Keys';
import { HungerBadge, WordBubble } from '../components/LifePanels';
import { NoticeCard } from '../components/NoticeCard';
import { PhraseBox } from '../components/PhraseBox';
import { RopeGauge } from '../components/RopeGauge';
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
import { useCompany, useGameplayHud } from '../hooks/useGameStatus';
import { strings } from '../strings';

interface HudProps {
  readonly touch: boolean;
  /** Whether the keys are listed while playing, and how large the joystick is: both settings. */
  readonly hints: boolean;
  readonly joystickScale: number;
  /** Whether it is Tết. */
  readonly festive?: boolean;
  readonly controls: VirtualControls;
  readonly hud: GameplayHudSource;
  readonly compass: CompassSource;
  readonly company: CompanySource;
  readonly onPause: () => void;
  /** Says something to the friends in the room. False if it was not said. */
  readonly onSay: (text: string) => boolean;
  /** Says one of the things that can be said anywhere. */
  readonly onPhrase: (phrase: number) => boolean;
}

/** Overlay during play. Only its controls take pointer events; the rest reaches the canvas. */
export function Hud({
  touch,
  hints,
  joystickScale,
  festive = false,
  controls,
  hud: source,
  compass,
  company,
  onPause,
  onSay,
  onPhrase,
}: HudProps) {
  const hud = useGameplayHud(source);
  const { open: isVillage } = useCompany(company);
  // The objective stands back while anything else has something to say.
  const { objective, dialogue, pastime, game } = hud;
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
      {game && <EyesShut board={game} />}
      {game && <GamePanel board={game} />}
      {game?.rope && <RopeGauge rope={game.rope} />}
      <Compass source={compass} />
      <CompanyPanel source={company} compass={compass} plight={hud.plight} />
      <ScoreBadge score={hud.score} keepsakes={hud.keepsakes} />
      <PurseBadge amount={hud.money} fish={hud.fish} produce={hud.produce} />
      {hud.time && <TimeBadge time={hud.time} />}
      {hud.hunger !== null && <HungerBadge fullness={hud.hunger} />}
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
      <WordBubble word={dialogue ? null : hud.word} />
      {dialogue && <DialogueBox dialogue={dialogue} touch={touch} controls={controls} />}
      {!dialogue && <GestureBoard controls={controls} touch={touch} />}
      {isVillage
        ? !dialogue && (
            <PhraseBox
              source={company}
              controls={controls}
              touch={touch}
              festive={festive}
              onPhrase={onPhrase}
            />
          )
        : !touch && !dialogue && <ChatBox source={company} onSay={onSay} />}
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
          {/* Nobody throws sandals over a board, not even while the other one thinks. */}
          {!pastime?.other && !game && pastime?.id !== 'mandarin' && (
            <KitHint sandals={hud.sandals} seat={seat} />
          )}
        </>
      )}
    </div>
  );
}
