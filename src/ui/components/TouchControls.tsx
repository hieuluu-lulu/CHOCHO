import { useEffect, useState } from 'react';
import type { InteractionAction, PastimeView } from '../../game/GameplayHud';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { fill, strings } from '../strings';
import type { IconName } from './Icon';
import { Joystick } from './Joystick';
import type { Seat } from './PlayPanels';
import { TouchButton } from './TouchButton';

interface TouchControlsProps {
  readonly controls: VirtualControls;
  /** What interacting would do right now; null when it is a wave, or a ring of the bell. */
  readonly action: InteractionAction | null;
  /** What the button that throws sandals does instead, in the middle of something. */
  readonly other: PastimeView['other'];
  /** On a bicycle the buttons do other things, and say so. */
  readonly seat: Seat;
  /** How many sandals are left to throw. */
  readonly sandals: number;
  /** Put away while somebody talks to the player: the talk has its own buttons. */
  readonly hidden: boolean;
  /** The joystick's size, as the player set it. */
  readonly joystickScale: number;
}

const ACTION_ICONS: Readonly<Record<InteractionAction, IconName>> = {
  tease: 'paw',
  read: 'paw',
  close: 'paw',
  mount: 'bicycle',
  ring: 'bell',
  talk: 'chat',
  wake: 'chat',
  knock: 'chat',
  run: 'flag',
  bell: 'bell',
  hop: 'bicycle',
  borrow: 'bicycle',
  borrowFrom: 'bicycle',
  ferry: 'boat',
  call: 'boat',
  bail: 'drop',
  lift: 'boat',
  hail: 'boat',
  paddle: 'drop',
  cast: 'fish',
  pull: 'fish',
  launch: 'kite',
  tug: 'kite',
  stow: 'kite',
  reel: 'kite',
  beat: 'drum',
  plant: 'sprout',
  perch: 'paw',
  getOff: 'dismount',
  join: 'flag',
  kick: 'ball',
  shop: 'gift',
  browse: 'gift',
  gift: 'coin',
  swap: 'gift',
  present: 'gift',
  feast: 'bowl',
  eat: 'bowl',
  incense: 'lotus',
  kneel: 'lotus',
  bow: 'lotus',
  offer: 'lotus',
  ask: 'chat',
  sell: 'coin',
  shoulder: 'basket',
  pluck: 'sprout',
  weigh: 'coin',
  unshoulder: 'basket',
  collect: 'parcel',
  deliver: 'parcel',
  giveBack: 'parcel',
  borrowRing: 'swimRing',
  returnRing: 'swimRing',
  wages: 'coin',
  sleep: 'moon',
  nap: 'moon',
  getUp: 'sun',
  dress: 'shirt',
  furnish: 'home',
  rearrange: 'home',
  buy: 'coin',
  seeds: 'sprout',
  nextSeed: 'sprout',
  sow: 'sprout',
  water: 'sprout',
  harvest: 'sprout',
  sellProduce: 'coin',
  seePuppies: 'paw',
  nextPuppy: 'paw',
  takePuppy: 'home',
  nextName: 'chat',
  callPuppy: 'chat',
  feed: 'bowl',
  playPuppy: 'paw',
  petPuppy: 'paw',
  nextTrick: 'paw',
  doTrick: 'star',
  renamePuppy: 'chat',
  sitDown: 'paw',
  sowLeft: 'paw',
  sowRight: 'paw',
  playAgain: 'star',
  callHide: 'flag',
  joinHide: 'flag',
  startHide: 'flag',
  againHide: 'star',
  leaveHide: 'dismount',
  disguise: 'shirt',
  nextGuise: 'shirt',
  toot: 'bell',
  point: 'wave',
  callRaid: 'sprout',
  joinRaid: 'sprout',
  startRaid: 'sprout',
  againRaid: 'star',
  leaveRaid: 'dismount',
  snatch: 'sprout',
  nab: 'wave',
  callTug: 'flag',
  joinTug: 'flag',
  startTug: 'flag',
  againTug: 'star',
  leaveTug: 'dismount',
  callBikes: 'bicycle',
  joinBikes: 'bicycle',
  startBikes: 'flag',
  againBikes: 'star',
  leaveBikes: 'dismount',
  turnCourse: 'back',
  pushOff: 'sprint',
  changeSide: 'back',
  heave: 'drum',
  passBall: 'pass',
  callBall: 'wave',
  callMatch: 'ball',
  joinMatch: 'ball',
  startMatch: 'ball',
  againMatch: 'star',
  leaveMatch: 'dismount',
  callRace: 'flag',
  joinRace: 'flag',
  startRace: 'flag',
  againRace: 'star',
  leaveRace: 'dismount',
  changeBoat: 'back',
  row: 'drop',
  wish: 'chat',
  sitAtMat: 'gift',
  wrapCake: 'gift',
  treatLion: 'drum',
  sorry: 'wave',
  dig: 'sprout',
  plantGreens: 'sprout',
  plantRice: 'sprout',
  plantTea: 'sprout',
  weed: 'sprout',
  reap: 'sprout',
  dine: 'bowl',
  taunt: 'flag',
  takeBroom: 'sprout',
  putBroom: 'back',
  pickHat: 'wave',
  giveHat: 'gift',
  pickOrange: 'basket',
  giveOranges: 'gift',
  buyTofu: 'bowl',
  spoon: 'bowl',
  petCat: 'paw',
  feedHens: 'sprout',
  pullOut: 'wave',
  greetHost: 'chat',
  callChoi: 'hut',
  joinChoi: 'hut',
  startChoi: 'flag',
  againChoi: 'star',
  leaveChoi: 'dismount',
  strikeMo: 'mo',
  sitToCraft: 'lantern',
  nextLantern: 'back',
  makeLantern: 'lantern',
  callHeist: 'sandal',
  joinHeist: 'flag',
  startHeist: 'play',
  againHeist: 'play',
  leaveHeist: 'flag',
  dangleFish: 'fish',
  whistleOut: 'whistle',
  takeSandals: 'sandal',
  seeStock: 'cage',
  nextStock: 'back',
  buyStock: 'coin',
  giveStock: 'cage',
  givePig: 'pig',
  openCage: 'cage',
  strewHens: 'grain',
  strewDucks: 'grain',
  takeBran: 'bucket',
  putBran: 'back',
  pourBran: 'bucket',
  gatherEggs: 'egg',
  leaveEggs: 'nest',
  washPig: 'drop',
  scratchPig: 'wave',
  leadPig: 'rope',
  letIn: 'pen',
  dropRope: 'rope',
  cageFowl: 'cage',
  takePole: 'pole',
  putPole: 'back',
  grabPig: 'pig',
  pushIn: 'pen',
};

