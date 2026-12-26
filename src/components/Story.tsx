import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { fmt } from '../app/format';
import { DEFAULT_SETUP, type Setup } from '../app/setup';
import { useSimulation } from '../app/useSimulation';
import { useWaves } from '../app/useWaves';
import { LimitsMaths, MixedMaths, ModelMaths, SizeMaths, SpreadingMaths, WaveMaths } from '../content/StepMaths';
import { analyse, neumannEigenvalue } from '../simulation/dispersion';
import { explainChange } from '../simulation/explain';
import { GALLERY, type GalleryPattern } from '../simulation/gallery';
import type { Wave } from '../simulation/initial';
import { fieldStats, waveHeight } from '../simulation/measure';
import { narrate, narrateWave } from '../simulation/narrate';
import type { SimConfig } from '../simulation/protocol';
import { equilibrium } from '../simulation/schnakenberg';
import { growthRate } from '../simulation/stability';
import { COLOUR_SCALES, colourRange } from '../visualisation/colourScales';
import { DispersionPlot } from './DispersionPlot';
import { FieldCanvas } from './FieldCanvas';
import { MathsBlock } from './MathsBlock';
import { ParamMap } from './ParamMap';
import { ParamSlider } from './ParamSlider';
import { Playground } from './Playground';
import { Sketch } from './Sketch';
import { Wavelength } from './Wavelength';
import { waveField, WAVE_PIXELS } from './waveField';

const STEPS = ['Watch', 'Why', 'Break it', 'Resize it', 'Predict it', 'Play'];
const BASE = DEFAULT_SETUP.config;
const WAVES = [
  { m: 1, n: 0, name: 'Wide' },
  { m: 2, n: 2, name: 'Medium' },
  { m: 6, n: 6, name: 'Narrow' },
];

