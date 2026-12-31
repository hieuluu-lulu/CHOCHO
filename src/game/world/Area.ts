import type { Camera, Object3D } from 'three';
import type { AnimalPlacement } from '../../data/animals';
import type { FishWater } from '../../data/fish';
import type { FolkGroup } from '../../data/folk';
import type { QualityPreset } from '../../data/settings';
import type { TitleShot } from '../camera/TitleCamera';
import type { DoorShapes } from '../entities/Doors/DoorsView';
import type { BicyclePlacement } from '../entities/Bicycle/Bicycle';
import type { BicycleStand } from '../entities/Bicycle/BicycleStand';
import type { Ditches } from '../ditch/Ditches';
import type { DogPlacement } from '../entities/Dog/Dog';
import type { LeafGround } from '../entities/Leaves/LeafFall';
import type { SpawnPoint } from '../entities/Player/PlayerController';
import type { HomeRoads } from '../navigation/HomeRoads';
import type { Shelters } from '../navigation/Shelters';
import type { Bounds, CollisionWorld, Point3 } from '../physics/CollisionWorld';
import type { RiverBerth } from '../pastimes/BoatLift';
import type { RiverPlacement } from '../river/RiverTraffic';
import type { Surface } from './createGround';
import type { FleetShapes } from './kit/riverFleet';
import type { Weather } from './weather/weather';
import type { LightSpot } from './WorldBuilder';
import type { Solid } from '../physics/Solid';
import type { EncounterRules } from '../systems/EncounterSystem';
import type { AreaFinds } from '../systems/ExplorationSystem';
import type { AreaNotice } from '../systems/InteractionSystem';
import type { NavigationSystem } from '../systems/NavigationSystem';
import type { SecretPlaces } from '../systems/SecretSystem';
import type { AreaStory } from '../systems/StorySystem';
import type { FerryPlacement } from '../pastimes/Ferry';
import type { FishingSpot } from '../pastimes/Fishing';
import type { FeastSpot } from '../pastimes/Feast';
import type { GiftPlaces } from '../pastimes/GiftGiving';
import type { RitePlace } from '../pastimes/Worship';
import type { KiteStand } from '../pastimes/KiteFlying';
import type { DrumPlacement } from '../pastimes/SchoolDrum';
import type { FootballPlacement } from '../pastimes/football/Football';
import type { DeliveryPlaces } from '../pastimes/Delivery';
import type { HidePlace } from '../pastimes/hiding/HidePlace';
import type { RaidPlace } from '../pastimes/raid/RaidPlace';
import type { HeistPlace } from '../pastimes/heist/HeistPlace';
import type { StockPlace } from '../pastimes/stock/StockPlace';
import type { RacePlace } from '../pastimes/race/RacePlace';
import type { FairPlace } from '../pastimes/fair/FairPlace';
import type { TugPlace } from '../pastimes/tug/TugPlace';
import type { BikePlace } from '../pastimes/bikes/BikePlace';
import type { PaperLantern } from '../entities/Fair/PaperLanterns';
import type { TetPlaces } from '../pastimes/tet/TetPlaces';
import type { Hanging } from './kit/lanternLine';
import type { SchoolPlan } from '../school/SchoolPlan';
import type { BoardPlace } from '../pastimes/mandarin/boardPlan';
import type { Works } from '../../utils/Works';
import type { AreaLife } from './AreaLife';
import type { Homestead } from './Homestead';
import type { OpenHouse } from './OpenHouse';
import type { PlantingPlaces } from '../pastimes/RicePlanting';
import type { BathingPlaces } from '../pastimes/RingLending';
import type { TeaPlaces } from '../pastimes/TeaPicking';
import type { Spot } from '../navigation/Spot';

/** Something visible and the collision shapes that belong to it. */
export interface BuiltArea {
  readonly object: Object3D;
  readonly solids: readonly Solid[];
}

