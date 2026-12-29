import type { PhotoView } from '../../game/GameplayHud';
import type { VirtualControls } from '../../game/input/VirtualControls';
import { Icon } from '../components/Icon';
import { Joystick } from '../components/Joystick';
import { Keys } from '../components/Keys';
import { TouchButton } from '../components/TouchButton';
import { fill, strings } from '../strings';

const text = strings.photo;
type Mine = Extract<PhotoView, { kind: 'mine' }>;

/** While the player sees the village through the lens. */
type Framing = Mine & { readonly phase: 'placing' | 'framing' | 'counting' | 'laughing' };

export const isFraming = (view: PhotoView | null): view is Framing =>
  view?.kind === 'mine' && ['placing', 'framing', 'counting', 'laughing'].includes(view.phase);

interface ViewfinderProps {
  readonly view: Framing;
  readonly touch: boolean;
  /** Whether the keys are listed: a setting. */
  readonly hints: boolean;
}

/**
 * What one sees who looks into the camera: the frame of the picture, how many are in it, and the
 * countdown. The frame has the place that `shareOfWindow` keeps free for it.
 */
export function Viewfinder({ view, touch, hints }: ViewfinderProps) {
  const { phase, count, heads, zoom, zooms } = view;
  const called = count === null ? null : (text.counts[count - 1] ?? null);
  return (
    <section className="finder" aria-label={text.finder.label}>
      <div className="finder__frame">
        <i className="finder__corners" aria-hidden="true" />
        {phase === 'laughing' && <div className="finder__flash" aria-hidden="true" />}
        <p className="finder__heads">
          <Icon name="friends" />
          {heads === 0 ? text.finder.nobody : fill(text.finder.heads, { count: heads })}
        </p>
        <Zoom step={zoom} steps={zooms} />
        <div className="finder__call" role="status">
          {called !== null ? (
            <strong key={called}>{called}</strong>
          ) : (
            <span>{phase === 'laughing' ? text.finder.taken : text.finder.framing}</span>
          )}
        </div>
      </div>
      {!touch && hints && phase !== 'counting' && (
        <ul className="finder__keys">
          {text.finder.keys.map(([keys, effect]) => (
            <li key={effect}>
              <Keys keys={keys} />
              {effect}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Zoom({ step, steps }: { readonly step: number; readonly steps: number }) {
  return (
    <p
      className="finder__zoom"
      role="img"
      aria-label={fill(text.finder.zoom, { step: step + 1, steps })}
    >
      {Array.from({ length: steps }, (_, at) => (
        <i key={at} data-on={at === step} />
      ))}
    </p>
  );
}

/** Takes the camera out, where there is no key to do it. */
export function PhotoOpen({ controls }: { readonly controls: VirtualControls }) {
  return (
    <button
      type="button"
      className="photo-open"
      aria-label={text.open}
      onClick={() => {
        controls.press('photo');
      }}
    >
      <Icon name="camera" />
    </button>
  );
}

interface PhotoTouchProps {
  readonly controls: VirtualControls;
  readonly joystickScale: number;
}

/** The buttons of the camera take the place of the others while the player looks through it. */
export function PhotoTouch({ controls, joystickScale }: PhotoTouchProps) {
  const press = (action: 'interact' | 'throw' | 'skip' | 'reset') => () => {
    controls.press(action);
  };
  return (
    <div
      className="touch-controls"
      onContextMenu={(event) => {
        event.preventDefault();
      }}
    >
      <Joystick label={text.touch.joystick} controls={controls} scale={joystickScale} />
      <div className="touch-buttons">
        <TouchButton
          label={text.touch.away}
          icon="back"
          className="touch-button--throw"
          onPress={press('throw')}
        />
        <TouchButton
          label={text.touch.nearer}
          icon="nearer"
          className="touch-button--interact"
          onPress={press('reset')}
        />
        <TouchButton
          label={text.touch.wider}
          icon="wider"
          className="touch-button--sprint"
          onPress={press('skip')}
        />
        <TouchButton
          label={text.touch.snap}
          icon="camera"
          className="touch-button--jump"
          onPress={press('interact')}
        />
      </div>
    </div>
  );
}

/**
 * One line about cameras while the player does not look through one: theirs is being put up or
 * away, a friend is about to take a picture, or why there is none to be taken now.
 */
export function PhotoLine({ view }: { readonly view: PhotoView | null }) {
  const line = view === null ? null : lineOf(view);
  return (
    <div className="photo-line" role="status">
      {line !== null && (
        <p className={view?.kind === 'refused' ? 'photo-line__text is-no' : 'photo-line__text'}>
          <Icon name="camera" />
          <span>{line}</span>
          {view?.kind === 'friend' && view.count !== null && (
            <strong key={view.count}>{text.counts[view.count - 1]}</strong>
          )}
        </p>
      )}
    </div>
  );
}

function lineOf(view: PhotoView): string | null {
  if (view.kind === 'refused') return text.refusals[view.why];
  if (view.kind === 'mine') {
    if (isFraming(view)) return null;
    const isAway = view.phase === 'fetching' || view.phase === 'folding';
    return isAway ? text.finder.folding : text.finder.setting;
  }
  const { by, count, framed } = view;
  const name = by === '' ? strings.menu.name.someone : by;
  const { counting, beside, ready, waiting } = text.friend;
  if (count === null) return fill(framed ? ready : waiting, { name });
  return fill(framed ? counting : beside, { name });
}
