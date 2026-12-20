import { describe, expect, it } from 'vitest';
import { analyse } from '../simulation/dispersion';
import { A_RANGE, B_RANGE } from '../simulation/paramMap';
import { GALLERY } from '../simulation/gallery';
import { fieldStats } from '../simulation/measure';
import { SchnakenbergSolver } from '../simulation/solver';

describe('pattern gallery', () => {
  it.each(GALLERY)('$name is a Turing case that reaches a bounded pattern', ({ params }) => {
    expect(analyse(params, 96).regime).toBe('turing');
    const sim = new SchnakenbergSolver(params, { N: 48, seed: 3 });
    sim.step(Math.round(60 / (sim.timeStep.dt * params.gamma)));
    expect(sim.status).toBe('ok');
    expect(sim.wentNegative).toBe(false);
    expect(fieldStats(sim.u).std).toBeGreaterThan(0.2);
  });

  it('grows a pattern from a single drop on an otherwise even dish', () => {
    const sim = new SchnakenbergSolver(GALLERY[0].params, { N: 48, amplitude: 0 });
    sim.poke(0.5, 0.5);
    expect(fieldStats(sim.u).std).toBeGreaterThan(0);
    sim.step(Math.round(40 / (sim.timeStep.dt * GALLERY[0].params.gamma)));
    expect(fieldStats(sim.u).std).toBeGreaterThan(0.2);
  });
});

describe('parameter map range', () => {
  it('contains every ready-made pattern', () => {
    for (const { params } of GALLERY) {
      expect(params.a).toBeGreaterThanOrEqual(A_RANGE.min);
      expect(params.a).toBeLessThanOrEqual(A_RANGE.max);
      expect(params.b).toBeGreaterThanOrEqual(B_RANGE.min);
      expect(params.b).toBeLessThanOrEqual(B_RANGE.max);
    }
  });
});
