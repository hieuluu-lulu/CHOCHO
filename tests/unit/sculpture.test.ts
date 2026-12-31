import { type BufferGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createFolkLook } from '../../src/data/folk';
import { createBroom } from '../../src/game/entities/Folk/broom';
import { createBones, poseBones } from '../../src/game/entities/Figure/figureBones';
import { Folk } from '../../src/game/entities/Folk/Folk';
import { createFolkPose, poseFolk } from '../../src/game/entities/Folk/folkPoses';
import { HAND_DROP } from '../../src/game/entities/Player/playerRig';
import { addBuddha } from '../../src/game/world/kit/buddha';
import { addGuanyin } from '../../src/game/world/kit/guanyin';
import { petal } from '../../src/game/world/kit/petals';
import { egg, join, limb, sculpt, type Distance } from '../../src/game/world/kit/sculpt';
import { PropBuilder } from '../../src/game/world/WorldBuilder';

const trianglesOf = (geometry: BufferGeometry): number =>
  (geometry.index?.count ?? geometry.getAttribute('position').count) / 3;

describe('sculpting', () => {
  const pin: Distance = (() => {
    const [body, neck] = [egg([0, 0, 0], [0.4, 0.3, 0.3]), limb([0, 0, 0], [0, 0.8, 0], 0.12, 0.2)];
    return (x, y, z) => join(body(x, y, z), neck(x, y, z), 0.1);
  })();
  const shape = {
    layers: [{ distance: pin, color: '#FFFFFF', gloss: 0.4 }],
    min: [-0.6, -0.5, -0.5],
    max: [0.6, 1.2, 0.5],
    cell: 0.05,
    shade: '#402000',
    shine: '#FFFFFF',
  } as const;

  it('lays a closed skin on the surface, and turns every face to the outside', () => {
    const skin = sculpt(shape);
    const positions = skin.getAttribute('position');
    const normals = skin.getAttribute('normal');
    const index = Array.from(skin.index?.array ?? []);
    expect(index.length).toBeGreaterThan(900);
    for (let corner = 0; corner < positions.count; corner += 1) {
      const [x, y, z] = [positions.getX(corner), positions.getY(corner), positions.getZ(corner)];
      expect(Math.abs(pin(x, y, z))).toBeLessThan(0.02);
    }
    const edges = new Map<string, number>();
    const [a, b, c, normal] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    for (let at = 0; at < index.length; at += 3) {
      const face = index.slice(at, at + 3) as [number, number, number];
      face.forEach((from, side) => {
        const to = face[(side + 1) % 3] ?? 0;
        const key = `${String(Math.min(from, to))}-${String(Math.max(from, to))}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      });
      a.fromBufferAttribute(positions, face[0]);
      b.fromBufferAttribute(positions, face[1]).sub(a);
      c.fromBufferAttribute(positions, face[2]).sub(a);
      normal.fromBufferAttribute(normals, face[0]);
      if (b.cross(c).length() > 1e-6) expect(b.normalize().dot(normal)).toBeGreaterThan(0);
    }
    expect([...edges.values()].every((faces) => faces === 2)).toBe(true);
  });

  it('leaves out what faces back if it is only seen from the front', () => {
    const [whole, front] = [sculpt(shape), sculpt({ ...shape, backless: true })];
    expect(trianglesOf(front)).toBeLessThan(trianglesOf(whole) * 0.85);
    expect(trianglesOf(front)).toBeGreaterThan(trianglesOf(whole) * 0.5);
  });

  it('gathers shade in the hollows', () => {
    const skin = sculpt(shape);
    const positions = skin.getAttribute('position');
    const colors = skin.getAttribute('color');
    const tones = { crease: [] as number[], crown: [] as number[] };
    for (let corner = 0; corner < positions.count; corner += 1) {
      const y = positions.getY(corner);
      if (y > 0.28 && y < 0.36) tones.crease.push(colors.getX(corner));
      if (y > 0.9) tones.crown.push(colors.getX(corner));
    }
    const mean = (list: readonly number[]): number =>
      list.reduce((sum, value) => sum + value, 0) / list.length;
    expect(mean(tones.crease)).toBeLessThan(mean(tones.crown) - 0.05);
  });
});

describe('the statues of the pagoda', () => {
  it.each([
    ['the Buddha', addBuddha, 2.2, 2.7],
    ['the Lady of Mercy', addGuanyin, 2.2, 2.9],
  ] as const)(
    '%s stands on the ground, in proportion and within its triangles',
    (_who, add, low, high) => {
      const prop = new PropBuilder();
      add(prop, { y: 0, z: 0 });
      let [bottom, top, wide, triangles] = [Infinity, -Infinity, 0, 0];
      for (const { geometry } of prop.settle()) {
        geometry.computeBoundingBox();
        const { min, max } = geometry.boundingBox ?? { min: new Vector3(), max: new Vector3() };
        bottom = Math.min(bottom, min.y);
        top = Math.max(top, max.y);
        wide = Math.max(wide, max.x, -min.x);
        triangles += trianglesOf(geometry);
        const positions = geometry.getAttribute('position').array;
        expect(positions.every((value) => Number.isFinite(value))).toBe(true);
      }
      expect(bottom).toBeGreaterThan(-0.05);
      expect(bottom).toBeLessThan(0.05);
      expect(top).toBeGreaterThan(low);
      expect(top).toBeLessThan(high);
      expect(wide).toBeLessThan(1.25);
      expect(triangles).toBeLessThan(34_000);
    },
  );

  it('sit on petals that lean out and are seen from both sides', () => {
    const look = {
      length: 1,
      width: 0.6,
      lean: [0.2, 0.9],
      cup: 0.3,
      foot: '#FFFFFF',
      tip: '#FF0000',
    } as const;
    const [open, closed] = [petal(look), petal({ ...look, closed: true })];
    expect(trianglesOf(open)).toBe(trianglesOf(closed) * 2);
    open.computeBoundingBox();
    expect(open.boundingBox?.min.z).toBeLessThan(-0.4);
    expect(open.boundingBox?.max.y).toBeGreaterThan(0.75);
    expect(open.boundingBox?.max.x).toBeCloseTo(0.3, 1);
  });
});

describe('the novice', () => {
  it('has both hands on the broom, and its twigs on the ground', () => {
    const placement = { task: 'sweep', x: 0, z: 0, yaw: 0, seed: 1412, child: true } as const;
    expect(createFolkLook(placement).hold).toBe('broom');
    const folk = new Folk(
      placement,
      () => 0.5,
      () => 0,
    );
    const bones = createBones('novice');
    const pose = createFolkPose();
    const tips = createBroom().flatMap(({ geometry }) => {
      const positions = geometry.getAttribute('position');
      return Array.from({ length: positions.count }, (_, corner) =>
        new Vector3().fromBufferAttribute(positions, corner),
      );
    });
    const reached = new Set<number>();
    for (let step = 0; step < 40; step += 1) {
      folk.update(0.1, { x: 60, z: 0, facing: 0, speed: 0, riding: false });
      poseFolk(folk, pose);
      poseBones(bones, pose);
      bones.body.updateMatrixWorld(true);
      const right = bones['right-forearm'].localToWorld(new Vector3(0, -HAND_DROP, 0));
      const left = bones['left-forearm'].localToWorld(new Vector3(0, -HAND_DROP, 0));
      expect(right.distanceTo(left)).toBeLessThan(0.14);
      const spots = tips.map((tip) =>
        bones['right-forearm'].localToWorld(new Vector3(tip.x, tip.y - HAND_DROP, tip.z)),
      );
      const lowest = spots.reduce((low, spot) => (spot.y < low.y ? spot : low));
      expect(Math.abs(lowest.y)).toBeLessThan(0.1);
      reached.add(Math.round(lowest.x * 10));
    }
    // From one side to the other.
    expect(reached.size).toBeGreaterThan(4);
  });
});
