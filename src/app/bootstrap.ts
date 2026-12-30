import { createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CHANCES } from '../data/chances';
import { PHRASES } from '../data/phrases';
import { AssetManager } from '../game/assets/AssetManager';
import { AudioSystem } from '../game/audio/AudioSystem';
import { BATCHES, loadRecordings } from '../game/audio/recordings';
import { createAssetLoaders } from '../game/assets/createAssetLoaders';
import { DebugPanel } from '../game/debug/DebugPanel';
import { Game } from '../game/Game';
import { InputManager } from '../game/input/InputManager';
import { SaveStore, type KeyValueStorage } from '../game/save/SaveStore';
import { SettingsStore } from '../game/settings/SettingsStore';
import { ProgressSystem } from '../game/systems/ProgressSystem';
import { createRenderer } from '../game/rendering/createRenderer';
import { QualityDirector } from '../game/rendering/QualityDirector';
import { NeighborhoodScene } from '../scenes/NeighborhoodScene';
import { PracticeScene } from '../scenes/PracticeScene';
import { App } from '../ui/App';
import { language, strings } from '../ui/strings';
import { ErrorBoundary } from '../ui/components/ErrorBoundary';
import { invitedTo } from '../ui/inviteLink';
import { composePostcard } from '../ui/photo/composePostcard';
import { createRandom } from '../utils/createRandom';
import { PeerRooms } from '../net/PeerRooms';
import { createPeerSwitchboard } from '../net/peerSwitchboard';
import { RoomClient } from '../net/RoomClient';
import { createCompassStore, createGameStore, createHudStore } from './gameStore';
import { PhotoAlbum } from './PhotoAlbum';
import { createNameStore } from './playerName';
import { wireRoom } from './wireRoom';
import { wirePreferences } from './wirePreferences';
import { wireSounds } from './wireSounds';

/** Fixes when and where the birds of the village sing. */
const AMBIENCE_SEED = 19;
/** Where `public/assets/` is served. */
const ASSETS_URL = `${import.meta.env.BASE_URL}assets/`;

