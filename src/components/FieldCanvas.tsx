import { useEffect, useRef } from 'react';
import { createCanvasRenderer, type FieldRenderer } from '../visualisation/canvasRenderer';
import type { ColourScale } from '../visualisation/colourScales';

interface Props {
  field: ArrayLike<number> | null;
  N: number;
  min: number;
  max: number;
  scale: ColourScale;
  label: string;
}

export function FieldCanvas({ field, N, min, max, scale, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<FieldRenderer | null>(null);
  useEffect(() => {
    if (!ref.current || !field) return;
    renderer.current ??= createCanvasRenderer(ref.current);
    renderer.current.render(field, N, min, max, scale);
  }, [field, N, min, max, scale]);
  return <canvas ref={ref} className="field" role="img" aria-label={label} />;
}
