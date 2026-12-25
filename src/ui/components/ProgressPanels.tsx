import type { Objective, ProgressNews } from '../../game/ProgressView';
import { fill, lookUp, money, strings } from '../strings';
import { Icon } from './Icon';
import { KeepsakeIcon } from './KeepsakeIcon';

const text = strings.progress;

/** The mission to work on next, and how far it has got. In the first one, what to try next. */
export function ObjectivePanel({
  objective,
  touch,
}: {
  readonly objective: Objective;
  readonly touch: boolean;
}) {
  const mission = lookUp(text.missions, objective.mission);
  if (!mission) return null;
  const { lesson, done, total } = objective;
  const hint = lesson ? text.lessons[lesson][touch ? 'touch' : 'desktop'] : mission.hint;
  return (
    <section className="objective" aria-label={text.objectiveLabel}>
      <Icon name="flag" />
      <p>
        <strong>{mission.title}</strong>
        <span>{hint}</span>
      </p>
      {total > 1 && <span className="objective__count">{fill(text.count, { done, total })}</span>}
    </section>
  );
}

/** A piece of news about the player's progress. Its live region is around it. */
export function NewsToast({ news }: { readonly news: ProgressNews }) {
  const { title, detail, points } = describe(news);
  return (
    <div className="toast toast--news">
      {news.kind === 'keepsake' && <KeepsakeIcon id={news.id} found />}
      {news.kind === 'pay' && <Icon name="coin" />}
      <p>
        <strong>{title}</strong>
        {detail !== null && <span>{detail}</span>}
      </p>
      {points > 0 && <span className="toast__points">{fill(text.points, { points })}</span>}
    </div>
  );
}

function describe(news: ProgressNews): { title: string; detail: string | null; points: number } {
  switch (news.kind) {
    case 'keepsake':
      return {
        title: fill(text.news.keepsake, { name: text.keepsakes[news.id].name }),
        detail: fill(text.news.keepsakeDetail, { found: news.found, total: news.total }),
        points: news.points,
      };
    case 'place':
      return {
        title: fill(text.news.place, { name: text.places[news.id] }),
        detail: null,
        points: news.points,
      };
    case 'mission': {
      const name = lookUp(text.missions, news.id)?.title ?? '';
      return { title: fill(text.news.mission, { name }), detail: null, points: news.points };
    }
    case 'outfit':
      return {
        title: fill(text.news.outfit, { name: text.outfits[news.id] }),
        detail: text.news.outfitDetail,
        points: 0,
      };
    case 'pay':
      return {
        title: fill(text.news.pay, { amount: money(news.amount) }),
        detail: text.news.payFor[news.work],
        points: 0,
      };
    case 'save':
      return { title: text.news.save, detail: text.saving[news.health], points: 0 };
  }
}
