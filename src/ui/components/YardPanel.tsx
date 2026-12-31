import type { Cage, StockId } from '../../data/livestock';
import type { YardBoard } from '../../game/GameplayHud';
import { fill, strings } from '../strings';
import { Icon, type IconName } from './Icon';

const copy = strings.play.yard;
type Pen = YardBoard['pens'][number];

export const KIND_ICONS: Readonly<Record<StockId, IconName>> = {
  chicken: 'hen',
  duck: 'duck',
  pig: 'pig',
};

interface YardPanelProps {
  readonly board: YardBoard;
  /** Whether it is told elsewhere already how tired the pig is that has broken out. */
  readonly chased: boolean;
}

/** Whose back yard it is. */
export const yardTitle = ({ host }: YardBoard): string =>
  host === null ? copy.title : fill(copy.hosted, { name: host });

/**
 * What there is behind a house, for whoever stands there: of each kind how many, whether they are
 * hungry, how many eggs wait in the straw, and how long it is until the next one is grown.
 */
export function YardPanel({ board, chased }: YardPanelProps) {
  const { host, pens, brood, clean, tired } = board;
  const pigs = pens.some(({ id, count }) => id === 'pig' && count > 0);
  const title = yardTitle(board);
  return (
    <aside className="yard-panel" aria-label={title}>
      <p className="yard-panel__title">{title}</p>
      <ul className="yard-pens">
        {pens.map((pen) => (
          <Row key={pen.id} pen={pen} own={host === null} />
        ))}
      </ul>
      {brood && (
        <p className="yard-panel__note">
          <Icon name="nest" />
          <span>{fill(copy.brood, brood)}</span>
        </p>
      )}
      {clean && pigs && (
        <p className="yard-panel__note yard-panel__note--clean">
          <Icon name="drop" />
          <span>{copy.clean}</span>
        </p>
      )}
      {tired !== null && !chased && <Tired tired={tired} />}
    </aside>
  );
}

/** One kind of them. Read out as sentences; seen as a line of pictures and numbers. */
function Row({ pen, own }: { readonly pen: Pen; readonly own: boolean }) {
  const { id, count, room, hungry, eggs, nights } = pen;
  const lives = count > 0;
  const state = !lives ? 'none' : hungry ? 'hungry' : 'fed';
  const age = nights === null ? copy.grown : fill(copy.nights, { nights });
  return (
    <li className={`yard-pen yard-pen--${state}`}>
      <span className="visually-hidden">{spoken(pen, own)}</span>
      <span className="yard-pen__icon" aria-hidden="true">
        <Icon name={KIND_ICONS[id]} />
      </span>
      <span className="yard-pen__kind" aria-hidden="true">
        {copy.kinds[id]} <b>{fill(copy.count, { count, room })}</b>
      </span>
      <span className="yard-pen__state" aria-hidden="true">
        {copy[state]}
      </span>
      {/* How old somebody else's are only they know. */}
      {lives && own && (
        <span className="yard-pen__age" aria-hidden="true">
          {age}
        </span>
      )}
      {eggs > 0 && (
        <span className="yard-pen__eggs" aria-hidden="true">
          <Icon name="egg" />
          {/* Said anew, so that it pops up when some are taken. */}
          <b key={eggs}>{eggs}</b>
        </span>
      )}
    </li>
  );
}

function spoken({ id, count, room, hungry, eggs, nights }: Pen, own: boolean): string {
  const say = copy.spoken;
  const kind = copy.kinds[id];
  if (count === 0) return fill(say.none, { kind, room });
  const parts = [fill(say.some, { kind, count, room }), hungry ? say.hungry : say.fed];
  if (eggs > 0) parts.push(fill(say.eggs, { eggs }));
  if (own) parts.push(nights === null ? say.grown : fill(say.nights, { nights }));
  return parts.join(' ');
}

function Tired({ tired }: { readonly tired: number }) {
  const percent = Math.round(tired * 100);
  return (
    <div className="yard-panel__tired">
      <span aria-hidden="true">{copy.tired}</span>
      <div
        className="gauge"
        role="meter"
        aria-label={copy.tired}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ width: `${String(percent)}%` }} />
      </div>
    </div>
  );
}

/** What is in the bamboo cage that the player carries, beside their purse. */
export function CageCount({ cage }: { readonly cage: Cage }) {
  const { id, grown, count } = cage;
  const words = fill(grown ? copy.cage.grown : copy.cage.young, {
    count,
    name: copy.cage.names[id],
  });
  return (
    <>
      <Icon name="cage" />
      <span aria-hidden="true">{count}</span>
      <Icon name={KIND_ICONS[id]} />
      <span className="visually-hidden">{words}</span>
    </>
  );
}

/** The same by itself, for an upright phone: there the mission lies over the purse. */
export function CageBadge({ cage }: { readonly cage: Cage }) {
  return (
    <p className="cage-badge">
      <CageCount cage={cage} />
    </p>
  );
}
