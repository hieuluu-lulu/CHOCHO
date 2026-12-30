import { HEIST_RULES } from '../../../shared/sandalHeist';
import { DOG_PROFILES, YARD_DOGS } from '../../data/dogs';
import { HEIST_CONFIG } from '../../data/heist';
import { strings } from '../strings';
import { Icon } from './Icon';

const copy = strings.play.games.heist;

/** From here on it is one wave too many; and from here down only the little one still cares. */
export const TOO_MUCH = 1 - HEIST_RULES.fish.wave;
const { wants } = HEIST_CONFIG;
/** The three of them, by how much it takes to bring them to the gate. */
const COMING = YARD_DOGS.map((id) => ({ id, name: DOG_PROFILES[id].displayName, from: wants[id] }));

type Stands = keyof typeof copy.wants;
export function standsAt(appetite: number): Stands {
  if (appetite >= TOO_MUCH) return 'much';
  return appetite >= wants.khoang ? 'good' : 'few';
}

const share = (value: number): string => `${String(Math.round(value * 100))}%`;

/**
 * How much the dogs want the fish. In the green two of them are at the gate, or all three; on the
 * left they turn round, and on the right one of them loses its temper.
 */
export function HeistLure({ appetite }: { readonly appetite: number }) {
  const stands = standsAt(appetite);
  return (
    <div className={`heist-lure heist-lure--${stands}`}>
      <p className="heist-lure__says" aria-live="off">
        <span key={stands}>{copy.wants[stands]}</span>
      </p>
      <div
        className="heist-lure__track"
        role="meter"
        aria-label={copy.appetite}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(appetite * 100)}
        aria-valuetext={copy.wants[stands]}
      >
        <span
          className="heist-lure__good"
          style={{ left: share(wants.khoang), width: share(TOO_MUCH - wants.khoang) }}
        />
        <span className="heist-lure__much" style={{ left: share(TOO_MUCH) }}>
          !
        </span>
        <span className="heist-lure__fill" style={{ width: share(Math.min(appetite, 1)) }} />
        {COMING.map(({ id, name, from }) => (
          <span
            key={id}
            className={`heist-lure__dog heist-lure__dog--${id}`}
            data-comes={appetite >= from}
            style={{ left: share(from) }}
            aria-hidden="true"
          >
            <Icon name="paw" />
            {name}
          </span>
        ))}
        <span className="heist-lure__fish" style={{ left: share(Math.min(appetite, 1)) }}>
          <Icon name="fish" />
        </span>
      </div>
    </div>
  );
}
