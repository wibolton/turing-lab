import { reactionJacobian, type Params } from './schnakenberg';

/** Explicit Euler limit for the diffusion part alone: h² / (4 max(1, d)). */
export function diffusionLimit(h: number, d: number): number {
  return (h * h) / (4 * Math.max(1, d));
}

/**
 * Heuristic cap from the kinetics, based on the Jacobian at the equilibrium.
 * It is not a guarantee: far from equilibrium u²v can be much stiffer.
 */
export function reactionGuideline(p: Params): number {
  const [[fu, fv]] = reactionJacobian(p);
  return 0.2 / (p.gamma * Math.max(1, Math.abs(fu), fv));
}

export interface TimeStep {
  dt: number;
  diffusionLimit: number;
  /** True when the requested step is above the recommended numerical range. */
  outsideRecommended: boolean;
  /** True when the kinetics, not diffusion, set the step. */
  reactionLimited: boolean;
}

/** `fraction` is the requested step as a multiple of the diffusion limit. */
export function chooseTimeStep(p: Params, h: number, fraction: number): TimeStep {
  const limit = diffusionLimit(h, p.d);
  const reaction = reactionGuideline(p);
  const requested = fraction * limit;
  const outsideRecommended = fraction > 1;
  // A deliberate over-the-limit request is honoured so the failure can be seen.
  const dt = outsideRecommended ? requested : Math.min(requested, reaction);
  return { dt, diffusionLimit: limit, outsideRecommended, reactionLimited: dt < requested };
}
