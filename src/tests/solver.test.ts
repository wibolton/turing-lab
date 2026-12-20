import { describe, expect, it } from 'vitest';
import { gridEigenvalue } from '../simulation/dispersion';
import { laplacian } from '../simulation/laplacian';
import { dominantMode, fieldStats } from '../simulation/measure';
import { initialState } from '../simulation/initial';
import { PRESETS } from '../simulation/presets';
import { equilibrium } from '../simulation/schnakenberg';
import { SchnakenbergSolver } from '../simulation/solver';
import { eigenvalues, modeMatrix } from '../simulation/stability';
import { chooseTimeStep, diffusionLimit } from '../simulation/timestep';

const preset = (id: string) => PRESETS.find((p) => p.id === id)!.params;
const cosineMode = (N: number, m: number, n: number) =>
  Float64Array.from({ length: N * N }, (_, k) => {
    const x = ((k % N) + 0.5) / N;
    const y = (Math.floor(k / N) + 0.5) / N;
    return Math.cos(Math.PI * m * x) * Math.cos(Math.PI * n * y);
  });
const lap = (field: Float64Array, N: number) => {
  const out = new Float64Array(N * N);
  laplacian(field, out, N, 1 / N);
  return out;
};
const runTo = (solver: SchnakenbergSolver, tau: number) =>
  solver.step(Math.round(tau / (solver.timeStep.dt * solver.params.gamma)));

describe('Neumann Laplacian', () => {
  const N = 16;

  it('is zero on a constant field, including edges and corners', () => {
    expect(Math.max(...lap(new Float64Array(N * N).fill(3.7), N).map(Math.abs))).toBe(0);
  });

  it('has the discrete cosine modes as exact eigenvectors at every cell', () => {
    for (const [m, n] of [[1, 0], [0, 3], [2, 5], [15, 15]]) {
      const field = cosineMode(N, m, n);
      const q = gridEigenvalue(m, n, N);
      lap(field, N).forEach((value, k) => expect(value).toBeCloseTo(-q * field[k], 8));
    }
  });

  it('applies zero flux at the four edges and corners', () => {
    // A spike in a corner only exchanges with its two interior neighbours.
    for (const corner of [0, N - 1, N * (N - 1), N * N - 1]) {
      const field = new Float64Array(N * N);
      field[corner] = 1;
      expect(lap(field, N)[corner]).toBe(-2 * N * N);
    }
    const edge = new Float64Array(N * N);
    edge[5] = 1;
    expect(lap(edge, N)[5]).toBe(-3 * N * N);
  });

  it('conserves mass: nothing leaves through the boundary', () => {
    const { u } = initialState(preset('turing'), N, 5, 0.5);
    expect(lap(u, N).reduce((s, x) => s + x, 0)).toBeCloseTo(0, 6);
  });

  it('converges at second order for a smooth zero-flux function', () => {
    const error = (n: number) => {
      const field = cosineMode(n, 2, 3);
      return Math.max(...lap(field, n).map((x, k) => Math.abs(x + 13 * Math.PI ** 2 * field[k])));
    };
    expect(error(32) / error(64)).toBeCloseTo(4, 0);
  });

  it('is what the solver step uses', () => {
    const p = preset('turing');
    const solver = new SchnakenbergSolver(p, { N, seed: 3, amplitude: 0.1 });
    const u = solver.u.slice();
    const v = solver.v.slice();
    const lapU = lap(u, N);
    solver.step();
    const dt = solver.timeStep.dt;
    solver.u.forEach((x, k) =>
      expect(x).toBeCloseTo(u[k] + dt * (lapU[k] + p.gamma * (p.a - u[k] + u[k] ** 2 * v[k])), 12),
    );
  });
});

describe('time step', () => {
  it('uses h²/(4 max(1,d)) with a safety factor and flags larger requests', () => {
    expect(diffusionLimit(0.1, 0.5)).toBeCloseTo(0.0025);
    expect(diffusionLimit(0.1, 25)).toBeCloseTo(0.0001);
    const p = preset('turing');
    expect(chooseTimeStep(p, 1 / 64, 0.8).outsideRecommended).toBe(false);
    expect(chooseTimeStep(p, 1 / 64, 1.1).outsideRecommended).toBe(true);
  });
});

describe('initial condition', () => {
  const p = preset('turing');

  it('is reproducible from the seed and changes with it', () => {
    expect(initialState(p, 32, 7, 0.01).u).toEqual(initialState(p, 32, 7, 0.01).u);
    expect(initialState(p, 32, 7, 0.01).u).not.toEqual(initialState(p, 32, 8, 0.01).u);
  });

  it('is a small perturbation of the equilibrium with the requested RMS', () => {
    const stats = fieldStats(initialState(p, 64, 7, 0.01).u);
    expect(stats.mean).toBeCloseTo(equilibrium(p).u, 10);
    expect(stats.std).toBeCloseTo(0.01 * equilibrium(p).u, 8);
  });

  it('samples the same function on every grid', () => {
    // Cell (i,j) of the coarse grid and cell (3i+1,3j+1) of the fine grid coincide.
    const coarse = initialState(p, 32, 7, 0.01).u;
    const fine = initialState(p, 96, 7, 0.01).u;
    for (let j = 0; j < 32; j++) {
      for (let i = 0; i < 32; i++) expect(fine[(3 * j + 1) * 96 + 3 * i + 1]).toBeCloseTo(coarse[j * 32 + i], 10);
    }
  });
});

