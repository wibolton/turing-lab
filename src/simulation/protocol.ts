import type { Params } from './schnakenberg';
import type { SolverStatus } from './solver';
import type { TimeStep } from './timestep';

export interface SimConfig {
  params: Params;
  N: number;
  seed: number;
  amplitude: number;
  dtFraction: number;
  wave?: { m: number; n: number };
}

export type WorkerRequest =
  | { type: 'init'; config: SimConfig; run: number; playing: boolean; speed: number; tauLimit?: number }
  | { type: 'params'; params: Params }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'step' }
  /** Add a drop of u at (x, y), each in [0, 1], measured from the bottom-left as drawn. */
  | { type: 'poke'; x: number; y: number }
  /** Target rate in reaction time units (γt) per second of wall-clock time. */
  | { type: 'speed'; speed: number };

export interface Frame {
  type: 'frame';
  run: number;
  N: number;
  u: Float32Array;
  v: Float32Array;
  time: number;
  /** ∫γ dt: time in reaction units, unaffected by later changes of γ. */
  tau: number;
  iterations: number;
  status: SolverStatus;
  wentNegative: boolean;
  timeStep: TimeStep;
  playing: boolean;
  /** Achieved γt per second while playing. */
  rate: number;
}

export type WorkerResponse = Frame | { type: 'error'; run: number; message: string };
