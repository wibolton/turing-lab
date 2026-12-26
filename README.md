# The Turing Lab

A static, interactive introduction to Turing pattern formation using the two-species Schnakenberg reaction–diffusion model. It runs the simulation in your browser and shows the linear stability analysis for the same parameters beside it.

## Run it

Needs Node.js 22.13 or newer (developed on 24).

```
npm install
npm run dev        # development server, http://localhost:5173
npm test           # unit and solver tests
npm run lint
npm run build      # type-check and production build into dist/
npm run preview    # serve the production build
npm run check      # lint, test and build
```

## Model

```
u_t = ∇²u  + γ (a − u + u²v)
v_t = d∇²v + γ (b − u²v)
```

on the unit square with zero-flux (Neumann) edges. All quantities are dimensionless.

| Symbol | Meaning | Control range |
|---|---|---|
| `a` | source of u | 0.01 to 1 |
| `b` | source of v | 0.01 to 2 |
| `d` | D_v / D_u, a ratio of diffusion coefficients | 1 to 500 |
| `γ` | reaction strength relative to diffusion, γ = L²k₂/D_u | 0.01 to 10000 |

The γ range goes well beyond 100 because, on a unit square, interesting patterns need γ in the hundreds.

**Scaling convention.** The computational domain is always the unit square, so the physical side length L appears only through γ ∝ L² (other dimensional quantities fixed). Equivalently, one could use side L with γ per unit length and q = π²(m² + n²)/L², but never both. The code accepts `L` so that the tests can check this equivalence; the app fixes `L = 1`. Simulation time t is in units of L²/D_u, and γt = k₂ × physical time.

## Linear stability

- Equilibrium: u₀ = a + b, v₀ = b/(a + b)².
- Jacobian: J = γ [[−1 + 2u₀v₀, u₀²], [−2u₀v₀, −u₀²]], with det J = γ²(a + b)² > 0.
- Stable without diffusion iff tr J < 0, that is b − a < (a + b)³.
- A mode with −∇²φ = qφ grows at the largest real part of the eigenvalues of M(q) = J − q diag(1, d).
- With f_u, g_v the unscaled derivatives, det M(q) = d q² − γ(d f_u + g_v) q + γ²(a + b)². A Turing band exists iff tr J < 0, d f_u + g_v > 0 and (d f_u + g_v)² > 4d(a + b)².

The stability code keeps three things apart:

1. continuous q (an unbounded-domain idealisation);
2. the square's Neumann modes, q = π²(m² + n²);
3. the grid's own modes, q_h = (4/h²)[sin²(mπ/2N) + sin²(nπ/2N)].

A positive growth rate predicts only that a small disturbance initially grows. It does not predict the final nonlinear pattern.

## Numerical method

- **Space:** cell-centred N×N grid, h = 1/N, five-point Laplacian. A ghost value equals the adjacent edge value, so the flux through every boundary face is exactly zero, corners included. Diffusion conserves mass and the discrete cosine modes are exact eigenvectors.
- **Time:** forward Euler.
- **Time step:** diffusion alone requires Δt ≤ h²/(4 max(1, d)). The default is 0.8 of that, further capped by a heuristic reaction limit 0.2/(γ max(1, |f_u|, u₀²)). The heuristic is evaluated at the equilibrium and guarantees nothing far from it. This is a numerical limit and has nothing to do with Turing stability.
- **Failure handling:** a run stops, with a message, if any value is non-finite or exceeds 10⁶. The solver records whether any concentration went negative; the page does not show this.
- **Initial condition:** equilibrium plus smooth noise built from cosine modes m, n < 24 (1% RMS by default), from a seeded generator. The same seed gives the same function on every grid, so resolution comparisons are meaningful. Modes above 23 are not seeded directly.
- **Cost:** the step shrinks as 1/(N² d), so large grids with large d are slow.

## The page

One square and six steps: watch spots form, why they form, break them (one slider), resize the dish (one slider), predict which waves grow (with the growth graph), then play (patterns, all four settings, and dropping u onto a blank dish). Undergraduate maths is folded under each step. The default grid is 96×96, smoothed for display. The status line under the square is generated from the measured spatial variation and the linear predictions (`src/simulation/narrate.ts`). The layout is in `src/components/Story.tsx`.

## Tests

`npm test` covers:

- equilibrium, and the Jacobian against finite differences;
- eigenvalues against the characteristic polynomial and against integration of the linear ODE;
- the closed-form Turing band against direct eigenvalue scans over 400 random parameter sets;
- that every preset is in the regime its name claims;
- the Neumann Laplacian at edges and corners, mass conservation and second-order convergence;
- reaction-only relaxation, no pattern from a uniform state, decay for stable sets and growth for an unstable one;
- the measured growth rate of one seeded mode against the grid prediction (within 1%);
- quartering Δt, and refining the grid from 32 to 64, on a representative run;
- blow-up detection and seed reproducibility;
- the commentary stages against real runs, the slider explanations and the ready-made patterns;
- the spacing measurement and the (a, b) map.

The interface has no automated tests; it was checked by hand in a desktop browser and at a 375 px mobile width.

## Deployment

The build is plain static files with relative paths, so it works at a domain root or a sub-path.

**GitHub Pages:** push to a repository's `main` branch, then in *Settings → Pages* set *Source* to **GitHub Actions**. `.github/workflows/deploy.yml` lints, tests, builds and publishes.

**Other hosts:** run `npm run build` and upload `dist/`. It must be served over HTTP; opening `index.html` from disk will not start the worker.

## Assumptions and limitations

- Two dilute species, constant diffusion coefficients and supplies, a fixed flat square, no noise after the start.
- Schnakenberg kinetics are a minimal mathematical scheme, not a validated description of any biological system.
- The tests check that the code does what the mathematics says. They are not a scientific validation of the model.
- One square domain, one model, no saving or sharing.
- Only checked in one Chromium-based browser. The equations use native MathML.

## Spacing readout and map

Under the square, the fastest-growing wavelength from linear theory is shown beside the dominant wavelength of the simulation, measured with a 2D cosine transform (the Fourier transform suited to zero-flux edges). They need not agree exactly: the dish only fits certain wavelengths and the pattern is nonlinear. Step 6 has a map of the (a, b) plane at the current d and γ; clicking a point runs it.

## References

- Turing, A. M. (1952). The chemical basis of morphogenesis. *Phil. Trans. R. Soc. Lond. B* 237(641), 37–72.
- Schnakenberg, J. (1979). Simple chemical reaction systems with limit cycle behaviour. *J. Theor. Biol.* 81(3), 389–400.
- Murray, J. D. (2003). *Mathematical Biology II*, 3rd ed. Springer.
- Gierer, A. & Meinhardt, H. (1972). A theory of biological pattern formation. *Kybernetik* 12, 30–39.
