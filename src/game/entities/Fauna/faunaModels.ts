import type { AnimalKind } from '../../../data/animals';
import type { AnimalPart } from './animalShapes';
import { buffalo } from './buffaloModel';
import { cats } from './catModel';
import { cow } from './cowModel';
import { egret } from './egretModel';
import { chicken, duck } from './poultryModels';

/** The parts of every kind of animal, at scale 1. */
export const ANIMAL_PARTS: Readonly<Record<AnimalKind, () => readonly AnimalPart[]>> = {
  buffalo,
  chicken,
  duck,
  egret,
  cow,
  cat: cats,
};

/** Tints of the coats, by number; the last one of the hens is the rooster's. */
export const COATS: Readonly<Record<AnimalKind, readonly string[]>> = {
  buffalo: ['#FFFFFF', '#E9E2DC', '#F6F2EE'],
  chicken: ['#F4E3C8', '#C98A54', '#8D6248', '#E6B877', '#C2582E'],
  duck: ['#FFFFFF', '#FFFFFF', '#F3E9D2', '#FFFFFF', '#E9DCC0'],
  egret: ['#FFFFFF'],
  cow: ['#FFFFFF', '#E9D3BC', '#F7E9D6'],
  // Painted on: see `catModel.ts`.
  cat: ['#FFFFFF'],
};