/**
 * On-screen joystick and action buttons. Dragging anywhere else turns the camera. Each button
 * says what it would do where the player stands, or sits.
 */
export function TouchControls({
  controls,
  action,
  other,
  seat,
  sandals,
  hidden,
  joystickScale,
}: TouchControlsProps) {
  const [sprinting, setSprinting] = useState(false);
  const text = strings.hud;

  // A toggle, so the thumb stays free for the camera and for jumping.
  useEffect(() => {
    controls.setSprint(sprinting);
    return () => {
      controls.setSprint(false);
    };
  }, [controls, sprinting]);

  const idle = seat === 'saddle' ? text.bell : text.interact;
  const idleIcon: IconName = seat === 'saddle' ? 'bell' : 'wave';
  return (
    <div
      className="touch-controls"
      hidden={hidden}
      onContextMenu={(event) => {
        event.preventDefault();
      }}
    >
      <Joystick label={text.joystick} controls={controls} scale={joystickScale} />
      <div className="touch-buttons">
        {other ? (
          <TouchButton
            label={text.interactShort[other]}
            icon={ACTION_ICONS[other]}
            className="touch-button--throw touch-button--ready"
            onPress={() => {
              controls.press('throw');
            }}
          />
        ) : (
          <TouchButton
            label={text.throw}
            name={fill(text.throwCount, { count: sandals })}
            icon="sandal"
            badge={sandals}
            className={
              sandals > 0 ? 'touch-button--throw' : 'touch-button--throw touch-button--empty'
            }
            onPress={() => {
              controls.press('throw');
            }}
          />
        )}
        <TouchButton
          label={action ? text.interactShort[action] : idle}
          icon={action ? ACTION_ICONS[action] : idleIcon}
          className={
            action ? 'touch-button--interact touch-button--ready' : 'touch-button--interact'
          }
          onPress={() => {
            controls.press('interact');
          }}
        />
        <TouchButton
          label={text.sprint}
          icon="sprint"
          className="touch-button--sprint"
          pressed={sprinting}
          onPress={() => {
            setSprinting((active) => !active);
          }}
        />
        <TouchButton
          label={seat ? text.dismount : text.jump}
          icon={seat ? 'dismount' : 'jump'}
          className="touch-button--jump"
          onPress={() => {
            controls.press('jump');
          }}
        />
      </div>
    </div>
  );
}