describe('solver behaviour', () => {
  it('returns a uniform disturbance to the equilibrium for a stable set', () => {
    const p = preset('turing'); // stable without diffusion
    const solver = new SchnakenbergSolver(p, { N: 8, amplitude: 0 });
    solver.u.fill(1.3);
    solver.v.fill(0.7);
    runTo(solver, 250); // slow decay: the trace is only -0.2 per unit of γt
    const eq = equilibrium(p);
    expect(solver.u[0]).toBeCloseTo(eq.u, 6);
    expect(solver.v[0]).toBeCloseTo(eq.v, 6);
    expect(fieldStats(solver.u).std).toBeLessThan(1e-12);
  });

  it('creates no pattern from a perfectly uniform state, even when unstable', () => {
    const solver = new SchnakenbergSolver(preset('turing'), { N: 32, amplitude: 0 });
    runTo(solver, 30);
    expect(fieldStats(solver.u).std).toBeLessThan(1e-12);
  });

  it.each(['equal', 'stable', 'too-small'])('preset "%s": a perturbation dies away', (id) => {
    const solver = new SchnakenbergSolver(preset(id), { N: 32, seed: 2 });
    const start = fieldStats(solver.u).std;
    runTo(solver, 30);
    expect(solver.status).toBe('ok');
    expect(fieldStats(solver.u).std).toBeLessThan(0.05 * start);
  });

  it('preset "turing": a perturbation grows into a pattern', () => {
    const solver = new SchnakenbergSolver(preset('turing'), { N: 32, seed: 2 });
    const start = fieldStats(solver.u).std;
    runTo(solver, 30);
    expect(solver.status).toBe('ok');
    expect(solver.wentNegative).toBe(false);
    expect(fieldStats(solver.u).std).toBeGreaterThan(10 * start);
  });

  it('grows a single mode at the rate predicted by the grid eigenvalue', () => {
    const p = preset('turing');
    const N = 32;
    const [m, n] = [3, 2];
    const q = gridEigenvalue(m, n, N);
    const M = modeMatrix(p, q);
    const rate = eigenvalues(M)[0].re;
    expect(rate).toBeGreaterThan(0);
    // Seed the eigenvector (M12, λ - M11) so only the growing branch is present.
    const solver = new SchnakenbergSolver(p, { N, amplitude: 0, dtFraction: 0.1 });
    const shape = cosineMode(N, m, n);
    shape.forEach((c, k) => {
      solver.u[k] += 1e-7 * M[0][1] / p.gamma * c;
      solver.v[k] += (1e-7 * (rate - M[0][0]) / p.gamma) * c;
    });
    const start = fieldStats(solver.u).std;
    solver.step(Math.round(3 / rate / solver.timeStep.dt));
    const measured = Math.log(fieldStats(solver.u).std / start) / solver.time;
    expect(Math.abs(measured / rate - 1)).toBeLessThan(0.01);
    expect(dominantMode(solver.u, N)).toMatchObject({ m: 2, n: 3 });
  });

  const difference = (x: ArrayLike<number>, y: ArrayLike<number>) => {
    let sq = 0;
    for (let k = 0; k < x.length; k++) sq += (x[k] - y[k]) ** 2;
    return Math.sqrt(sq / x.length) / fieldStats(y).std;
  };

  it('gives consistent results when the time step is quartered', () => {
    const run = (dtFraction: number) => {
      const solver = new SchnakenbergSolver(preset('turing'), { N: 32, seed: 4, dtFraction });
      const steps = Math.round(0.04 / (diffusionLimit(1 / 32, 20) * 0.2));
      solver.step(Math.round((steps * 0.2) / dtFraction));
      return solver;
    };
    const coarse = run(0.8);
    const fine = run(0.2);
    expect(coarse.time).toBeCloseTo(fine.time, 4);
    expect(difference(coarse.u, fine.u)).toBeLessThan(0.02);
  });

  it('keeps a representative pattern under grid refinement', () => {
    const run = (N: number) => {
      const solver = new SchnakenbergSolver(preset('turing'), { N, seed: 4 });
      runTo(solver, 30);
      return solver.u;
    };
    const coarse = run(32);
    const fine = run(64);
    const averaged = Float64Array.from(coarse, (_, k) => {
      const i = 2 * (k % 32);
      const j = 2 * Math.floor(k / 32);
      return (fine[j * 64 + i] + fine[j * 64 + i + 1] + fine[(j + 1) * 64 + i] + fine[(j + 1) * 64 + i + 1]) / 4;
    });
    expect(dominantMode(coarse, 32)).toMatchObject({ m: dominantMode(fine, 64)!.m, n: dominantMode(fine, 64)!.n });
    expect(difference(coarse, averaged)).toBeLessThan(0.25);
  });

  it('matches side L = 2 with γ against the unit square with 4γ', () => {
    const p = preset('turing');
    const a = new SchnakenbergSolver({ ...p, gamma: p.gamma / 4 }, { N: 16, L: 2, seed: 1 });
    const b = new SchnakenbergSolver(p, { N: 16, L: 1, seed: 1 });
    a.step(500);
    b.step(500);
    expect(a.time).toBeCloseTo(4 * b.time, 10);
    a.u.forEach((x, k) => expect(x).toBeCloseTo(b.u[k], 9));
  });

  it('detects blow-up when the step is far over the diffusion limit, and stops', () => {
    const solver = new SchnakenbergSolver(preset('turing'), { N: 32, dtFraction: 1.5 });
    solver.step(100000);
    expect(solver.status).toBe('blown-up');
    const at = solver.iterations;
    solver.step(10);
    expect(solver.iterations).toBe(at);
  });

  it('rejects invalid parameters', () => {
    expect(() => new SchnakenbergSolver({ a: 0.1, b: 0.9, d: NaN, gamma: 1 }, { N: 16 })).toThrow(RangeError);
    expect(() => new SchnakenbergSolver({ a: -1, b: 0.9, d: 2, gamma: 1 }, { N: 16 })).toThrow(RangeError);
  });
});
