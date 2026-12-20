/**
 * Dimensionless Schnakenberg kinetics.
 *
 *   u_t = ∇²u + γ f(u,v),   f = a - u + u²v
 *   v_t = d∇²v + γ g(u,v),  g = b - u²v
 */
export interface Params {
  /** Source term for u (> 0). */
  a: number;
  /** Source term for v (> 0). */
  b: number;
  /** Diffusion coefficient of v divided by that of u (> 0). */
  d: number;
  /** Reaction strength relative to diffusion (> 0). Proportional to (domain length)². */
  gamma: number;
}

/** Row-major 2x2 matrix [[m11, m12], [m21, m22]]. */
export type Matrix2 = [[number, number], [number, number]];

export function assertValidParams(p: Params): void {
  for (const key of ['a', 'b', 'd', 'gamma'] as const) {
    if (!Number.isFinite(p[key]) || p[key] <= 0) {
      throw new RangeError(`Parameter ${key} must be a positive finite number, got ${p[key]}`);
    }
  }
}

export const reactionF = (p: Params, u: number, v: number): number => p.a - u + u * u * v;
export const reactionG = (p: Params, u: number, v: number): number => p.b - u * u * v;

/** Homogeneous equilibrium: u0 = a + b, v0 = b / (a + b)². */
export function equilibrium(p: Params): { u: number; v: number } {
  const u = p.a + p.b;
  return { u, v: p.b / (u * u) };
}

/**
 * Reaction Jacobian at the equilibrium, *without* the factor γ:
 * [[f_u, f_v], [g_u, g_v]] = [[-1 + 2uv, u²], [-2uv, -u²]].
 */
export function reactionJacobian(p: Params): Matrix2 {
  const { u, v } = equilibrium(p);
  return [
    [-1 + 2 * u * v, u * u],
    [-2 * u * v, -u * u],
  ];
}

/** J = γ × reaction Jacobian, as used in M(q) = J - q diag(1, d). */
export function jacobian(p: Params): Matrix2 {
  const [[fu, fv], [gu, gv]] = reactionJacobian(p);
  const k = p.gamma;
  return [
    [k * fu, k * fv],
    [k * gu, k * gv],
  ];
}
