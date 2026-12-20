import { useId, useState } from 'react';

interface Props {
  symbol: string;
  name: string;
  value: number;
  min: number;
  max: number;
  /** Logarithmic slider, for ranges spanning several decades. */
  log?: boolean;
  onChange: (value: number) => void;
}

const STEPS = 1000;

export function ParamSlider({ symbol, name, value, min, max, log = false, onChange }: Props) {
  const id = useId();
  // Text being typed, so partial input such as "0." is not rewritten mid-way.
  const [draft, setDraft] = useState<string | null>(null);
  const toPosition = (x: number) =>
    Math.round(STEPS * (log ? Math.log(x / min) / Math.log(max / min) : (x - min) / (max - min)));
  const fromPosition = (p: number) => {
    const t = p / STEPS;
    const x = log ? min * (max / min) ** t : min + t * (max - min);
    return Number(x.toPrecision(3));
  };
  const commit = () => {
    const x = Number(draft);
    if (draft !== null && draft.trim() !== '' && Number.isFinite(x)) onChange(Math.min(max, Math.max(min, x)));
    setDraft(null);
  };

  return (
    <div className="param">
      <label htmlFor={id}>
        <i>{symbol}</i> <span>{name}</span>
      </label>
      <input
        className="number"
        type="number"
        aria-label={`${symbol} value, from ${min} to ${max}`}
        value={draft ?? String(value)}
        min={min}
        max={max}
        step="any"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
      <input
        id={id}
        type="range"
        min={0}
        max={STEPS}
        value={toPosition(value)}
        aria-valuetext={String(value)}
        onChange={(e) => {
          setDraft(null);
          onChange(fromPosition(Number(e.target.value)));
        }}
      />
    </div>
  );
}
