import { useId, type ReactNode } from 'react';
import { OUTFITS, type OutfitColors, type OutfitId } from '../../data/outfits';
import { STORY_MEMENTOS } from '../../data/story';
import type { FindView, ProgressView } from '../../game/ProgressView';
import { fill, lookUp, strings } from '../strings';
import { Icon } from './Icon';
import { KeepsakeIcon } from './KeepsakeIcon';
import { Postcard } from './Postcard';

const text = strings.progress;

function Section({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  const id = useId();
  return (
    <section className="journal__section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

function countOf(finds: readonly FindView<string>[]): { found: number; total: number } {
  return { found: finds.filter(({ found }) => found).length, total: finds.length };
}

const CHAPTER_ICONS = {
  locked: 'lock',
  active: 'flag',
  completed: 'check',
} as const;

/**
 * The story: its chapters, the one being played, and those that wait for it to be done. What each
 * part of it ended with is kept here.
 */
export function StoryList({ story }: Pick<ProgressView, 'story'>) {
  const { chapters, title } = strings.story;
  const mementos = STORY_MEMENTOS.flatMap(({ chapter, notice }) => {
    const copy = strings.play.notices[notice];
    const isDone = story.some(({ id, state }) => id === chapter && state === 'completed');
    return copy && isDone ? [{ notice, copy }] : [];
  });
  return (
    <Section title={title}>
      <ul className="mission-list">
        {story.map(({ id, state, done, total }) => {
          const chapter = lookUp(chapters, id);
          return (
            <li key={id} className={`mission mission--${state}`}>
              <Icon name={CHAPTER_ICONS[state]} />
              <p>
                <strong>{chapter?.title}</strong>
                <span>{chapter?.summary}</span>
              </p>
              <p className="mission__state">
                <span>{text.journal.state[state]}</span>
                <span>{fill(text.count, { done, total })}</span>
              </p>
            </li>
          );
        })}
      </ul>
      {mementos.map(({ notice, copy }) => (
        <Postcard key={notice} notice={notice} copy={copy} heading="h3" />
      ))}
    </Section>
  );
}

export function MissionList({ missions }: Pick<ProgressView, 'missions'>) {
  return (
    <Section title={text.journal.missions}>
      <ul className="mission-list">
        {missions.map(({ id, state, done, total, reward }) => {
          const mission = lookUp(text.missions, id);
          return (
            <li key={id} className={`mission mission--${state}`}>
              <Icon name={state === 'completed' ? 'check' : state === 'locked' ? 'lock' : 'flag'} />
              <p>
                <strong>{mission?.title}</strong>
                <span>{state === 'locked' ? text.journal.lockedMission : mission?.hint}</span>
              </p>
              <p className="mission__state">
                <span>{text.journal.state[state]}</span>
                <span>
                  {state === 'active' && total > 1
                    ? fill(text.count, { done, total })
                    : fill(text.points, { points: reward })}
                </span>
              </p>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** Hidden missions: a riddle for each, and what it was once somebody has done it. */
export function SecretList({ secrets }: Pick<ProgressView, 'secrets'>) {
  const { unknownSecret, together, secretsIntro } = text.journal;
  return (
    <Section title={fill(text.journal.secrets, countOf(secrets))}>
      <p className="journal__intro">{secretsIntro}</p>
      <ul className="mission-list">
        {secrets.map(({ id, found, together: takesFriend }) => (
          <li key={id} className={found ? 'mission mission--completed' : 'mission mission--secret'}>
            <Icon name={found ? 'star' : 'lock'} />
            <p>
              <strong>
                {found ? text.secrets[id].name : unknownSecret}
                {!found && <span className="visually-hidden">{text.journal.notFound}</span>}
              </strong>
              <span>{text.secrets[id].riddle}</span>
            </p>
            {takesFriend && (
              <p className="mission__friends">
                <Icon name="friends" />
                {together}
              </p>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function KeepsakeGrid({ keepsakes }: Pick<ProgressView, 'keepsakes'>) {
  return (
    <Section title={fill(text.journal.keepsakes, countOf(keepsakes))}>
      <ul className="keepsake-grid">
        {keepsakes.map(({ id, found }) => (
          <li key={id} className={found ? 'keepsake' : 'keepsake keepsake--unknown'}>
            <KeepsakeIcon id={id} found={found} />
            <strong>{found ? text.keepsakes[id].name : text.journal.notFound}</strong>
            {!found && <span>{text.keepsakes[id].hint}</span>}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function PlaceList({ places }: Pick<ProgressView, 'places'>) {
  return (
    <Section title={fill(text.journal.places, countOf(places))}>
      <ul className="place-list">
        {places.map(({ id, found }) => (
          <li key={id} className={found ? 'place' : 'place place--unknown'}>
            <Icon name={found ? 'check' : 'pin'} />
            {text.places[id]}
            {!found && <span className="visually-hidden">{text.journal.notFound}</span>}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function RecordList({ records }: Pick<ProgressView, 'records'>) {
  return (
    <Section title={text.journal.records}>
      <dl className="record-list">
        {records.map(({ challenge, score }) => (
          <div key={challenge}>
            <dt>{text.records[challenge]}</dt>
            <dd>{score > 0 ? fill(text.journal.record, { score }) : text.journal.noRecord}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

interface PuppyCardProps {
  /** What it is called. */
  readonly name: string;
  readonly onRename: () => void;
}

/** The player's puppy, which can have another name at any time. */
export function PuppyCard({ name, onRename }: PuppyCardProps) {
  return (
    <Section title={text.journal.puppy}>
      <p className="puppy-card">
        <Icon name="paw" />
        <strong>{name}</strong>
        <button type="button" className="button button--secondary" onClick={onRename}>
          <Icon name="chat" />
          {text.journal.renamePuppy}
        </button>
      </p>
    </Section>
  );
}

interface OutfitPickerProps extends Pick<ProgressView, 'outfits'> {
  readonly onWear: (id: OutfitId) => void;
}

export function OutfitPicker({ outfits, onWear }: OutfitPickerProps) {
  return (
    <Section title={text.journal.outfits}>
      <ul className="outfit-grid">
        {outfits.map(({ id, unlocked, worn, mission }) => {
          const colors = OUTFITS.find((outfit) => outfit.id === id)?.colors;
          const name = mission === null ? '' : (lookUp(text.missions, mission)?.title ?? '');
          return (
            <li key={id}>
              <button
                type="button"
                className="outfit"
                aria-pressed={worn}
                disabled={!unlocked}
                onClick={() => {
                  onWear(id);
                }}
              >
                {colors && <OutfitPicture colors={colors} />}
                <strong>{text.outfits[id]}</strong>
                {!unlocked && <span>{fill(text.journal.unlockBy, { name })}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** Hat, shirt and shorts in the colours of an outfit. */
function OutfitPicture({ colors }: { readonly colors: OutfitColors }) {
  const line = { stroke: '#4a3327', strokeWidth: 1.6, strokeLinejoin: 'round' } as const;
  return (
    <svg className="outfit__picture" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M16 35h16l1 10h-7l-2-5-2 5h-7z" fill={colors.shorts} {...line} />
      <path d="M17 18h14l9 6-4 6-4-2v9H16v-9l-4 2-4-6z" fill={colors.shirt} {...line} />
      <path d="M20 18c1 4 7 4 8 0z" fill="#f8f5ec" {...line} />
      <path d="M24 2l17 13c-9 4-25 4-34 0z" fill={colors.straw} {...line} />
      <path d="M15.5 9.5c5 2 12 2 17 0" fill="none" {...line} stroke={colors.strawShade} />
    </svg>
  );
}
