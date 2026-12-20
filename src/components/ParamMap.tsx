import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fmt } from '../app/format';
import { A_RANGE as A, B_RANGE as B, outcome, type Outcome } from '../simulation/paramMap';
import type { Params } from '../simulation/schnakenberg';

const PIXELS = 150;

const KINDS: Record<Outcome, { rgb: [number, number, number]; label: string }> = {
  pattern: { rgb: [15, 107, 99], label: 'a pattern forms' },
  nofit: { rgb: [224, 168, 60], label: 'dish too small for the pattern' },
  even: { rgb: [216, 211, 198], label: 'stays even' },
  unsteady: { rgb: [126, 87, 160], label: 'unsteady even without spreading (not Turing)' },
};

const clamp = (x: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, Math.round(x * 100) / 100));

/** A map of the (a, b) plane at the current d and γ. Picking a point loads it into the dish. */
export function ParamMap({ params, onPick }: { params: Params; onPick: (a: number, b: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<{ a: number; b: number } | null>(null);
  const { d, gamma } = params;

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    const image = context.createImageData(PIXELS, PIXELS);
    for (let y = 0; y < PIXELS; y++) {
      const b = B.max - ((y + 0.5) / PIXELS) * (B.max - B.min);
      for (let x = 0; x < PIXELS; x++) {
        const a = A.min + ((x + 0.5) / PIXELS) * (A.max - A.min);
        image.data.set([...KINDS[outcome({ a, b, d, gamma })].rgb, 255], 4 * (y * PIXELS + x));
      }
    }
    context.putImageData(image, 0, 0);
  }, [d, gamma]);

  const at = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return {
      a: clamp(A.min + ((e.clientX - box.left) / box.width) * (A.max - A.min), A),
      b: clamp(B.max - ((e.clientY - box.top) / box.height) * (B.max - B.min), B),
    };
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const move: Record<string, [number, number]> = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] };
    const step = move[e.key];
    if (!step) return;
    e.preventDefault();
    onPick(clamp(params.a + step[0], A), clamp(params.b + step[1], B));
  };

  const shown = hover ?? { a: params.a, b: params.b };
  return (
    <figure className="param-map">
      <figcaption>
        <strong>Where do patterns form?</strong> Each point is a pair of supplies, a and b. Click one to try it in the dish. The map is redrawn when d or γ changes.
      </figcaption>
      <div className="map-frame">
        <span className="axis-b">b, supply of v</span>
        <div
          className="map-area"
          tabIndex={0}
          role="application"
          aria-label={`Map of a and b. Now a = ${fmt(params.a)}, b = ${fmt(params.b)}: ${KINDS[outcome(params)].label}. Arrow keys move the point.`}
          onPointerDown={(e) => {
            const p = at(e);
            onPick(p.a, p.b);
          }}
          onPointerMove={(e) => setHover(at(e))}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKeyDown}
        >
          <canvas ref={canvas} width={PIXELS} height={PIXELS} />
          <span className="map-dot" style={{ left: `${(100 * (params.a - A.min)) / (A.max - A.min)}%`, top: `${(100 * (B.max - params.b)) / (B.max - B.min)}%` }} />
        </div>
        <span className="axis-a">a, supply of u ({A.min} to {A.max})</span>
      </div>
      <p className="map-readout">
        a = {fmt(shown.a)}, b = {fmt(shown.b)}: <strong>{KINDS[outcome({ ...params, ...shown })].label}</strong>
      </p>
      <ul className="map-key">
        {Object.values(KINDS).map(({ rgb, label }) => (
          <li key={label}>
            <span style={{ background: `rgb(${rgb.join(',')})` }} /> {label}
          </li>
        ))}
      </ul>
    </figure>
  );
}
