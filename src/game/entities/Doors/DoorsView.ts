import { Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, type Object3D } from 'three';
import type { HouseDoor } from '../../navigation/HomeRoads';
import type { SwingingDoor } from '../../systems/DoorWatch';
import { colorAt, daytimeColors } from '../../world/daytime';
import { DOORWAY } from '../../world/kit/doorLeaf';

/** What a front door is made of: its two leaves, hung on the left and on the right. */
export interface DoorShapes {
  readonly left: Object3D;
  readonly right: Object3D;
}

/** So far the leaves swing out over the veranda. */
const SWING = 1.8;
/** What is seen of the room behind: hardly anything by day, and lamplight from the evening on. */
const ROOM = daytimeColors('#2E211A', '#B9793C', '#E2A052');
const LAMP_OUT = 0.8;

interface Shown {
  readonly object: Group;
  readonly leaves: readonly [Object3D, Object3D];
}

/**
 * Shows the front doors that somebody goes in or out by. While a door is shut there is nothing of
 * it here: the house has one painted on. Open, its two leaves stand out over the veranda and there
 * is a room behind it, into which people vanish.
 */
export class DoorsView {
  readonly object = new Group();
  readonly #shapes: DoorShapes;
  readonly #floorAt: (door: HouseDoor) => number;
  readonly #shown = new Map<string, Shown>();
  readonly #room = new MeshBasicMaterial();
  readonly #plane = new PlaneGeometry(DOORWAY.width, DOORWAY.height);

  /** `floorAt` says how high the sill of a door lies. */
  constructor(shapes: DoorShapes, floorAt: (door: HouseDoor) => number) {
    this.#shapes = shapes;
    this.#floorAt = floorAt;
    this.object.name = 'doors';
    // It faces out, along -Z.
    this.#plane.rotateY(Math.PI).translate(0, DOORWAY.height / 2, 0);
  }

  /** `dusk` is how dark it is outside, and `asleep` how many of the lamps are out. */
  update(doors: Iterable<SwingingDoor>, dusk: number, asleep: number): void {
    colorAt(this.#room.color, ROOM, dusk).multiplyScalar(1 - asleep * LAMP_OUT);
    for (const { door, open } of doors) {
      let shown = this.#shown.get(door.id);
      if (!shown) {
        if (open === 0) continue;
        this.#shown.set(door.id, (shown = this.#hang(door)));
      }
      shown.object.visible = open > 0;
      const swing = MathUtils.smoothstep(open, 0, 1) * SWING;
      shown.leaves[0].rotation.y = swing;
      shown.leaves[1].rotation.y = -swing;
    }
  }

  #hang(door: HouseDoor): Shown {
    const object = new Group();
    object.name = `door-${door.id}`;
    object.position.set(door.x, this.#floorAt(door), door.z);
    object.rotation.y = door.yaw;
    const room = new Mesh(this.#plane, this.#room);
    room.position.z = -DOORWAY.ahead;
    const leaves = [this.#shapes.left.clone(), this.#shapes.right.clone()] as const;
    leaves.forEach((leaf, index) => {
      leaf.position.set((index === 0 ? -1 : 1) * (DOORWAY.width / 2), 0, -DOORWAY.ahead - 0.03);
      object.add(leaf);
    });
    object.add(room);
    this.object.add(object);
    return { object, leaves };
  }
}