/** Composition root: wires the game, the store and the UI together and starts booting. */
export function bootstrap(): void {
  const container = requireElement('#game-root', HTMLElement);
  const canvas = requireElement('#game-canvas', HTMLCanvasElement);
  const uiRoot = requireElement('#ui-root', HTMLElement);

  // The page is in the language of the visit, which the settings chose before it loaded.
  document.documentElement.lang = language;
  canvas.setAttribute('aria-label', strings.canvasLabel);

  const store = createGameStore();
  const hud = createHudStore();
  const compass = createCompassStore();
  const input = new InputManager(canvas);
  const query = new URLSearchParams(window.location.search);
  const debug = query.has('debug');
  // `?chance=shower` has a storm come up at once, for whoever wants to see one.
  const wanted = CHANCES.find((id) => id === query.get('chance')) ?? null;
  // And `?chance=fair` the evening of one: that comes by the calendar, and not by chance.
  const fair = query.get('chance') === 'fair';
  // The practice yard is the test arena for movement and dogs; the game plays in the neighbourhood.
  const practice = query.get('scene') === 'practice';
  const Scene = practice ? PracticeScene : NeighborhoodScene;
  const storage = openStorage();
  // What happens in the practice yard stays there.
  const saves = new SaveStore(storage);
  const progress = practice
    ? new ProgressSystem({ missions: [] })
    : new ProgressSystem({ store: saves });
  const rooms = new PeerRooms(createPeerSwitchboard(import.meta.env.VITE_EXCHANGE));
  const room = new RoomClient(
    rooms.open,
    PHRASES.map(({ id }) => strings.village.phrases[id]),
  );
  const settings = new SettingsStore(storage);
  const playerName = createNameStore(storage);
  // The birds of the village sing by a seed, so that every visit sounds alike.
  const audio = new AudioSystem(
    () => (typeof AudioContext === 'undefined' ? null : new AudioContext()),
    createRandom(AMBIENCE_SEED),
  );
  // The recorded voices come while the game loads, and nobody waits for them.
  const read = async (url: string): Promise<ArrayBuffer> => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${String(response.status)}`);
    return response.arrayBuffer();
  };
  for (const cues of BATCHES) {
    void loadRecordings(ASSETS_URL, read, cues).then((files) => {
      audio.addRecordings(files);
    });
  }
  // Whoever asked their device for less motion gets no camera jolts and no widening view.
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // `auto` starts lower on a phone or a tablet than at a desk.
  const handheld = window.matchMedia('(pointer: coarse)').matches;
  const quality = new QualityDirector(
    (preset) => {
      game.setQuality(preset);
    },
    handheld ? 'medium' : 'high',
  );
  const panel = debug ? new DebugPanel(document.body) : null;
  const album = new PhotoAlbum({ page: window.location, compose: composePostcard, urls: URL });
  const game = new Game({
    canvas,
    container,
    assets: new AssetManager(createAssetLoaders(), ASSETS_URL),
    scheduler: {
      request: (callback) => window.requestAnimationFrame(callback),
      cancel: (handle) => {
        window.cancelAnimationFrame(handle);
      },
    },
    input,
    // The panel also says what is heard and how well the picture is drawn.
    debugPanel: panel
      ? {
          frame(read) {
            panel.frame(() => {
              const info = { ...read(), quality: quality.getSnapshot() };
              audio.describe(info);
              return info;
            });
          },
        }
      : undefined,
    createRenderer,
    createScene: (assets) =>
      new Scene(assets, {
        debug,
        wanted,
        fair,
        calm,
        onHud: hud.setHud,
        onCompass: compass.setCompass,
        onSound: (sound) => {
          audio.play(sound.cue, sound);
        },
        progress,
        company: room,
        playerName: playerName.getSnapshot,
        onPhoto: () => {
          album.showOwn();
          game.pause({ picture: true });
        },
      }),
    onStatus: store.setStatus,
    onFrame: (seconds) => {
      quality.frame(seconds);
    },
    onPicture: (picture, facts) => {
      void album.add(picture, facts);
    },
  });
  wirePreferences({ settings, input, audio, quality, game, today: () => new Date() });
  wireSounds({ audio, uiRoot, hud, status: store });
  wireRoom({ room, status: store, saves, progress });
  progress.puppy.onNaming(() => {
    game.pause({ naming: true });
  });

  const reload = (): void => {
    window.location.reload();
  };
  const app = createElement(App, {
    photos: {
      source: album.source,
      onOpen: (id) => {
        album.show(id);
        game.pause({ picture: true });
      },
      onDismiss: () => {
        album.dismiss();
      },
      // The camera still stands there.
      onAnother: () => {
        game.resume();
      },
      onClose: () => {
        game.resume();
        // Whoever has enough of it folds up their own camera, if they have one out.
        if (hud.getSnapshot().photo?.kind === 'mine') input.controls.press('photo');
      },
    },
    status: store,
    controls: input.controls,
    hud,
    compass,
    progress,
    settings,
    quality,
    company: room,
    playerName,
    onRename: playerName.rename,
    invite: invitedTo(window.location),
    onPlay: () => {
      game.play();
    },
    onCreateRoom: (name) => {
      playerName.rename(name);
      void room.create(name);
    },
    onJoinRoom: (code, name) => {
      playerName.rename(name);
      void room.join(code, name).then((inside) => {
        if (inside) game.play();
      });
    },
    onStroll: () => {
      void room.stroll(playerName.getSnapshot()).then((inside) => {
        if (inside) game.play();
      });
    },
    onLeaveRoom: () => {
      room.leave();
    },
    onNewGame: () => {
      progress.reset();
      game.restart();
      game.play();
    },
    onTitle: () => {
      room.leave();
      game.toTitle();
    },
    onSettings: (change) => {
      settings.update(change);
      // The words are chosen when the page loads: another language is another visit.
      if (settings.getSnapshot().language !== language) reload();
    },
    onPause: () => {
      game.pause();
    },
    onRespawn: () => {
      game.respawnPlayer();
    },
    onSay: (text) => room.say(text),
    onPhrase: (phrase) => room.phrase(phrase),
    onWear: (id) => {
      progress.wear(id);
    },
    onRenamePuppy: (name) => {
      progress.puppy.rename(name);
    },
    onErase: () => {
      progress.reset();
      game.restart();
    },
    onResume: () => {
      game.resume();
    },
    onRetry: () => void game.start(),
    onReload: reload,
  });
  createRoot(uiRoot).render(
    createElement(StrictMode, null, createElement(ErrorBoundary, { onReload: reload }, app)),
  );

  void game.start();
}

/** The browser's storage; null where the page may not use it, e.g. with all site data blocked. */
function openStorage(): KeyValueStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function requireElement<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`index.html is missing ${selector}`);
  return element;
}
