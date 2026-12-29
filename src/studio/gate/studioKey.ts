import type { StudioKey } from './gate';

/** Written by `npm run studio:password`. The password itself is kept by whoever was told it. */
export const STUDIO_KEY: StudioKey = {
  name: 'chocho',
  salt: '7QoxwzGN2whfN86+2Uih4A==',
  rounds: 600_000,
  digest: 'gfK9ktAcak9IO0m4LMWkMNrUECCWqyswyTZ6KyKxXpY=',
};
