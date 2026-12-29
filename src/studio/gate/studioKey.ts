import type { StudioKey } from './gate';

/** Written by `npm run studio:password`. The password itself is kept by whoever was told it. */
export const STUDIO_KEY: StudioKey = {
  name: 'chocho',
  salt: 'GnxRCfc8D6wXyCQ2Wjhfyg==',
  rounds: 600_000,
  digest: 'I8dagdnTUf7w+5+snOpSNsVDHfaBi8rYn6kOcQ+8YTk=',
};