/** Where a loudspeaker stands, and the way it faces. */
export interface LoudspeakerPlace {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** What there is to do in an area besides teasing dogs, and where. */
export interface AreaPastimes {
  /** The ferry goes back and forth between two landings; `boat` is what it looks like. */
  readonly ferry: FerryPlacement | null;
  readonly boat: Object3D | null;
  readonly fishing: readonly FishingSpot[];
  readonly kites: readonly KiteStand[];
  readonly drum: DrumPlacement | null;
  /** The part of a paddy that the player can plant. */
  readonly planting: PlantingPlaces | null;
  /** The field with its two goals. */
  readonly football: FootballPlacement | null;
  /** The stools that are free at the feast. */
  readonly feast: readonly FeastSpot[];
  /** Where gifts for the feast are to be had, and the altar that they are put on. */
  readonly gifts: GiftPlaces;
  /** The loudspeaker that the music of the feast comes out of; null where there is none. */
  readonly speaker: LoudspeakerPlace | null;
  /** Where incense, bows and offerings have their place at the pagoda. */
  readonly worship: readonly RitePlace[];
  /** Where somebody buys the fish that the player has caught. */
  readonly fishBuyers: readonly Spot[];
  /** And the vegetables that they have grown at home. */
  readonly produceBuyers: readonly Spot[];
  /** Where tea is picked for wages; null where none grows. */
  readonly tea: TeaPlaces | null;
  /** Where parcels are handed out, and who waits for one; null where there are none. */
  readonly delivery: DeliveryPlaces | null;
  /** Where one bathes, and is lent a swim ring for it; null where there is no beach. */
  readonly bathing: BathingPlaces | null;
  /** Where a board for ô ăn quan is drawn on the ground; null where there is none. */
  readonly board: BoardPlace | null;
  /** Where trốn tìm is played, among the people of a market; null where there is none. */
  readonly hiding: HidePlace | null;
  /** The garden for hái trộm rau, and the open ground for kéo co; null where there is none. */
  readonly raid: RaidPlace | null;
  readonly tug: TugPlace | null;
  /** The course for đua ghe, and where one gets into the boats; null where there is none. */
  readonly race: RacePlace | null;
  /** Where đua xe đạp starts and ends; null where there is no race. */
  readonly bikes: BikePlace | null;
  /** Where the fair is held, with bài chòi and lanterns; null where there is none. */
  readonly fair: FairPlace | null;
  /** The yard with the three dogs that have the sandals; null where there is none. */
  readonly heist: HeistPlace | null;
  /** Where young hens, ducks and pigs are sold; null where there are none. */
  readonly livestock: StockPlace | null;
}

export const NO_PASTIMES: AreaPastimes = {
  ferry: null,
  boat: null,
  fishing: [],
  kites: [],
  drum: null,
  planting: null,
  football: null,
  feast: [],
  gifts: { stalls: [], altar: null },
  speaker: null,
  worship: [],
  fishBuyers: [],
  produceBuyers: [],
  tea: null,
  delivery: null,
  bathing: null,
  board: null,
  hiding: null,
  raid: null,
  tug: null,
  race: null,
  bikes: null,
  fair: null,
  heist: null,
  livestock: null,
};

/** What is put up in an area for Tết, and where it is celebrated. */
export interface AreaTet {
  readonly places: TetPlaces;
  /** Builds all of it, for a year that is called this; whoever asks for it sees to the rest. */
  readonly raise: (year: string) => BuiltArea & { readonly lights: readonly LightSpot[] };
}

/** What is put up in an area for a night fair. */
export interface AreaFair {
  /** Builds all of it but the lanterns, which hang where it says; whoever asks sees to the rest. */
  readonly raise: () => BuiltArea & {
    readonly lights: readonly LightSpot[];
    readonly lanterns: readonly PaperLantern[];
    /** Where the air is warm with the light of a lamp. */
    readonly shine: readonly Hanging[];
  };
}

/** A river with boats on it: where they go, what they look like, and where plants drift down it. */
export interface AreaRiver {
  readonly placement: RiverPlacement;
  /** Where the boats put in, and one can get into them. */
  readonly berths: readonly RiverBerth[];
  readonly fleet: FleetShapes;
  readonly drift: Bounds;
}

/** The sea as it is swum in and heard: where its edge is, how high it stands, and its waves. */
export interface Surf {
  shoreAt(z: number): number;
  /** Height of its surface at a spot, with whatever wave is passing there. */
  heightAt(x: number, z: number, time: number): number;
  /** How many waves have broken along the shore by a time. */
  wavesBroken(z: number, time: number): number;
}

/**
 * A place to play in, complete: what is drawn, what is solid, where the player starts and where
 * the dogs live. It owns no characters; a scene puts them into it.
 */
export interface Area {
  /** Sky, light, ground and scenery. */
  readonly object: Object3D;
  /** What of all this can wait until the game has opened; without it nothing does. */
  readonly works?: Works;
  readonly world: CollisionWorld;
  /** Safe spot the player starts at and is brought back to. */
  readonly spawn: SpawnPoint;
  readonly navigation: NavigationSystem;
  readonly dogs: readonly DogPlacement[];
  /** The animals that go about here: buffaloes, hens, ducks and egrets. */
  readonly animals: readonly AnimalPlacement[];
  /** The people who fill fields and streets. */
  readonly folk: readonly FolkGroup[];
  /**
   * How everybody walks home in the evening, the doors they go in by, and where it stays dry when
   * it rains; null if nobody lives here.
   */
  readonly homeward: {
    readonly roads: HomeRoads;
    readonly door: DoorShapes;
    readonly shelters: Shelters;
  } | null;
  /** Water in which fish can be seen. */
  readonly waters: readonly FishWater[];
  readonly pastimes: AreaPastimes;
  /** The river and its boats; null where there is none. */
  readonly river: AreaRiver | null;
  /** Where children learn and play; null where there is no school. */
  readonly school: SchoolPlan | null;
  /** Tết; null where it is not celebrated. */
  readonly tet: AreaTet | null;
  /** The night fair; null where there is none. */
  readonly fair: AreaFair | null;
  /** Whose field is whose, where the player has their own, and where the family eats. */
  readonly life: AreaLife;
  /** Old trees that shed their leaves; null where there are none. */
  readonly leaves: LeafGround | null;
  /** Where the player is safe from a chase, and the routes along which dogs can be followed. */
  readonly encounters: EncounterRules;
  /** What can be read here. */
  readonly notices: readonly AreaNotice[];
  /** Keepsakes that lie around and places to discover. */
  readonly finds: AreaFinds;
  /** Where the bicycle stands that the player can ride; null where there is none. */
  readonly bicycle: BicyclePlacement | null;
  /** The bicycles of the village, which can be borrowed from their owners. */
  readonly stands: readonly BicycleStand[];
  /** Who of the story stands here, and what of it lies about; `NO_STORY` where it does not reach. */
  readonly story: AreaStory;
  /** Where hidden missions are done; those of a place that is not here cannot be. */
  readonly secrets: SecretPlaces;
  /**
   * The houses that players can live in, by their place in a room of friends; whoever plays alone
   * has the first. None where nobody lives, and where the day stands still.
   */
  readonly homesteads: readonly Homestead[];
  /** The other houses that one can go into: those of the people of the story. */
  readonly neighbours: readonly OpenHouse[];
  /** The ground at a spot over which fireflies fly at night; null on water and on what is paved. */
  readonly glowAt: (x: number, z: number) => number | null;
  /** How the area is shown behind the title: where the camera circles, and where a dog strolls. */
  readonly title: TitleShot;
  /** What the ground is made of at a spot, for the sound of a step on it. */
  surfaceAt(x: number, z: number): Surface;
  /** The sea and its waves; null where there is none. */
  readonly surf: Surf | null;
  /** The canals and ditches that one can fall into; null where there are none. */
  readonly ditches: Ditches | null;
  /** Sets how finely everything is drawn, and how far. */
  setQuality(quality: QualityPreset): void;
  /** Turns the light from late morning, 0, to evening, 1. */
  setDusk(dusk: number): void;
  /** Clouds, rain and lightning. */
  setWeather(weather: Weather): void;
  /** The village goes to bed: so many of the lamps behind its windows are out, from 0 to 1. */
  setSlumber(share: number): void;
  /**
   * Poses whatever moves on its own, for a point in simulation time (seconds). `around` is where
   * the player is: the sky goes along, and a large area keeps its shadows there and leaves out what
   * is too far to see.
   */
  pose(time: number, around: Point3): void;
  /** Leaves out what the camera cannot see. Called once a frame, after it has been placed. */
  cull(camera: Camera): void;
}
