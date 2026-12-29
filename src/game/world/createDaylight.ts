import { Color, DirectionalLight, Group, HemisphereLight, MathUtils, Vector3 } from 'three';
import { QUALITY_PRESETS } from '../../data/settings';
import { GAME_CONFIG } from '../GameConfig';
import type { Bounds } from '../physics/CollisionWorld';
import { SHADOW_LAYER } from '../rendering/shadowLayer';
import { colorAt, daytimeColors, valueAt } from './daytime';
import { FAIR, overcast, STORM_COLORS, type Weather } from './weather/weather';

/** The part of the world that receives shadows: a stretch of ground and how tall things on it are. */
export interface LitVolume extends Bounds {
  readonly height: number;
}

/** From the ground towards the sun: late morning, in the south-east. */
const TOWARDS_SUN = new Vector3(12, 20, 12).normalize();
const UP = new Vector3(0, 1, 0);
/** Room between the shadow camera and the nearest thing it has to see. */
const NEAR = 1;

/** The light of an area, and how finely its shadows are drawn. */
export interface Daylight {
  readonly object: Group;
  /** Sets the side of the sun's shadow map, in texels. 0 draws no shadows at all. */
  setShadowMapSize(size: number): void;
  /**
   * Turns the light from late morning, 0, to evening, 1, and night, 2. The sun stays where it is,
   * and at night the moon stands there.
   */
  setDusk(dusk: number): void;
  /** Clouds take the sun away, and lightning gives everything a moment of its own light. */
  setWeather(weather: Weather): void;
}

/** What light there is late in the morning, and in the evening: a golden sun and a violet sky. */
const MORNING = {
  sky: '#D6EAF8',
  bounce: '#C9B68C',
  fill: 2.7,
  sun: '#FFE3B3',
  glow: 2.6,
} as const;
const EVENING_LIGHT = {
  sky: '#D3BFDD',
  bounce: '#C79A72',
  fill: 2.25,
  sun: '#FF9E54',
  glow: 2.9,
} as const;
/** Moonlight: blue, and only as dark as lets everybody see where they walk. */
const MOONLIGHT = {
  sky: '#7F97DC',
  bounce: '#3C4A68',
  fill: 1.35,
  sun: '#B4C8FF',
  glow: 0.95,
} as const;
/** Under a thunderhead hardly anything has a shadow; and so much brighter lightning makes it. */
const STORM = {
  sky: new Color(STORM_COLORS.light),
  bounce: new Color(STORM_COLORS.bounce),
  flash: new Color(STORM_COLORS.flash),
  fill: 1.8,
  glow: 0.1,
  strikes: { fill: 2.6, glow: 2.1 },
} as const;
const TINTS = {
  sky: daytimeColors(MORNING.sky, EVENING_LIGHT.sky, MOONLIGHT.sky),
  bounce: daytimeColors(MORNING.bounce, EVENING_LIGHT.bounce, MOONLIGHT.bounce),
  sun: daytimeColors(MORNING.sun, EVENING_LIGHT.sun, MOONLIGHT.sun),
} as const;

/**
 * Late-morning daylight: a sky-and-bounce fill and one sun. The sun's shadow map is fitted around
 * `lit`, so nothing of it is spent on ground that is never looked at.
 */
export function createDaylight(lit: LitVolume): Daylight {
  const { object, sun, setDusk, setWeather } = createSunlight(lit);
  return {
    object,
    setDusk,
    setWeather,
    setShadowMapSize(size) {
      resizeShadow(sun, size);
    },
  };
}

/** A sun whose shadow map has the given size; none at all for 0. */
function resizeShadow(sun: DirectionalLight, size: number): void {
  sun.castShadow = size > 0;
  if (size <= 0 || sun.shadow.mapSize.x === size) return;
  sun.shadow.mapSize.setScalar(size);
  // The renderer makes a new map of the new size when it finds none.
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
}

