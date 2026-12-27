import type { DriftDurationMinutes, LayerName, PlaybackMode } from './types';

export interface DriftGains {
  music: number;
  pad: number;
  ambience: number;
}

export const DEFAULT_DRIFT_MINUTES: DriftDurationMinutes = 30;
export const DRIFT_DURATION_OPTIONS: readonly DriftDurationMinutes[] = [30, 45, 60];

interface DriftKeyframe {
  ratio: number;
  gains: DriftGains;
}

const SLEEP_KEYFRAMES: readonly DriftKeyframe[] = [
  { ratio: 0.0, gains: { music: 1.0, pad: 0.0, ambience: 1.0 } },
  { ratio: 0.4, gains: { music: 0.7, pad: 0.6, ambience: 1.0 } },
  { ratio: 0.7, gains: { music: 0.0, pad: 1.0, ambience: 0.9 } },
  { ratio: 1.0, gains: { music: 0.0, pad: 0.0, ambience: 0.8 } },
];

const CHILL_GAINS: Readonly<DriftGains> = {
  music: 1.0,
  pad: 0.0,
  ambience: 1.0,
};

function smoothLerp(a: number, b: number, u: number): number {
  const clamped = Math.max(0, Math.min(1, u));
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * clamped);
  return a + (b - a) * eased;
}

export function getDriftGains(
  elapsedSec: number,
  durationSec: number,
  mode: PlaybackMode = 'sleep'
): DriftGains {
  if (mode === 'chill') {
    return { ...CHILL_GAINS };
  }

  if (durationSec <= 0) {
    return { ...SLEEP_KEYFRAMES[SLEEP_KEYFRAMES.length - 1].gains };
  }

  const ratio = Math.max(0, elapsedSec / durationSec);

  if (ratio <= 0) {
    return { ...SLEEP_KEYFRAMES[0].gains };
  }

  const last = SLEEP_KEYFRAMES[SLEEP_KEYFRAMES.length - 1];
  if (ratio >= last.ratio) {
    return { ...last.gains };
  }

  for (let i = 0; i < SLEEP_KEYFRAMES.length - 1; i++) {
    const start = SLEEP_KEYFRAMES[i];
    const end = SLEEP_KEYFRAMES[i + 1];
    if (ratio >= start.ratio && ratio <= end.ratio) {
      const u = (ratio - start.ratio) / (end.ratio - start.ratio);
      return {
        music: smoothLerp(start.gains.music, end.gains.music, u),
        pad: smoothLerp(start.gains.pad, end.gains.pad, u),
        ambience: smoothLerp(start.gains.ambience, end.gains.ambience, u),
      };
    }
  }

  return { ...last.gains };
}

export function sampleDriftCurve(
  layer: LayerName,
  startElapsedSec: number,
  durationSec: number,
  sampleCount: number = 128
): Float32Array {
  const count = Math.max(2, Math.floor(sampleCount));
  const remainingSec = Math.max(0, durationSec - startElapsedSec);
  const values = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const t = startElapsedSec + (remainingSec * i) / (count - 1);
    values[i] = getDriftGains(t, durationSec, 'sleep')[layer];
  }

  return values;
}
