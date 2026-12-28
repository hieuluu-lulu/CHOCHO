import { describe, expect, it } from 'vitest';
import { FLOWS, flowOf } from '../../src/studio/flows/flows';
import { placesOf } from '../../src/studio/flows/flow';
import { labelsOf, marksOf, SIGN } from '../../src/studio/map/arrange';
import { assetsAt, LINKED_ASSETS } from '../../src/studio/map/links';
import { readMemory } from '../../src/studio/map/mapMemory';
import { LAYERS } from '../../src/studio/map/marker';
import { MARKERS, markerOf } from '../../src/studio/map/markers';
import { plain } from '../../src/studio/map/plain';
import { haltsOf, routeOf, spoken, waysBetween } from '../../src/studio/map/routes';
import {
  flowItem,
  isOnMap,
  nearestTo,
  readSight,
  spotItem,
  whereabouts,
} from '../../src/studio/map/sight';
import {
  EXTENT,
  farthest,
  isSeen,
  kept,
  lookAt,
  NEAREST,
  onMap,
  roundLength,
  under,
  wholeCountry,
  zoomedOn,
} from '../../src/studio/map/view';
import { STUDIO_ASSETS } from '../../src/studio/assets/catalogue';

const WINDOW = { width: 1200, height: 850 };
const SCALES = [farthest(WINDOW), 3, 6, 12, 24, NEAREST];

describe('the markers of the map', () => {
  it('have ids of their own, that an address and a review can go by', () => {
    expect(new Set(MARKERS.map(({ id }) => id)).size).toBe(MARKERS.length);
    for (const { id } of MARKERS) expect(readSight(id)).toEqual({ kind: 'marker', id });
  });

  it('lie in the country, and so do the ways that they go', () => {
    const lost = MARKERS.filter(({ x, z, way = [] }) => ![{ x, z }, ...way].every(isOnMap));
    expect(lost.map(({ id }) => id)).toEqual([]);
  });

  it('have names and facts in every layer', () => {
    for (const { id } of LAYERS)
      expect(
        MARKERS.some(({ layer }) => layer === id),
        id,
      ).toBe(true);
    const texts = MARKERS.flatMap(({ name, facts }) => [name, ...facts.flat()]);
    expect(texts.filter((text) => text === '' || /undefined|NaN|\{|\}/u.test(text))).toEqual([]);
  });

  it('lead to assets that are on the shelf', () => {
    const known = new Set(STUDIO_ASSETS.map(({ id }) => id));
    expect(LINKED_ASSETS.filter((id) => !known.has(id))).toEqual([]);
    const without = MARKERS.filter(
      ({ id, layer }) =>
        ['people', 'dogs', 'animals', 'keepsakes', 'story'].includes(layer) &&
        assetsAt({ id }).length === 0,
    );
    expect(without.map(({ id }) => id)).toEqual([]);
  });
});

describe('the view of the map', () => {
  it('finds the spot under the pointer, and the pointer over a spot', () => {
    const view = lookAt([{ x: 65, z: -10 }], WINDOW, 9);
    const { x, y } = onMap({ x: 40, z: -30 }, view.scale);
    const back = under(view, x + view.x, y + view.y);
    expect(back.x).toBeCloseTo(40);
    expect(back.z).toBeCloseTo(-30);
  });

  it('keeps what is under the pointer there while one goes nearer', () => {
    const view = lookAt([{ x: 65, z: -10 }], WINDOW, 6);
    const [before, nearer] = [under(view, 300, 200), zoomedOn(view, 1.6, 300, 200, WINDOW)];
    expect(nearer.scale).toBeCloseTo(view.scale * 1.6);
    expect(under(nearer, 300, 200).x).toBeCloseTo(before.x);
    expect(under(nearer, 300, 200).z).toBeCloseTo(before.z);
  });

  it('goes no farther than the whole country, no nearer than one can see, and never off it', () => {
    const whole = wholeCountry(WINDOW);
    expect(zoomedOn(whole, 0.2, 0, 0, WINDOW)).toEqual(whole);
    expect(zoomedOn(whole, 1000, 600, 400, WINDOW).scale).toBe(NEAREST);
    const lost = kept({ x: 9000, y: -9000, scale: 6 }, WINDOW);
    expect(lost.x).toBe(0);
    expect(lost.y).toBeCloseTo(WINDOW.height - EXTENT.height * 6);
  });

  it('shows all of what one goes to look at', () => {
    const spots = [markerOf('place-school'), markerOf('place-market')].flatMap(
      (spot) => spot ?? [],
    );
    expect(spots).toHaveLength(2);
    const view = lookAt(spots, WINDOW);
    for (const spot of spots) expect(isSeen(view, spot, WINDOW)).toBe(true);
    expect(isSeen(view, { x: -300, z: 0 }, WINDOW)).toBe(false);
  });

  it('has a ruler with a round number of meters', () => {
    expect(SCALES.map((scale) => roundLength(scale, 130))).toEqual([50, 20, 20, 10, 5, 2]);
  });
});

