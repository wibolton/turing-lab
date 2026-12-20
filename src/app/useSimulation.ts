import { useCallback, useEffect, useRef, useState } from 'react';
import { fieldStats } from '../simulation/measure';
import type { Frame, SimConfig, WorkerRequest, WorkerResponse } from '../simulation/protocol';
import { createSimulationWorker } from './createWorker';

export interface HistoryPoint {
  tau: number;
  std: number;
}

const MAX_HISTORY = 600;

export function useSimulation(config: SimConfig, resetCount: number) {
  const worker = useRef<Worker | null>(null);
  const run = useRef(0);
  const playing = useRef(false);
  const speed = useRef(5);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setPlaying] = useState(false);
  const latestConfig = useRef(config);

  const send = useCallback((message: WorkerRequest) => worker.current?.postMessage(message), []);

  useEffect(() => {
    const instance = createSimulationWorker();
    worker.current = instance;
    instance.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const data = event.data;
      if (data.run !== run.current) return; // from before the last reset
      if (data.type === 'error') {
        setError(data.message);
        setPlaying(false);
        return;
      }
      setFrame(data);
      playing.current = data.playing;
      setPlaying(data.playing);
      const point = { tau: data.tau, std: fieldStats(data.u).std };
      setHistory((old) => {
        const last = old[old.length - 1];
        if (last && point.tau <= last.tau) return old;
        // Thin out rather than truncate, so the whole run stays visible.
        const kept = old.length >= MAX_HISTORY ? old.filter((_, i) => i % 2 === 0) : old;
        return [...kept, point];
      });
    };
    instance.onerror = () => {
      setError('The simulation worker failed. Reload the page to try again.');
      setPlaying(false);
    };
    return () => instance.terminate();
  }, []);

  useEffect(() => {
    latestConfig.current = config;
  });

  // Anything that defines the initial state restarts the run.
  const { N, seed, amplitude, dtFraction } = config;
  const wave = config.wave ? `${config.wave.m},${config.wave.n}` : '';
  useEffect(() => {
    run.current += 1;
    setHistory([]);
    setError(null);
    send({ type: 'init', config: latestConfig.current, run: run.current, playing: playing.current, speed: speed.current });
  }, [N, seed, amplitude, dtFraction, wave, resetCount, send]);

  // Parameter changes apply to the running fields.
  const { a, b, d, gamma } = config.params;
  useEffect(() => {
    send({ type: 'params', params: { a, b, d, gamma } });
  }, [a, b, d, gamma, send]);

  return {
    frame,
    history,
    error,
    isPlaying,
    play: () => {
      playing.current = true;
      setPlaying(true);
      send({ type: 'play' });
    },
    pause: () => {
      playing.current = false;
      setPlaying(false);
      send({ type: 'pause' });
    },
    step: () => {
      playing.current = false;
      setPlaying(false);
      send({ type: 'step' });
    },
    poke: (x: number, y: number) => send({ type: 'poke', x, y }),
    setSpeed: (value: number) => {
      speed.current = value;
      send({ type: 'speed', speed: value });
    },
  };
}
