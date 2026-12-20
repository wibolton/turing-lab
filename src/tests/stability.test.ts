import { describe, expect, it } from 'vitest';
import { analyse, fastestContinuousMode, gridEigenvalue, neumannEigenvalue } from '../simulation/dispersion';
import { seededRandom } from '../simulation/initial';
import { PRESETS } from '../simulation/presets';
import { equilibrium, jacobian, reactionF, reactionG, type Matrix2, type Params } from '../simulation/schnakenberg';
import {
  determinant,
  eigenvalues,
  growthRate,
  homogeneousStability,
  modeMatrix,
  trace,
  turingBand,
} from '../simulation/stability';

const random = seededRandom(1234);
const between = (lo: number, hi: number) => lo + (hi - lo) * random();
const randomParams = (): Params => ({
  a: between(0.01, 1),
  b: between(0.01, 1.5),
  d: Math.exp(between(0, Math.log(500))),
  gamma: Math.exp(between(Math.log(0.01), Math.log(2000))),
});
const samples = Array.from({ length: 400 }, randomParams);

describe('equilibrium and Jacobian', () => {
  it('has u0 = a + b, v0 = b/(a+b)² and zero reaction there', () => {
    expect(equilibrium({ a: 0.1, b: 0.9, d: 1, gamma: 1 })).toEqual({ u: 1, v: 0.9 });
    for (const p of samples) {
      const { u, v } = equilibrium(p);
      expect(reactionF(p, u, v)).toBeCloseTo(0, 10);
      expect(reactionG(p, u, v)).toBeCloseTo(0, 10);
    }
  });

  it('matches the hand-computed matrix, including signs and orientation', () => {
    const J = jacobian({ a: 0.1, b: 0.9, d: 10, gamma: 2 });
    [1.6, 2, -3.6, -2].forEach((x, i) => expect(J.flat()[i]).toBeCloseTo(x, 12));
  });

  it('matches central finite differences of f and g', () => {
    const e = 1e-6;
    for (const p of samples) {
      const { u, v } = equilibrium(p);
      const numeric = [reactionF, reactionG].flatMap((r) => [
        (p.gamma * (r(p, u + e, v) - r(p, u - e, v))) / (2 * e),
        (p.gamma * (r(p, u, v + e) - r(p, u, v - e))) / (2 * e),
      ]);
      jacobian(p)
        .flat()
        .forEach((x, i) => expect(Math.abs(x - numeric[i])).toBeLessThan(1e-5 * p.gamma * (1 + Math.abs(x / p.gamma))));
    }
  });

  it('has det J = γ²(a+b)², so homogeneous stability is decided by the trace', () => {
    for (const p of samples) {
      const expected = (p.gamma * (p.a + p.b)) ** 2;
      expect(homogeneousStability(p).determinant / expected).toBeCloseTo(1, 8);
    }
  });
});

/** Independent check: the eigenvalues of exp(tM) computed by integrating y' = My. */
function measuredGrowth(M: Matrix2): number {
  const scale = Math.max(...M.flat().map(Math.abs));
  const dt = 0.01 / scale;
  const step = ([x, y]: number[]) => {
    const f = (a: number, b: number) => [M[0][0] * a + M[0][1] * b, M[1][0] * a + M[1][1] * b];
    const k1 = f(x, y);
    const k2 = f(x + (dt / 2) * k1[0], y + (dt / 2) * k1[1]);
    const k3 = f(x + (dt / 2) * k2[0], y + (dt / 2) * k2[1]);
    const k4 = f(x + dt * k3[0], y + dt * k3[1]);
    return [x + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), y + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])];
  };
  let state = [1, 0.3];
  let log = 0;
  const steps = 20000;
  for (let i = 0; i < 2 * steps; i++) {
    state = step(state);
    const norm = Math.hypot(state[0], state[1]);
    state = [state[0] / norm, state[1] / norm];
    if (i >= steps) log += Math.log(norm);
  }
  return log / (steps * dt);
}

describe('eigenvalues', () => {
  it('satisfy the characteristic polynomial (sum = trace, product = determinant)', () => {
    for (const p of samples) {
      const M = modeMatrix(p, between(0, 2 * p.gamma));
      const [x, y] = eigenvalues(M);
      const scale = Math.max(...M.flat().map(Math.abs));
      expect(Math.abs(x.re + y.re - trace(M))).toBeLessThan(1e-9 * scale);
      expect(Math.abs(x.re * y.re - x.im * y.im - determinant(M))).toBeLessThan(1e-9 * scale * scale);
    }
  });

  it('agree with growth measured by integrating the linear ODE', () => {
    for (const q of [0, 100, 165, 400]) {
      const p = { a: 0.1, b: 0.9, d: 20, gamma: 500 };
      const M = modeMatrix(p, q);
      if (eigenvalues(M)[0].im !== 0) continue; // a rotating solution has no steady ratio
      expect(measuredGrowth(M)).toBeCloseTo(growthRate(p, q), 3);
    }
  });
});

