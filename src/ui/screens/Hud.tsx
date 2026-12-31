import type { CompanySource, CompassSource, GameplayHudSource } from '../../app/gameStore';
import type { GameBoard, PastimeView } from '../../game/GameplayHud';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { ChoiVerse } from '../components/ChoiVerse';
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
import { BikesGauge } from '../components/BikesGauge';
import { RaceGauge } from '../components/RaceGauge';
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
import { CageBadge, YardPanel, yardTitle } from '../components/YardPanel';
import { useCompany, useGameplayHud } from '../hooks/useGameStatus';
import { PhotoNews } from '../photo/PhotoNews';
import { isFraming, PhotoLine, PhotoOpen, PhotoTouch, Viewfinder } from '../photo/Viewfinder';
import { strings } from '../strings';

/** Nobody throws sandals over a board, not even while the other one thinks; nor after a goal. */
const KEEPS_SANDALS: ReadonlySet<string> = new Set(['mandarin', 'football']);

/**
 * Lấy lại dép has a panel with the basket in it, and at the gate the fish has a gauge of its own:
 * the line that says what to do does not show them a second time.
 */
function withoutTwice(pastime: PastimeView, game: GameBoard | null): PastimeView {
  if (!game?.heist) return pastime;
  return { ...pastime, count: null, gauge: game.heist.appetite === null ? pastime.gauge : null };
}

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
  const { objective, dialogue, pastime, game, photo } = hud;
  // Through the lens of a camera there is nothing to be seen but the picture.
  const framing = isFraming(photo);
  const shooting = photo?.kind === 'mine';
  const canPhotograph = touch && !dialogue && !shooting && !game;
  // Behind a house: the camera is beside the panel of the yard, and not under it.
  const inYard = game || photo ? null : hud.yard;
  const seat: Seat = hud.riding ? 'saddle' : hud.pillion ? 'rack' : null;
  // What is sung to others stands back as well, but not for the mission, which is elsewhere.
  const listening =
    !hud.warning &&
    !hud.encounter &&
    !game &&
    hud.notice === null &&
    dialogue === null &&
    photo === null;
  const quiet =
    !hud.warning &&
    !hud.encounter &&
    !pastime &&
    !hud.result &&
    !hud.news &&
    hud.notice === null &&
    dialogue === null &&
    photo === null;
  return (
    <div className="hud">
      {game && <EyesShut board={game} />}
      {game && <GamePanel board={game} />}
      {game?.rope && <RopeGauge rope={game.rope} />}
      {game?.race && <RaceGauge race={game.race} />}
      {game?.bikes && <BikesGauge bikes={game.bikes} />}
      {framing && <Viewfinder view={photo} touch={touch} hints={hints} />}
      {!framing && <Compass source={compass} />}
      <CompanyPanel source={company} compass={compass} plight={hud.plight} />
      {!framing && (
        <>
          <ScoreBadge score={hud.score} keepsakes={hud.keepsakes} />
          <PurseBadge amount={hud.money} fish={hud.fish} produce={hud.produce} cage={hud.cage} />
          {hud.time && <TimeBadge time={hud.time} />}
          {hud.cage && <CageBadge cage={hud.cage} />}
          {hud.hunger !== null && <HungerBadge fullness={hud.hunger} />}
        </>
      )}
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
        <PastimePanel
          pastime={withoutTwice(pastime, game)}
          title={pastime.id === 'yard' && inYard ? yardTitle(inYard) : undefined}
          touch={touch}
        />
      )}
      <OutcomePanel result={hud.result} news={hud.news} />
      {quiet && objective && <ObjectivePanel objective={objective} touch={touch} />}
      <NoticeCard notice={hud.notice} touch={touch} />
      {!shooting && <InteractionPrompt prompt={hud.prompt} touch={touch} />}
      <PhotoLine view={photo} />
      {!hud.encounter && !game && !shooting && <PhotoNews touch={touch} />}
      <WordBubble word={dialogue ? null : hud.word} />
      {inYard && (
        <div className="yard-side">
          <YardPanel board={inYard} chased={pastime?.id === 'runaway' && pastime.gauge !== null} />
          {canPhotograph && <PhotoOpen controls={controls} />}
        </div>
      )}
      {hud.verse && listening && <ChoiVerse verse={hud.verse} aside />}
      {dialogue && <DialogueBox dialogue={dialogue} touch={touch} controls={controls} />}
      {!dialogue && <GestureBoard controls={controls} touch={touch} />}
      {canPhotograph && !inYard && <PhotoOpen controls={controls} />}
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
      {touch && framing ? (
        <PhotoTouch controls={controls} joystickScale={joystickScale} />
      ) : touch ? (
        <TouchControls
          controls={controls}
          action={hud.prompt?.action ?? null}
          other={pastime?.other ?? null}
          seat={seat}
          sandals={hud.sandals}
          hidden={dialogue !== null}
          joystickScale={joystickScale}
        />
      ) : dialogue || !hints || shooting ? null : (
        <>
          <ul className="hud-hint">
            {strings.hud.desktopHint.map(([inputs, effect]) => (
              <li key={effect}>
                <Keys keys={inputs} />
                {effect}
              </li>
            ))}
          </ul>
          {!pastime?.other && !game && !KEEPS_SANDALS.has(pastime?.id ?? '') && (
            <KitHint sandals={hud.sandals} seat={seat} />
          )}
        </>
      )}
    </div>
  );
}
