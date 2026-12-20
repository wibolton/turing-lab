/** The undergraduate maths, one piece per step of the story. */
import type { ReactNode } from 'react';
import { fmt } from '../app/format';
import { neumannEigenvalue } from '../simulation/dispersion';
import type { Params } from '../simulation/schnakenberg';
import { growthRate, modeMatrix } from '../simulation/stability';

const Eq = ({ children, label }: { children: ReactNode; label: string }) => (
  <div className="equation" role="group" aria-label={label}>
    <math display="block">{children}</math>
  </div>
);
const Partial = ({ of }: { of: string }) => (
  <mfrac>
    <mrow><mo>∂</mo><mi>{of}</mi></mrow>
    <mrow><mo>∂</mo><mi>t</mi></mrow>
  </mfrac>
);
const Lap = ({ of }: { of: string }) => (
  <mrow><msup><mo>∇</mo><mn>2</mn></msup><mi>{of}</mi></mrow>
);
const U2v = () => (
  <mrow><msup><mi>u</mi><mn>2</mn></msup><mi>v</mi></mrow>
);

export const ModelMaths = () => (
  <>
        <Eq label="du/dt equals Laplacian u plus gamma times a minus u plus u squared v">
          <mrow><Partial of="u" /><mo>=</mo><Lap of="u" /><mo>+</mo><mi>γ</mi><mo>(</mo><mi>a</mi><mo>−</mo><mi>u</mi><mo>+</mo><U2v /><mo>)</mo></mrow>
        </Eq>
        <Eq label="dv/dt equals d Laplacian v plus gamma times b minus u squared v">
          <mrow><Partial of="v" /><mo>=</mo><mi>d</mi><Lap of="v" /><mo>+</mo><mi>γ</mi><mo>(</mo><mi>b</mi><mo>−</mo><U2v /><mo>)</mo></mrow>
        </Eq>
        <p className="words"><strong>In words:</strong> the left side is how fast a chemical is changing at one spot. The ∇² term is spreading: it is positive where the surroundings hold more than the spot does, so material flows in. The bracket is chemistry: what is made and destroyed on the spot.</p>
        <p>All quantities are dimensionless.</p>
        <ul>
          <li><b>a</b> &gt; 0 supplies u, and u is removed at a rate equal to u.</li>
          <li><b>b</b> &gt; 0 supplies v.</li>
          <li><b>u²v</b> converts v into u, faster when more u is present.</li>
          <li><b>d</b> = D<sub>v</sub>/D<sub>u</sub> is a <em>ratio</em> of diffusion coefficients, not a diffusion coefficient with units.</li>
          <li><b>γ</b> sets how fast reaction is compared with diffusion.</li>
        </ul>
        <div className="note">
          <h4>Domain size: one convention, applied once</h4>
          <p>
            The computation always uses the <em>unit square</em>. The physical side length L lives entirely inside γ, which in the original variables is γ = L²k₂/D<sub>u</sub> (k₂ is the removal rate of u). With the chemistry fixed, γ ∝ L²: doubling the side means multiplying γ by 4. (Equivalently, one could keep γ fixed per unit length and use a square of side L with q = π²(m²+n²)/L². Doing both would count L twice.) Simulation time t is in units of L²/D<sub>u</sub>, so the lab also reports γt = k₂ × physical time.
          </p>
        </div>

  </>
);

