import { describe, expect, it } from 'vitest';
import { explainChange } from '../simulation/explain';
import { PRESETS } from '../simulation/presets';

const base = PRESETS[0].params;
const change = (key: 'a' | 'b' | 'd' | 'gamma', value: number) => explainChange(key, base, { ...base, [key]: value }, 96);

describe('why a change has its effect', () => {
  it('says spots stop when v no longer outruns u, and why', () => {
    const e = change('d', 3);
    expect(e.title).toContain('lowered');
    expect(e.why).toContain('starves');
    expect(e.result).toContain('no spots');
  });

  it('reports a dish too small, and a dish with more spots of the same spacing', () => {
    expect(change('gamma', 10).result).toContain('fits in this dish');
    expect(change('gamma', 2000).result).toContain('natural spacing moves');
  });

  it('reads the direction of the self-boost from the chemistry', () => {
    expect(change('a', 0.3).why).toContain('harder');
    expect(change('a', 0.05).why).toContain('helps');
  });

  it('never prints a broken number', () => {
    for (const key of ['a', 'b', 'd', 'gamma'] as const) {
      for (const value of [0.01, 0.5, 1, 1.5, 100]) {
        const e = change(key, value);
        expect(`${e.title} ${e.why} ${e.result} ${e.maths}`).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  });
});
