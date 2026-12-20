import type { Params } from './schnakenberg';
import type { Regime } from './dispersion';

export interface Preset {
  id: string;
  name: string;
  params: Params;
  /** Verified by the automated tests against the stability code. */
  expectedRegime: Regime;
  note: string;
}

export const PRESETS: Preset[] = [
  {
    id: 'turing',
    name: 'Turing-unstable example',
    params: { a: 0.1, b: 0.9, d: 20, gamma: 500 },
    expectedRegime: 'turing',
    note: 'Stable without diffusion, yet several modes of the domain grow once v diffuses faster than u.',
  },
  {
    id: 'equal',
    name: 'No diffusion contrast (d = 1)',
    params: { a: 0.1, b: 0.9, d: 1, gamma: 500 },
    expectedRegime: 'stable',
    note: 'With equal diffusion, diffusion only subtracts q from both eigenvalues, so a stable equilibrium stays stable.',
  },
  {
    id: 'stable',
    name: 'Stable homogeneous state',
    params: { a: 0.1, b: 0.9, d: 5, gamma: 500 },
    expectedRegime: 'stable',
    note: 'v diffuses faster than u, but not fast enough: no wavenumber grows.',
  },
  {
    id: 'fine',
    name: 'Fine-scale patterns',
    params: { a: 0.1, b: 0.9, d: 20, gamma: 1500 },
    expectedRegime: 'turing',
    note: 'A larger γ moves the growing band to higher q, so shorter wavelengths grow fastest.',
  },
  {
    id: 'too-small',
    name: 'Domain too small',
    params: { a: 0.1, b: 0.9, d: 10, gamma: 15 },
    expectedRegime: 'continuum-only',
    note: 'The continuum theory predicts instability, but no mode that fits this domain lies in the growing band.',
  },
];
