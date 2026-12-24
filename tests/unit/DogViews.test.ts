// @vitest-environment jsdom
import { DataTexture, Line, Points, SkinnedMesh, Sprite, type Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOG_STATE_COLORS, DogDebugOverlay } from '../../src/game/debug/DogDebugOverlay';
import { DogPackView } from '../../src/game/entities/Dog/DogPackView';
import { DOG_STATES } from '../../src/game/entities/Dog/DogState';
import { DogAISystem } from '../../src/game/systems/DogAISystem';
import { PRACTICE_YARD_DOGS } from '../../src/game/world/practiceYardDogs';
import { createPracticeYardNav } from './practiceYardNav';

const DT = 1 / 60;

function setup() {
  const { world, nav } = createPracticeYardNav();
  const system = new DogAISystem(world, nav, PRACTICE_YARD_DOGS, 1);
  const player = { position: { x: 0, y: 0, z: -40 }, horizontalSpeed: 0 };
  const [vang] = system.dogs;
  if (!vang) throw new Error('The yard has changed');
  const run = (seconds: number, each: () => void = () => undefined): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) {
      system.update(DT, player);
      each();
    }
  };
  /** Puts the player where Vàng gives chase, and waits for it to run. */
  const provoke = (): void => {
    Object.assign(player.position, { x: -3, z: 17 });
    while (vang.brain.state !== 'CHASE_PLAYER') run(DT);
    run(0.2);
  };
  return { nav, system, vang, player, run, provoke };
}

const named = (root: Object3D, name: string): Object3D => {
  const found = root.getObjectByName(name);
  if (!found) throw new Error(`Nothing called ${name}`);
  return found;
};

/** The points of a line or a cloud of points by that name. */
const pointsOf = (root: Object3D, name: string) => {
  const found = named(root, name);
  if (!(found instanceof Line) && !(found instanceof Points))
    throw new Error(`${name} has no points`);
  const { geometry } = found as Line | Points;
  return { geometry, positions: geometry.getAttribute('position') };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DogPackView', () => {
  it('shows one dog per simulated dog, two draw calls each', () => {
    const { system } = setup();
    const view = new DogPackView(system.dogs);
    expect(view.object.children.map(({ name }) => name)).toEqual(['dog-vang', 'dog-muc']);
    const meshes: string[] = [];
    view.object.traverse((object) => {
      if (object instanceof SkinnedMesh) meshes.push(object.name);
    });
    expect(meshes.sort()).toEqual([
      'dog-muc-body',
      'dog-muc-contour',
      'dog-vang-body',
      'dog-vang-contour',
    ]);
  });

  it('puts each dog where it is between two steps, facing the way it faces', () => {
    const { system, vang, provoke } = setup();
    const view = new DogPackView(system.dogs);
    const object = named(view.object, 'dog-vang');
    provoke();
    const { body } = vang;
    expect(body.position.distanceTo(body.previousPosition)).toBeGreaterThan(0.01);

    view.interpolate(0);
    expect(object.position).toEqual(body.previousPosition);
    view.interpolate(1);
    expect(object.position).toEqual(body.position);
    expect(object.rotation.y).toBe(body.facing);
    view.interpolate(0.5);
    expect(object.position.x).toBeCloseTo((body.position.x + body.previousPosition.x) / 2);
    expect(object.rotation.y).toBeCloseTo(body.facingAt(0.5));
  });

  it('animates what the dogs do', () => {
    const { system, run, provoke } = setup();
    const view = new DogPackView(system.dogs);
    const leg = named(view.object, 'dog-vang').getObjectByName('legFL');
    if (!leg) throw new Error('Dog model has changed');
    /** How far the leg swings back and forth within a second. */
    const swing = (): number => {
      let [least, most] = [Infinity, -Infinity];
      run(1, () => {
        view.step(DT);
        view.interpolate(1);
        least = Math.min(least, leg.rotation.x);
        most = Math.max(most, leg.rotation.x);
      });
      return most - least;
    };
    expect(swing()).toBeLessThan(0.2);
    provoke();
    expect(swing()).toBeGreaterThan(0.8);
  });

  it('releases the shading ramp it made for the dogs', () => {
    const { system } = setup();
    const view = new DogPackView(system.dogs);
    const disposeRamp = vi.spyOn(DataTexture.prototype, 'dispose');
    view.dispose();
    expect(disposeRamp).toHaveBeenCalledOnce();
  });
});

