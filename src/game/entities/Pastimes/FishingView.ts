import { Group, IcosahedronGeometry, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { CATCHES, FISHING_CONFIG as CONFIG, type CatchId } from '../../../data/pastimes';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { Fishing } from '../../pastimes/Fishing';
import { tube } from '../../world/kit/shapes';
import { Cord } from './Cord';
import { createCatchGeometry } from './fishModels';

const ROD = 2.3;
/** Where the hands are, seen from the seat of whoever holds the rod: to the right, up, ahead. */
const HAND = { right: 0.13, up: 0.33, ahead: 0.36 } as const;

/** Shows somebody fishing: rod and line, the float on the water, and what hangs on the hook. */
export class FishingView {
  readonly object = new Group();
  readonly #fishing: Fishing;
  readonly #rod: Mesh;
  readonly #float: Mesh;
  readonly #cord = new Cord(PALETTE.wallWhite, 10);
  readonly #catches = new Map<CatchId, Mesh>();
  readonly #tip = new Vector3();
  readonly #end = new Vector3();

  constructor(fishing: Fishing) {
    this.#fishing = fishing;
    this.object.name = 'fishing';
    const material = new MeshLambertMaterial({ vertexColors: true });
    // The rod points along -Z, from the hand on.
    const cane = tube([0, 0, 0.35], [0, 0, -ROD], 0.02, 5, 0.007);
    this.#rod = new Mesh(
      mergeColoredParts([{ geometry: cane, color: PALETTE.bambooOld }]),
      material,
    );
    this.#rod.castShadow = true;
    this.#float = new Mesh(
      mergeColoredParts([
        { geometry: new IcosahedronGeometry(0.075, 1), color: PALETTE.wallWhite },
        {
          geometry: new IcosahedronGeometry(0.068, 1).translate(0, 0.045, 0),
          color: PALETTE.plasticRed,
        },
        { geometry: tube([0, 0.05, 0], [0, 0.24, 0], 0.012, 4), color: PALETTE.gateCharcoal },
      ]),
      material,
    );
    this.object.add(this.#rod, this.#float, this.#cord.object);
    for (const { id } of CATCHES) {
      const mesh = new Mesh(createCatchGeometry(id), material);
      mesh.visible = false;
      this.#catches.set(id, mesh);
      this.object.add(mesh);
    }
    this.object.visible = false;
  }

  /** Poses it for whoever sits at `seat`, facing `yaw`. */
  update(seat: Vector3, yaw: number, time: number): void {
    const fishing = this.#fishing;
    const { phase, landed } = fishing;
    this.object.visible = fishing.active;
    if (!fishing.active) return;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const rod = this.#rod;
    rod.position.set(
      seat.x + cos * HAND.right - sin * HAND.ahead,
      seat.y + HAND.up,
      seat.z - sin * HAND.right - cos * HAND.ahead,
    );
    const progress = phase === 'flying' ? 1 - fishing.left / CONFIG.flight : 1;
    const pitch =
      phase === 'result' ? 1.05 : phase === 'ready' ? 0.62 : 0.32 + (1 - progress) * 0.9;
    rod.rotation.set(pitch, yaw, 0, 'YXZ');
    this.#tip.set(0, 0, -ROD).applyEuler(rod.rotation).add(rod.position);

    const result = phase === 'result';
    // Between two casts the float hangs from the tip.
    const hangs = phase === 'ready';
    this.#float.visible = !result;
    for (const [id, mesh] of this.#catches) mesh.visible = id === landed;
    if (result) {
      // Up and out of the water: it hangs from the tip and swings.
      this.#end.copy(this.#tip);
      this.#end.y -= 0.75;
      this.#end.x += Math.sin(time * 4) * 0.06;
      const mesh = landed ? this.#catches.get(landed) : undefined;
      if (mesh) {
        mesh.position.copy(this.#end);
        mesh.scale.setScalar(1.25);
        mesh.rotation.set(0, yaw + Math.sin(time * 9) * 0.5, Math.sin(time * 13) * 0.16);
      }
      this.#cord.span(this.#tip, this.#end, 0);
      return;
    }
    if (hangs) {
      this.#end.copy(this.#tip);
      this.#end.y -= 0.6;
      this.#end.x += Math.sin(time * 2.2) * 0.04;
      this.#float.position.copy(this.#end);
      this.#cord.span(this.#tip, this.#end, 0);
      return;
    }
    const { float } = fishing;
    this.#end.lerpVectors(this.#tip, float, progress);
    if (progress < 1) this.#end.y += Math.sin(progress * Math.PI) * 1.1;
    else if (phase === 'nibble') this.#end.y -= Math.max(Math.sin(time * 17), 0) * 0.05;
    else if (phase === 'bite') this.#end.y -= 0.13 + Math.sin(time * 26) * 0.03;
    else this.#end.y += Math.sin(time * 2.4) * 0.012;
    this.#float.position.copy(this.#end);
    this.#cord.span(this.#tip, this.#end, phase === 'bite' ? 0.02 : 0.4 * progress);
  }
}
