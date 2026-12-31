import { Group, MathUtils, Vector3, type Camera, type DataTexture } from 'three';
import { createFolkLook, FOLK_CONFIG, holdOf } from '../../../data/folk';
import { ViewCuller } from '../../rendering/ViewCuller';
import type { Hush } from '../../systems/Hush';
import type { FerryPerson } from '../../pastimes/FerryCrew';
import { createToneRamp } from '../celShading';
import { FigureCrew } from '../Figure/FigureCrew';
import { holdUmbrella } from '../Figure/stormPoses';
import { bellFace } from '../Folk/bellFace';
import { folkMember } from '../Folk/folkFace';
import { createFolkPose, seatedInBoat, travelling, wave } from '../Folk/folkPoses';
import { UMBRELLA_GRIP, Umbrellas } from '../Weather/Umbrellas';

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
/** An umbrella is up, or shut again, in about a third of this many seconds. */
const OPENS = 5;

/**
 * The passengers of the ferry, those in the boat and those who wait on either side: one crew, two
 * draw calls. Whoever the camera cannot make out is left out by themselves, since the two
 * landings are far apart. A storm may catch them on the way to a roof: then each of them has an
 * umbrella, until they stand under it.
 */
export class FerryCrewView {
  readonly #people: readonly FerryPerson[];
  readonly #crew: FigureCrew;
  readonly #tones: DataTexture = createToneRamp();
  readonly #pose = createFolkPose();
  readonly #culler = new ViewCuller();
  readonly #spot = new Vector3();
  readonly #seated: number[];
  readonly #hush: Pick<Hush, 'storm' | 'clap'>;
  readonly #umbrellas: Umbrellas;
  readonly #hand = new Vector3();
  /** How far the umbrella of each of them is open. */
  readonly #open: number[];
  readonly #looks = LOOKS.map((look) => ({ hold: holdOf(look) }));
  readonly #object = new Group();
  #time = 0;

  constructor(people: readonly FerryPerson[], hush: Pick<Hush, 'storm' | 'clap'>) {
    this.#people = people;
    this.#hush = hush;
    this.#umbrellas = new Umbrellas(people.length, this.#tones);
    this.#seated = people.map(({ aboard }) => (aboard ? 1 : 0));
    this.#open = people.map(() => 0);
    const members = people.map((_, index) =>
      folkMember(createFolkLook(LOOKS[index % LOOKS.length] ?? LOOKS[0])),
    );
    this.#crew = new FigureCrew('ferry-passengers', members, this.#tones);
    this.#object.name = 'ferry-crew';
    this.#object.add(this.#crew.object, this.#umbrellas.object);
  }

  get object(): Group {
    return this.#object;
  }

  /** Poses whoever the camera can see. Call after it has been placed. */
  update(alpha: number, time: number, camera: Camera): void {
    const seconds = Math.max(time - this.#time, 0);
    this.#time = time;
    this.#culler.set(camera);
    const { storm, clap } = this.#hush;
    this.#umbrellas.begin();
    let nearest = Infinity;
    this.#people.forEach((person, index) => {
      const seated = MathUtils.damp(
        this.#seated[index] ?? 0,
        person.aboard ? 1 : 0,
        SIT_RATE,
        seconds,
      );
      this.#seated[index] = seated;
      const up = storm && !person.dry ? 1 : 0;
      const open = MathUtils.damp(this.#open[index] ?? 0, up, OPENS, seconds);
      this.#open[index] = open;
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
      if (open > 0.01) holdUmbrella(this.#pose, clock, open);
      this.#crew.pose(index, this.#pose);
      if (open > 0.02) {
        this.#crew.object.updateWorldMatrix(true, true);
        this.#crew.spotOn(index, 'left-forearm', UMBRELLA_GRIP, this.#hand);
        this.#umbrellas.hold(index, this.#hand, yaw, time, open);
      }
      const feels = clap > 0.3 ? 'scared' : person.wave > 0.3 ? 'happy' : 'calm';
      this.#crew.feel(index, bellFace(person.aside) ?? feels, time, away);
    });
    this.#umbrellas.end();
    this.#crew.object.visible = nearest < Infinity;
    this.#crew.setDetail(nearest < FOLK_CONFIG.shadow, nearest < FOLK_CONFIG.shadow);
  }

  dispose(): void {
    this.#crew.dispose();
    this.#umbrellas.dispose();
    this.#tones.dispose();
  }
}
