import type { PadKey, PadProperties } from './model';
import { PadKeys } from './model';

export const padProperties: Record<PadKey, PadProperties> = {
  [PadKeys.BambuLabA1]: {
    key: PadKeys.BambuLabA1,
    name: 'Bambu Lab A1 Nozzle Wiper',
    width: 37000,
    height: 8000,
    refPointOffset: {
      /** Reference point offset from right edge of pad */
      x: -1675,
      /** Reference point offset from top edge of pad */
      y: -1675,
    },
  },
  [PadKeys.PrusaCoreOne]: {
    key: PadKeys.PrusaCoreOne,
    name: 'Prusa Core One Silicon Wiper (14x3 bristle)',
    width: 37500,
    height: 7700,
    refPointOffset: {
      /** Reference point offset from right edge of pad (center of top-right bristle, col 14 center = 35.45mm from left = 2.05mm from right) */
      x: -2050,
      /** Reference point offset from top edge of pad (center of row 1 = 0.35 + 1.0 = 1.35mm from top) */
      y: -1350,
    },
  },
};
