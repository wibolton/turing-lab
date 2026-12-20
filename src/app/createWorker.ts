export const createSimulationWorker = () =>
  new Worker(new URL('../simulation/worker.ts', import.meta.url), { type: 'module' });
