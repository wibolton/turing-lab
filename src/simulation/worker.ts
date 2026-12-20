import type { Frame, WorkerRequest, WorkerResponse } from './protocol';
import { SchnakenbergSolver } from './solver';

const ctx = self as unknown as Worker;

const TICK_MS = 33;
/** Longest stretch of computation before yielding to incoming messages. */
const BUDGET_MS = 24;

let solver: SchnakenbergSolver | null = null;
let run = 0;
let playing = false;
let speed = 5;
let tau = 0;
let tauLimit = Infinity;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastTick = 0;
let rate = 0;

function advance(steps: number): void {
  if (!solver) return;
  const before = solver.iterations;
  solver.step(steps);
  tau += (solver.iterations - before) * solver.timeStep.dt * solver.params.gamma;
}

function post(): void {
  if (!solver) return;
  const frame: Frame = {
    type: 'frame',
    run,
    N: solver.N,
    u: Float32Array.from(solver.u),
    v: Float32Array.from(solver.v),
    time: solver.time,
    tau,
    iterations: solver.iterations,
    status: solver.status,
    wentNegative: solver.wentNegative,
    timeStep: solver.timeStep,
    playing,
    rate: playing ? rate : 0,
  };
  ctx.postMessage(frame, [frame.u.buffer, frame.v.buffer]);
}

function tick(): void {
  timer = undefined;
  if (!solver || !playing) return;
  const start = performance.now();
  // Cap the elapsed time so a throttled background tab does not build a backlog.
  const elapsed = Math.min((start - lastTick) / 1000, 0.1);
  lastTick = start;

  const tauPerStep = solver.timeStep.dt * solver.params.gamma;
  const tauStart = tau;
  const wanted = Math.max(1, Math.round((speed * elapsed) / tauPerStep));
  let done = 0;
  while (done < wanted && solver.status === 'ok' && tau < tauLimit && performance.now() - start < BUDGET_MS) {
    const chunk = Math.min(20, wanted - done);
    advance(chunk);
    done += chunk;
  }
  if (elapsed > 0) rate = 0.8 * rate + (0.2 * (tau - tauStart)) / elapsed;
  if (solver.status !== 'ok' || tau >= tauLimit) playing = false;
  post();
  if (playing) timer = setTimeout(tick, Math.max(0, TICK_MS - (performance.now() - start)));
}

function play(): void {
  if (!solver || solver.status !== 'ok') return;
  playing = true;
  lastTick = performance.now() - TICK_MS;
  rate = speed;
  if (timer === undefined) tick();
}

function pause(): void {
  playing = false;
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
}

ctx.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    switch (msg.type) {
      case 'init': {
        pause();
        run = msg.run;
        solver = null;
        tau = 0;
        tauLimit = msg.tauLimit ?? Infinity;
        speed = msg.speed;
        const { params, ...options } = msg.config;
        solver = new SchnakenbergSolver(params, options);
        if (msg.playing) play();
        else post();
        break;
      }
      case 'params':
        solver?.setParams(msg.params);
        if (!playing) post();
        break;
      case 'play':
        play();
        post();
        break;
      case 'pause':
        pause();
        post();
        break;
      case 'step':
        pause();
        advance(1);
        post();
        break;
      case 'poke':
        solver?.poke(msg.x, msg.y);
        if (!playing) post();
        break;
      case 'speed':
        speed = msg.speed;
        break;
    }
  } catch (error) {
    pause();
    const response: WorkerResponse = {
      type: 'error',
      run,
      message: error instanceof Error ? error.message : String(error),
    };
    ctx.postMessage(response);
  }
};
