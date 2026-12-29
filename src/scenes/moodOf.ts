import type { ExpressionId } from '../data/expressions';
import type { Emotion } from '../data/story';
import { isSuccess } from '../game/GameplayHud';
import type { EncounterSystem } from '../game/systems/EncounterSystem';
import type { NewsFeed } from '../game/systems/NewsFeed';
import type { StorySystem } from '../game/systems/StorySystem';
import type { PastimeStage } from './PastimeStage';

export interface MoodSources {
  readonly encounters: Pick<EncounterSystem, 'kind' | 'warningDog' | 'result'>;
  readonly story: Pick<StorySystem, 'dialogue'>;
  readonly news: Pick<NewsFeed, 'current'>;
  readonly pastimes: Pick<PastimeStage, 'watching'> & {
    readonly life: Pick<
      PastimeStage['life'],
      'charged' | 'scolded' | 'starving' | 'downpour' | 'amused'
    >;
    readonly games?: { readonly mood: ExpressionId | null };
  };
  /** Before a camera that counts down, or has just gone off. */
  readonly photo?: { readonly mood: ExpressionId | null };
}

/** The face of whoever listens to somebody in this mood. */
const LISTENING: Readonly<Record<Emotion, ExpressionId>> = {
  happy: 'happy',
  worried: 'sorry',
  surprised: 'surprised',
  annoyed: 'embarrassed',
  curious: 'curious',
};

/** News at which one beams. */
const GOOD_NEWS: readonly string[] = ['keepsake', 'mission', 'outfit', 'secret', 'shared', 'pay'];

/**
 * What is on the player's mind, by what goes on around them: a dog that is after them before
 * anything else, and an empty belly last. Null while it is nothing in particular.
 */
export function moodOf({
  encounters,
  story,
  news,
  pastimes,
  photo,
}: MoodSources): ExpressionId | null {
  const { life } = pastimes;
  const { downpour } = life;
  if (encounters.kind === 'escape' || life.charged) return 'scared';
  if (downpour && downpour.fright > 0) return 'scared';
  if (encounters.warningDog) return 'surprised';
  if (photo?.mood) return photo.mood;
  const { result } = encounters;
  if (result && result.outcome !== 'forfeit')
    return isSuccess(result.outcome) ? 'happy' : 'embarrassed';
  const said = story.dialogue;
  if (said) return said.emotion && LISTENING[said.emotion];
  if (life.scolded) return 'sorry';
  if (life.amused) return 'laughing';
  if (pastimes.watching) return 'tender';
  if (pastimes.games?.mood) return pastimes.games.mood;
  const { current } = news;
  if (current && GOOD_NEWS.includes(current.kind)) return 'happy';
  if (life.starving) return 'tired';
  return downpour?.wet === true ? 'straining' : null;
}
