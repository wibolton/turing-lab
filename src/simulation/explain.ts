/** Explains, in words, why changing one parameter has the effect it does. Pure. */
import { analyse } from './dispersion';
import { jacobian, type Params } from './schnakenberg';

export type ParamKey = keyof Params;

export interface Explanation {
  title: string;
  /** The mechanism: what the change does to the chemistry. */
  why: string;
  /** What that means for this dish. */
  result: string;
  maths: string;
}

const n = (x: number) => String(Number(x.toPrecision(2)));
const NAMES: Record<ParamKey, string> = { a: 'supply of u', b: 'supply of v', d: 'speed of v compared with u', gamma: 'size of the dish' };

/** Self-boost f_u (without γ): how strongly extra u makes yet more u. */
const boost = (p: Params) => jacobian({ ...p, gamma: 1 })[0][0];

function mechanism(key: ParamKey, up: boolean, from: Params, to: Params): string {
  if (key === 'd') {
    return up
      ? 'v now travels further in the time u takes to move. A bump of u can draw fresh v from a wider area, while its own u stays put, so it is better fed and clears a wider hungry ring around itself.'
      : 'v now travels less far compared with u. A bump of u cannot pull in fresh v from much further than it spreads itself, so it starves and is smoothed away.';
  }
  if (key === 'gamma') {
    return up
      ? 'The natural distance between spots is set by the chemistry and does not change. A bigger dish simply has room for more of them, so on screen, where the dish is always drawn the same size, spots look smaller.'
      : 'The natural distance between spots stays the same, but the dish holds less of it. On screen spots look bigger, until there is no room for even one.';
  }
  const stronger = boost(to) > boost(from);
  const push = stronger
    ? 'A little extra u now makes even more u than before, which helps a bump grow.'
    : 'A little extra u now makes less extra u than before, which makes it harder for a bump to get going.';
  if (key === 'a') return `u is being topped up ${up ? 'faster' : 'more slowly'} everywhere. ${push}`;
  return `v, the food, is being supplied ${up ? 'faster' : 'more slowly'}. That ${up ? 'raises' : 'lowers'} how much u the dish holds, and so how fast v gets eaten. ${push}`;
}

export function explainChange(key: ParamKey, from: Params, to: Params, N: number): Explanation {
  const before = analyse(from, N);
  const after = analyse(to, N);
  const up = to[key] > from[key];
  const J = jacobian({ ...to, gamma: 1 });
  const h = J[0][0] + J[1][1];
  const push = to.d * J[0][0] + J[1][1];
  const spacing = (q: number) => `${n(Math.min(100, (200 * Math.PI) / Math.sqrt(q)))}%`;

  let result: string;
  if (after.regime === 'homogeneous-unstable') {
    result = 'The self-boost is now so strong that even a stirred dish will not hold still. Expect the whole square to swing, not tidy spots.';
  } else if (after.regime === 'stable') {
    result = J[0][0] <= 0
      ? 'Result: no spots. Extra u no longer makes more u, so there is nothing to start a bump.'
      : 'Result: no spots. The self-boost is too weak, for how fast v gets about, to beat spreading at any wave width.';
  } else if (after.regime === 'continuum-only') {
    result = 'Result: no spots here. The chemistry could make them, but not one of the waves that would grow fits in this dish.';
  } else {
    const now = spacing(after.fastest!.q);
    const was = before.regime === 'turing' ? spacing(before.fastest!.q) : null;
    result = was === null
      ? `Result: spots are now possible, roughly ${now} of the dish width apart.`
      : was === now
        ? `Result: spots still form, about ${now} of the dish width apart, much as before.`
        : `Result: spots still form, but their natural spacing moves from about ${was} to ${now} of the dish width.`;
  }

  return {
    title: `You ${up ? 'raised' : 'lowered'} the ${NAMES[key]}: ${n(from[key])} → ${n(to[key])}`,
    why: mechanism(key, up, from, to),
    result,
    maths: `f_u = (b−a)/(a+b) = ${n(J[0][0])}; tr J/γ = ${n(h)}; d·f_u + g_v = ${n(push)} (must be > 0); ` +
      (after.band ? `growing band ${n(after.band.qMin)} < q < ${n(after.band.qMax)}.` : 'no growing band.'),
  };
}
