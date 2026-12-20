import { useId } from 'react';
import { fmt } from '../app/format';
import { sampleDispersion, type Analysis } from '../simulation/dispersion';
import type { MeasuredMode } from '../simulation/measure';
import type { Params } from '../simulation/schnakenberg';

const W = 640;
const H = 340;
const M = { left: 62, right: 16, top: 16, bottom: 56 };

interface Props {
  params: Params;
  analysis: Analysis;
  /** Waves measured in the square right now, ringed on the graph. */
  waves?: MeasuredMode[];
}

export function DispersionPlot({ params, analysis, waves = [] }: Props) {
  const clip = useId();
  const { qLimit, band, fastest, modes, unstableModes } = analysis;
  const points = sampleDispersion(params, qLimit, 500);
  const highest = Math.max(...points.map((p) => p.growth), fastest?.growth ?? 0);
  const yMax = Math.max(highest, params.gamma * 0.12) * 1.2;
  const yMin = Math.max(Math.min(...points.map((p) => p.growth)), -Math.max(params.gamma * 0.6, yMax));
  const x = (q: number) => M.left + (q / qLimit) * (W - M.left - M.right);
  const y = (g: number) => M.top + ((yMax - g) / (yMax - yMin)) * (H - M.top - M.bottom);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.q).toFixed(1)},${y(p.growth).toFixed(1)}`).join('');
  const unstable = new Set(unstableModes.map((mode) => `${mode.m},${mode.n}`));
  const axisY = H - M.bottom;

  const summary = fastest
    ? `The growth rate is positive for q between ${fmt(band!.qMin)} and ${fmt(band!.qMax)}, peaking at q ${fmt(fastest.q)}. ${unstableModes.length} distinct domain modes grow.`
    : 'No diffusion-driven instability: there is no Turing band.';

  return (
    <figure className="plot">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Dispersion relation. ${summary}`}>
        <defs>
          <clipPath id={clip}>
            <rect x={M.left} y={M.top} width={W - M.left - M.right} height={axisY - M.top} />
          </clipPath>
        </defs>
        {band && <rect className="band" x={x(band.qMin)} y={M.top} width={x(band.qMax) - x(band.qMin)} height={axisY - M.top} />}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <text x={x(t * qLimit)} y={axisY + 34} textAnchor="middle">{fmt(t * qLimit)}</text>
            <line className="grid" x1={x(t * qLimit)} x2={x(t * qLimit)} y1={M.top} y2={axisY} />
          </g>
        ))}
        {[yMin, 0, yMax].map((g, i) => (
          <text key={i} x={M.left - 8} y={y(g) + 4} textAnchor="end">{fmt(g, 2)}</text>
        ))}
        <line className="zero" x1={M.left} x2={W - M.right} y1={y(0)} y2={y(0)} />
        <path className="curve" d={path} clipPath={`url(#${clip})`} />
        {modes.map((mode) => {
          const grows = unstable.has(`${mode.m},${mode.n}`);
          return (
            <line key={`${mode.m},${mode.n}`} className={grows ? 'tick unstable' : 'tick'} x1={x(mode.q)} x2={x(mode.q)} y1={axisY + 2} y2={axisY + (grows ? 18 : 10)}>
              <title>{`mode (${mode.m}, ${mode.n}): q = ${fmt(mode.q)}, growth ${fmt(mode.growth)}`}</title>
            </line>
          );
        })}
        {modes.filter((mode) => unstable.has(`${mode.m},${mode.n}`)).map((mode) => (
          <circle key={`${mode.m},${mode.n}`} className="mode-dot" cx={x(mode.q)} cy={y(mode.growth)} r={4} />
        ))}
        {waves.filter((w) => w.share > 0.03).map((w) => {
          const mode = modes.find((c) => c.m === w.m && c.n === w.n);
          return mode && (
            <circle key={`${w.m},${w.n}`} className="live" cx={x(mode.q)} cy={y(mode.growth)} r={6 + 18 * Math.sqrt(w.share)} clipPath={`url(#${clip})`}>
              <title>{`In the square now: (${w.m}, ${w.n}), ${fmt(100 * w.share, 2)}% of the unevenness`}</title>
            </circle>
          );
        })}
        {fastest && (
          <g>
            <line className="fastest" x1={x(fastest.q)} x2={x(fastest.q)} y1={y(fastest.growth)} y2={axisY} />
            <path className="fastest-mark" d={`M${x(fastest.q)},${y(fastest.growth) - 7}l7,7l-7,7l-7,-7z`} />
          </g>
        )}
        <text x={(M.left + W - M.right) / 2} y={H - 6} textAnchor="middle" className="axis-label">wide waves ← q → narrow waves</text>
        <text transform={`translate(14 ${(M.top + axisY) / 2}) rotate(-90)`} textAnchor="middle" className="axis-label">growth rate (above 0 grows)</text>
      </svg>
      <figcaption>
        <span className="key live-key">rings: waves in your square right now (bigger ring = more of it)</span>
        <span className="key curve-key">continuous prediction</span>
        <span className="key band-key">growing band</span>
        <span className="key fastest-key">fastest-growing width</span>
        <span className="key tick-key">ticks and dots: waves that fit this square (tall = growing)</span>
        <span className="maths">A sharp kink is where a complex pair of eigenvalues turns real.</span>
      </figcaption>
    </figure>
  );
}
