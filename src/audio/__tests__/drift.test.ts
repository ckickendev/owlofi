import { getDriftGains, sampleDriftCurve } from '../drift';

describe('drift curve', () => {
  const T = 30 * 60; // 1800 seconds

  it('matches exact target gains at 0, 0.4T, 0.7T, T, and after T', () => {
    expect(getDriftGains(0, T, 'sleep')).toEqual({
      music: 1.0,
      pad: 0.0,
      ambience: 1.0,
    });

    const at04 = getDriftGains(0.4 * T, T, 'sleep');
    expect(at04.music).toBeCloseTo(0.7, 6);
    expect(at04.pad).toBeCloseTo(0.6, 6);
    expect(at04.ambience).toBeCloseTo(1.0, 6);

    const at07 = getDriftGains(0.7 * T, T, 'sleep');
    expect(at07.music).toBeCloseTo(0.0, 6);
    expect(at07.pad).toBeCloseTo(1.0, 6);
    expect(at07.ambience).toBeCloseTo(0.9, 6);

    const atT = getDriftGains(T, T, 'sleep');
    expect(atT.music).toBeCloseTo(0.0, 6);
    expect(atT.pad).toBeCloseTo(0.0, 6);
    expect(atT.ambience).toBeCloseTo(0.8, 6);

    const afterT = getDriftGains(2.5 * T, T, 'sleep');
    expect(afterT.music).toBeCloseTo(0.0, 6);
    expect(afterT.pad).toBeCloseTo(0.0, 6);
    expect(afterT.ambience).toBeCloseTo(0.8, 6);
  });

  it('interpolates smoothly between keyframes without overshooting', () => {
    const mid = getDriftGains(0.2 * T, T, 'sleep');
    expect(mid.music).toBeGreaterThan(0.7);
    expect(mid.music).toBeLessThan(1.0);
    expect(mid.pad).toBeGreaterThan(0.0);
    expect(mid.pad).toBeLessThan(0.6);
    expect(mid.ambience).toBeCloseTo(1.0, 6);
  });

  it('keeps Chill mode fixed at music=1, pad=0, ambience=1', () => {
    expect(getDriftGains(0.5 * T, T, 'chill')).toEqual({
      music: 1.0,
      pad: 0.0,
      ambience: 1.0,
    });
  });

  it('samples a Float32Array curve starting at elapsed time and ending at T', () => {
    const curve = sampleDriftCurve('music', 0, T, 11);
    expect(curve).toBeInstanceOf(Float32Array);
    expect(curve.length).toBe(11);
    expect(curve[0]).toBeCloseTo(1.0, 5);
    expect(curve[10]).toBeCloseTo(0.0, 5);
  });
});
