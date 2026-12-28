import { useCallback, useEffect, useState } from 'react';

export const IDLE_DIM_MS = 20_000;

/** `dark` after 20 s untouched; `bright` is the same clock after one touch. */
export type DimStage = 'off' | 'dark' | 'bright';

/**
 * Dims the player once it has been left alone in Sleep. When playback ends by
 * itself the clock stays dark, so a lit phone never flashes at someone asleep.
 */
export function useIdleDim(canDim: boolean) {
  const [stage, setStage] = useState<DimStage>('off');
  const [touches, setTouches] = useState(0);

  const armed = stage === 'bright' || (stage === 'off' && canDim);
  useEffect(() => {
    if (!armed) {
      return;
    }
    const timer = setTimeout(() => setStage('dark'), IDLE_DIM_MS);
    return () => clearTimeout(timer);
  }, [armed, stage, touches]);

  const touch = useCallback(() => setTouches((n) => n + 1), []);
  const brighten = useCallback(() => setStage('bright'), []);
  const leave = useCallback(() => setStage('off'), []);
  return { stage, touch, brighten, leave };
}
