import { useEffect, useRef, useState } from 'react';
import { dominantWavelength, fieldStats, rankModes, type MeasuredMode } from '../simulation/measure';
import type { Frame } from '../simulation/protocol';

/** The strongest cosine modes of u and its dominant wavelength, recomputed at most twice a second. */
export function useWaves(frame: Frame | null): { waves: MeasuredMode[]; wavelength: number | null } {
  const [waves, setWaves] = useState<{ waves: MeasuredMode[]; wavelength: number | null }>({ waves: [], wavelength: null });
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
      const ok = current.status === 'ok';
      // Faint speckle has no meaningful spacing, so wait until u varies by a tenth of its mean.
      const { mean, std } = fieldStats(current.u);
      setWaves({
        waves: ok ? rankModes(current.u, current.N) : [],
        wavelength: ok && std > 0.1 * Math.abs(mean) ? dominantWavelength(current.u, current.N) : null,
      });
    }, 500);
    return () => clearInterval(timer);
  }, []);
  return waves;
}
