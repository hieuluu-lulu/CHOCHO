import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DynamicDrawUsage,
  Group,
  Line,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Points,
  PointsMaterial,
  Sprite,
  SpriteMaterial,
  type Object3D,
} from 'three';
import type { Dog } from '../entities/Dog/Dog';
import type { TransitionReason } from '../entities/Dog/DogBrain';
import type { TravelStatus } from '../entities/Dog/DogNavigator';
import type { DogState } from '../entities/Dog/DogState';
import type { NavGraph } from '../navigation/NavGraph';

/** Lines float this far above the ground, so they do not flicker against it. */
const LINE_HEIGHT = 0.06;
const RING_SEGMENTS = 48;
/** Drawn after everything else and through walls: this is for looking at what is hidden. */
const OVERLAY_ORDER = 10;
const LABEL_WIDTH = 256;
const LABEL_HEIGHT = 72;
/** Size of a label in the world, in meters. */
const LABEL_SCALE = 1.9;
const LABEL_CLEARANCE = 0.75;

const GRAPH_COLOR = '#FFFFFF';
const HOME_COLOR = '#58D68D';
const DETECTION_COLOR = '#FFD84A';
const TRIGGER_COLOR = '#FF5A4A';

/** One colour per state, used for the route and the label. */
export const DOG_STATE_COLORS: Readonly<Record<DogState, string>> = {
  IDLE: '#B8C4CC',
  WANDER: '#7FD98A',
  NOTICE_PLAYER: '#FFD84A',
  BARK_REACT: '#FF9D3C',
  CHASE_PLAYER: '#FF5A4A',
  TUG: '#FF2F8E',
  FLEE_PLAYER: '#5FB8FF',
  SEARCH: '#C58CFF',
  INSPECT_SANDAL: '#FFB3D9',
  RETURN_HOME: '#4FD1C5',
  COOLDOWN: '#E8E8E8',
  BEG: '#FFC9A3',
  LISTEN: '#F2F27A',
  EAT: '#C9A26B',
  SEE_OFF: '#D9480F',
};

interface Marker {
  readonly dog: Dog;
  /** Follows the dog: the rings of its senses and its label. */
  readonly follower: Group;
  readonly route: Line<BufferGeometry, LineBasicMaterial>;
  readonly routePoints: BufferAttribute;
  readonly label: Label | null;
  shownState: DogState | null;
  shownReason: TransitionReason | null;
  shownTravel: TravelStatus | null;
}

interface Label {
  readonly context: CanvasRenderingContext2D;
  readonly texture: CanvasTexture;
}

/**
 * What the dogs know and intend, drawn into the world: the waypoint graph, each dog's home ground,
 * the radii at which it notices and reacts, the route it is on and its state. Only for `?debug`.
 */
export class DogDebugOverlay {
  readonly object = new Group();
  readonly #markers: readonly Marker[];
  readonly #ring = createRing();
  readonly #disposables: { dispose(): void }[] = [this.#ring];

  constructor(graph: NavGraph, dogs: readonly Dog[]) {
    this.object.name = 'dog-debug';
    this.#addGraph(graph);
    this.#markers = dogs.map((dog) => this.#createMarker(dog, graph.size + 2));
    this.update(1);
  }

  /** Brings the overlay up to date with the dogs, `alpha` of the way between their last two steps. */
  update(alpha: number): void {
    for (const marker of this.#markers) {
      const { dog, follower, routePoints } = marker;
      const { body, brain, navigator } = dog;
      follower.position.lerpVectors(body.previousPosition, body.position, alpha);

      // From the dog along everything that is left of its route.
      let count = 0;
      if (navigator.status === 'moving') {
        const { route } = navigator;
        const { x, z } = follower.position;
        routePoints.setXYZ(0, x, LINE_HEIGHT, z);
        count = Math.min(route.remaining + 1, routePoints.count);
        for (let index = 1; index < count; index += 1) {
          routePoints.setXYZ(index, route.aheadX(index - 1), LINE_HEIGHT, route.aheadZ(index - 1));
        }
        routePoints.needsUpdate = true;
      }
      marker.route.geometry.setDrawRange(0, count);

      const { state, reason } = brain;
      const travel = navigator.status;
      if (
        state === marker.shownState &&
        reason === marker.shownReason &&
        travel === marker.shownTravel
      ) {
        continue;
      }
      marker.shownState = state;
      marker.shownReason = reason;
      marker.shownTravel = travel;
      marker.route.material.color.set(DOG_STATE_COLORS[state]);
      if (marker.label) {
        const detail = reason ? `${reason} · ${travel}` : travel;
        drawLabel(marker.label, `${dog.profile.displayName}: ${state}`, detail, state);
      }
    }
  }

