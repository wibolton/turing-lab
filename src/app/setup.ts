import { PRESETS } from '../simulation/presets';
import type { SimConfig } from '../simulation/protocol';

/** Everything that defines a run, plus a counter that forces a restart. */
export interface Setup {
  config: SimConfig;
  presetId: string;
  resetCount: number;
}

export const DEFAULT_SETUP: Setup = {
  config: { params: PRESETS[0].params, N: 96, seed: 1, amplitude: 0.01, dtFraction: 0.8 },
  presetId: PRESETS[0].id,
  resetCount: 0,
};
