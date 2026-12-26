import {
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  MeshToonMaterial,
  type BufferGeometry,
  type Color,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KEEPSAKE_IDS, type KeepsakeId } from '../../../data/collectibles';
import {
  FURNISHING_SPOTS,
  type Furnished,
  type FurnishingId,
  type FurnishingSpot,
} from '../../../data/furnishings';
import type { OutfitId } from '../../../data/outfits';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { HomePlaces } from '../../pastimes/HomePlaces';
import { hasBed } from '../../pastimes/Sleep';
import { shelfPlaces } from '../../world/kit/homeFurniture';
import { createToneRamp } from '../celShading';
import { createKeepsakeGeometry } from '../Keepsakes/keepsakeModels';
import { createFurnishingGeometry } from './furnishingModels';
import { createHungHat, createNet, createSandalPair, matParts } from './homeModels';

/** Keepsakes stand on the shelf at this share of the size at which they lie about. */
const SHARE = 0.46;
/** The net comes down in so many seconds. */
const NET_TIME = 0.7;
/** Sandals stand beside the bed: so far from the hips towards the feet, and out from its middle. */
const SANDALS = { along: 0.42, out: 0.66, apart: 0.34 } as const;
/** What is only tried out at its spot swells and shrinks by so much, so often a second. */
const TRIED = { swell: 0.035, rate: 7 } as const;

/** Somebody who lies in bed: their place in the room of friends, and what they have taken off. */
export interface Sleeper {
  readonly seat: number;
  readonly sandals: number;
  readonly outfit: OutfitId;
}

/** A peg, or a spot beside the bed, and whose colours hang or stand there. */
interface Belonging {
  readonly mesh: Mesh;
  readonly make: (outfit: OutfitId) => BufferGeometry;
  outfit: OutfitId | null;
}

/** A spot of the room, and what has been put there. */
interface Furnishing {
  readonly mesh: Mesh;
  id: FurnishingId | null;
}

/**
 * What of the player's home changes: the shelf fills up with what they have found; a mosquito net
 * comes down over whoever sleeps, their hat hangs on the wall and their sandals stand by the bed;
 * a mat lies beside it for friends who stay; and it is furnished with what has been bought for it.
 */