export function Story() {
  const [step, setStep] = useState(0);
  const [setup, setSetup] = useState<Setup>(DEFAULT_SETUP);
  const { config, resetCount } = setup;
  const { params, N, amplitude, wave } = config;
  const [species, setSpecies] = useState<'u' | 'v'>('u');
  const [pattern, setPattern] = useState<string | null>(null);
  const sim = useSimulation(config, resetCount);
  const { setSpeed } = sim;
  // Big dishes take many more reaction times to fill, so run them faster.
  const speed = params.gamma > 1000 ? 1e6 : 5;
  useEffect(() => setSpeed(speed), [speed]); // eslint-disable-line react-hooks/exhaustive-deps

  const analysis = useMemo(() => analyse(params, N), [params, N]);
  const { waves, wavelength } = useWaves(sim.frame);
  const { frame } = sim;

  /** Start again with the given settings. */
  const load = (changes: Partial<SimConfig>, playing = true) => {
    setSetup((old) => ({ ...old, resetCount: old.resetCount + 1, config: { ...old.config, wave: undefined, amplitude: 0.01, ...changes } }));
    if (playing) sim.play();
    else sim.pause();
  };

  const go = (next: number) => {
    setStep(next);
    setSpecies('u');
    setPattern(null);
    const unchanged = !wave && params === BASE.params && amplitude === BASE.amplitude;
    // Step 2 explains the spots already on screen, so keep them.
    if (next === 1 && unchanged) sim.play();
    else load({ params: BASE.params, seed: BASE.seed }, next !== 0 && next !== 4);
    document.getElementById('story')?.scrollIntoView();
  };

  const u0 = equilibrium(params).u;
  const field = frame ? frame[species] : null;
  const stats = field ? fieldStats(field) : null;
  const [lo, hi] = stats && Number.isFinite(stats.std) ? colourRange(stats.min, stats.max, 0.2 * equilibrium(params)[species]) : [0, 2];

  const factor = wave && frame?.status === 'ok' ? waveHeight(frame.u, frame.N, wave.m, wave.n) / (u0 * amplitude) : 1;
  const single = wave ? narrateWave(params, N, wave, frame?.tau ?? 0, factor, amplitude, stats ? stats.std / u0 : 0) : null;
  const commentary = narrate({ params, analysis, history: sim.history, mode: waves[0] ?? null, N, amplitude, blownUp: frame?.status === 'blown-up' });

  // Pause once a fading wave has gone, before rounding errors grow into something else.
  const gone = !!single && single.rate < 0 && single.predicted < 0.02 && Math.abs(factor) < 0.05;
  const armed = useRef(false);
  useEffect(() => {
    if (!wave || !frame) return;
    // Armed only by a fresh start, so an old picture cannot trigger the pause.
    if (frame.tau < 1 && factor > 0.5) armed.current = true;
    else if (armed.current && gone) {
      armed.current = false;
      sim.pause();
    }
  });

  const tryWave = (next: Wave) => load({ wave: next });
  const choose = (next: GalleryPattern) => {
    setPattern(next.id);
    setSpecies(next.show);
    load({ params: next.params, seed: 3 });
  };
  const why = (key: 'd' | 'gamma') => (params[key] === BASE.params[key] ? null : explainChange(key, BASE.params, params, N));
  const chosen = GALLERY.find((g) => g.id === pattern);
  const started = (frame?.iterations ?? 0) > 0;

  let title: string;
  let body: ReactNode;
  if (step === 0) {
    title = 'Spots from almost nothing';
    body = (
      <>
        <p>This is a dish of two chemicals, seen from above. It starts almost perfectly even, with a faint random speckle.</p>
        <p><strong>Press Start</strong> and watch for about ten seconds.</p>
        <MathsBlock><ModelMaths /></MathsBlock>
      </>
    );
  } else if (step === 1) {
    title = 'Why do spots appear?';
    body = (
      <>
        <p>Call the two chemicals u and v. The colour shows u.</p>
        <ol>
          <li><strong>u uses up v to make more of itself.</strong> So a place with a little extra u gets more.</li>
          <li><strong>v spreads much faster than u.</strong> It rushes in from around and feeds that place.</li>
          <li><strong>Nearby is left short of v,</strong> so the next spot has to start some distance away.</li>
        </ol>
        <Sketch />
        <p>Press <strong>show v</strong> under the square: the dark holes are where u has eaten.</p>
        <MathsBlock><MixedMaths /></MathsBlock>
      </>
    );
  } else if (step === 2) {
    const e = why('d');
    title = 'Break it';
    body = (
      <>
        <p>The spots depend on v getting about faster than u. <strong>Drag this down</strong> and see what happens, then drag it back.</p>
        <ParamSlider symbol="d" name="times faster v spreads" value={params.d} min={1} max={40} onChange={(d) => setSetup((old) => ({ ...old, config: { ...old.config, params: { ...old.config.params, d } } }))} />
        <div className="why" aria-live="polite">
          {e ? <><p>{e.why}</p><p><strong>{e.result}</strong></p></> : <p>At 20, v easily outruns u, and spots hold.</p>}
        </div>
        <MathsBlock><SpreadingMaths /></MathsBlock>
      </>
    );
  } else if (step === 3) {
    const e = why('gamma');
    title = 'Resize the dish';
    body = (
      <>
        <p>Spots keep a natural distance apart. <strong>Change the size of the dish.</strong> It is drawn the same size on screen, so a bigger dish shows more spots.</p>
        <ParamSlider symbol="γ" name="size of the dish" value={params.gamma} min={10} max={3000} log onChange={(gamma) => load({ params: { ...params, gamma } })} />
        <div className="why" aria-live="polite">
          {e ? <><p>{e.why}</p><p><strong>{e.result}</strong></p></> : <p>At 500 there is room for a handful. Try 10, then 3000.</p>}
        </div>
        <MathsBlock><SizeMaths /></MathsBlock>
      </>
    );
  } else if (step === 4) {
    title = 'Predict it';
    body = (
      <>
        <p>Any picture, speckle included, is many simple waves added together. Some widths grow and some fade, and that decides what you see.</p>
        <p><strong>Press a wave</strong> to put only that one in the dish.</p>
        <div className="ripple-row">
          {WAVES.map(({ m, n, name }) => (
            <button key={name} type="button" className="wave" aria-pressed={wave?.m === m && wave.n === n} onClick={() => tryWave({ m, n })}>
              <FieldCanvas field={waveField(m, n)} N={WAVE_PIXELS} min={-1} max={1} scale={COLOUR_SCALES.u} label={`${name} wave`} />
              <span>{name}: {growthRate(params, neumannEigenvalue(m, n)) > 0 ? 'grows' : 'fades'}</span>
            </button>
          ))}
        </div>
        <p>Do this for every width and you get the graph below. Wide waves are on the left, narrow on the right. <strong>Only widths above the zero line grow.</strong></p>
        <DispersionPlot params={params} analysis={analysis} waves={waves} />
        <MathsBlock><WaveMaths params={params} /></MathsBlock>
      </>
    );
  } else {
    title = 'Your turn';
    body = (
      <>
        <p>Try a ready-made pattern, or move any setting. You can also <strong>start a blank dish and click on it</strong> to add a drop of u.</p>
        <div className="picks" role="group" aria-label="Ready-made patterns">
          {GALLERY.map((g) => (
            <button key={g.id} type="button" aria-pressed={g.id === pattern} onClick={() => choose(g)}>{g.name}</button>
          ))}
          <button type="button" onClick={() => load({ amplitude: 0 })}>Blank dish</button>
        </div>
        {chosen && <p>{chosen.note}</p>}
        <div className="explore">
          <ParamMap
            params={params}
            onPick={(a, b) => {
              setPattern(null);
              load({ params: { ...params, a, b } });
            }}
          />
          <Playground
            params={params}
            N={N}
            onChange={(next) => {
              setPattern(null);
              setSetup((old) => ({ ...old, config: { ...old.config, params: next } }));
            }}
            onRestart={() => load({})}
          />
        </div>
        <MathsBlock><LimitsMaths /></MathsBlock>
      </>
    );
  }

  return (
    <section className="story" id="story" aria-labelledby="step-title">
      <div className="wrap">
        <ol className="progress">
          {STEPS.map((name, i) => (
            <li key={name}>
              <button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}>{i + 1}. {name}</button>
            </li>
          ))}
        </ol>
        <div className={step === 5 ? 'bench play' : 'bench'}>
          <div className="viewer">
            <div
              className={step === 5 ? 'dish touchable' : 'dish'}
              onPointerDown={(e) => {
                if (step !== 5) return;
                const box = e.currentTarget.getBoundingClientRect();
                // The canvas draws y = 0 at the bottom, so measure y upwards.
                sim.poke((e.clientX - box.left) / box.width, (box.bottom - e.clientY) / box.height);
                sim.play();
              }}
            >
              <FieldCanvas field={field} N={frame?.N ?? N} min={lo} max={hi} scale={COLOUR_SCALES[species]} label={`Concentration of ${species} in the dish.`} />
            </div>
            <div className="legend">
              <span>less {species}</span>
              <div style={{ background: COLOUR_SCALES[species].gradient }} />
              <span>more {species}</span>
            </div>
            <div className="buttons">
              <button type="button" className="primary" onClick={sim.isPlaying ? sim.pause : sim.play}>{sim.isPlaying ? 'Pause' : started ? 'Resume' : 'Start'}</button>
              <button type="button" onClick={() => load({ wave }, false)}>Reset</button>
              <button type="button" onClick={() => setSpecies(species === 'u' ? 'v' : 'u')}>show {species === 'u' ? 'v' : 'u'}</button>
            </div>
            {sim.error && <p className="alert" role="alert">{sim.error}</p>}
            {!wave && (
              <Wavelength
                predicted={analysis.regime === 'turing' && analysis.fastest ? (2 * Math.PI) / Math.sqrt(analysis.fastest.q) : null}
                measured={wavelength}
              />
            )}
            <div className="now">
              <p><strong>{single ? 'One wave.' : `${commentary.title}.`}</strong> {single ? single.text : commentary.text}</p>
              <details className="maths-block">
                <summary>Numbers</summary>
                <p>{single ? single.maths : commentary.maths}</p>
                <p>a = {fmt(params.a)}, b = {fmt(params.b)}, d = {fmt(params.d)}, γ = {fmt(params.gamma)}, γt = {fmt(frame?.tau ?? 0)}, {N}×{N} grid.</p>
              </details>
            </div>
          </div>

          <div className="card">
            <p className="eyebrow">Step {step + 1} of {STEPS.length}</p>
            <h2 id="step-title">{title}</h2>
            {body}
            <div className="step-nav">
              <button type="button" onClick={() => go(step - 1)} disabled={step === 0}>Back</button>
              {step < STEPS.length - 1 && <button type="button" className="primary" onClick={() => go(step + 1)}>Next: {STEPS[step + 1]}</button>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
