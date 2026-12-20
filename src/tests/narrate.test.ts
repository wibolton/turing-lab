import { describe, expect, it } from 'vitest';
import { analyse } from '../simulation/dispersion';
import { dominantMode, fieldStats, waveHeight } from '../simulation/measure';
import { measuredRate, narrate, narrateWave, type Sample, type Stage } from '../simulation/narrate';
import { PRESETS } from '../simulation/presets';
import { SchnakenbergSolver } from '../simulation/solver';

function stagesOf(id: string, until: number, amplitude = 0.01) {
  const params = PRESETS.find((p) => p.id === id)!.params;
  const N = 32;
  const solver = new SchnakenbergSolver(params, { N, seed: 2, amplitude });
  const analysis = analyse(params, N);
  const history: Sample[] = [];
  const stages: Stage[] = [];
  const perHalfUnit = Math.round(0.5 / (solver.timeStep.dt * params.gamma));
  for (let tau = 0; tau <= until; tau += 0.5) {
    history.push({ tau, std: fieldStats(solver.u).std });
    const { stage, text, maths } = narrate({ params, analysis, history, mode: dominantMode(solver.u, N), N, amplitude, blownUp: false });
    expect(`${text} ${maths}`).not.toMatch(/NaN|undefined|Infinity/);
    // The plain sentence must not lean on symbols.
    expect(text).not.toMatch(/[λ∇₀]|\bq\b/);
    if (stages[stages.length - 1] !== stage) stages.push(stage);
    solver.step(perHalfUnit);
  }
  return { stages, history, analysis, params };
}

describe('commentary', () => {
  it('moves through the stages of a forming pattern in order', () => {
    expect(stagesOf('turing', 60).stages).toEqual(['ready', 'sorting', 'growing', 'saturating', 'settled']);
  });

  it('describes decay for a stable set, and nothing happening without noise', () => {
    expect(stagesOf('equal', 30).stages).toEqual(['ready', 'fading', 'flat']);
    expect(stagesOf('turing', 5, 0).stages).toEqual(['uniform']);
  });

  it('measures a growth rate no faster than linear theory allows while small', () => {
    const { history, analysis, params } = stagesOf('turing', 14);
    const rate = measuredRate(history, params.gamma)!;
    expect(rate).toBeGreaterThan(0.6 * analysis.fastest!.growth);
    expect(rate).toBeLessThan(1.05 * analysis.fastest!.growth);
  });
});

describe('single-wave start', () => {
  const params = PRESETS[0].params;
  const run = (m: number, n: number, tau: number) => {
    const solver = new SchnakenbergSolver(params, { N: 48, amplitude: 0.01, wave: { m, n } });
    const start = waveHeight(solver.u, 48, m, n);
    solver.step(Math.round(tau / (solver.timeStep.dt * params.gamma)));
    const factor = waveHeight(solver.u, 48, m, n) / start;
    return { factor, told: narrateWave(params, 48, { m, n }, solver.time * params.gamma, factor, 0.01) };
  };

  it('grows as predicted while small', () => {
    const { factor, told } = run(2, 2, 8);
    expect(factor).toBeGreaterThan(4);
    expect(factor / told.predicted).toBeGreaterThan(0.95);
    expect(factor / told.predicted).toBeLessThan(1.05);
  });

  it('fades when the theory says so, broad or fine', () => {
    expect(Math.abs(run(6, 6, 10).factor)).toBeLessThan(0.02);
    expect(Math.abs(run(1, 0, 20).factor)).toBeLessThan(0.02);
  });
});

describe('after a fading wave', () => {
  it('announces it has gone, then explains a pattern grown from rounding errors', () => {
    const say = (uneven: number) => narrateWave(PRESETS[0].params, 96, { m: 6, n: 6 }, 100, 1e-6, 0.01, uneven).text;
    expect(say(1e-9)).toContain('gone');
    expect(say(0.5)).toContain('rounding errors');
  });
});
