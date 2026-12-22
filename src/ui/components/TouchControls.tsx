import { useEffect, useState } from 'react';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { strings } from '../strings';
import { Joystick } from './Joystick';
import { TouchButton } from './TouchButton';

/** On-screen joystick and action buttons. Dragging anywhere else turns the camera. */
export function TouchControls({ controls }: { readonly controls: VirtualControls }) {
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
          label={strings.hud.interact}
          icon="wave"
          className="touch-button--interact"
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
