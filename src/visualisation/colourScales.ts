export interface ColourScale {
  /** CSS gradient matching the lookup table. */
  gradient: string;
  /** 256 RGB triples. */
  table: Uint8ClampedArray;
}

function makeScale(stops: string[]): ColourScale {
  const rgb = stops.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  const table = new Uint8ClampedArray(256 * 3);
  for (let k = 0; k < 256; k++) {
    const x = (k / 255) * (rgb.length - 1);
    const i = Math.min(rgb.length - 2, Math.floor(x));
    for (let c = 0; c < 3; c++) table[3 * k + c] = rgb[i][c] + (x - i) * (rgb[i + 1][c] - rgb[i][c]);
  }
  return { gradient: `linear-gradient(to right, ${stops.join(', ')})`, table };
}

/** Anchor colours of the perceptually ordered viridis and magma maps. */
export const COLOUR_SCALES = {
  u: makeScale(['#440154', '#46327e', '#365c8d', '#277f8e', '#1fa187', '#4ac16d', '#a0da39', '#fde725']),
  v: makeScale(['#000004', '#221150', '#5f187f', '#982d80', '#d3436e', '#f8765c', '#febb81', '#fcfdbf']),
};

/**
 * Widen a narrow data range to `minSpan`. Without this, automatic scaling would
 * stretch round-off or decaying noise into what looks like a strong pattern.
 */
export function colourRange(min: number, max: number, minSpan: number): [number, number] {
  if (max - min >= minSpan) return [min, max];
  const mid = (min + max) / 2;
  return [mid - minSpan / 2, mid + minSpan / 2];
}
