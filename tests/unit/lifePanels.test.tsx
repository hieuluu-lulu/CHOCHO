import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { WordBy, WordLine } from '../../src/data/words';
import { HungerBadge, WordBubble } from '../../src/ui/components/LifePanels';
import { strings } from '../../src/ui/strings';

const { who: people, lines } = strings.life;

describe('what people call out in passing', () => {
  it('is said by each of them in their own words, with nothing left to fill in', () => {
    for (const who of Object.keys(people) as WordBy[])
      for (const line of Object.keys(lines) as WordLine[]) {
        const html = renderToStaticMarkup(<WordBubble word={{ who, line, tone: 'kind' }} />);
        expect(html, `${who}: ${line}`).toContain(
          people[who].name.replace('{child}', strings.life.friend),
        );
        expect(html, `${who}: ${line}`).not.toMatch(/[{}]|undefined/);
      }
  });

  it('keeps its place while nobody says anything, so that the next word is read out', () => {
    expect(renderToStaticMarkup(<WordBubble word={null} />)).toBe(
      '<div class="word-place" role="status"></div>',
    );
  });
});

it('hunger is a bowl that empties, and says so to whoever cannot see it', () => {
  const some = renderToStaticMarkup(<HungerBadge fullness={0.314} />);
  expect(some).toContain('width:31%');
  expect(some).toContain(strings.life.hunger.low);
  expect(some).toMatch(/visually-hidden">[^<]*31/);
  const none = renderToStaticMarkup(<HungerBadge fullness={0} />);
  expect(none).toContain('hunger-badge--empty');
  expect(none).toContain(strings.life.hunger.empty);
});
