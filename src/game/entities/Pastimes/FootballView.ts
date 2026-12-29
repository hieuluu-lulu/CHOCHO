import {
  DynamicDrawUsage,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type BufferAttribute,
  type BufferGeometry,
  type Camera,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BALL, GOAL } from '../../../data/football';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { QUALITY_PRESETS } from '../../../data/settings';
import type { Football, FootballPlacement } from '../../pastimes/football/Football';
import { ViewCuller } from '../../rendering/ViewCuller';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { createToneRamp } from '../celShading';
import { FigureCrew } from '../Figure/FigureCrew';
import { figureMember } from '../Figure/figureMember';
import { hugLoad } from '../Figure/raidPoses';
import { bellFace } from '../Folk/bellFace';
import { DrenchedCrew } from '../Folk/DrenchedCrew';
import { PlayerAnimator } from '../Player/PlayerAnimator';
import { goalNet } from '../../world/kit/playground';
import { createFootballGeometry } from './footballModel';

/** In the order of `Football.kids`. */
const LOOKS = [FIGURE_LOOKS.teo, FIGURE_LOOKS.bom, FIGURE_LOOKS.no] as const;
/** The field is not drawn from farther away than this, and its shadows only from close by. */
const DRAW_DISTANCE = 70;
const SHADOW_DISTANCE = 38;
/** The field and everybody on it fit into this. */
const FIELD_RADIUS = 14;
/** And each of them, on their way home, into this. */
const KID_RADIUS = 1.8;
/** How far a dive tips somebody over. */
const DIVE = 1.05;
/** A net that has been hit swings for so long, bulging this far for each m/s of the ball. */
const SWING = { time: 1.3, bulge: 0.05, most: 0.55, width: 0.75, rate: 13 } as const;
const UP = new Vector3(0, 1, 0);

/** Shows the football: the ball as it rolls, the two nets, and the three who play. */
export class FootballView {
  readonly object = new Group();
  readonly #football: Football;
  readonly #tones = createToneRamp();
  readonly #crew: FigureCrew;
  readonly #animators = LOOKS.map(() => new PlayerAnimator());
  readonly #ball: Mesh;
  readonly #net: Mesh;
  readonly #netAtRest: Float32Array;
  /** Where the first vertex of the second net is. */
  readonly #half: number;
  readonly #rain: DrenchedCrew;
  readonly #culler = new ViewCuller();
  readonly #center: Vector3;
  #hits = 0;
  #hitAt = -Infinity;
  #time = 0;
  #swinging = false;
  #outlineDistance: number = QUALITY_PRESETS.high.outlineDistance;
  readonly #kicked: number[] = LOOKS.map(() => 0);
  /** Who has set off for home, as of the last step, and whether Tèo has the ball in his arms. */
  readonly #left: boolean[] = LOOKS.map(() => false);
  #picks = false;
  readonly #floorAt: (x: number, z: number) => number;
  // Reused every frame.
  readonly #spot = new Vector3();
  readonly #rolled = new Vector3();
  readonly #axis = new Vector3();
  readonly #turn = new Quaternion();

