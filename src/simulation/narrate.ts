/**
 * Turns measured quantities and linear predictions into a plain-language account
 * of what the run is doing. Pure, so the stage logic can be tested on real runs.
 */
import type { Analysis } from './dispersion';
import type { MeasuredMode } from './measure';
import { gridEigenvalue } from './dispersion';
import { equilibrium, type Params } from './schnakenberg';
import { eigenvalues, growthRate, modeMatrix } from './stability';

export interface Sample {
  tau: number;
  std: number;
}

export type Stage =
  | 'ready'
  | 'uniform'
  | 'sorting'
  | 'growing'
  | 'saturating'
  | 'settled'
  | 'fading'
  | 'flat'
  | 'oscillating'
  | 'blown-up';

export interface Commentary {
  stage: Stage;
  title: string;
  /** Everyday language, no symbols needed. */
  text: string;
  /** The same moment for a reader who knows undergraduate maths. */
  maths: string;
}

export interface NarrationInput {
  params: Params;
  analysis: Analysis;
  history: Sample[];
  mode: MeasuredMode | null;
  N: number;
  amplitude: number;
  blownUp: boolean;
}

/** Spatial variation, relative to u₀, at which the nonlinear term can no longer be ignored. */
const NONLINEAR = 0.15;

const n = (x: number) => String(Number(x.toPrecision(2)));

/** Exponential rate of change of the spatial variation per unit t, over recent samples. */
export function measuredRate(history: Sample[], gamma: number, window = 3): number | null {
  const last = history[history.length - 1];
  if (!last) return null;
  const from = [...history].reverse().find((s) => last.tau - s.tau >= window);
  if (!from || !(from.std > 0) || !(last.std > 0)) return null;
  return (Math.log(last.std / from.std) * gamma) / (last.tau - from.tau);
}

/** What to say while the dish holds one wave. `factor` is its height relative to the start. */
export function narrateWave(params: Params, N: number, wave: { m: number; n: number }, tau: number, factor: number, amplitude: number, uneven = 0) {
  const q = gridEigenvalue(wave.m, wave.n, N);
  const rate = growthRate(params, q);
  const rocks = eigenvalues(modeMatrix(params, q))[0].im !== 0;
  const size = Math.abs(factor);
  const predicted = Math.exp((rate * tau) / params.gamma);
  const text =
    tau === 0
      ? `The square holds one wave and nothing else. The theory says it will ${rate > 0 ? 'grow' : 'fade'}.`
      : size * amplitude > NONLINEAR
        ? `The wave is now ${n(size)} times its starting height, so big that it is running short of v and changing shape.`
        : rate < 0 && predicted < 0.02 && size < 0.05 && uneven > 0.02
          ? 'A new pattern is appearing, although your wave has gone. The even dish is unstable to other waves, so even the computer\u2019s tiny rounding errors have grown. Real dishes are never perfectly even either.'
          : size < 0.02
            ? 'The wave has gone, just as the theory said. The square pauses here. Press Resume to see something surprising.'
          : `The wave is now ${n(size)} times its starting height, so it is ${size > 1 ? 'growing' : 'fading'}.${factor < 0 ? ' Its crests and troughs have swapped places.' : ''}`;
  const theory = rocks
    ? `λ is complex here: the height rocks back and forth inside an envelope e^(${n(rate)}t).`
    : `Theory: e^(λt) with λ = ${n(rate)} gives ×${n(predicted)} by now.`;
  return { text, maths: `${theory} Measured: ×${n(factor)}.`, rate, predicted };
}