export const MixedMaths = () => (
  <>
        <p>Setting both reaction terms to zero and adding them gives a single uniform steady state:</p>
        <Eq label="u zero equals a plus b, v zero equals b over a plus b squared">
          <mrow>
            <msub><mi>u</mi><mn>0</mn></msub><mo>=</mo><mi>a</mi><mo>+</mo><mi>b</mi><mo>,</mo><mspace width="2em" />
            <msub><mi>v</mi><mn>0</mn></msub><mo>=</mo>
            <mfrac><mi>b</mi><msup><mrow><mo>(</mo><mi>a</mi><mo>+</mo><mi>b</mi><mo>)</mo></mrow><mn>2</mn></msup></mfrac>
          </mrow>
        </Eq>
        <p className="words"><strong>In words:</strong> this is the recipe for a perfectly even dish that never changes. With a = 0.1 and b = 0.9 it is u₀ = 1 and v₀ = 0.9. Everything that follows asks what happens if you nudge it.</p>

        <h4>Is it stable when well mixed?</h4>
        <p>Near the equilibrium a small disturbance obeys a linear system whose matrix is the Jacobian J of the reaction terms:</p>
        <Eq label="J equals gamma times the matrix with first row minus 1 plus 2 u0 v0, u0 squared, and second row minus 2 u0 v0, minus u0 squared">
          <mrow>
            <mi>J</mi><mo>=</mo><mi>γ</mi><mo>(</mo>
            <mtable>
              <mtr><mtd><mrow><mo>−</mo><mn>1</mn><mo>+</mo><mn>2</mn><msub><mi>u</mi><mn>0</mn></msub><msub><mi>v</mi><mn>0</mn></msub></mrow></mtd><mtd><msubsup><mi>u</mi><mn>0</mn><mn>2</mn></msubsup></mtd></mtr>
              <mtr><mtd><mrow><mo>−</mo><mn>2</mn><msub><mi>u</mi><mn>0</mn></msub><msub><mi>v</mi><mn>0</mn></msub></mrow></mtd><mtd><mrow><mo>−</mo><msubsup><mi>u</mi><mn>0</mn><mn>2</mn></msubsup></mrow></mtd></mtr>
            </mtable>
            <mo>)</mo>
          </mrow>
        </Eq>
        <p className="words"><strong>In words:</strong> very close to the even mixture the curved chemistry looks straight, and J holds the slopes. Entry by entry it answers “if I add a little of this, does the rate of making that go up or down?”. Its eigenvalues are the rates at which special combinations of nudges grow or shrink: negative means shrink.</p>
        <p>
          The disturbance decays when both eigenvalues of J have negative real part, which for a 2×2 matrix means tr J &lt; 0 and det J &gt; 0. Here det J = γ²(a+b)² is always positive, so the test reduces to the trace: b − a &lt; (a+b)³.
        </p>

  </>
);

export const SpreadingMaths = () => (
  <>
        <p>
          Split a disturbance into spatial eigenmodes φ with −∇²φ = qφ. In the linear approximation diffusion treats each separately, so each grows or decays according to its own matrix:
        </p>
        <Eq label="M of q equals J minus q times diag 1 d">
          <mrow><mi>M</mi><mo>(</mo><mi>q</mi><mo>)</mo><mo>=</mo><mi>J</mi><mo>−</mo><mi>q</mi><mspace width="0.3em" /><mi mathvariant="normal">diag</mi><mo>(</mo><mn>1</mn><mo>,</mo><mi>d</mi><mo>)</mo></mrow>
        </Eq>
        <p className="words"><strong>In words:</strong> a ripple is crowded at its crests and empty in its troughs, so spreading flattens it. The finer the ripple (bigger q), the harder it is flattened, and v is flattened d times as hard as u. M(q) is the chemistry minus that flattening.</p>
        <p>
          The trace of M(q) only becomes more negative as q grows, so if the equilibrium is stable at q = 0, a mode can grow only if det M(q) turns negative. With J = γ[f<sub>u</sub>, f<sub>v</sub>; g<sub>u</sub>, g<sub>v</sub>],
        </p>
        <Eq label="determinant of M of q equals d q squared minus gamma times d f u plus g v times q plus gamma squared times a plus b squared">
          <mrow>
            <mi mathvariant="normal">det</mi><mi>M</mi><mo>(</mo><mi>q</mi><mo>)</mo><mo>=</mo><mi>d</mi><msup><mi>q</mi><mn>2</mn></msup><mo>−</mo><mi>γ</mi><mo>(</mo><mi>d</mi><msub><mi>f</mi><mi>u</mi></msub><mo>+</mo><msub><mi>g</mi><mi>v</mi></msub><mo>)</mo><mi>q</mi><mo>+</mo><msup><mi>γ</mi><mn>2</mn></msup><msup><mrow><mo>(</mo><mi>a</mi><mo>+</mo><mi>b</mi><mo>)</mo></mrow><mn>2</mn></msup>
          </mrow>
        </Eq>
        <p className="words"><strong>In words:</strong> for a 2×2 matrix the determinant is the product of the two eigenvalues. Their sum is already negative, so a negative product means one is positive: that ripple grows. The expression is a U-shaped parabola in q, so the question is simply whether the bottom of the U dips below zero, and between which two values of q.</p>
        <p>
          Each of the three conditions below has a job. The first says a well-mixed dish is calm. The second says the parabola’s lowest point is at a positive q, a real ripple. The third says that lowest point is below zero.
        </p>
        <p>
          So <strong>diffusion-driven instability</strong> needs, together: tr J &lt; 0; d f<sub>u</sub> + g<sub>v</sub> &gt; 0; and (d f<sub>u</sub> + g<sub>v</sub>)² &gt; 4d(a+b)². Since f<sub>u</sub> + g<sub>v</sub> &lt; 0, the second is impossible when d = 1: the diffusion rates must differ.
        </p>
        <p>
          That condition concerns <em>some</em> real number q. A finite square with zero-flux edges only allows the modes cos(mπx) cos(nπy), with q = π²(m² + n²). If none of these lies in the growing band, no small disturbance grows, whatever the continuum condition says.
        </p>

        <h4>A worked example</h4>
        <p>Take the lab’s main settings: a = 0.1, b = 0.9, d = 20, γ = 500.</p>
        <ol>
          <li>The even mixture is u₀ = 1, v₀ = 0.9.</li>
          <li>Without γ, the slopes are f<sub>u</sub> = 0.8, f<sub>v</sub> = 1, g<sub>u</sub> = −1.8, g<sub>v</sub> = −1. Extra u makes more u (0.8) and uses up v (−1.8).</li>
          <li>Trace = 0.8 − 1 = −0.2, which is negative, and determinant = 1, which is positive. Well mixed, a nudge dies away.</li>
          <li>d f<sub>u</sub> + g<sub>v</sub> = 16 − 1 = 15 &gt; 0, and 15² = 225 &gt; 4 × 20 × 1 = 80. So diffusion can destabilise it.</li>
          <li>Solving det M(q) = 0 gives q = γ(15 ∓ √145) / 40, so ripples with q between about 37 and 338 grow.</li>
          <li>The dish allows only q = π²(m² + n²): 0, 9.9, 19.7, 39.5, 49.3 and so on. The first one inside the range is 39.5, the mode with two half-waves one way and none the other. Many finer ones are inside too.</li>
        </ol>

  </>
);

