import { expect, type CDPSession, type Locator, type Page } from '@playwright/test';

/** Collects everything the browser would report as a problem. */
export function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`exception: ${error.message}`));
  page.on('requestfailed', (request) => {
    // Chrome fetches the tab's icon at its leisure, and gives up on it when the page is left.
    const isLeft = request.failure()?.errorText === 'net::ERR_ABORTED';
    if (isLeft && request.url().endsWith('/favicon.svg')) return;
    problems.push(`request: ${request.url()}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400)
      problems.push(`http ${String(response.status())}: ${response.url()}`);
  });
  return problems;
}

/**
 * How long to wait for the game after it starts loading. The loading bar alone takes two seconds,
 * and several browsers share the machine.
 */
export const LOAD_TIMEOUT = 20_000;

export async function expectPhase(page: Page, phase: string, timeout?: number): Promise<void> {
  const options = timeout === undefined ? {} : { timeout };
  await expect(page.locator('[data-phase]')).toHaveAttribute('data-phase', phase, options);
}

/**
 * Waits for the title and presses the button that plays: "Chơi ngay" for whoever is new,
 * "Tiếp tục" where there is a save. With a finger where the device has a touch screen, so that
 * the game keeps to its touch layout. Whoever has no name yet is asked for one, and takes the first
 * that is suggested, in whatever language the game is.
 */
export async function pressPlay(page: Page): Promise<void> {
  await expectPhase(page, 'title', LOAD_TIMEOUT);
  const play = page.locator('.title__primary');
  const handheld = await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches);
  const press = (what: Locator): Promise<void> => (handheld ? what.tap() : what.click());
  await press(play);
  await expect(page.locator('[data-phase="running"], .name-ideas').first()).toBeAttached();
  if ((await page.locator('.name-ideas').count()) > 0) {
    await press(page.locator('.name-ideas__one').first());
    await press(page.locator('.entrance button[type="submit"]'));
  }
  await expectPhase(page, 'running');
}

/** Opens the game, waits until its loading bar is full and the title is shown, and plays. */
export async function startGame(page: Page, url = '/'): Promise<void> {
  await page.goto(url);
  await pressPlay(page);
}

/** Loads the page again, as a player who comes back does, and plays on. */
export async function reloadGame(page: Page): Promise<void> {
  await page.reload();
  await pressPlay(page);
  await expect(page.locator('#debug-panel')).toContainText('cameraDistance');
}

export interface Telemetry {
  readonly fps: number;
  /** `title` while the world idles behind the main menu, `play` in the game. */
  readonly view: string;
  /** The level of quality that is drawn with: `low`, `medium` or `high`. */
  readonly quality: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly speed: number;
  readonly grounded: boolean;
  readonly waving: boolean;
  /** Flailing on the spot after a dog let go, or after a crash on the bicycle. */
  readonly startled: boolean;
  /** A dog has the player by the shorts, and how often one has torn them. */
  readonly held: boolean;
  readonly torn: number;
  /** On the bicycle. */
  readonly riding: boolean;
  /** Sandals on the feet, ready to throw. */
  readonly sandals: number;
  readonly score: number;
  /** `none`, `escape`, `pursuit` or `run`. */
  readonly encounter: string;
  /**
   * What interacting would do: `tease`, `read`, `close`, `mount`, `ring`, `talk`, `run`, `bell`,
   * or empty for a wave.
   */
  readonly prompt: string;
  /** What the player is in the middle of besides, like a crossing on the ferry; empty if nothing. */
  readonly pastime: string;
  /** Id of the line somebody is saying to the player; empty while nobody talks. */
  readonly dialogue: string;
  /** Id of the notice being read; empty if none. */
  readonly notice: string;
  readonly cameraYaw: number;
  readonly cameraPitch: number;
  readonly cameraDistance: number;
  readonly drawCalls: number;
  /**
   * Per dog, keyed like `vang.state`: state, reason, x, z, speed, sees, distance and travel. Of the
   * chase games: `encounter.dog`, `.left`, `.result` and `.warning`, `markers.collected`, `.total`,
   * `.nextX` and `.nextZ`, and `prompt.target`. Of the bicycle and the sandals: `bicycle.x`, `.z` and
   * `.speed`, `sandals.states`, `.x` and `.z`. Of the progress: `encounter.points` and
   * `progress.keepsakes`, `.places`, `.missions`, `.objective`, `.lesson`, `.outfit`, `.saving` and
   * `.story` (the story's flags). Of the story: `story.things` (what of it lies about, by the flag
   * that finding it sets), `story.news` (who has something new to say) and `story.hold` (how dark it wants
   * the evening). Of the day: `day.count`, `.time`, `.part` and `.dusk`. Of the sound:
   * `audio.state`, `.master`, `.music`, `.sfx` and `.ambience` (the gains; the last goes down
   * during a chase), `.played`, `.dropped`, `.voices` and `.level`. Of the feel of the play:
   * `feel.dust`, `.rush` and `.mark` (over a dog: `warn`, `chase` or `search`).
   */
  readonly [key: `${string}.${string}`]: number | string | boolean;
}

/**
 * Where a test plays: the hamlet the game opens in, or the walled practice yard, whose plain
 * layout the tests of the dogs' behaviour and of walking into walls were written for.
 */
export type Arena = 'village' | 'practice';

/** Starts the game with the debug panel, which exposes the live simulation values. */
export async function startWithTelemetry(page: Page, arena: Arena = 'village'): Promise<void> {
  await startGame(page, arena === 'practice' ? '/?debug&scene=practice' : '/?debug');
  await expect(page.locator('#debug-panel')).toContainText('cameraDistance');
}

export async function readTelemetry(page: Page): Promise<Telemetry> {
  return JSON.parse((await page.locator('#debug-panel').textContent()) ?? '') as Telemetry;
}

/**
 * Whether this browser can make a sound. Playwright's WebKit for Windows comes without Web Audio:
 * there the game has to say so and go on in silence. Wherever there is Web Audio, sound has to run.
 */
export function hasWebAudio(page: Page): Promise<boolean> {
  return page.evaluate(() => 'AudioContext' in window);
}

/** Waits until the live simulation values satisfy `condition` and returns them. */
export async function waitForTelemetry(
  page: Page,
  description: string,
  condition: (telemetry: Telemetry) => boolean,
  timeout = 8000,
): Promise<Telemetry> {
  let latest = await readTelemetry(page);
  await expect
    .poll(
      async () => {
        latest = await readTelemetry(page);
        return condition(latest);
      },
      { message: description, intervals: [50], timeout },
    )
    .toBe(true);
  return latest;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Several independent fingers on the screen. */
export interface Fingers {
  down(id: number, at: Point): Promise<void>;
  /** Moves in small increments, like a real finger. */
  move(id: number, to: Point): Promise<void>;
  up(id: number): Promise<void>;
  /** The system takes all touches away, e.g. for a notification or a gesture. */
  cancelAll(): Promise<void>;
}

export async function createFingers(page: Page, browserName: string): Promise<Fingers> {
  return browserName === 'chromium'
    ? new NativeFingers(await page.context().newCDPSession(page))
    : new SyntheticFingers(page);
}

const MOVE_STEPS = 5;

function* pathBetween(from: Point, to: Point): Generator<Point> {
  for (let step = 1; step <= MOVE_STEPS; step += 1) {
    const t = step / MOVE_STEPS;
    yield { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  }
}

/** Real multi-touch input through the DevTools protocol, including the browser's own handling. */
class NativeFingers implements Fingers {
  readonly #session: CDPSession;
  readonly #touches = new Map<number, Point>();

  constructor(session: CDPSession) {
    this.#session = session;
  }

  async down(id: number, at: Point): Promise<void> {
    this.#touches.set(id, at);
    await this.#send('touchStart', [...this.#touches.keys()]);
  }

  async move(id: number, to: Point): Promise<void> {
    for (const point of pathBetween(this.#touches.get(id) ?? to, to)) {
      this.#touches.set(id, point);
      await this.#send('touchMove', [...this.#touches.keys()]);
    }
  }

  async up(id: number): Promise<void> {
    // For touchEnd the protocol expects the lifted fingers, not the remaining ones.
    await this.#send('touchEnd', [id]);
    this.#touches.delete(id);
  }

  async cancelAll(): Promise<void> {
    this.#touches.clear();
    await this.#send('touchCancel', []);
  }

  async #send(
    type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
    ids: readonly number[],
  ): Promise<void> {
    const touchPoints = ids.map((id) => ({ id, ...(this.#touches.get(id) ?? { x: 0, y: 0 }) }));
    await this.#session.send('Input.dispatchTouchEvent', { type, touchPoints });
  }
}

/**
 * Playwright offers no multi-touch for WebKit, so this dispatches pointer events by hand. Events of
 * a finger keep going to the element it started on, as they do under implicit touch capture.
 */
class SyntheticFingers implements Fingers {
  readonly #page: Page;
  readonly #touches = new Map<number, Point>();

  constructor(page: Page) {
    this.#page = page;
  }

  async down(id: number, at: Point): Promise<void> {
    this.#touches.set(id, at);
    await this.#dispatch('pointerdown', id, at);
  }

  async move(id: number, to: Point): Promise<void> {
    for (const point of pathBetween(this.#touches.get(id) ?? to, to)) {
      this.#touches.set(id, point);
      await this.#dispatch('pointermove', id, point);
    }
  }

  async up(id: number): Promise<void> {
    await this.#end('pointerup', id);
  }

  async cancelAll(): Promise<void> {
    for (const id of [...this.#touches.keys()]) await this.#end('pointercancel', id);
  }

  async #end(type: string, id: number): Promise<void> {
    const at = this.#touches.get(id);
    this.#touches.delete(id);
    if (at) await this.#dispatch(type, id, at);
  }

  async #dispatch(type: string, id: number, { x, y }: Point): Promise<void> {
    await this.#page.evaluate(
      ([eventType, pointerId, clientX, clientY]) => {
        const store = window as unknown as { fingerTargets?: Map<number, Element> };
        const targets = (store.fingerTargets ??= new Map<number, Element>());
        if (eventType === 'pointerdown') {
          const hit = document.elementFromPoint(clientX, clientY);
          if (hit) targets.set(pointerId, hit);
        }
        targets.get(pointerId)?.dispatchEvent(
          new PointerEvent(eventType, {
            pointerId,
            clientX,
            clientY,
            pointerType: 'touch',
            bubbles: true,
            cancelable: true,
          }),
        );
      },
      [type, id, x, y] as const,
    );
  }
}
