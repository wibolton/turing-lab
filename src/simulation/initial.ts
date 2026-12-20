import { gridEigenvalue } from './dispersion';
import { equilibrium, type Params } from './schnakenberg';
import { growthRate, modeMatrix } from './stability';

export interface Wave {
  m: number;
  n: number;
}

/** Small seeded PRNG (mulberry32), returning values in [0, 1). */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Highest number of cosine modes per direction in the random perturbation. */
export const NOISE_MODES = 24;

/**
 * A smooth random field with zero mean and unit RMS, built from Neumann cosine
 * modes. It is a function of position, so one seed gives the same initial
 * condition on every grid, which makes resolution comparisons meaningful.
 */
export function randomField(N: number, random: () => number): Float64Array {
  const M = Math.min(NOISE_MODES, N);
  const coeff = new Float64Array(M * M);
  let power = 0;
  for (let n = 0; n < NOISE_MODES; n++) {
    for (let m = 0; m < NOISE_MODES; m++) {
      // Always draw every coefficient so the sequence does not depend on N.
      const c = 2 * random() - 1;
      if ((m === 0 && n === 0) || m >= M || n >= M) continue;
      coeff[n * M + m] = c;
      power += c * c * (m === 0 ? 1 : 0.5) * (n === 0 ? 1 : 0.5);
    }
  }
  const cos = new Float64Array(M * N);
  for (let m = 0; m < M; m++) {
    for (let i = 0; i < N; i++) cos[m * N + i] = Math.cos((Math.PI * m * (i + 0.5)) / N);
  }
  const out = new Float64Array(N * N);
  const partial = new Float64Array(M);
  const norm = 1 / Math.sqrt(power);
  for (let j = 0; j < N; j++) {
    partial.fill(0);
    for (let n = 0; n < M; n++) {
      for (let m = 0; m < M; m++) partial[m] += coeff[n * M + m] * cos[n * N + j];
    }
    for (let i = 0; i < N; i++) {
      let sum = 0;
      for (let m = 0; m < M; m++) sum += partial[m] * cos[m * N + i];
      out[j * N + i] = sum * norm;
    }
  }
  return out;
}

/** Equilibrium plus a relative perturbation of RMS size `amplitude`. */
export function initialState(
  p: Params,
  N: number,
  seed: number,
  amplitude: number,
  wave?: Wave,
): { u: Float64Array; v: Float64Array } {
  const eq = equilibrium(p);
  const u = new Float64Array(N * N).fill(eq.u);
  const v = new Float64Array(N * N).fill(eq.v);
  if (wave) {
    // Perturb u and v in the proportion this wave naturally grows or decays in,
    // so it follows e^(λt) from the first step.
    const q = gridEigenvalue(wave.m, wave.n, N);
    const M = modeMatrix(p, q);
    const ratio = (growthRate(p, q) - M[0][0]) / M[0][1];
    for (let k = 0; k < N * N; k++) {
      const x = ((k % N) + 0.5) / N;
      const y = (Math.floor(k / N) + 0.5) / N;
      const bump = eq.u * amplitude * Math.cos(Math.PI * wave.m * x) * Math.cos(Math.PI * wave.n * y);
      u[k] += bump;
      v[k] += ratio * bump;
    }
  } else if (amplitude !== 0) {
    const random = seededRandom(seed);
    const du = randomField(N, random);
    const dv = randomField(N, random);
    for (let k = 0; k < N * N; k++) {
      u[k] += eq.u * amplitude * du[k];
      v[k] += eq.v * amplitude * dv[k];
    }
  }
  return { u, v };
}
