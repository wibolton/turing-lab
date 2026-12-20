import { jacobian, reactionJacobian, type Matrix2, type Params } from './schnakenberg';

export interface Complex {
  re: number;
  im: number;
}

export const trace = (m: Matrix2): number => m[0][0] + m[1][1];
export const determinant = (m: Matrix2): number => m[0][0] * m[1][1] - m[0][1] * m[1][0];

/** Both eigenvalues of a real 2x2 matrix; the one with the larger real part first. */
export function eigenvalues(m: Matrix2): [Complex, Complex] {
  const tr = trace(m);
  const det = determinant(m);
  // (m11 - m22)² + 4 m12 m21 equals tr² - 4 det but suffers less cancellation.
  const disc = (m[0][0] - m[1][1]) ** 2 + 4 * m[0][1] * m[1][0];
  if (disc < 0) {
    const im = Math.sqrt(-disc) / 2;
    return [
      { re: tr / 2, im },
      { re: tr / 2, im: -im },
    ];
  }
  const big = (tr + (tr >= 0 ? 1 : -1) * Math.sqrt(disc)) / 2;
  const small = big === 0 ? 0 : det / big;
  return [
    { re: Math.max(big, small), im: 0 },
    { re: Math.min(big, small), im: 0 },
  ];
}

/** M(q) = J - q diag(1, d), for a Laplacian eigenmode with -∇²φ = qφ. */
export function modeMatrix(p: Params, q: number): Matrix2 {
  const J = jacobian(p);
  return [
    [J[0][0] - q, J[0][1]],
    [J[1][0], J[1][1] - q * p.d],
  ];
}

/** Largest real part of the eigenvalues of M(q). */
export function growthRate(p: Params, q: number): number {
  return eigenvalues(modeMatrix(p, q))[0].re;
}

export interface HomogeneousStability {
  J: Matrix2;
  trace: number;
  determinant: number;
  stable: boolean;
  oscillatory: boolean;
}

/** Linear stability of the equilibrium without diffusion: tr J < 0 and det J > 0. */
export function homogeneousStability(p: Params): HomogeneousStability {
  const J = jacobian(p);
  const tr = trace(J);
  const det = determinant(J);
  return {
    J,
    trace: tr,
    determinant: det,
    stable: tr < 0 && det > 0,
    oscillatory: eigenvalues(J)[0].im !== 0,
  };
}

export interface UnstableBand {
  /** det M(q) < 0 exactly for qMin < q < qMax. */
  qMin: number;
  qMax: number;
}

/**
 * The range of q in which det M(q) < 0.
 *
 * det M(q) = d q² - γ (d f_u + g_v) q + γ² det(J/γ).
 * It is negative for some q > 0 iff  d f_u + g_v > 0  and
 * (d f_u + g_v)² > 4 d det(J/γ).
 *
 * When the equilibrium is stable without diffusion, tr M(q) < 0 for all q ≥ 0,
 * so this is exactly the set of growing wavenumbers (the Turing band).
 */
export function negativeDeterminantBand(p: Params): UnstableBand | null {
  const J0 = reactionJacobian(p);
  const h = p.d * J0[0][0] + J0[1][1];
  const det0 = determinant(J0);
  const disc = h * h - 4 * p.d * det0;
  if (!(h > 0 && disc > 0)) return null;
  const root = Math.sqrt(disc);
  return {
    // Written as a quotient to avoid subtracting two close numbers.
    qMin: (p.gamma * 2 * det0) / (h + root),
    qMax: (p.gamma * (h + root)) / (2 * p.d),
  };
}

/** Diffusion-driven (Turing) instability in the continuum: stable at q = 0, growing for some q > 0. */
export function turingBand(p: Params): UnstableBand | null {
  return homogeneousStability(p).stable ? negativeDeterminantBand(p) : null;
}
