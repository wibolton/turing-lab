import type { ReactNode } from 'react';

/** Undergraduate maths, folded away until asked for. */
export function MathsBlock({ children }: { children: ReactNode }) {
  return (
    <details className="maths-block">
      <summary>The maths</summary>
      {children}
    </details>
  );
}
