import type { DialogueView } from '../../game/GameplayHud';
import type { MouseEvent } from 'react';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { useCalled } from '../hooks/playerName';
import { fill, lookUp, strings } from '../strings';
import { Keys } from './Keys';
import { SpeakerPortrait } from './SpeakerPortrait';

const text = strings.story;

interface DialogueBoxProps {
  readonly dialogue: DialogueView;
  /** With a keyboard the buttons show their keys. */
  readonly touch: boolean;
  readonly controls: VirtualControls;
}

/**
 * What somebody says to the player: who, in what mood, one short line at a time. "Next" goes on,
 * "skip" ends the talk at once; nothing of the story is lost by skipping. Both are the game's own
 * actions, so the keys for them work as well as the buttons; the keycaps are for the eye only.
 */
export function DialogueBox({ dialogue, touch, controls }: DialogueBoxProps) {
  const name = text.speakers[dialogue.speaker];
  const called = useCalled();
  /** Like the game's own buttons: at once on touch-down, and on a click that no pointer made. */
  const pressing = (action: 'interact' | 'skip') => ({
    onPointerDown: () => {
      controls.press(action);
    },
    onClick: (event: MouseEvent) => {
      if (event.detail === 0) controls.press(action);
    },
  });
  return (
    <section className={`dialogue dialogue--${dialogue.speaker}`}>
      <SpeakerPortrait speaker={dialogue.speaker} emotion={dialogue.emotion} />
      <div className="dialogue__words" aria-live="polite" aria-atomic="true">
        <strong className="dialogue__name">
          {name}
          <span className="visually-hidden"> {text.says}</span>
        </strong>
        <p className="dialogue__line">
          {fill(lookUp(text.lines, dialogue.line) ?? '', { name: called })}
        </p>
      </div>
      <div className="dialogue__actions">
        <button
          type="button"
          className="dialogue__button dialogue__button--skip"
          {...pressing('skip')}
        >
          {!touch && (
            <span aria-hidden="true">
              <Keys keys={[text.skipKey]} />
            </span>
          )}
          {text.skip}
        </button>
        <button type="button" className="dialogue__button" {...pressing('interact')}>
          {!touch && (
            <span aria-hidden="true">
              <Keys keys={[text.nextKey]} />
            </span>
          )}
          {dialogue.last ? text.done : text.next}
        </button>
      </div>
    </section>
  );
}
