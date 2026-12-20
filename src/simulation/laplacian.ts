/**
 * Five-point Laplacian on an N×N cell-centred grid (cell centres at (i+½)h) with
 * zero-flux boundaries. The boundary faces lie half a cell outside the edge
 * centres, so the ghost value equals the edge value and the flux through the
 * face is exactly zero. Corners are treated by applying this in both directions.
 */
export function laplacian(field: Float64Array, out: Float64Array, N: number, h: number): void {
  const k = 1 / (h * h);
  for (let j = 0; j < N; j++) {
    const row = j * N;
    const up = j === 0 ? row : row - N;
    const down = j === N - 1 ? row : row + N;
    for (let i = 0; i < N; i++) {
      const c = field[row + i];
      const left = i === 0 ? c : field[row + i - 1];
      const right = i === N - 1 ? c : field[row + i + 1];
      out[row + i] = (left + right + field[up + i] + field[down + i] - 4 * c) * k;
    }
  }
}