export class HomeView {
  readonly object = new Group();
  readonly #tones = createToneRamp();
  readonly #stuff = new MeshToonMaterial({
    vertexColors: true,
    gradientMap: this.#tones,
    side: DoubleSide,
  });
  readonly #gauze = new MeshLambertMaterial({
    color: '#F4FBFF',
    transparent: true,
    opacity: 0.3,
    side: DoubleSide,
    depthWrite: false,
  });
  readonly #shelf: Mesh;
  readonly #mat: Mesh;
  readonly #nets: readonly { readonly net: Group; drop: number }[];
  /** What each of them has taken off, by their place in the room. */
  readonly #hats: readonly Belonging[];
  readonly #sandals: readonly Belonging[];
  readonly #furnishings: Readonly<Record<FurnishingSpot, Furnishing>>;
  #shown = 0;

  constructor(home: HomePlaces) {
    this.object.name = 'home';
    this.#shelf = new Mesh(undefined, this.#stuff);
    this.#shelf.name = 'home-shelf';
    this.#shelf.visible = false;
    const { x, y, z, yaw } = home.shelf;
    this.#shelf.position.set(x, y, z);
    this.#shelf.rotation.y = yaw;
    this.#mat = new Mesh(mergeColoredParts(matParts()), this.#stuff);
    this.#mat.position.set(home.mat.x, home.mat.floor, home.mat.z);
    this.#mat.rotation.y = home.mat.yaw;
    this.#mat.visible = false;
    this.#nets = [home.bed, home.mat].map((place) => {
      const net = createNet(place, this.#gauze, this.#stuff);
      this.object.add(net);
      return { net, drop: 0 };
    });

    this.#hats = home.hats.map((peg) => {
      const mesh = new Mesh(undefined, this.#stuff);
      mesh.position.set(peg.x, peg.y, peg.z);
      mesh.rotation.y = peg.yaw;
      return { mesh, make: createHungHat, outfit: null };
    });
    this.#sandals = home.hats.map((_, seat) => {
      const mesh = new Mesh(undefined, this.#stuff);
      const place = hasBed(seat) ? home.bed : home.mat;
      // They lie with their feet towards -Z of the place, and get up on the side of the door.
      const along = SANDALS.along + (seat % 2) * SANDALS.apart;
      const [sin, cos] = [Math.sin(place.yaw), Math.cos(place.yaw)];
      mesh.position.set(
        place.x - along * sin + SANDALS.out * cos,
        place.floor,
        place.z - along * cos - SANDALS.out * sin,
      );
      mesh.rotation.y = place.yaw - Math.PI / 2;
      return { mesh, make: createSandalPair, outfit: null };
    });
    for (const { mesh } of [...this.#hats, ...this.#sandals]) {
      mesh.visible = false;
      this.object.add(mesh);
    }
    this.object.add(this.#shelf, this.#mat);
    const furnishing = (spot: FurnishingSpot): Furnishing => {
      const mesh = new Mesh(undefined, this.#stuff);
      const place = home.furnishings[spot];
      mesh.name = `home-${spot}`;
      mesh.position.set(place.x, place.y, place.z);
      mesh.rotation.y = place.yaw;
      mesh.visible = false;
      this.object.add(mesh);
      return { mesh, id: null };
    };
    this.#furnishings = {
      wall: furnishing('wall'),
      sideboard: furnishing('sideboard'),
      bed: furnishing('bed'),
      floor: furnishing('floor'),
      ceiling: furnishing('ceiling'),
    };
  }

  /** The light of the lamp in the room, by which its colours are multiplied. */
  setLight(light: Color): void {
    this.#stuff.color.copy(light);
  }

  /** Puts everything on the shelf that has been found, if it does not stand there yet. */
  stock(has: (id: KeepsakeId) => boolean): void {
    let count = 0;
    for (const id of KEEPSAKE_IDS) if (has(id)) count += 1;
    if (count === this.#shown) return;
    this.#shown = count;
    this.#shelf.visible = count > 0;
    if (count === 0) return;
    const places = shelfPlaces();
    const things = KEEPSAKE_IDS.flatMap((id, index) => {
      const place = places[index];
      if (!place || !has(id)) return [];
      const thing = createKeepsakeGeometry(id).scale(SHARE, SHARE, SHARE);
      // Turned to whoever stands before it, and down onto the board.
      thing.rotateY(Math.PI).computeBoundingBox();
      return [thing.translate(place.x, place.y - (thing.boundingBox?.min.y ?? 0), place.z)];
    });
    this.#shelf.geometry.dispose();
    this.#shelf.geometry = mergeGeometries(things);
    for (const thing of things) thing.dispose();
  }

  /**
   * Shows what stands at each spot at a point in time, in seconds. What is only `tried` at one
   * of them, to see how it would look, does not keep still.
   */
  furnish(furnished: Furnished, tried: FurnishingSpot | null, time: number): void {
    for (const spot of FURNISHING_SPOTS) {
      const furnishing = this.#furnishings[spot];
      const { mesh } = furnishing;
      const id = furnished[spot];
      mesh.visible = id !== null;
      mesh.scale.setScalar(spot === tried ? 1 + Math.sin(time * TRIED.rate) * TRIED.swell : 1);
      if (id === null || id === furnishing.id) continue;
      furnishing.id = id;
      mesh.geometry.dispose();
      mesh.geometry = createFurnishingGeometry(id);
    }
  }

  /** Shows who sleeps where, `seconds` after the last time. */
  update(seconds: number, sleepers: readonly Sleeper[]): void {
    this.#nets.forEach((each, index) => {
      const taken = sleepers.some(({ seat }) => hasBed(seat) === (index === 0));
      each.drop = MathUtils.clamp(each.drop + (taken ? seconds : -seconds) / NET_TIME, 0, 1);
      each.net.visible = each.drop > 0;
      each.net.scale.y = Math.max(MathUtils.smoothstep(each.drop, 0, 1), 0.02);
    });
    this.#mat.visible = (this.#nets[1]?.drop ?? 0) > 0;
    this.#hats.forEach((hat, seat) => {
      const sleeper = sleepers.find((each) => each.seat === seat);
      putDown(hat, sleeper?.outfit ?? null);
    });
    this.#sandals.forEach((pair, seat) => {
      // Whoever has thrown one away has no pair to put there.
      const sleeper = sleepers.find((each) => each.seat === seat && each.sandals === 2);
      putDown(pair, sleeper?.outfit ?? null);
    });
  }

  dispose(): void {
    this.#tones.dispose();
  }
}

/** Shows a belonging in the colours of an outfit; not at all if nobody has put it there. */
function putDown(belonging: Belonging, outfit: OutfitId | null): void {
  const { mesh, make } = belonging;
  mesh.visible = outfit !== null;
  if (outfit === null || outfit === belonging.outfit) return;
  belonging.outfit = outfit;
  mesh.geometry.dispose();
  mesh.geometry = make(outfit);
}
