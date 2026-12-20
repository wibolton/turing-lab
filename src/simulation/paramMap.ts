/** What linear theory expects across the (a, b) plane, for fixed d and γ on the unit square. */
import type { Params } from './schnakenberg';
import { homogeneousStability, turingBand } from './stability';

/** The ranges of the map and of the a and b sliders; every ready-made pattern lies inside. */
export const A_RANGE = { min: 0.01, max: 1 };
export const B_RANGE = { min: 0.01, max: 2 };

export type Outcome =
  /** A mode that fits the dish grows: a pattern should form. */
  | 'pattern'
  /** A Turing band exists, but no mode of this dish lies in it. */
  | 'nofit'
  /** Every disturbance dies away. */
  | 'even'
  /** Unstable even without spreading, so this is not a Turing pattern. */
  | 'unsteady';

export function outcome(p: Params): Outcome {
  if (!homogeneousStability(p).stable) return 'unsteady';
  const band = turingBand(p);
  if (!band) return 'even';
  const top = Math.sqrt(band.qMax) / Math.PI;
  for (let m = 0; m <= top; m++) {
    for (let n = m; n <= top; n++) {
      const q = Math.PI ** 2 * (m * m + n * n);
      if (q > band.qMin && q < band.qMax) return 'pattern';
    }
  }
  return 'nofit';
}