describe('DogDebugOverlay', () => {
  /** The fill colours and texts drawn on a label, in order. */
  function fakeCanvas() {
    const drawn: string[] = [];
    const context = {
      fillStyle: '',
      font: '',
      textBaseline: '',
      clearRect: () => undefined,
      fillRect: () => undefined,
      fillText: (text: string) => drawn.push(text),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    );
    return { drawn, context };
  }

  it('draws every link and waypoint of the graph', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { nav, system } = setup();
    const overlay = new DogDebugOverlay(nav.graph, system.dogs);
    const links = pointsOf(overlay.object, 'dog-debug-links').positions;
    const dots = pointsOf(overlay.object, 'dog-debug-waypoints').positions;
    expect(links.count).toBe(nav.graph.links.length * 2);
    expect(dots.count).toBe(nav.graph.size);
    const [first] = nav.graph.waypoints;
    expect(dots.getX(0)).toBeCloseTo(first?.x ?? NaN);
    expect(dots.getZ(0)).toBeCloseTo(first?.z ?? NaN);
  });

  it('has a colour for every state', () => {
    expect(Object.keys(DOG_STATE_COLORS).sort()).toEqual([...DOG_STATES].sort());
    expect(new Set(Object.values(DOG_STATE_COLORS)).size).toBe(DOG_STATES.length);
  });

  it('follows each dog with its rings, and draws the route it is on', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { nav, system, vang, provoke } = setup();
    const overlay = new DogDebugOverlay(nav.graph, system.dogs);
    const follower = named(overlay.object, 'dog-debug-vang');
    const route = pointsOf(overlay.object, 'dog-debug-vang-route');
    // No label without a canvas to draw on, and no route while it rests.
    expect(follower.children.some((child) => child instanceof Sprite)).toBe(false);
    expect(follower.children.map(({ scale }) => scale.x)).toEqual([
      vang.profile.detectionRadius,
      vang.profile.triggerRadius,
    ]);
    expect(route.geometry.drawRange.count).toBe(0);

    provoke();
    overlay.update(1);
    expect(follower.position).toEqual(vang.body.position);
    // From the dog straight to the player it runs for.
    expect(route.geometry.drawRange.count).toBe(2);
    const points = route.positions;
    expect([points.getX(0), points.getZ(0)]).toEqual([
      Math.fround(vang.body.position.x),
      Math.fround(vang.body.position.z),
    ]);
    expect([points.getX(1), points.getZ(1)]).toEqual([-3, 17]);
    overlay.update(0);
    expect(follower.position).toEqual(vang.body.previousPosition);
  });

  it('labels each dog with its state, and redraws the label only when something changes', () => {
    const { drawn } = fakeCanvas();
    const { nav, system, provoke } = setup();
    const overlay = new DogDebugOverlay(nav.graph, system.dogs);
    expect(drawn).toEqual(['Vàng: IDLE', 'idle', 'Mực: IDLE', 'idle']);
    overlay.update(1);
    overlay.update(0.5);
    expect(drawn).toHaveLength(4);

    provoke();
    overlay.update(1);
    expect(drawn.slice(4, 6)).toEqual(['Vàng: CHASE_PLAYER', 'provoked · moving']);
    const sprite = named(overlay.object, 'dog-debug-vang').children.find(
      (child) => child instanceof Sprite,
    );
    expect(sprite?.position.y).toBeGreaterThan(1);
  });

  it('releases everything it made', () => {
    fakeCanvas();
    const { nav, system } = setup();
    const overlay = new DogDebugOverlay(nav.graph, system.dogs);
    const disposals: { mock: { calls: unknown[] } }[] = [];
    overlay.object.traverse((object) => {
      if (object instanceof Line || object instanceof Points) {
        disposals.push(vi.spyOn(object.geometry, 'dispose'));
        for (const material of [object.material].flat())
          disposals.push(vi.spyOn(material, 'dispose'));
      } else if (object instanceof Sprite) {
        disposals.push(vi.spyOn(object.material, 'dispose'));
        if (object.material.map) disposals.push(vi.spyOn(object.material.map, 'dispose'));
      }
    });
    overlay.dispose();
    expect(disposals.length).toBeGreaterThan(20);
    expect(disposals.every((spy) => spy.mock.calls.length > 0)).toBe(true);
    expect(overlay.object.children).toHaveLength(0);
  });
});
