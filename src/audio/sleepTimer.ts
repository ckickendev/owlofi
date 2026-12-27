import type { SleepTimerHours } from './types';

export const SLEEP_TIMER_OPTIONS: readonly SleepTimerHours[] = [0, 1, 2, 4, 8];
export const SLEEP_TIMER_FADE_SEC = 60;

const MS_PER_HOUR = 60 * 60 * 1000;

export function createSleepTimerEndAt(
  nowMs: number,
  hours: SleepTimerHours
): number | null {
  if (hours <= 0) {
    return null;
  }
  return nowMs + hours * MS_PER_HOUR;
}

export function getSleepTimerRemainingSec(
  endAtMs: number | null,
  nowMs: number
): number | null {
  if (endAtMs === null) {
    return null;
  }
  return Math.max(0, (endAtMs - nowMs) / 1000);
}

export function isSleepTimerExpired(
  endAtMs: number | null,
  nowMs: number
): boolean {
  if (endAtMs === null) {
    return false;
  }
  return nowMs >= endAtMs;
}

export interface SleepTimerSchedule {
  expired: boolean;
  fadeStartTime: number;
  stopTime: number;
  remainingSec: number;
}

export function computeSleepTimerSchedule(
  endAtMs: number,
  nowMs: number,
  contextCurrentTime: number,
  fadeSec: number = SLEEP_TIMER_FADE_SEC
): SleepTimerSchedule {
  const remainingSec = (endAtMs - nowMs) / 1000;
  if (remainingSec <= 0) {
    return {
      expired: true,
      fadeStartTime: contextCurrentTime,
      stopTime: contextCurrentTime,
      remainingSec: 0,
    };
  }

  const stopTime = contextCurrentTime + remainingSec;
  const fadeStartTime = Math.max(contextCurrentTime, stopTime - fadeSec);

  return {
    expired: false,
    fadeStartTime,
    stopTime,
    remainingSec,
  };
}
