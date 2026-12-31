import { WASHING } from '../Figure/pigPoses';
import { CAUGHT, LIFTED } from '../Figure/stockPoses';
import type { Tool } from '../Player/HandTools';
import type { StockActing } from '../Player/StockGestures';

/** Which of the things of a yard somebody has in their hands at this moment of a deed. */
export function toolOfDeed({ deed, at, carries }: StockActing): Tool | null {
  if (deed === null) return carries;
  const lifted = at > LIFTED[0] && at < LIFTED[1];
  switch (deed) {
    case 'strew':
      return lifted ? 'rice-basket' : null;
    case 'gather':
      return lifted ? 'egg-basket' : null;
    case 'ladle':
      return lifted ? 'scoop' : null;
    case 'pour':
      return carries === 'bucket' ? carries : 'empty-bucket';
    case 'wash':
      if (at < WASHING.dips * 0.8) return null;
      if (at < WASHING.scrubs - 0.02) return 'dipper';
      return at < WASHING.shakes ? 'loofah' : null;
    case 'tie':
      return 'rope';
    case 'cage':
      return at < CAUGHT.shut ? 'bait' : null;
    case 'uncage':
    case 'brood':
    case 'scratch':
    case 'lunge':
    case 'hold':
    case 'sprawl':
    case 'push':
      return null;
  }
}