describe('the signs on the map', () => {
  it.each(SCALES)('lie apart, and lose nothing, with %f pixels to a meter', (scale) => {
    const marks = marksOf(MARKERS, scale);
    expect(marks.flatMap(({ all }) => all)).toHaveLength(MARKERS.length);
    marks.forEach((mark, index) => {
      for (const other of marks.slice(index + 1))
        expect(Math.hypot(mark.x - other.x, mark.y - other.y)).toBeGreaterThan(SIGN);
    });
  });

  it.each(SCALES)('have names that hide neither each other nor a sign, at %f', (scale) => {
    const marks = marksOf(MARKERS, scale);
    const labels = labelsOf(marks, scale);
    expect(labels.length).toBeGreaterThan(8);
    labels.forEach((label, index) => {
      for (const other of labels.slice(index + 1)) {
        const aside = Math.abs(label.x - other.x) >= (label.width + other.width) / 2;
        expect(aside || Math.abs(label.y - other.y) >= 20).toBe(true);
      }
      for (const { x, y } of marks) {
        const aside = Math.abs(label.x - x) >= label.width / 2 + SIGN / 2;
        expect(aside || Math.abs(label.y - y) >= SIGN / 2 + 10).toBe(true);
      }
    });
  });

  it('always show what is looked at, with its name', () => {
    const tea = markerOf('job-tea') ?? null;
    const marks = marksOf(MARKERS, 2, tea);
    expect(marks[0]?.marker).toBe(tea);
    expect(marks.filter(({ all }) => tea && all.includes(tea))).toHaveLength(1);
    expect(labelsOf(marks, 2, tea).map(({ marker }) => marker)).toContain(tea);
  });

  it('writes the names along a route on the inner side of its signs', () => {
    const [west, east] = [MARKERS[0], MARKERS[1]];
    if (!west || !east) throw new Error('nothing on the map');
    const marks = [west, east].map((marker, index) => ({
      ...{ marker, all: [marker], x: index * 900, y: 0 },
    }));
    // Something below and above both of them, so that only the sides are left.
    const taken = [-26, 26].map((y) => ({ left: -20, right: 920, top: y - 8, bottom: y + 8 }));
    const labels = labelsOf(marks, 6, null, taken, new Set([west, east]));
    expect(labels.find(({ marker }) => marker === west)?.x).toBeGreaterThan(0);
    expect(labels.find(({ marker }) => marker === east)?.x).toBeLessThan(900);
  });
});

describe('the address of the map', () => {
  it('tells markers, flows and open ground apart', () => {
    expect(readSight(null)).toEqual({ kind: 'nothing' });
    expect(readSight('dog-vang')).toEqual({ kind: 'marker', id: 'dog-vang' });
    expect(readSight(flowItem('day'))).toEqual({ kind: 'flow', id: 'day' });
    expect(spotItem({ x: 12.31, z: -0.1 })).toBe('12.5_0');
    expect(readSight('12.5_-30')).toEqual({ kind: 'spot', at: { x: 12.5, z: -30 } });
    expect(readSight('9999_0')).toEqual({ kind: 'nothing' });
  });

  it('says where a spot is in words', () => {
    expect(whereabouts({ x: 0, z: 0.5 })).toBe('ngay Cổng làng');
    expect(whereabouts({ x: 0, z: 40 })).toMatch(/^cách .+ m về phía /u);
    expect(nearestTo({ x: 65, z: -10 }, 1, 'places')[0]?.id).toBe('place-market');
  });
});

describe('a flow on the map', () => {
  it('has a stop wherever one of its boxes has a place', () => {
    for (const flow of FLOWS) {
      const { stops, legs } = routeOf(flow);
      expect(stops, flow.id).toHaveLength(flow.nodes.flatMap(placesOf).length);
      const steps = flow.nodes.filter((node) => placesOf(node).length > 0).length;
      expect(new Set(stops.map(({ number }) => number)).size, flow.id).toBe(steps);
      for (const [from, to] of legs) {
        expect(stops.includes(from) && stops.includes(to), flow.id).toBe(true);
        expect(from.node).not.toBe(to.node);
      }
      for (const scale of SCALES) {
        const halts = haltsOf({ stops, legs }, scale);
        expect(halts.flatMap((halt) => halt.stops)).toHaveLength(stops.length);
        for (const [from, to] of waysBetween(halts, { stops, legs })) expect(from).not.toBe(to);
      }
    }
  });

  it('goes from the stand to everybody who waits for a parcel', () => {
    const flow = flowOf('job-delivery');
    if (!flow) throw new Error('No deliveries');
    const { stops, legs } = routeOf(flow);
    expect(legs).toHaveLength(stops.length - 1);
    expect(new Set(legs.map(([from]) => from.marker.id))).toEqual(new Set(['job-depot']));
  });

  it('counts its stops as one would say them', () => {
    expect(spoken([3])).toBe('3');
    expect(spoken([5, 1, 2, 3, 3])).toBe('1–3, 5');
    expect(spoken([1, 2])).toBe('1, 2');
  });
});

describe('the memory of the map', () => {
  it('takes back what it wrote, and nothing else', () => {
    const memory = { view: { x: -10, y: 4, scale: 6 }, hidden: ['crowd', 'tet'] };
    expect(readMemory(JSON.stringify(memory))).toEqual(memory);
    expect(readMemory('{"view":{"x":1},"hidden":["ghosts"]}')).toEqual({ view: null, hidden: [] });
    for (const text of [null, 'x', '4', 'null'])
      expect(readMemory(text)).toEqual({ view: null, hidden: [] });
  });

  it('finds things by words without their accents', () => {
    expect(plain('Đồi chè')).toBe('doi che');
  });
});
