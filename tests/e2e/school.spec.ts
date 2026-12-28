import { expect, test } from '@playwright/test';
import {
  createFingers,
  startWithTelemetry,
  type Telemetry,
  waitForTelemetry,
  watchProblems,
} from './helpers';
import { keyboardMover, touchMover, walk, walkUpTo } from './movers';

test.describe.configure({ timeout: 150_000 });

/** From the gate of the hamlet along the dike road, in by the gate of the school, to the classroom. */
const WAY_TO_SCHOOL = [
  { x: 6, z: 5 },
  { x: 130.4, z: 5 },
  { x: 132, z: 1.4 },
  { x: 130.4, z: -8 },
];
/** Up onto the veranda and through the door. */
const INTO_THE_CLASSROOM = [
  { x: 130.7, z: -17.9 },
  { x: 130.7, z: -20.4 },
];

/** Everybody runs in when the drum calls: the lesson is on once the class sits and is being taught. */
function isTaught(telemetry: Telemetry): boolean {
  const moods = String(telemetry['school.moods']).split(' ');
  const seated = moods.filter((mood) => mood === 'lesson').length;
  return telemetry['school.teacher'] === 'teach' && seated >= moods.length / 2;
}

test('a class gets up for whoever walks into the village school', async ({
  page,
  browserName,
  isMobile,
}) => {
  const problems = watchProblems(page);
  await startWithTelemetry(page);
  const mover = isMobile
    ? await touchMover(page, await createFingers(page, browserName))
    : keyboardMover(page);
  await walk(page, mover, WAY_TO_SCHOOL, ({ z }) => z < -6.5, 90_000);
  await waitForTelemetry(page, 'a lesson', isTaught, 60_000);
  await walkUpTo(page, mover, INTO_THE_CLASSROOM, (t) => t['school.greeting'] === true);
  await waitForTelemetry(
    page,
    'they go on with their lesson',
    (t) => t['school.greeting'] === false && t['school.teacher'] === 'teach',
  );
  expect(problems).toEqual([]);
});
