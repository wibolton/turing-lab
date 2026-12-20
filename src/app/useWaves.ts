import { useEffect, useRef, useState } from 'react';
import { rankModes, type MeasuredMode } from '../simulation/measure';
import type { Frame } from '../simulation/protocol';

/** The strongest cosine modes of u, recomputed at most twice a second. */
export function useWaves(frame: Frame | null): MeasuredMode[] {
  const [waves, setWaves] = useState<MeasuredMode[]>([]);
  const latest = useRef(frame);
  useEffect(() => {
    latest.current = frame;
  }, [frame]);
  useEffect(() => {
    let seen: Frame | null = null;
    const timer = setInterval(() => {
      const current = latest.current;
      if (!current || current === seen) return;
      seen = current;
      setWaves(current.status === 'ok' ? rankModes(current.u, current.N) : []);
    }, 500);
    return () => clearInterval(timer);
  }, []);
  return waves;
}
