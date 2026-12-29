// @vitest-environment jsdom
import { Box3, Mesh, SkinnedMesh, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import {
  BASKET_QUARTERS,
  BICYCLE_LEFT,
  BICYCLE_NONE,
  BICYCLE_RIDDEN,
  LOAD_BASKET,
  LOAD_DENTED,
  LOAD_NONE,
  LOAD_PARCEL,
  LOAD_RING,
  type Motion,
} from '../../shared/motion';
import { REPORT_RATE } from '../../shared/protocol';
import { SEAT_COUNT } from '../../shared/village';
import { seatOf } from '../../src/data/company';
import { EXPRESSION_IDS, type ExpressionId } from '../../src/data/expressions';
import { TOOLS } from '../../src/game/entities/Player/HandTools';
import { NEIGHBORHOOD_SPAWN } from '../../src/game/world/neighborhood/layout';
import { reportWith } from './fakeRoom';
import { together } from './roomPlay';

const EVERY = 1 / REPORT_RATE;
const near = { x: NEIGHBORHOOD_SPAWN.x + 2, z: NEIGHBORHOOD_SPAWN.z - 3 };

describe('how friends are shown in the hamlet', () => {
  it('shows a friend once their window has said something, and until they go', () => {
    const { run, invite, figures, room, scene } = together();
    const friend = invite(1);
    run(0.1);
    expect(figures()).toHaveLength(1);
    expect(figures()[0]?.visible).toBe(false);
    friend.track.push(reportWith({ time: 5, ...near, grounded: 1, leftLeg: 0.6 }));
    run(0.1);
    expect(figures()[0]?.visible).toBe(true);
    expect(scene.debugInfo()).toMatchObject({ 'friend1.name': 'Na', 'friend1.x': near.x });
    // The same person by another connection is the same figure; another in their place is not.
    const [figure] = figures();
    run(0.1);
    expect(figures()[0]).toBe(figure);
    room.friends = [];
    invite(1, 'Bi');
    run(0.1);
    expect(figures()).toHaveLength(1);
    expect(figures()[0]).not.toBe(figure);
    room.friends = [];
    run(0.1);
    expect(figures()).toHaveLength(0);
    scene.dispose();
  });

  it('shows what a friend has on their back, and in what state it is', () => {
    const { run, invite, figures, scene } = together();
    const friend = invite(1);
    let time = 1;
    const carrying = (load: number) => {
      time += 0.3;
      friend.track.push(reportWith({ time, ...near, load }));
      run(0.4);
      const [figure] = figures();
      const seen = (name: string): Object3D | undefined => figure?.getObjectByName(name);
      return {
        any: seen('back-load')?.visible,
        parcel: seen('parcel')?.visible,
        height: seen('parcel')?.scale.y ?? 0,
        basket: seen('tea-basket')?.visible,
        leaves: seen('tea-leaves')?.visible,
        heap: seen('tea-leaves')?.position.y ?? 0,
        ring: seen('swim-ring')?.visible,
      };
    };
    expect(carrying(LOAD_NONE).any).toBe(false);
    const whole = carrying(LOAD_PARCEL);
    expect(whole).toMatchObject({ any: true, parcel: true, basket: false, leaves: false });
    expect(carrying(LOAD_DENTED).height).toBeLessThan(whole.height);
    expect(carrying(LOAD_BASKET)).toMatchObject({ parcel: false, basket: true, leaves: false });
    const half = carrying(LOAD_BASKET + BASKET_QUARTERS / 2);
    expect(half).toMatchObject({ basket: true, leaves: true });
    expect(carrying(LOAD_BASKET + BASKET_QUARTERS).heap).toBeGreaterThan(half.heap);
    expect(carrying(LOAD_RING)).toMatchObject({
      any: true,
      ring: true,
      parcel: false,
      basket: false,
    });
    expect(carrying(LOAD_NONE).any).toBe(false);
    scene.dispose();
  });

  it('shows what a friend has in their hands to work with, one thing at a time', () => {
    const { run, invite, figures, scene } = together();
    const friend = invite(1);
    let time = 1;
    const working = (tool: number): string[] => {
      time += 0.3;
      friend.track.push(reportWith({ time, ...near, tool }));
      run(0.4);
      return TOOLS.filter((each) => figures()[0]?.getObjectByName(`tool-${each}`)?.visible);
    };
    expect(working(0)).toEqual([]);
    TOOLS.forEach((tool, index) => {
      expect(working(index + 1)).toEqual([tool]);
    });
    expect(working(0)).toEqual([]);
    scene.dispose();
  });

  it('shows in the face of a friend how they feel', () => {
    const { run, invite, figures, scene } = together();
    const friend = invite(1);
    let time = 1;
    /** Where the points of their body and face are, with this expression. */
    const looking = (id: ExpressionId): number[] => {
      time += 0.3;
      friend.track.push(reportWith({ time, ...near, face: EXPRESSION_IDS.indexOf(id) }));
      run(0.6);
      const [body] = figures().flatMap((figure) => {
        const found: SkinnedMesh[] = [];
        figure.traverse((part) => {
          if (part instanceof SkinnedMesh && part.name.endsWith('-body'))
            found.push(part as SkinnedMesh);
        });
        return found;
      });
      return Array.from(body?.geometry.getAttribute('position').array ?? []);
    };
    // More than eyes that wander.
    const moved = (one: number[], other: number[]): number =>
      one.filter((value, index) => Math.abs(value - (other[index] ?? 0)) > 0.015).length;
    const calm = looking('serene');
    expect(calm.length).toBeGreaterThan(0);
    expect(moved(calm, looking('scolding'))).toBeGreaterThan(60);
    expect(moved(calm, looking('serene'))).toBeLessThan(5);
    scene.dispose();
  });

  it('brings somebody down who paused in the middle of a jump', () => {
    const { run, invite, scene } = together();
    const friend = invite(1);
    const jump = { ...near, y: 1.1, leftLeg: 0.9 };
    for (let index = 0; index < 5; index += 1)
      friend.track.push(reportWith({ ...jump, time: index * EVERY }));
    run(0.1);
    expect(scene.debugInfo()['friend1.y']).toBeCloseTo(1.1);
    run(1);
    expect(scene.debugInfo()['friend1.y']).toBeCloseTo(0, 1);
  });

  it('shows the bicycle of a friend, if they have one, and rings its bell', () => {
    const { run, invite, figures, sounds } = together();
    const friend = invite(1);
    const bicycle = (): Object3D | undefined => figures()[0]?.getObjectByName('bicycle');
    const tell = (time: number, changes: Partial<Motion>): void => {
      friend.track.push(reportWith({ time, ...near, grounded: 1, ...changes }));
      run(0.3);
    };
    tell(1, { bicycle: BICYCLE_NONE, bells: 4 });
    expect(bicycle()?.visible).toBe(false);
    const place = { bicycleX: near.x, bicycleZ: near.z };
    tell(1.3, { bicycle: BICYCLE_RIDDEN, bells: 4, ...place });
    expect(bicycle()?.visible).toBe(true);
    expect(bicycle()?.position.x).toBeCloseTo(near.x);
    // It is theirs: no golden ring asks anybody to get on.
    const bells = (): number => sounds.filter(({ cue }) => cue === 'bell').length;
    expect(bells()).toBe(0);
    tell(1.6, { bicycle: BICYCLE_RIDDEN, bells: 5, ...place });
    expect(bells()).toBe(1);
    tell(1.9, { bicycle: BICYCLE_LEFT, bells: 5, ...place });
    expect(bicycle()?.visible).toBe(true);
    expect(bells()).toBe(1);
  });

  it('dresses everybody in the colour of their place, unless they have earned other clothes', () => {
    const { scene, run, invite, figures } = together(1);
    const friend = invite(2);
    friend.track.push(reportWith({ time: 1, ...near }));
    run(0.1);
    const has = (root: Object3D | undefined, color: string): boolean => {
      // Whatever they carry on their back casts a shadow as well.
      const body = root
        ?.getObjectsByProperty('castShadow', true)
        .find((part) => part.getObjectByProperty('isSkinnedMesh', true));
      if (!(body instanceof Mesh)) throw new Error('No body');
      const colors = (body as Mesh).geometry.getAttribute('color');
      const channel = (from: number): number => parseInt(color.slice(from, from + 2), 16) / 255;
      const linear = (c: number): number =>
        c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      const [r, g, b] = [linear(channel(1)), linear(channel(3)), linear(channel(5))];
      for (let index = 0; index < colors.count; index += 1) {
        const off =
          Math.abs(colors.getX(index) - r) +
          Math.abs(colors.getY(index) - g) +
          Math.abs(colors.getZ(index) - b);
        if (off < 1e-3) return true;
      }
      return false;
    };
    const me = scene.scene.children.find(({ name }) => name === 'player');
    expect(has(me, seatOf(1).color)).toBe(true);
    expect(has(figures()[0], seatOf(2).color)).toBe(true);
    friend.track.push(reportWith({ time: 1.3, ...near, outfit: 1 }));
    run(0.5);
    expect(has(figures()[0], seatOf(2).color)).toBe(false);

    // Everybody has a number of their own on the back, whatever they wear.
    const width = (root: Object3D | undefined): number => {
      const back = root?.getObjectByName('player-number');
      if (!(back instanceof Mesh)) throw new Error('No number');
      const { geometry } = back as Mesh;
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox ?? new Box3();
      return max.x - min.x;
    };
    const numbers = Array.from({ length: SEAT_COUNT }, (_, seat) => seatOf(seat).number);
    expect(new Set(numbers).size).toBe(SEAT_COUNT);
    expect(numbers[0]).toBe(10);
    // A 7 for me and a 9 for them: one digit each, and not the same one.
    expect(width(me)).toBeLessThan(0.12);
    expect(width(figures()[0])).toBeLessThan(0.12);
    expect(width(me)).not.toBeCloseTo(width(figures()[0]), 3);
  });

  it('shows on the compass where friends are, and is still while nobody moves', () => {
    const { run, invite, compass } = together();
    run(0.2);
    expect(compass.at(-1)?.friends).toEqual([]);
    const friend = invite(3);
    friend.track.push(
      reportWith({ time: 1, x: NEIGHBORHOOD_SPAWN.x + 10, z: NEIGHBORHOOD_SPAWN.z }),
    );
    run(0.3);
    const [told] = compass.at(-1)?.friends ?? [];
    expect(told).toMatchObject({ seat: 3, distance: 10 });
    // To the right of somebody who looks north.
    expect(told?.bearing).toBeCloseTo(-Math.PI / 2);
    const before = compass.length;
    run(0.5);
    expect(compass).toHaveLength(before);
  });
});
