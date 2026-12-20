/** Compact number formatting for read-outs. */
export function fmt(x: number, digits = 3): string {
  if (!Number.isFinite(x)) return 'not finite';
  if (x === 0) return '0';
  const size = Math.abs(x);
  if (size >= 1e5 || size < 1e-3) return x.toExponential(2);
  return String(Number(x.toPrecision(digits)));
}
