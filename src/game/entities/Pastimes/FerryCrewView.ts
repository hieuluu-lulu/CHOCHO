import { MathUtils, Vector3, type Camera, type DataTexture, type Group } from 'three';
import { createFolkLook, FOLK_CONFIG, holdOf } from '../../../data/folk';
import { ViewCuller } from '../../rendering/ViewCuller';
import type { FerryPerson } from '../../pastimes/FerryCrew';
import { createToneRamp } from '../celShading';
import { FigureCrew } from '../Figure/FigureCrew';
import { createFolkGeometry } from '../Folk/folkModel';
import { createFolkPose, seatedInBoat, travelling, wave } from '../Folk/folkPoses';

/** Who crosses the river, two by two: what each party looks like, by their numbers. */
const LOOKS = [
  { seed: 1401, task: 'stroll', hold: 'basket', hat: 'leaf' },
  { seed: 1402, task: 'stroll', hold: 'none', child: true },
  { seed: 1403, task: 'stroll', hold: 'bag', old: true },
  { seed: 1407, task: 'stroll', hold: 'none', old: true, hat: 'leaf' },
  { seed: 1405, task: 'stroll', hold: 'none' },
  { seed: 1406, task: 'stroll', hold: 'basket' },
] as const;
/** The bench is this high over the boards. */
const BENCH = 0.17;
const SIT_RATE = 9;
const NOTHING = { hold: 'none' } as const;
const CULL_RADIUS = 2;

/**
 * The passengers of the ferry, those in the boat and those who wait on either side: one crew, two
 * draw calls. Whoever the camera cannot make out is left out by themselves, since the two
 * landings are far apart.
 */
export class FerryCrewView {
  readonly #people: readonly FerryPerson[];
  readonly #crew: FigureCrew;
  readonly #tones: DataTexture = createToneRamp();
  readonly #pose = createFolkPose();
  readonly #culler = new ViewCuller();
  readonly #spot = new Vector3();
  readonly #seated: number[];
  readonly #looks = LOOKS.map((look) => ({ hold: holdOf(look) }));
  #time = 0;

  constructor(people: readonly FerryPerson[]) {
    this.#people = people;
    this.#seated = people.map(({ aboard }) => (aboard ? 1 : 0));
    const members = people.map((_, index) => {
      const look = createFolkLook(LOOKS[index % LOOKS.length] ?? LOOKS[0]);
      return {
        geometry: createFolkGeometry(look),
        scale: look.scale,
        headScale: look.headScale,
      };
    });
    this.#crew = new FigureCrew('ferry-passengers', members, this.#tones);
  }

  get object(): Group {
    return this.#crew.object;
  }

  /** Poses whoever the camera can see. Call after it has been placed. */
  update(alpha: number, time: number, camera: Camera): void {
    const seconds = Math.max(time - this.#time, 0);
    this.#time = time;
    this.#culler.set(camera);
    let nearest = Infinity;
    this.#people.forEach((person, index) => {
      const seated = MathUtils.damp(
        this.#seated[index] ?? 0,
        person.aboard ? 1 : 0,
        SIT_RATE,
        seconds,
      );
      this.#seated[index] = seated;
      const spot = this.#spot.lerpVectors(person.previousPosition, person.position, alpha);
      const away = spot.distanceTo(camera.position);
      if (person.abed || away > FOLK_CONFIG.draw || !this.#culler.sees(spot, CULL_RADIUS)) {
        this.#crew.hide(index);
        return;
      }
      nearest = Math.min(nearest, away);
      const yaw = MathUtils.lerp(person.previousYaw, person.yaw, alpha);
      this.#crew.place(index, spot.x, spot.y, spot.z, yaw);
      const clock = time + index * 3.7;
      travelling(person, this.#pose, clock);
      if (seated > 0.01) seatedInBoat(this.#pose, BENCH, clock, seated);
      if (person.wave > 0.01) {
        const { hold } = this.#looks[index % this.#looks.length] ?? NOTHING;
        this.#pose.twist += person.twist;
        this.#pose.headYaw = this.#pose.headYaw * (1 - person.wave) + person.headYaw;
        wave({ wave: person.wave, clock, hold }, this.#pose);
      }
      this.#crew.pose(index, this.#pose);
    });
    this.#crew.object.visible = nearest < Infinity;
    this.#crew.setDetail(nearest < FOLK_CONFIG.shadow, nearest < FOLK_CONFIG.shadow);
  }

  dispose(): void {
    this.#crew.dispose();
    this.#tones.dispose();
  }
}
