import { useEffect } from 'react';
import {
  Easing,
  type SharedValue,
  cancelAnimation,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/** Runs 0..1 forever. After a stop it goes on from where it stood. */
export function useLoop(durationMs: number, moving: boolean): SharedValue<number> {
  const phase = useSharedValue(0);

  useEffect(() => {
    if (!moving) {
      return;
    }
    const lap = { duration: durationMs, easing: Easing.linear };
    phase.set(
      withSequence(
        withTiming(1, { ...lap, duration: durationMs * (1 - phase.get()) }),
        withTiming(0, { duration: 0 }),
        withRepeat(withTiming(1, lap), -1)
      )
    );
    return () => cancelAnimation(phase);
  }, [durationMs, moving, phase]);

  return phase;
}