function createSunlight(lit: LitVolume): {
  object: Group;
  sun: DirectionalLight;
  setDusk: Daylight['setDusk'];
  setWeather: Daylight['setWeather'];
} {
  const fill = new HemisphereLight(MORNING.sky, MORNING.bounce, MORNING.fill);

  const sun = new DirectionalLight(MORNING.sun, MORNING.glow);
  sun.castShadow = true;
  // As fine as the best quality draws them, until somebody asks for less.
  sun.shadow.mapSize.setScalar(QUALITY_PRESETS.high.shadowMapSize);
  sun.shadow.normalBias = 0.03;
  sun.shadow.camera.layers.enable(SHADOW_LAYER);
  sun.shadow.radius = GAME_CONFIG.rendering.shadowSoftness;
  fitShadow(sun, lit);

  const daylight = new Group();
  daylight.name = 'daylight';
  daylight.add(fill, sun, sun.target);
  let [time, weather] = [0, FAIR];
  const relight = (): void => {
    const [storm, { flash }] = [overcast(weather.gloom, time), weather];
    colorAt(fill.color, TINTS.sky, time).lerp(STORM.sky, storm).lerp(STORM.flash, flash);
    colorAt(fill.groundColor, TINTS.bounce, time).lerp(STORM.bounce, storm);
    const sky = valueAt(MORNING.fill, EVENING_LIGHT.fill, MOONLIGHT.fill, time);
    fill.intensity = MathUtils.lerp(sky, STORM.fill, storm) + flash * STORM.strikes.fill;
    colorAt(sun.color, TINTS.sun, time).lerp(STORM.flash, Math.min(flash * 1.5, 1));
    const glow = valueAt(MORNING.glow, EVENING_LIGHT.glow, MOONLIGHT.glow, time);
    sun.intensity = MathUtils.lerp(glow, STORM.glow, storm) + flash * STORM.strikes.glow;
  };
  const setDusk = (dusk: number): void => {
    time = dusk;
    relight();
  };
  const setWeather = (now: Weather): void => {
    weather = now;
    relight();
  };
  return { object: daylight, sun, setDusk, setWeather };
}

/** Aims the sun at the middle of `lit` and makes its shadow camera just enclose the volume. */
function fitShadow(sun: DirectionalLight, { minX, maxX, minZ, maxZ, height }: LitVolume): void {
  const centre = new Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  // The axes of the shadow camera, which looks from the sun at the centre.
  const right = new Vector3().crossVectors(UP, TOWARDS_SUN).normalize();
  const up = new Vector3().crossVectors(TOWARDS_SUN, right);

  const corner = new Vector3();
  const { camera } = sun.shadow;
  camera.left = camera.bottom = Infinity;
  camera.right = camera.top = -Infinity;
  let nearest = Infinity;
  let farthest = -Infinity;
  for (const x of [minX, maxX]) {
    for (const z of [minZ, maxZ]) {
      for (const y of [0, height]) {
        corner.set(x, y, z).sub(centre);
        camera.left = Math.min(camera.left, corner.dot(right));
        camera.right = Math.max(camera.right, corner.dot(right));
        camera.bottom = Math.min(camera.bottom, corner.dot(up));
        camera.top = Math.max(camera.top, corner.dot(up));
        // How far towards the sun the corner lies.
        nearest = Math.min(nearest, -corner.dot(TOWARDS_SUN));
        farthest = Math.max(farthest, -corner.dot(TOWARDS_SUN));
      }
    }
  }
  const distance = NEAR - nearest;
  sun.position.copy(centre).addScaledVector(TOWARDS_SUN, distance);
  sun.target.position.copy(centre);
  camera.near = NEAR;
  camera.far = distance + farthest;
}

/** How far around a moving focus shadows are cast, and how tall the things that cast them are. */
export interface LitReach {
  readonly radius: number;
  readonly height: number;
}

/** Daylight whose shadows go where the player goes. */
export interface FollowingDaylight extends Daylight {
  /** Moves the shadows to around a spot on the ground. Call once per frame. */
  follow(x: number, z: number): void;
}

/**
 * The same daylight for a world too large for one shadow map: the sun's shadow camera covers a
 * square of ground around a focus and moves with it. It moves in whole texels of the shadow map,
 * so that the edges of shadows do not crawl while it does.
 */
export function createFollowingDaylight({ radius, height }: LitReach): FollowingDaylight {
  const { object, sun, setDusk, setWeather } = createSunlight({
    minX: -radius,
    maxX: radius,
    minZ: -radius,
    maxZ: radius,
    height,
  });
  // Where the sun stands relative to what it looks at; that stays as it is.
  const offset = sun.position.clone().sub(sun.target.position);
  const right = new Vector3().crossVectors(UP, TOWARDS_SUN).normalize();
  const up = new Vector3().crossVectors(TOWARDS_SUN, right);
  const { camera, mapSize } = sun.shadow;
  const focus = new Vector3();
  return {
    object,
    setDusk,
    setWeather,
    setShadowMapSize(size) {
      resizeShadow(sun, size);
    },
    follow(x, z) {
      // The grid is that of the map as it is now: its size can be changed while playing.
      const texelX = (camera.right - camera.left) / mapSize.x;
      const texelY = (camera.top - camera.bottom) / mapSize.y;
      focus.set(x, 0, z);
      // Snap to the grid of the shadow map, along the camera's own axes.
      const alongRight = focus.dot(right);
      const alongUp = focus.dot(up);
      focus
        .addScaledVector(right, Math.round(alongRight / texelX) * texelX - alongRight)
        .addScaledVector(up, Math.round(alongUp / texelY) * texelY - alongUp);
      sun.target.position.copy(focus);
      sun.position.copy(focus).add(offset);
    },
  };
}
