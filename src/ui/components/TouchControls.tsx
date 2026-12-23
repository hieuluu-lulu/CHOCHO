import { useEffect, useState } from 'react';
import type { InteractionAction } from '../../game/GameplayHud';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { strings } from '../strings';
import { Joystick } from './Joystick';
import { TouchButton } from './TouchButton';

interface TouchControlsProps {
  readonly controls: VirtualControls;
  /** What interacting would do right now; null when it is a wave. */
  readonly action: InteractionAction | null;
}

/**
 * On-screen joystick and action buttons. Dragging anywhere else turns the camera. The interact
 * button says what it would do where the player stands.
 */
export function TouchControls({ controls, action }: TouchControlsProps) {
  const [sprinting, setSprinting] = useState(false);

  // A toggle, so the thumb stays free for the camera and for jumping.
  useEffect(() => {
    controls.setSprint(sprinting);
    return () => {
      controls.setSprint(false);
    };
  }, [controls, sprinting]);

  return (
    <div
      className="touch-controls"
      onContextMenu={(event) => {
        event.preventDefault();
      }}
    >
      <Joystick label={strings.hud.joystick} controls={controls} />
      <div className="touch-buttons">
        <TouchButton
          label={action ? strings.hud.interactShort[action] : strings.hud.interact}
          icon={action ? 'paw' : 'wave'}
          className={
            action ? 'touch-button--interact touch-button--ready' : 'touch-button--interact'
          }
          onPress={() => {
            controls.press('interact');
          }}
        />
        <TouchButton
          label={strings.hud.sprint}
          icon="sprint"
          className="touch-button--sprint"
          pressed={sprinting}
          onPress={() => {
            setSprinting((active) => !active);
          }}
        />
        <TouchButton
          label={strings.hud.jump}
          icon="jump"
          className="touch-button--jump"
          onPress={() => {
            controls.press('jump');
          }}
        />
      </div>
    </div>
  );
}