  dispose(): void {
    for (const disposable of this.#disposables) disposable.dispose();
    this.object.clear();
  }

  #addGraph(graph: NavGraph): void {
    const { waypoints, links } = graph;
    const corners = new Float32Array(waypoints.length * 3);
    waypoints.forEach(({ x, z }, index) => {
      corners.set([x, LINE_HEIGHT, z], index * 3);
    });
    const ends = new Float32Array(links.length * 6);
    links.forEach(([from, to], index) => {
      ends.set(corners.subarray(from * 3, from * 3 + 3), index * 6);
      ends.set(corners.subarray(to * 3, to * 3 + 3), index * 6 + 3);
    });

    const lines = new LineSegments(
      this.#own(new BufferGeometry().setAttribute('position', new BufferAttribute(ends, 3))),
      this.#lineMaterial(GRAPH_COLOR, 0.28),
    );
    lines.name = 'dog-debug-links';
    const dots = new Points(
      this.#own(new BufferGeometry().setAttribute('position', new BufferAttribute(corners, 3))),
      this.#own(
        new PointsMaterial({
          color: GRAPH_COLOR,
          size: 6,
          sizeAttenuation: false,
          depthTest: false,
          transparent: true,
          opacity: 0.8,
        }),
      ),
    );
    dots.name = 'dog-debug-waypoints';
    this.#show(lines, dots);
  }

  #createMarker(dog: Dog, routeLength: number): Marker {
    const { profile, home } = dog;
    const { id } = profile;

    const homeRing = this.#createRing(profile.homeRadius, HOME_COLOR, 0.7);
    homeRing.position.set(home.x, LINE_HEIGHT, home.z);

    const follower = new Group();
    follower.name = `dog-debug-${id}`;
    const detection = this.#createRing(profile.detectionRadius, DETECTION_COLOR, 0.8);
    const trigger = this.#createRing(profile.triggerRadius, TRIGGER_COLOR, 0.8);
    detection.position.y = LINE_HEIGHT;
    trigger.position.y = LINE_HEIGHT;
    follower.add(detection, trigger);

    const routePoints = new BufferAttribute(new Float32Array(routeLength * 3), 3);
    routePoints.setUsage(DynamicDrawUsage);
    const route = new Line(
      this.#own(new BufferGeometry().setAttribute('position', routePoints)),
      this.#lineMaterial(DOG_STATE_COLORS.IDLE, 1),
    );
    route.name = `dog-debug-${id}-route`;
    // Its points move every frame, so the bounds computed for culling would be stale.
    route.frustumCulled = false;

    const label = this.#createLabel(follower, profile.height + LABEL_CLEARANCE);
    this.#show(homeRing, follower, route);
    return {
      dog,
      follower,
      route,
      routePoints,
      label,
      shownState: null,
      shownReason: null,
      shownTravel: null,
    };
  }

  #createRing(radius: number, color: string, opacity: number): LineLoop {
    const ring = new LineLoop(this.#ring, this.#lineMaterial(color, opacity));
    ring.scale.setScalar(radius);
    return ring;
  }

  /** A text sprite above the dog; none where there is no 2D canvas to draw text on. */
  #createLabel(parent: Group, height: number): Label | null {
    const canvas = document.createElement('canvas');
    canvas.width = LABEL_WIDTH;
    canvas.height = LABEL_HEIGHT;
    const context = canvas.getContext('2d');
    if (!context) return null;

    const texture = this.#own(new CanvasTexture(canvas));
    const sprite = new Sprite(
      this.#own(new SpriteMaterial({ map: texture, depthTest: false, transparent: true })),
    );
    sprite.scale.set(LABEL_SCALE, (LABEL_SCALE * LABEL_HEIGHT) / LABEL_WIDTH, 1);
    sprite.position.y = height;
    sprite.renderOrder = OVERLAY_ORDER;
    parent.add(sprite);
    return { context, texture };
  }

  #lineMaterial(color: string, opacity: number): LineBasicMaterial {
    return this.#own(
      new LineBasicMaterial({ color, opacity, transparent: opacity < 1, depthTest: false }),
    );
  }

  #show(...objects: Object3D[]): void {
    for (const object of objects) {
      object.renderOrder = OVERLAY_ORDER;
      this.object.add(object);
    }
  }

  #own<T extends { dispose(): void }>(resource: T): T {
    this.#disposables.push(resource);
    return resource;
  }
}

/** A circle of radius 1 on the ground. */
function createRing(): BufferGeometry {
  const points = new Float32Array(RING_SEGMENTS * 3);
  for (let index = 0; index < RING_SEGMENTS; index += 1) {
    const angle = (index / RING_SEGMENTS) * Math.PI * 2;
    points.set([Math.cos(angle), 0, Math.sin(angle)], index * 3);
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(points, 3));
}

function drawLabel(label: Label, title: string, detail: string, state: DogState): void {
  const { context, texture } = label;
  context.clearRect(0, 0, LABEL_WIDTH, LABEL_HEIGHT);
  context.fillStyle = 'rgba(18, 22, 28, 0.82)';
  context.fillRect(0, 0, LABEL_WIDTH, LABEL_HEIGHT);
  context.fillStyle = DOG_STATE_COLORS[state];
  context.fillRect(0, 0, 8, LABEL_HEIGHT);
  context.textBaseline = 'middle';
  context.font = '600 22px system-ui, sans-serif';
  context.fillText(title, 18, 24, LABEL_WIDTH - 26);
  context.fillStyle = '#FFFFFF';
  context.font = '18px system-ui, sans-serif';
  context.fillText(detail, 18, 52, LABEL_WIDTH - 26);
  texture.needsUpdate = true;
}
