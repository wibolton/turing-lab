import { initialState, type Wave } from './initial';
import { assertValidParams, type Params } from './schnakenberg';
import { chooseTimeStep, type TimeStep } from './timestep';

export interface SolverOptions {
  N: number;
  /** Side length of the computational square. The app always uses 1. */
  L?: number;
  seed?: number;
  /** Relative RMS size of the initial perturbation. */
  amplitude?: number;
  /** Start from this single wave instead of random speckle. */
  wave?: Wave;
  /** Time step as a multiple of the diffusion stability limit. */
  dtFraction?: number;
}

export type SolverStatus = 'ok' | 'blown-up';

/** Concentrations beyond this are treated as numerical blow-up. */
export const BLOW_UP_LIMIT = 1e6;

/** Forward Euler in time, five-point Neumann Laplacian in space. */
export class SchnakenbergSolver {
  readonly N: number;
  readonly L: number;
  readonly h: number;
  readonly dtFraction: number;
  params: Params;
  timeStep: TimeStep;
  u: Float64Array;
  v: Float64Array;
  time = 0;
  iterations = 0;
  status: SolverStatus = 'ok';
  /** Set once any concentration drops below zero, which the exact solution never does. */
  wentNegative = false;
  private nextU: Float64Array;
  private nextV: Float64Array;

  constructor(params: Params, options: SolverOptions) {
    assertValidParams(params);
    const { N, L = 1, seed = 1, amplitude = 0.01, dtFraction = 0.8, wave } = options;
    if (!Number.isInteger(N) || N < 4) throw new RangeError('Grid size N must be an integer ≥ 4');
    this.N = N;
    this.L = L;
    this.h = L / N;
    this.dtFraction = dtFraction;
    this.params = params;
    this.timeStep = chooseTimeStep(params, this.h, dtFraction);
    const state = initialState(params, N, seed, amplitude, wave);
    this.u = state.u;
    this.v = state.v;
    this.nextU = new Float64Array(N * N);
    this.nextV = new Float64Array(N * N);
  }

  /** Change parameters while keeping the current fields. */
  setParams(params: Params): void {
    assertValidParams(params);
    this.params = params;
    this.timeStep = chooseTimeStep(params, this.h, this.dtFraction);
  }

  /** Advance up to `count` steps; stops early on blow-up. */
  /** Add half as much u again in a small disc, like a drop on the dish. */
  poke(x: number, y: number, radius = 0.04): void {
    const { N } = this;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        if (Math.hypot((i + 0.5) / N - x, (j + 0.5) / N - y) <= radius) this.u[j * N + i] *= 1.5;
      }
    }
  }

  step(count = 1): void {
    for (let s = 0; s < count && this.status === 'ok'; s++) this.singleStep();
  }

  private singleStep(): void {
    const { N, u, v, nextU, nextV } = this;
    const { a, b, d, gamma } = this.params;
    const dt = this.timeStep.dt;
    const k = 1 / (this.h * this.h);
    let bad = false;
    let negative = false;

    for (let j = 0; j < N; j++) {
      const row = j * N;
      const up = j === 0 ? 0 : -N;
      const down = j === N - 1 ? 0 : N;
      for (let i = 0; i < N; i++) {
        const c = row + i;
        const left = i === 0 ? c : c - 1;
        const right = i === N - 1 ? c : c + 1;
        const uc = u[c];
        const vc = v[c];
        const uuv = uc * uc * vc;
        const lapU = (u[left] + u[right] + u[c + up] + u[c + down] - 4 * uc) * k;
        const lapV = (v[left] + v[right] + v[c + up] + v[c + down] - 4 * vc) * k;
        const nu = uc + dt * (lapU + gamma * (a - uc + uuv));
        const nv = vc + dt * (d * lapV + gamma * (b - uuv));
        nextU[c] = nu;
        nextV[c] = nv;
        // NaN fails both comparisons, so this also catches non-finite values.
        if (!(Math.abs(nu) < BLOW_UP_LIMIT && Math.abs(nv) < BLOW_UP_LIMIT)) bad = true;
        if (nu < 0 || nv < 0) negative = true;
      }
    }

    this.u = nextU;
    this.v = nextV;
    this.nextU = u;
    this.nextV = v;
    this.time += dt;
    this.iterations += 1;
    if (bad) this.status = 'blown-up';
    if (negative) this.wentNegative = true;
  }
}
