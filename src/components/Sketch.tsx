/** Moving cartoon: a bump of u grows and leaves a dip in v around it. Not simulation output. */
const bump = (x: number, h: number, w: number) => h * Math.exp(-(((x - 100) / w) ** 2));
const path = (f: (x: number) => number) =>
  Array.from({ length: 101 }, (_, i) => `${i ? 'L' : 'M'}${i * 2},${f(i * 2).toFixed(1)}`).join('');
const u = (height: number) => path((x) => 80 - bump(x, height, 18));
const v = (dip: number) => path((x) => 30 + bump(x, dip, 55));

export function Sketch() {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loop = (values: string[]) =>
    !still && <animate attributeName="d" values={values.join(';')} keyTimes="0;0.6;1" dur="5s" repeatCount="indefinite" />;
  return (
    <figure className="sketch">
      <svg viewBox="0 0 200 100" role="img" aria-label="A small bump of u grows, using up the v around it.">
        <path className="sketch-v" d={v(still ? 38 : 3)}>{loop([v(3), v(38), v(38)])}</path>
        <path className="sketch-u" d={u(still ? 55 : 8)}>{loop([u(8), u(55), u(55)])}</path>
      </svg>
      <figcaption>Cartoon: u (solid) grows and eats v (dashed) around it.</figcaption>
    </figure>
  );
}
