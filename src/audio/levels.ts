import type { LayerLevels, LayerName } from './types';

export const MAX_LAYER_GAIN: Readonly<Record<LayerName, number>> = {
  music: 0.45,
  pad: 0.25,
  ambience: 0.2,
};

export const DEFAULT_LAYER_LEVELS: Readonly<LayerLevels> = {
  music: 0.7,
  pad: 0.7,
  ambience: 0.6,
};

export const SLIDER_RAMP_SEC = 0.08;
export const START_FADE_SEC = 3.0;
export const STOP_FADE_SEC = 1.0;
export const SCENE_SWITCH_FADE_OUT_SEC = 0.8;
export const SCENE_SWITCH_FADE_IN_SEC = 1.5;

export function clampSlider(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

export function sliderToGain(layer: LayerName, value: number): number {
  const v = clampSlider(value);
  return v * v * MAX_LAYER_GAIN[layer];
}