describe('Turing band', () => {
  it('closed form agrees with a direct eigenvalue scan for random parameters', () => {
    let found = 0;
    for (const p of samples) {
      if (!homogeneousStability(p).stable) {
        expect(turingBand(p)).toBeNull();
        continue;
      }
      const band = turingBand(p);
      // The critical points of det M lie below q = γ·max(f_u, 1), so this range is ample.
      const scanMax = band ? 1.5 * band.qMax : 3 * p.gamma;
      for (let i = 1; i <= 600; i++) {
        const q = (scanMax * i) / 600;
        const inside = !!band && q > band.qMin && q < band.qMax;
        const margin = band ? Math.min(Math.abs(q - band.qMin), Math.abs(q - band.qMax)) : Infinity;
        if (margin > 1e-6 * scanMax) expect(growthRate(p, q) > 0).toBe(inside);
      }
      if (band) found++;
    }
    expect(found).toBeGreaterThan(20);
  });

  it('never occurs for equal or slower diffusion of v', () => {
    for (const p of samples) {
      expect(turingBand({ ...p, d: 1 })).toBeNull();
      expect(turingBand({ ...p, d: 0.3 })).toBeNull();
    }
  });

  it('locates the fastest mode at least as high as a dense scan', () => {
    for (const p of samples) {
      const fastest = fastestContinuousMode(p);
      const band = turingBand(p);
      if (!fastest || !band) continue;
      for (let i = 0; i <= 1000; i++) {
        const q = band.qMin + ((band.qMax - band.qMin) * i) / 1000;
        expect(fastest.growth).toBeGreaterThanOrEqual(growthRate(p, q) - 1e-9 * p.gamma);
      }
    }
  });
});

describe('finite domain', () => {
  it('uses π²(m²+n²)/L², and the grid eigenvalue converges to it', () => {
    expect(neumannEigenvalue(1, 2, 2)).toBeCloseTo((5 * Math.PI ** 2) / 4, 12);
    expect(gridEigenvalue(1, 2, 1000) / neumannEigenvalue(1, 2)).toBeCloseTo(1, 5);
    expect(gridEigenvalue(20, 0, 32)).toBeLessThan(neumannEigenvalue(20, 0));
  });

  it('γ on side L is equivalent to γL² on the unit square (the L factor applies once)', () => {
    const p = { a: 0.1, b: 0.9, d: 20, gamma: 125 };
    const L = 2;
    const large = analyse(p, 64, L);
    const unit = analyse({ ...p, gamma: p.gamma * L * L }, 64, 1);
    expect(large.unstableModes.map((m) => [m.m, m.n])).toEqual(unit.unstableModes.map((m) => [m.m, m.n]));
    large.unstableModes.forEach((m, i) => expect(m.growth * L * L).toBeCloseTo(unit.unstableModes[i].growth, 6));
  });

  it('distinguishes continuum instability from instability of admissible modes', () => {
    const result = analyse({ a: 0.1, b: 0.9, d: 10, gamma: 15 }, 64);
    expect(result.band!.qMax).toBeLessThan(Math.PI ** 2);
    expect(result.fastest!.growth).toBeGreaterThan(0);
    expect(result.unstableModes).toHaveLength(0);
    expect(result.regime).toBe('continuum-only');
  });

  it('reports homogeneous instability instead of a Turing instability', () => {
    expect(analyse({ a: 0.02, b: 0.5, d: 20, gamma: 500 }, 64).regime).toBe('homogeneous-unstable');
  });
});

describe('presets', () => {
  it.each(PRESETS)('$name is $expectedRegime and resolved by the default grid', (preset) => {
    const result = analyse(preset.params, 64);
    expect(result.regime).toBe(preset.expectedRegime);
    if (result.regime === 'turing') {
      expect(result.unstableModes.length).toBeGreaterThan(0);
      expect(result.unstableGridModes.length).toBeGreaterThan(0);
      expect(result.cellsPerWavelength!).toBeGreaterThan(10);
    } else {
      expect(result.unstableModes).toHaveLength(0);
      expect(result.unstableGridModes).toHaveLength(0);
    }
  });

  it('fine-scale preset has a higher fastest wavenumber than the basic one', () => {
    const q = (id: string) => fastestContinuousMode(PRESETS.find((p) => p.id === id)!.params)!.q;
    expect(q('fine')).toBeGreaterThan(2 * q('turing'));
  });
});

describe('threshold used in the story', () => {
  it('puts the continuum threshold for a = 0.1, b = 0.9 near d = 8.57 for any γ', () => {
    for (const gamma of [1, 500, 2000]) {
      expect(turingBand({ a: 0.1, b: 0.9, d: 8.56, gamma })).toBeNull();
      expect(turingBand({ a: 0.1, b: 0.9, d: 8.58, gamma })).not.toBeNull();
    }
  });
});
