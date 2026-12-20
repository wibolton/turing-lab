import { fmt } from '../app/format';

interface Props {
  /** Fastest-growing wavelength from linear theory, or null if nothing should grow. */
  predicted: number | null;
  /** From the transform of the dish, or null until a pattern has developed. */
  measured: number | null;
}

/** Linear prediction beside what the simulation actually made, in dish widths. */
export function Wavelength({ predicted, measured }: Props) {
  return (
    <dl className="wavelength" aria-label="Spacing of the pattern, in dish widths">
      <div>
        <dt>Predicted spacing</dt>
        <dd>{predicted === null ? 'none' : fmt(predicted)}</dd>
      </div>
      <div>
        <dt>Measured spacing</dt>
        <dd>{measured === null ? 'not yet' : fmt(measured)}</dd>
      </div>
      <div>
        <dt>Difference</dt>
        <dd>{predicted === null || measured === null ? '–' : `${((100 * Math.abs(measured - predicted)) / predicted).toFixed(1)}%`}</dd>
      </div>
    </dl>
  );
}
