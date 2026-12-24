import { Group, MathUtils, Vector3, type Camera } from 'three';
import { createFolkLook, FOLK_CONFIG as CONFIG } from '../../../data/folk';
import { QUALITY_PRESETS } from '../../../data/settings';
import { ViewCuller } from '../../rendering/ViewCuller';
import type { FolkSystem } from '../../systems/FolkSystem';
import { createToneRamp } from '../celShading';
import { wrapAngle } from '../Fauna/AnimalBody';
import { FigureCrew } from '../Figure/FigureCrew';
import { createFolkGeometry } from './folkModel';
import { createFolkPose, poseFolk } from './folkPoses';

/** Somebody who is left out is under the ground. */
const OUT_OF_SIGHT = -40;

/** Shows the crowd: every group is one crew, two draw calls, and is left out when out of sight. */
export class FolkView {
  readonly object = new Group();
  readonly #folk: FolkSystem;
  readonly #crews: readonly {
    readonly crew: FigureCrew;
    readonly center: Vector3;
    readonly radius: number;
  }[];
  readonly #tones = createToneRamp();
  readonly #culler = new ViewCuller();
  readonly #pose = createFolkPose();
  #outlineDistance: number = QUALITY_PRESETS.high.outlineDistance;

  constructor(folk: FolkSystem) {
    this.#folk = folk;
    this.object.name = 'folk';
    this.#crews = folk.groups.map(({ group, bounds }) => {
      const members = group.people.map((person) => {
        const look = createFolkLook(person);
        return {
          geometry: createFolkGeometry(look),
          scale: look.scale,
          headScale: look.headScale,
        };
      });
      const crew = new FigureCrew(`folk-${group.id}`, members, this.#tones);
      this.object.add(crew.object);
      const { minX, maxX, minZ, maxZ } = bounds;
      const center = new Vector3((minX + maxX) / 2, 0.9, (minZ + maxZ) / 2);
      return { crew, center, radius: Math.hypot(maxX - minX, maxZ - minZ) / 2 + 1.8 };
    });
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  /** Poses whoever the camera can see, `alpha` of the way between the last two steps. */
  update(alpha: number, time: number, camera: Camera): void {
    const { lerp } = MathUtils;
    this.#culler.set(camera);
    this.#folk.groups.forEach(({ people }, index) => {
      const shown = this.#crews[index];
      if (!shown) return;
      const { crew, center, radius } = shown;
      const away = Math.max(center.distanceTo(camera.position) - radius, 0);
      crew.object.visible = away < CONFIG.draw && this.#culler.sees(center, radius);
      if (!crew.object.visible) return;
      crew.setDetail(away < this.#outlineDistance * 0.6, away < CONFIG.shadow);
      people.forEach((person, number) => {
        const yaw = person.previousYaw + wrapAngle(person.yaw - person.previousYaw) * alpha;
        const x = lerp(person.previousX, person.x, alpha);
        const y = lerp(person.previousY, person.y, alpha);
        const z = lerp(person.previousZ, person.z, alpha);
        const { position: eye } = camera;
        const crowded =
          Math.hypot(x - eye.x, z - eye.z) < CONFIG.crowding && Math.abs(y + 0.8 - eye.y) < 1.6;
        crew.place(number, x, crowded ? OUT_OF_SIGHT : y, z, yaw);
        poseFolk(person, this.#pose, time);
        crew.pose(number, this.#pose);
      });
    });
  }

  dispose(): void {
    for (const { crew } of this.#crews) crew.dispose();
    this.#tones.dispose();
  }
}
