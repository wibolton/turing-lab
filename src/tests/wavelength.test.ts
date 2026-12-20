import { describe, expect, it } from 'vitest';
import { DEFAULT_SETUP } from '../app/setup';
import { analyse, fastestContinuousMode } from '../simulation/dispersion';
import { dominantWavelength } from '../simulation/measure';
import { outcome, type Outcome } from '../simulation/paramMap';
import { SchnakenbergSolver } from '../simulation/solver';

const cosine = (N: number, m: number, n: number) =>
  Float64Array.from({ length: N * N }, (_, k) => 1 + 0.3 * Math.cos((Math.PI * m * ((k % N) + 0.5)) / N) * Math.cos((Math.PI * n * (Math.floor(k / N) + 0.5)) / N));

describe('dominantWavelength', () => {
  it('reads a single cosine mode exactly', () => {
    expect(dominantWavelength(cosine(64, 4, 3), 64)).toBeCloseTo(0.4, 10);
    expect(dominantWavelength(cosine(64, 8, 0), 64)).toBeCloseTo(0.25, 10);
  });
  it('gives nothing for a flat field', () => {
    expect(dominantWavelength(new Float64Array(64 * 64).fill(1), 64)).toBeNull();
  });
});

describe('outcome map', () => {
  it('agrees with the full stability analysis', () => {
    const expected: Record<string, Outcome> = { turing: 'pattern', 'continuum-only': 'nofit', stable: 'even', 'homogeneous-unstable': 'unsteady' };
    const seen = new Set<Outcome>();
    for (const gamma of [20, 500]) {
      for (let a = 0.02; a < 1; a += 0.07) {
        for (let b = 0.03; b < 1.5; b += 0.07) {
          const p = { a, b, d: 20, gamma };
          expect(outcome(p)).toBe(expected[analyse(p, 32).regime]);
          seen.add(outcome(p));
        }
      }
    }
    expect(seen.size).toBe(4);
  });
});

describe('prediction against simulation', () => {
  it('measures a spacing near the fastest-growing one once spots have formed', () => {
    const config = DEFAULT_SETUP.config;
    const sim = new SchnakenbergSolver(config.params, { N: 64, seed: config.seed, amplitude: config.amplitude });
    sim.step(Math.round(40 / (sim.timeStep.dt * config.params.gamma)));
    expect(sim.status).toBe('ok');
    const predicted = (2 * Math.PI) / Math.sqrt(fastestContinuousMode(config.params)!.q);
    const measured = dominantWavelength(sim.u, 64)!;
    expect(Math.abs(measured - predicted) / predicted).toBeLessThan(0.3);
  });
});