  /** `floorAt` is what they walk on once they have left the field. */
  constructor(
    football: Football,
    { x, north, south }: FootballPlacement,
    floorAt: (x: number, z: number) => number,
  ) {
    this.#football = football;
    this.#rain = new DrenchedCrew(football.night.drenched, LOOKS.length);
    this.#floorAt = floorAt;
    this.object.name = 'football';
    this.#center = new Vector3(x, 1, (north + south) / 2);
    this.#crew = new FigureCrew(
      'team',
      LOOKS.map((look) => figureMember(look)),
      this.#tones,
    );
    this.#ball = new Mesh(
      createFootballGeometry(),
      new MeshLambertMaterial({ vertexColors: true }),
    );
    this.#ball.name = 'ball';
    this.#ball.castShadow = true;
    const nets = [
      mergeColoredParts(goalNet()).rotateY(Math.PI).translate(x, 0, north),
      mergeColoredParts(goalNet()).translate(x, 0, south),
    ];
    this.#half = nets[0]?.getAttribute('position').count ?? 0;
    const geometry = mergeGeometries(nets);
    positionsOf(geometry).setUsage(DynamicDrawUsage);
    this.#netAtRest = Float32Array.from(positionsOf(geometry).array);
    this.#net = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true }));
    this.#net.name = 'nets';
    this.object.add(this.#net, this.#ball, this.#crew.object);
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  /** Advances the animations by one simulation step. */
  step(dt: number): void {
    this.#time += dt;
    this.#rain.step(dt);
    const { night } = this.#football;
    if (night.picks && !this.#picks) this.#animators[0]?.startStoop();
    this.#picks = night.picks;
    this.#football.kids.forEach((kid, index) => {
      const animator = this.#animators[index];
      if (!animator) return;
      if (kid.kicking > (this.#kicked[index] ?? 0)) {
        if (index === 0) animator.startKick();
        else animator.startThrow();
      }
      this.#kicked[index] = kid.kicking;
      // Whoever has their hands free waves to the others: until tomorrow!
      const leaves = night.isLeaving(index);
      const dry = this.#rain.coverOf(index) === null;
      if (leaves && dry && this.#left[index] !== true && index > 0) animator.startWave();
      this.#left[index] = leaves;
      animator.step(dt, { horizontalSpeed: kid.speed, grounded: kid.cheering <= 0 });
    });
    const { hit } = this.#football;
    if (hit.count === this.#hits) return;
    this.#hits = hit.count;
    this.#hitAt = this.#time;
  }

  /** Poses everything between the last two steps, if the camera can see it at all. */
  update(alpha: number, camera: Camera): void {
    this.#culler.set(camera);
    const away = Math.max(this.#center.distanceTo(camera.position) - FIELD_RADIUS, 0);
    const field = away < DRAW_DISTANCE && this.#culler.sees(this.#center, FIELD_RADIUS);
    const { night } = this.#football;
    const nearest = field || night.left ? this.#poseKids(alpha, camera, field) : Infinity;
    this.object.visible = field || nearest < Infinity;
    if (!this.object.visible) return;
    const detail = night.left ? nearest : away;
    this.#crew.setDetail(detail < this.#outlineDistance, detail < SHADOW_DISTANCE);
    this.#ball.visible = !night.picks || !night.isGone(0);
    this.#rollBall(alpha);
    this.#net.visible = field;
    if (field) this.#swingNet();
  }

  /** Returns how far the nearest of those is who can be seen. */
  #poseKids(alpha: number, camera: Camera, field: boolean): number {
    const { lerp } = MathUtils;
    const { night } = this.#football;
    let nearest = Infinity;
    this.#football.kids.forEach((kid, index) => {
      const animator = this.#animators[index];
      if (!animator) return;
      const x = lerp(kid.previousX, kid.x, alpha);
      const z = lerp(kid.previousZ, kid.z, alpha);
      const leaves = night.isLeaving(index);
      const floor = leaves ? this.#floorAt(x, z) : 0;
      const away = this.#spot.set(x, floor + 1, z).distanceTo(camera.position);
      const seen = leaves
        ? away < DRAW_DISTANCE && this.#culler.sees(this.#spot, KID_RADIUS)
        : field && !night.isGone(index);
      if (!seen) {
        this.#crew.hide(index);
        return;
      }
      nearest = Math.min(nearest, away);
      const { pose } = animator;
      const yaw = lerp(kid.previousFacing, kid.facing, alpha);
      // Both arms up: for a dive, and for joy.
      const joy = kid.cheering > 0 ? 1 : 0;
      const up = Math.max(kid.reaching, joy);
      if (up > 0.01) {
        const wave = joy * Math.sin(this.#time * 14) * 0.25;
        pose.leftArm = lerp(pose.leftArm, 0.2, up);
        pose.rightArm = lerp(pose.rightArm, 0.2, up);
        pose.leftElbow = lerp(pose.leftElbow, 0.15, up);
        pose.rightElbow = lerp(pose.rightElbow, 0.15, up);
        pose.leftArmSpread = lerp(pose.leftArmSpread, 2.7 + wave, up);
        pose.rightArmSpread = lerp(pose.rightArmSpread, 2.7 - wave, up);
      }
      const holds = index === 0 && night.hug > 0;
      if (holds) hugLoad(pose, night.hug);
      this.#rain.pose(index, pose, this.#time + index * 1.3, holds ? 'none' : 'both');
      const hop = joy * Math.abs(Math.sin(this.#time * 7 + index)) * 0.32;
      const tilt = kid.tilt * DIVE;
      // Thrown over sideways, they come off the ground a little.
      const y = floor + hop + Math.abs(kid.tilt) * 0.18;
      this.#crew.pose(index, pose);
      const feels = joy > 0 ? 'laughing' : kid.reaching > 0.3 ? 'straining' : animator.expression;
      const caught = this.#rain.feeling(index, this.#time);
      this.#crew.feel(index, bellFace(kid.aside) ?? caught ?? feels, this.#time, away);
      this.#crew.place(index, x, y, z, yaw, -tilt * Math.cos(yaw));
    });
    return nearest;
  }

  /** It turns as far as it has rolled since the last frame. */
  #rollBall(alpha: number): void {
    const { ball, night } = this.#football;
    const mesh = this.#ball;
    this.#rolled.copy(mesh.position);
    const { position } = mesh;
    position.lerpVectors(ball.previousPosition, ball.position, alpha);
    if (night.isLeaving(0)) position.y += this.#floorAt(position.x, position.z);
    this.#rolled.subVectors(mesh.position, this.#rolled);
    this.#rolled.y = 0;
    const way = this.#rolled.length();
    if (way < 1e-5 || way > 2) return;
    this.#axis.crossVectors(UP, this.#rolled).normalize();
    mesh.quaternion.premultiply(this.#turn.setFromAxisAngle(this.#axis, way / BALL.radius));
  }

  /** Where the ball went in the net bulges out, swings back and comes to rest. */
  #swingNet(): void {
    const age = (this.#time - this.#hitAt) / SWING.time;
    if (age >= 1 && !this.#swinging) return;
    const positions = positionsOf(this.#net.geometry);
    const rest = this.#netAtRest;
    this.#swinging = age < 1;
    const { hit } = this.#football;
    const bulge =
      age < 1
        ? Math.min(hit.hard * SWING.bulge, SWING.most) *
          (1 - age) ** 2 *
          Math.cos(age * SWING.time * SWING.rate * 0.5)
        : 0;
    const [from, to] = hit.goal === 0 ? [0, this.#half] : [this.#half, positions.count];
    const out = hit.goal === 0 ? -1 : 1;
    for (let i = from; i < to; i += 1) {
      const [x, y, z] = [rest[i * 3] ?? 0, rest[i * 3 + 1] ?? 0, rest[i * 3 + 2] ?? 0];
      const apart = Math.hypot(x - this.#center.x - hit.x, y - hit.y) / SWING.width;
      const push = bulge * Math.exp(-apart * apart) * Math.min(y / 0.3, (GOAL.height - y) / 0.4, 1);
      positions.setXYZ(i, x, y + push * 0.25, z + push * out);
    }
    positions.needsUpdate = true;
  }

  dispose(): void {
    this.#crew.dispose();
    this.#tones.dispose();
  }
}

function positionsOf(geometry: BufferGeometry): BufferAttribute {
  return geometry.getAttribute('position') as BufferAttribute;
}
