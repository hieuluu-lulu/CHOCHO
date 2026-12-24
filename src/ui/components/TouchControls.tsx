import { useEffect, useState } from 'react';
import type { InteractionAction, PastimeView } from '../../game/GameplayHud';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { fill, strings } from '../strings';
import type { IconName } from './Icon';
import { Joystick } from './Joystick';
import { TouchButton } from './TouchButton';

interface TouchControlsProps {
  readonly controls: VirtualControls;
  /** What interacting would do right now; null when it is a wave, or a ring of the bell. */
  readonly action: InteractionAction | null;
  /** What the button that throws sandals does instead, in the middle of something. */
  readonly other: PastimeView['other'];
  /** On the bicycle the buttons do other things, and say so. */
  readonly riding: boolean;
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
  run: 'flag',
  bell: 'bell',
  ferry: 'boat',
  bail: 'drop',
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
  kick: 'flag',
  feast: 'bowl',
  eat: 'bowl',
  incense: 'lotus',
  kneel: 'lotus',
  bow: 'lotus',
  offer: 'lotus',
};

/**
 * On-screen joystick and action buttons. Dragging anywhere else turns the camera. Each button
 * says what it would do where the player stands, or sits.
 */
export function TouchControls({
  controls,
  action,
  other,
  riding,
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

  const idle = riding ? text.bell : text.interact;
  const idleIcon: IconName = riding ? 'bell' : 'wave';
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
          label={riding ? text.dismount : text.jump}
          icon={riding ? 'dismount' : 'jump'}
          className="touch-button--jump"
          onPress={() => {
            controls.press('jump');
          }}
        />
      </div>
    </div>
  );
}
