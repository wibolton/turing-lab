import type { ColourScale } from './colourScales';

/** The UI only depends on this interface, so a WebGL2 renderer can replace the canvas one. */
export interface FieldRenderer {
  render(field: ArrayLike<number>, N: number, min: number, max: number, scale: ColourScale): void;
}

/** Draws one pixel per grid cell; CSS scales the canvas up. */
export function createCanvasRenderer(canvas: HTMLCanvasElement): FieldRenderer {
  const context = canvas.getContext('2d');
  let image: ImageData | null = null;
  return {
    render(field, N, min, max, scale) {
      if (!context) return;
      if (!image || image.width !== N) {
        canvas.width = N;
        canvas.height = N;
        image = context.createImageData(N, N);
      }
      const k = 255 / (max - min || 1);
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          const value = field[j * N + i];
          // Row j = 0 is y = 0, drawn at the bottom.
          const p = 4 * ((N - 1 - j) * N + i);
          const c = 3 * Math.max(0, Math.min(255, Math.round((value - min) * k)));
          const finite = Number.isFinite(value);
          image.data[p] = finite ? scale.table[c] : 255;
          image.data[p + 1] = finite ? scale.table[c + 1] : 0;
          image.data[p + 2] = finite ? scale.table[c + 2] : 255;
          image.data[p + 3] = 255;
        }
      }
      context.putImageData(image, 0, 0);
    },
  };
}
