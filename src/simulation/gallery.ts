/** Settings of the lab's own model that give visibly different pictures. Each was run and looked at. */
import type { Params } from './schnakenberg';

export interface GalleryPattern {
  id: string;
  name: string;
  params: Params;
  /** Which chemical to colour. */
  show: 'u' | 'v';
  /** What to see, and why, in everyday words. */
  note: string;
}

export const GALLERY: GalleryPattern[] = [
  { id: 'spots', name: 'Leopard spots', params: { a: 0.1, b: 0.9, d: 20, gamma: 3000 }, show: 'u',
    note: 'The lab’s usual chemicals in a much bigger dish. Each spot feeds on the v around it, so they keep their distance.' },
  { id: 'stripes', name: 'Stripes', params: { a: 0.02, b: 1.6, d: 20, gamma: 3000 }, show: 'u',
    note: 'With less u supplied and more v, bumps join into ridges instead of staying as separate spots.' },
  { id: 'mixed', name: 'Dots and dashes', params: { a: 0.05, b: 1, d: 9.6, gamma: 3000 }, show: 'u',
    note: 'v only just spreads fast enough to make a pattern here, and the dish cannot decide: some bumps stretch into stripes, others stay round.' },
  { id: 'holes', name: 'Holes', params: { a: 0.2, b: 1.3, d: 28.6, gamma: 3000 }, show: 'v',
    note: 'This colours v, the food. Every dark hole is a spot of u that has eaten the v there.' },
  { id: 'freckles', name: 'Freckles', params: { a: 0.1, b: 0.9, d: 20, gamma: 9000 }, show: 'u',
    note: 'Leopard spots again in a dish with three times the area. The spacing is set by the chemistry, so there is room for about three times as many.' },
  { id: 'blotches', name: 'Sparse blotches', params: { a: 0.3, b: 0.8, d: 87, gamma: 3000 }, show: 'u',
    note: 'v spreads very fast, so each spot gathers food from far away, grows strong and keeps others well clear.' },
];
