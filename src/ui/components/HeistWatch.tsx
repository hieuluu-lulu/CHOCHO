import { HEIST_RULES } from '../../../shared/sandalHeist';
import type { HeistView } from '../../game/GameplayHud';
import { fill, strings } from '../strings';
import { Icon, type IconName } from './Icon';

const copy = strings.play.games.heist;
type Mind = HeistView['minds'][number]['mind'];

/** What a dog is up to that minds nobody is to be seen over the dog itself; here it is only told. */
const MINDS: Readonly<Record<Mind, IconName>> = {
  ...{ asleep: 'paw', calm: 'paw', begs: 'paw' },
  listens: 'ear',
  'after-them': 'alert',
};

/** What one sees from the bricks: the three dogs by name, and whether one can whistle again. */
export function HeistWatch({ minds, breath }: Pick<HeistView, 'minds'> & { breath: number }) {
  const ready = breath <= 0;
  const heard = minds.some(({ mind }) => mind === 'listens');
  return (
    <div className="heist-watch">
      <ul className="heist-watch__dogs" aria-label={copy.dogs}>
        {minds.map(({ name, mind }) => (
          <li key={name} className={`heist-dog heist-dog--${mind}`}>
            <span className="heist-dog__icon">
              <Icon name={MINDS[mind]} />
            </span>
            <strong>{name}</strong>
            <span className="heist-dog__mind">{copy.minds[mind]}</span>
          </li>
        ))}
      </ul>
      <p
        className={`heist-whistle${ready ? ' heist-whistle--ready' : ''}${ready && heard ? ' heist-whistle--now' : ''}`}
      >
        {!ready && (
          <span
            className="heist-whistle__breath"
            style={{
              width: `${String(Math.round((1 - Math.min(breath / HEIST_RULES.whistle, 1)) * 100))}%`,
            }}
          />
        )}
        <Icon name="whistle" />
        <span>{ready ? copy.whistle.ready : fill(copy.whistle.rests, { seconds: breath })}</span>
      </p>
    </div>
  );
}
