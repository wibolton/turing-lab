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
let timer: ReturnType<typeof setTimeout> | undefined;
let lastTick = 0;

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
    tau,
    iterations: solver.iterations,
    status: solver.status,
    playing,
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
  const wanted = Math.max(1, Math.round((speed * elapsed) / tauPerStep));
  let done = 0;
  while (done < wanted && solver.status === 'ok' && performance.now() - start < BUDGET_MS) {
    const chunk = Math.min(20, wanted - done);
    advance(chunk);
    done += chunk;
  }
  if (solver.status !== 'ok') playing = false;
  post();
  if (playing) timer = setTimeout(tick, Math.max(0, TICK_MS - (performance.now() - start)));
}

function play(): void {
  if (!solver || solver.status !== 'ok') return;
  playing = true;
  lastTick = performance.now() - TICK_MS;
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
