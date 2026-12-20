import type { Params } from './schnakenberg';
import { growthRate, homogeneousStability, turingBand, type UnstableBand } from './stability';

export interface DispersionPoint {
  q: number;
  growth: number;
}

export function sampleDispersion(p: Params, qMax: number, count = 400): DispersionPoint[] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const q = (qMax * i) / count;
    return { q, growth: growthRate(p, q) };
  });
}

/** Fastest-growing continuous mode inside the Turing band (golden-section search), if any. */
export function fastestContinuousMode(p: Params): DispersionPoint | null {
  const band = turingBand(p);
  if (!band) return null;
  const ratio = (Math.sqrt(5) - 1) / 2;
  let lo = band.qMin;
  let hi = band.qMax;
  for (let i = 0; i < 100; i++) {
    const x1 = hi - ratio * (hi - lo);
    const x2 = lo + ratio * (hi - lo);
    if (growthRate(p, x1) < growthRate(p, x2)) lo = x1;
    else hi = x2;
  }
  const q = (lo + hi) / 2;
  return { q, growth: growthRate(p, q) };
}

export interface SpatialMode {
  /** Half-wave counts with m ≤ n. The pair (n, m) has the same q. */
  m: number;
  n: number;
  q: number;
  growth: number;
  /** 1 if m = n, otherwise 2. */
  multiplicity: number;
}

/** Ideal continuum Neumann eigenvalue on a square of side L: π²(m² + n²)/L². */
export function neumannEigenvalue(m: number, n: number, L = 1): number {
  return (Math.PI ** 2 * (m * m + n * n)) / (L * L);
}

/** Eigenvalue of the five-point Neumann Laplacian on an N×N cell-centred grid. */
export function gridEigenvalue(m: number, n: number, N: number, L = 1): number {
  const h = L / N;
  const s = (k: number) => Math.sin((Math.PI * k) / (2 * N)) ** 2;
  return (4 / (h * h)) * (s(m) + s(n));
}

function collectModes(
  p: Params,
  qLimit: number,
  maxIndex: number,
  eigenvalue: (m: number, n: number) => number,
): SpatialMode[] {
  const modes: SpatialMode[] = [];
  for (let m = 0; m <= maxIndex; m++) {
    for (let n = m; n <= maxIndex; n++) {
      const q = eigenvalue(m, n);
      if (q > qLimit) break;
      modes.push({ m, n, q, growth: growthRate(p, q), multiplicity: m === n ? 1 : 2 });
    }
  }
  return modes.sort((x, y) => x.q - y.q || x.m - y.m);
}

/** Continuum Neumann modes of the finite domain with q ≤ qLimit. */
export function domainModes(p: Params, qLimit: number, L = 1): SpatialMode[] {
  const maxIndex = Math.ceil((L * Math.sqrt(qLimit)) / Math.PI) + 1;
  return collectModes(p, qLimit, maxIndex, (m, n) => neumannEigenvalue(m, n, L));
}

/** Modes that exist on the numerical grid with q ≤ qLimit. */
export function gridModes(p: Params, qLimit: number, N: number, L = 1): SpatialMode[] {
  return collectModes(p, qLimit, N - 1, (m, n) => gridEigenvalue(m, n, N, L));
}

export type Regime =
  /** Unstable even without diffusion, so the Turing criterion does not apply. */
  | 'homogeneous-unstable'
  /** No wavenumber grows. */
  | 'stable'
  /** Some continuous q grows, but no mode of this domain lies in the band. */
  | 'continuum-only'
  /** At least one mode admitted by the domain grows. */
  | 'turing';

export interface Analysis {
  regime: Regime;
  band: UnstableBand | null;
  fastest: DispersionPoint | null;
  /** Upper end of the q range shown in the plot and mode lists. */
  qLimit: number;
  modes: SpatialMode[];
  unstableModes: SpatialMode[];
  /** Growing modes of the N×N grid (only meaningful when the regime is Turing-like). */
  unstableGridModes: SpatialMode[];
  /** Grid cells per wavelength of the fastest continuous mode. */
  cellsPerWavelength: number | null;
}

export function analyse(p: Params, N: number, L = 1): Analysis {
  const stable = homogeneousStability(p).stable;
  const band = turingBand(p);
  const fastest = fastestContinuousMode(p);
  const qLimit = band
    ? Math.max(band.qMax * 1.35, neumannEigenvalue(1, 1, L) * 1.5)
    : Math.max(p.gamma, neumannEigenvalue(2, 2, L));
  const modes = domainModes(p, qLimit, L);
  const growing = (mode: SpatialMode) => mode.q > 0 && mode.growth > 0;
  const unstableModes = stable ? modes.filter(growing) : [];
  const unstableGridModes = stable && band ? gridModes(p, band.qMax, N, L).filter(growing) : [];

  let regime: Regime;
  if (!stable) regime = 'homogeneous-unstable';
  else if (!band) regime = 'stable';
  else if (unstableModes.length === 0) regime = 'continuum-only';
  else regime = 'turing';

  const cellsPerWavelength = fastest ? (2 * Math.PI) / Math.sqrt(fastest.q) / (L / N) : null;
  return { regime, band, fastest, qLimit, modes, unstableModes, unstableGridModes, cellsPerWavelength };
}
