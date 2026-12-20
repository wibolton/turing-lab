/** Quantities measured from the numerical solution, as opposed to linear predictions. */

export interface FieldStats {
  min: number;
  max: number;
  mean: number;
  /** Spatial standard deviation: zero for a uniform field. */
  std: number;
}

export function fieldStats(field: ArrayLike<number>): FieldStats {
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (let k = 0; k < field.length; k++) {
    const x = field[k];
    if (x < min) min = x;
    if (x > max) max = x;
    sum += x;
  }
  const mean = sum / field.length;
  let sq = 0;
  for (let k = 0; k < field.length; k++) sq += (field[k] - mean) ** 2;
  return { min, max, mean, std: Math.sqrt(sq / field.length) };
}

export interface MeasuredMode {
  m: number;
  n: number;
  /** Share of the spatial variance carried by (m,n) and (n,m) together. */
  share: number;
}

/** Cosine (DCT) mode with the most spatial variance, reported with m ≤ n. */
export function dominantMode(field: ArrayLike<number>, N: number): MeasuredMode | null {
  return rankModes(field, N)[0] ?? null;
}

/** Signed coefficient of cos(mπx)cos(nπy) in the field (its crest height). */
export function waveHeight(field: ArrayLike<number>, N: number, m: number, n: number): number {
  let top = 0;
  let norm = 0;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const phi = Math.cos((Math.PI * m * (i + 0.5)) / N) * Math.cos((Math.PI * n * (j + 0.5)) / N);
      top += field[j * N + i] * phi;
      norm += phi * phi;
    }
  }
  return top / norm;
}

/** Cosine modes carrying the most spatial variance, largest first. */
export function rankModes(field: ArrayLike<number>, N: number, count = 6): MeasuredMode[] {
  const stats = fieldStats(field);
  // Below this the variation is round-off and has no meaningful mode.
  if (!(stats.std > 1e-9 * Math.max(1, Math.abs(stats.mean)))) return [];

  const cos = new Float64Array(N * N);
  for (let m = 0; m < N; m++) {
    const scale = m === 0 ? Math.sqrt(1 / N) : Math.sqrt(2 / N);
    for (let i = 0; i < N; i++) cos[m * N + i] = scale * Math.cos((Math.PI * m * (i + 0.5)) / N);
  }
  const rows = new Float64Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let m = 0; m < N; m++) {
      let s = 0;
      for (let i = 0; i < N; i++) s += cos[m * N + i] * (field[j * N + i] - stats.mean);
      rows[j * N + m] = s;
    }
  }
  const power = new Float64Array(N * N);
  let total = 0;
  for (let n = 0; n < N; n++) {
    for (let m = 0; m < N; m++) {
      let s = 0;
      for (let j = 0; j < N; j++) s += cos[n * N + j] * rows[j * N + m];
      power[n * N + m] = s * s;
      total += s * s;
    }
  }
  const found: MeasuredMode[] = [];
  for (let m = 0; m < N; m++) {
    for (let n = m; n < N; n++) {
      const p = power[n * N + m] + (m === n ? 0 : power[m * N + n]);
      if (p > 0) found.push({ m, n, share: p / total });
    }
  }
  return found.sort((a, b) => b.share - a.share).slice(0, count);
}