export const LimitsMaths = () => (
  <>
          <p>
            A positive growth rate describes only the early, linear stage. As amplitudes grow, modes interact through the nonlinear term u²v, and the outcome depends on the initial noise, the domain, the parameters and, in a computer, the numerical method.
          </p>
          <p><b>Assumptions:</b> two dilute chemicals diffusing by Fick’s law with constant coefficients; constant uniform supply a and b; no noise during the run, no growth of the domain and no flow; a flat square with nothing crossing its edges; Schnakenberg kinetics, a minimal chemical scheme rather than a measured biological system. Real biological patterning can also involve cell movement, growth, mechanics and genetic regulation.</p>
  </>
);

export const SizeMaths = () => (
  <>
    <p>The computation always uses the unit square; the physical side length L lives entirely inside γ = L²k₂/D<sub>u</sub>. With the chemistry fixed, γ ∝ L²: doubling the side multiplies γ by 4.</p>
    <p>With zero flux at the edges the allowed waves are cos(mπx)·cos(nπy), with q = π²(m² + n²). Growth needs one of these to land in the band where det M(q) &lt; 0. The band scales with γ, so in a small dish it can lie entirely below the first allowed q = π².</p>
  </>
);

export function WaveMaths({ params }: { params: Params }) {
  const example = neumannEigenvalue(2, 2);
  const M = modeMatrix(params, example);
  const rate = growthRate(params, example);
  return (
    <>
        <p>
          <b>Modes.</b> With zero flux at the edges the natural waves are φ = cos(mπx)·cos(nπy), which satisfy −∇²φ = qφ with <b>q = π²(m² + n²)</b>.
        </p>
        <p>
          <b>Linearise.</b> Write (u, v) = (u₀, v₀) + w. For small w, ∂w/∂t = J w + D∇²w with D = diag(1, d). Try w = c·φ·e<sup>λt</sup>. Then ∇²φ becomes −qφ, leaving (J − qD) c = λc. So λ is an eigenvalue of
        </p>
        <p className="formula">M(q) = J − q·diag(1, d)</p>
        <p>For the medium wave, q = {fmt(example)} and d = {fmt(params.d)}:</p>
        <p className="formula">
          M = [[{fmt(M[0][0])}, {fmt(M[0][1])}], [{fmt(M[1][0])}, {fmt(M[1][1])}]]
        </p>
        <p>
          <b>Solve.</b> The eigenvalues satisfy λ² − (tr M)λ + det M = 0. The one with the larger real part wins: here <b>Re λ = {fmt(rate)}</b>, so the wave {rate > 0 ? 'grows' : 'decays'}. The graph is this value plotted against q, called the <i>dispersion relation</i>.
        </p>
    </>
  );
}