export function narrate(input: NarrationInput): Commentary {
  const { params, analysis, history, mode, N, amplitude, blownUp } = input;
  const u0 = equilibrium(params).u;
  const say = (stage: Stage, title: string, text: string, maths: string): Commentary => ({ stage, title, text, maths });
  const { fastest, band, regime } = analysis;
  const last = history[history.length - 1];

  if (blownUp) {
    return say('blown-up', 'The computer got it wrong',
      'The computer took steps through time that were too big, and its errors snowballed. This is a fault in the calculation, not something the chemicals would do.',
      'Explicit Euler is unstable once Δt > h²/(4·max(1, d)); the fastest grid mode flips sign and grows every step.');
  }
  if (amplitude === 0 && (!last || last.std < 1e-9)) {
    return say('uniform', 'Perfectly even',
      'Every part of the dish is exactly the same, so no place has a head start. Nothing can begin.',
      `u = u₀ = ${n(u0)} in every cell, so ∇²u = 0 and f = g = 0. An instability amplifies a disturbance; it cannot create one.`);
  }
  if (!last || last.tau === 0) {
    const [plain, detail] =
      regime === 'turing' && fastest
        ? ['The maths says spots should grow.', `λ(q) > 0 for ${n(band!.qMin)} < q < ${n(band!.qMax)}, largest near q = ${n(fastest.q)}.`]
        : regime === 'homogeneous-unstable'
          ? ['The maths says the mixture will not hold still, even if you stir it.', 'tr J > 0: the uniform state is itself unstable.']
          : ['The maths says the speckle should fade away.', 'λ(q) < 0 for every wave this square can hold.'];
    return say('ready', 'Ready to start',
      `The dish is almost even, with a light random speckle. ${plain} Press Start.`,
      `Start: u₀ = ${n(u0)} plus noise, a sum of many cosine modes. ${detail}`);
  }

  const relative = last.std / u0;
  const start = history[0].std || last.std;
  const percent = `${n(100 * relative)}%`;

  if (regime === 'homogeneous-unstable') {
    return say('oscillating', 'The mixture keeps swinging',
      'The chemicals overshoot and swing back and forth, even without any spreading. This is a different effect from Turing’s spots.',
      `tr J > 0, so the uniform mode itself grows. Spatial variation: ${percent} of u₀.`);
  }
  if (regime !== 'turing') {
    // Look back over a whole swing: ripples can rock back and forth as they die.
    if (history.every((s) => s.tau < last.tau - 8 || s.std / u0 < 1e-3)) {
      return say('flat', 'Smooth again',
        'The speckle has gone. The dish is the same everywhere and will stay that way.',
        `Every mode had λ < 0 and has decayed like e^(λt). Variation is now ${percent} of u₀.`);
    }
    return say('fading', 'The speckle is fading',
      'Spreading is winning: bumps are being smoothed out faster than the chemistry can build them.',
      `No mode this square holds has λ > 0. Some rock back and forth as they shrink. Variation: ${percent} of u₀.`);
  }

  if (relative >= NONLINEAR) {
    const earlier = [...history].reverse().find((s) => last.tau - s.tau >= 4);
    if (earlier && Math.abs(last.std - earlier.std) < 0.01 * last.std) {
      return say('settled', 'The pattern has settled',
        'The pattern has all but stopped changing. Chemicals are still being made, used and moved, but everything now balances.',
        `Steady state: ∇²u + γf = 0 and d∇²v + γg = 0. Variation: ${percent} of u₀. Linear theory cannot predict this final shape.`);
    }
    return say('saturating', 'The spots run short of food',
      'The spots are now strong, and have eaten much of the v around them. With less to feed on, they stop growing so fast.',
      `Variation is ${percent} of u₀, no longer small, so the u²v term cannot be linearised. Depletion of v saturates the growth.`);
  }

  if (last.std < start) {
    return say('sorting', 'Smoothing before patterning',
      'At first the dish looks calmer. Tiny speckles are spread flat very quickly, while the wider bumps that will become spots are only just starting.',
      `Modes with q > ${n(band!.qMax)} have λ < 0 and hold most of the initial noise. Modes inside the band are still small.`);
  }
  const rate = measuredRate(history, params.gamma);
  const leading = mode ? ` Strongest mode (${mode.m}, ${mode.n}), predicted λ = ${n(growthRate(params, gridEigenvalue(mode.m, mode.n, N)))}.` : '';
  const measured = rate === null ? '' : ` Measured λ ≈ ${n(rate)}; theoretical maximum ${n(fastest!.growth)}.`;
  return say('growing', 'Bumps are snowballing',
    'Bumps of the right width now feed themselves: the bigger they get, the faster they grow.',
    `Still small (${percent} of u₀), so each mode grows like e^(λt) and the fastest pull ahead.${measured}${leading}`);
}
