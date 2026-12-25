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
import { createFigureGeometry } from '../Figure/figureModel';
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
  readonly #culler = new ViewCuller();
  readonly #center: Vector3;
  #hits = 0;
  #hitAt = -Infinity;
  #time = 0;
  #swinging = false;
  #outlineDistance: number = QUALITY_PRESETS.high.outlineDistance;
  readonly #kicked: number[] = LOOKS.map(() => 0);
  // Reused every frame.
  readonly #rolled = new Vector3();
  readonly #axis = new Vector3();
  readonly #turn = new Quaternion();

  constructor(football: Football, { x, north, south }: FootballPlacement) {
    this.#football = football;
    this.object.name = 'football';
    this.#center = new Vector3(x, 1, (north + south) / 2);
    this.#crew = new FigureCrew(
      'team',
      LOOKS.map((look) => ({
        geometry: createFigureGeometry(look).geometry,
        scale: look.scale,
        headScale: look.headScale,
      })),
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
    this.#football.kids.forEach((kid, index) => {
      const animator = this.#animators[index];
      if (!animator) return;
      if (kid.kicking > (this.#kicked[index] ?? 0)) {
        if (index === 0) animator.startKick();
        else animator.startThrow();
      }
      this.#kicked[index] = kid.kicking;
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
    this.object.visible = away < DRAW_DISTANCE && this.#culler.sees(this.#center, FIELD_RADIUS);
    if (!this.object.visible) return;
    this.#crew.setDetail(away < this.#outlineDistance, away < SHADOW_DISTANCE);
    this.#poseKids(alpha);
    this.#rollBall(alpha);
    this.#swingNet();
  }

  #poseKids(alpha: number): void {
    const { lerp } = MathUtils;
    this.#football.kids.forEach((kid, index) => {
      const animator = this.#animators[index];
      if (!animator) return;
      if (this.#football.deserted) {
        this.#crew.hide(index);
        return;
      }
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
      const hop = joy * Math.abs(Math.sin(this.#time * 7 + index)) * 0.32;
      const tilt = kid.tilt * DIVE;
      // Thrown over sideways, they come off the ground a little.
      const y = hop + Math.abs(kid.tilt) * 0.18;
      this.#crew.pose(index, pose);
      this.#crew.place(
        index,
        lerp(kid.previousX, kid.x, alpha),
        y,
        lerp(kid.previousZ, kid.z, alpha),
        yaw,
        -tilt * Math.cos(yaw),
      );
    });
  }

  /** It turns as far as it has rolled since the last frame. */
  #rollBall(alpha: number): void {
    const { ball } = this.#football;
    const mesh = this.#ball;
    this.#rolled.copy(mesh.position);
    mesh.position.lerpVectors(ball.previousPosition, ball.position, alpha);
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
