// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PhotoView } from '../../src/game/GameplayHud';
import type { VirtualControls } from '../../src/game/input/VirtualControls';
import { AlbumSection } from '../../src/ui/photo/AlbumSection';
import type { AlbumView, PhotoCard } from '../../src/ui/photo/AlbumView';
import * as darkroom from '../../src/ui/photo/composePostcard';
import { PhotoDialog } from '../../src/ui/photo/PhotoDialog';
import { PhotoNews } from '../../src/ui/photo/PhotoNews';
import { PhotosContext, type Photos } from '../../src/ui/photo/PhotosContext';
import {
  isFraming,
  PhotoLine,
  PhotoOpen,
  PhotoTouch,
  Viewfinder,
} from '../../src/ui/photo/Viewfinder';
import { stringsOf } from '../../src/ui/strings';

const text = stringsOf('vi').photo;
let root: Root;
let host: HTMLElement;

const CARD: PhotoCard = {
  id: 4,
  by: null,
  words: {
    ...{ title: 'Sân đình, Xóm Quẹo', people: 'Trong hình: Tí và Na', when: 'Sáng, ngày thứ 3' },
    ...{ address: 'xom-queo.example', postmark: 'X', postmarkDay: 'NGÀY 3', stamp: 'TEM' },
  },
  print: { blob: new Blob(['x'], { type: 'image/jpeg' }), url: 'blob:4' },
};
const MINE = {
  ...{ kind: 'mine', phase: 'framing', count: null, zoom: 1, zooms: 5, heads: 2 },
} as const satisfies PhotoView;

const show = (node: React.ReactNode): void => {
  act(() => {
    root.render(node);
  });
};
const button = (name: string): HTMLElement | undefined =>
  [...host.querySelectorAll<HTMLElement>('button, a')].find(
    (each) => each.textContent === name || each.getAttribute('aria-label') === name,
  );
const press = async (name: string): Promise<void> => {
  const found = button(name);
  if (!found) throw new Error(`No button ${name}`);
  await act(async () => {
    found.click();
    await Promise.resolve();
  });
};
const controls = () => {
  const pressed: string[] = [];
  const fake = { press: (action: string) => pressed.push(action), setStick: vi.fn() };
  return { pressed, controls: fake as unknown as VirtualControls };
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => {
    root.unmount();
  });
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('a postcard in its dialog', () => {
  const nothing = (): void => undefined;
  /** What browsers have that this one has not; put away again after every test. */
  function given(known: Readonly<Record<string, unknown>>): void {
    for (const [name, value] of Object.entries(known))
      Object.defineProperty(navigator, name, { value, configurable: true });
  }
  afterEach(() => {
    for (const name of ['clipboard', 'canShare', 'share']) Reflect.deleteProperty(navigator, name);
  });

  it('is saved under a name that says what it is, and offers only what the browser can do', () => {
    show(<PhotoDialog card={CARD} onClose={nothing} onAnother={nothing} backTo="game" />);
    const save = button(text.dialog.save);
    expect(save?.getAttribute('href')).toBe('blob:4');
    expect(save?.getAttribute('download')).toBe('chup-hinh-san-dinh-xom-queo-4.jpg');
    expect(host.querySelector('img')?.alt).toContain('Tí và Na');
    expect(button(text.dialog.copy)).toBeUndefined();
    expect(button(text.dialog.share)).toBeUndefined();
    expect(button(text.dialog.another)).toBeDefined();
    expect(host.textContent).toContain(text.dialog.note);
  });

  it('is copied as a PNG, and says so when that is not allowed', async () => {
    const png = new Blob(['p'], { type: 'image/png' });
    const asPng = vi.spyOn(darkroom, 'asPng').mockResolvedValue(png);
    const write = vi.fn().mockResolvedValue(undefined);
    given({ clipboard: { write } });
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal(
      'ClipboardItem',
      class {
        readonly parts: Readonly<Record<string, Promise<Blob>>>;
        constructor(parts: Readonly<Record<string, Promise<Blob>>>) {
          this.parts = parts;
        }
      },
    );
    show(<PhotoDialog card={CARD} onClose={nothing} backTo="game" />);
    await press(text.dialog.copy);
    expect(asPng).toHaveBeenCalledWith(CARD.print?.blob);
    const [[items]] = write.mock.calls as [[{ parts: Record<string, Promise<Blob>> }[]]];
    expect(await items[0]?.parts['image/png']).toBe(png);
    expect(button(text.dialog.copied)).toBeDefined();

    write.mockRejectedValue(new Error('No'));
    await press(text.dialog.copied);
    expect(host.textContent).toContain(text.dialog.copyFailed);
  });

  it('is handed to an app of the device, and nobody is bothered who thinks better of it', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    given({ share, canShare: ({ files }: { files: File[] }) => files.length === 1 });
    show(<PhotoDialog card={CARD} onClose={nothing} backTo="game" />);
    await press(text.dialog.share);
    const [[sent]] = share.mock.calls as [[{ files: File[]; title: string }]];
    expect(sent.files[0]?.name).toBe('chup-hinh-san-dinh-xom-queo-4.jpg');
    expect(sent.files[0]?.type).toBe('image/jpeg');
    share.mockRejectedValue(new DOMException('Never mind', 'AbortError'));
    await press(text.dialog.share);
    expect(host.textContent).not.toContain(text.dialog.shareFailed);
    share.mockRejectedValue(new Error('No'));
    await press(text.dialog.share);
    expect(host.textContent).toContain(text.dialog.shareFailed);
    // A browser that shares no files does not offer to.
    given({ canShare: () => false });
    show(<PhotoDialog key="again" card={CARD} onClose={nothing} backTo="game" />);
    expect(button(text.dialog.share)).toBeUndefined();
  });

  it('is waited for while it is developed, and it says so if nothing has become of it', async () => {
    const onClose = vi.fn();
    show(<PhotoDialog card={{ ...CARD, print: null }} onClose={onClose} backTo="game" />);
    expect(host.textContent).toContain(text.dialog.developing);
    expect(button(text.dialog.save)).toBeUndefined();
    await press(text.dialog.close);
    expect(onClose).toHaveBeenCalledOnce();
    show(<PhotoDialog card={null} onClose={onClose} backTo="journal" />);
    expect(host.textContent).toContain(text.dialog.ruined);
    expect(button(text.dialog.back)).toBeDefined();
  });

  it('says whose picture it is', () => {
    show(<PhotoDialog card={{ ...CARD, by: 'Bờm' }} onClose={nothing} backTo="game" />);
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('Hình Bờm chụp');
  });
});

