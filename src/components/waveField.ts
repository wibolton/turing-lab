export const WAVE_PIXELS = 48;

/** A picture of the single wave cos(mπx)·cos(nπy). */
export const waveField = (m: number, n: number) =>
  Float64Array.from({ length: WAVE_PIXELS * WAVE_PIXELS }, (_, k) => {
    const x = ((k % WAVE_PIXELS) + 0.5) / WAVE_PIXELS;
    const y = (Math.floor(k / WAVE_PIXELS) + 0.5) / WAVE_PIXELS;
    return Math.cos(Math.PI * m * x) * Math.cos(Math.PI * n * y);
  });
