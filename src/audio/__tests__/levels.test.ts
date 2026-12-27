import {
  DEFAULT_LAYER_LEVELS,
  MAX_LAYER_GAIN,
  clampSlider,
  sliderToGain,
} from '../levels';

describe('levels', () => {
  it('computes v * v * max gain for each layer', () => {
    expect(sliderToGain('music', 1)).toBeCloseTo(0.45, 6);
    expect(sliderToGain('pad', 1)).toBeCloseTo(0.25, 6);
    expect(sliderToGain('ambience', 1)).toBeCloseTo(0.2, 6);

    expect(sliderToGain('music', 0.5)).toBeCloseTo(0.25 * 0.45, 6);
    expect(sliderToGain('pad', 0.7)).toBeCloseTo(0.49 * 0.25, 6);
    expect(sliderToGain('ambience', 0.6)).toBeCloseTo(0.36 * 0.2, 6);
  });

  it('keeps total maximum gain at or below 0.9', () => {
    const sum = MAX_LAYER_GAIN.music + MAX_LAYER_GAIN.pad + MAX_LAYER_GAIN.ambience;
    expect(sum).toBeLessThanOrEqual(0.9 + 1e-9);
  });

  it('clamps out-of-range and non-finite slider values safely', () => {
    expect(clampSlider(-0.5)).toBe(0);
    expect(clampSlider(1.5)).toBe(1);
    expect(clampSlider(Number.NaN)).toBe(0);
    expect(sliderToGain('music', -1)).toBe(0);
    expect(sliderToGain('music', 2)).toBeCloseTo(0.45, 6);
  });

  it('matches default layer slider levels from PROJECT.md', () => {
    expect(DEFAULT_LAYER_LEVELS).toEqual({
      music: 0.7,
      pad: 0.7,
      ambience: 0.6,
    });
  });
});