describe('the pictures of a visit', () => {
  function photos(view: Partial<AlbumView>) {
    const [onOpen, onDismiss] = [vi.fn(), vi.fn()];
    const album: AlbumView = { cards: [], shown: null, news: null, ...view };
    const value: Photos = {
      source: { getSnapshot: () => album, subscribe: () => () => undefined },
      ...{ onOpen, onDismiss, onAnother: vi.fn(), onClose: vi.fn() },
    };
    return { value, onOpen, onDismiss };
  }
  const key = (code: string, on: EventTarget = window): void => {
    act(() => {
      on.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
    });
  };

  it('that a friend has taken is a small print, which a key opens and time takes away', () => {
    vi.useFakeTimers();
    const { value, onOpen, onDismiss } = photos({ cards: [{ ...CARD, by: 'Na' }], news: 4 });
    show(
      <PhotosContext value={value}>
        <PhotoNews touch={false} />
        <input />
      </PhotosContext>,
    );
    expect(host.textContent).toContain('Na');
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    // Whoever writes to the others does not open anything with a V.
    key('KeyV', host.querySelector('input') ?? window);
    expect(onOpen).not.toHaveBeenCalled();
    key('KeyV');
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(4);
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('are in the journal, or it says how to come by one', async () => {
    const onOpen = vi.fn();
    show(<AlbumSection onOpen={onOpen} />);
    expect(host.textContent).toContain(text.album.empty);
    const { value } = photos({ cards: [{ ...CARD, id: 5, print: null }, CARD] });
    show(
      <PhotosContext value={value}>
        <AlbumSection onOpen={onOpen} />
      </PhotosContext>,
    );
    expect(host.querySelectorAll('.album li')).toHaveLength(2);
    await act(async () => {
      host.querySelector<HTMLElement>('.album__card')?.click();
      await Promise.resolve();
    });
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(4);
  });
});

describe('the viewfinder', () => {
  it('says how many are on the picture, and counts down', () => {
    show(<Viewfinder view={MINE} touch={false} hints />);
    expect(host.textContent).toContain('2 người trong hình');
    expect(host.querySelectorAll('.finder__keys li')).toHaveLength(text.finder.keys.length);
    expect(host.querySelectorAll('.finder__zoom [data-on="true"]')).toHaveLength(1);
    const called = [4, 3, 2, 1].map((count) => {
      show(<Viewfinder view={{ ...MINE, phase: 'counting', count }} touch={false} hints />);
      return host.querySelector('.finder__call')?.textContent;
    });
    expect(called).toEqual(['Một…', 'Hai…', 'Ba…', 'Cười!']);
    expect(host.querySelector('.finder__keys')).toBeNull();
    show(<Viewfinder view={{ ...MINE, heads: 0 }} touch hints />);
    expect(host.textContent).toContain(text.finder.nobody);
    expect(host.querySelector('.finder__keys')).toBeNull();
  });

  it('is there only while the player looks through the lens', () => {
    expect(isFraming(MINE)).toBe(true);
    expect(isFraming({ ...MINE, phase: 'setting' })).toBe(false);
    expect(isFraming({ kind: 'refused', why: 'storm' })).toBe(false);
    expect(isFraming(null)).toBe(false);
  });

  it('has a button for everything where there are no keys', async () => {
    const { pressed, controls: own } = controls();
    show(<PhotoOpen controls={own} />);
    await press(text.open);
    show(<PhotoTouch controls={own} joystickScale={1} />);
    for (const name of [text.touch.snap, text.touch.nearer, text.touch.wider, text.touch.away]) {
      const found = button(name);
      act(() => {
        found?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        found?.click();
      });
    }
    expect(new Set(pressed)).toEqual(new Set(['photo', 'interact', 'reset', 'skip', 'throw']));
  });

  it('gives way to a line: whose camera that is, or why there is no picture now', () => {
    const line = (view: PhotoView | null): string => {
      show(<PhotoLine view={view} />);
      return host.querySelector('.photo-line')?.textContent ?? '';
    };
    expect(line(null)).toBe('');
    expect(line(MINE)).toBe('');
    expect(line({ ...MINE, phase: 'setting' })).toBe(text.finder.setting);
    expect(line({ kind: 'refused', why: 'storm' })).toBe(text.refusals.storm);
    const friend = { kind: 'friend', by: 'Tí', count: 3, framed: true } as const;
    expect(line(friend)).toBe('Tí chụp hình tề, tạo dáng đi!Hai…');
    expect(line({ ...friend, framed: false })).toContain('chạy vô đứng chung đi!');
    expect(line({ ...friend, count: null })).toContain('chờ Tí bấm máy hỉ.');
  });
});
