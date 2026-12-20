import type { DetailedHTMLProps, HTMLAttributes } from 'react';

// React renders MathML natively, but its types do not declare the elements.
type MathMLProps = DetailedHTMLProps<HTMLAttributes<Element>, Element> & {
  display?: 'block' | 'inline';
  mathvariant?: 'normal';
  width?: string;
};

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      math: MathMLProps;
      mfrac: MathMLProps;
      mi: MathMLProps;
      mn: MathMLProps;
      mo: MathMLProps;
      mrow: MathMLProps;
      mspace: MathMLProps;
      msub: MathMLProps;
      msup: MathMLProps;
      msubsup: MathMLProps;
      mtable: MathMLProps;
      mtr: MathMLProps;
      mtd: MathMLProps;
    }
  }
}
