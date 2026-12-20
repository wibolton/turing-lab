import { useState } from 'react';
import { explainChange, type ParamKey } from '../simulation/explain';
import { A_RANGE, B_RANGE } from '../simulation/paramMap';
import type { Params } from '../simulation/schnakenberg';
import { ParamSlider } from './ParamSlider';

interface Props {
  params: Params;
  N: number;
  onChange: (params: Params) => void;
  onRestart: () => void;
}

/** The four settings, always to hand, with the reason for whatever just changed. */
export function Playground({ params, N, onChange, onRestart }: Props) {
  // The slider last moved, the settings before it moved, and the settings it produced.
  const [last, setLast] = useState<{ key: ParamKey; from: Params; to: Params } | null>(null);
  // Forget it if something else (a preset or a tour button) changed the settings since.
  const current = last && (['a', 'b', 'd', 'gamma'] as const).every((k) => last.to[k] === params[k]) ? last : null;

  const set = (key: ParamKey) => (value: number) => {
    const to = { ...params, [key]: value };
    setLast({ key, from: current?.key === key ? current.from : params, to });
    onChange(to);
  };
  const why = current && current.from[current.key] !== params[current.key] ? explainChange(current.key, current.from, params, N) : null;

  return (
    <fieldset className="model">
      <legend>Play with the settings</legend>
      <ParamSlider symbol="d" name="how much faster v spreads" value={params.d} min={1} max={500} log onChange={set('d')} />
      <ParamSlider symbol="γ" name="size of the dish" value={params.gamma} min={0.01} max={10000} log onChange={set('gamma')} />
      <ParamSlider symbol="a" name="supply of u" value={params.a} min={A_RANGE.min} max={A_RANGE.max} onChange={set('a')} />
      <ParamSlider symbol="b" name="supply of v" value={params.b} min={B_RANGE.min} max={B_RANGE.max} onChange={set('b')} />
      <div className="why">
        {why ? (
          <>
            <h4>{why.title}</h4>
            <p><b>Why it matters:</b> {why.why}</p>
            <p><b>{why.result}</b></p>
            <p className="maths">{why.maths}</p>
            <button type="button" onClick={onRestart}>Restart from speckle to see it</button>
          </>
        ) : (
          <p>Move any slider and this space explains what you changed, why it matters and what to expect.</p>
        )}
      </div>
    </fieldset>
  );
}
