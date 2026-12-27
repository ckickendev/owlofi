import type { AudioContext, AudioNode } from 'react-native-audio-api';
import { AudioContextClock } from '../audioClock';
import {
  CROSSFADE_SEC,
  TrackRotator,
  pickNextTrackIndex,
} from '../trackRotation';
import { createMockAudioContext, createTestScene } from './mockAudioApi';

describe('trackRotation', () => {
  it('never picks the immediately preceding track index when count > 1', () => {
    for (let current = 0; current < 3; current++) {
      for (let step = 0; step < 30; step++) {
        const next = pickNextTrackIndex(3, current, () => (step % 10) / 10);
        expect(next).not.toBe(current);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(3);
      }
    }
  });

  it('keeps the current track playing when decoding the next track fails', async () => {
    const scene = createTestScene();
    const ctx = createMockAudioContext(async (asset) => {
      if (asset !== scene.music[0].assetModule) {
        throw new Error('decode failed');
      }
      return {
        id: `buf-${asset}`,
        duration: 50,
        sampleRate: 48000,
        numberOfChannels: 2,
        length: 50 * 48000,
      };
    });
    await ctx.resume();
    const clock = new AudioContextClock(ctx as unknown as AudioContext);

    const changed: string[] = [];
    const rotator = new TrackRotator({
      context: ctx as unknown as AudioContext,
      clock,
      destination: ctx.destination as unknown as AudioNode,
      tracks: scene.music,
      initialUserGain: 0.3,
      initialDriftGain: 1.0,
      onTrackChange: (spec) => changed.push(spec.id),
      rng: () => 0,
    });

    await rotator.start();
    expect(changed).toEqual(['rain-window-m1']);
    expect(ctx.sources).toHaveLength(1);
    const firstSource = ctx.sources[0];
    expect(firstSource.loop).toBe(true);

    const switched = await rotator.triggerNextTrack();
    expect(switched).toBe(false);
    expect(rotator.getCurrentTrack()?.id).toBe('rain-window-m1');
    expect(firstSource.stop).not.toHaveBeenCalled();
    expect(firstSource.buffer).not.toBeNull();

    rotator.dispose();
    clock.dispose();
  });

  it('crossfades to a different track and releases the old buffer once finished', async () => {
    const scene = createTestScene();
    const ctx = createMockAudioContext();
    await ctx.resume();
    const clock = new AudioContextClock(ctx as unknown as AudioContext);
    const changed: string[] = [];

    const rotator = new TrackRotator({
      context: ctx as unknown as AudioContext,
      clock,
      destination: ctx.destination as unknown as AudioNode,
      tracks: scene.music,
      initialUserGain: 0.3,
      initialDriftGain: 1.0,
      onTrackChange: (spec) => changed.push(spec.id),
      rng: () => 0,
    });

    await rotator.start();
    const firstSource = ctx.sources[0];

    const switched = await rotator.triggerNextTrack();
    expect(switched).toBe(true);
    expect(changed).toEqual(['rain-window-m1', 'rain-window-m2']);
    expect(ctx.sources).toHaveLength(2);
    expect(firstSource.stop).toHaveBeenCalledWith(CROSSFADE_SEC);
    expect(rotator.getActiveSlotBuffersCount()).toBe(2);

    // Advance AudioContext clock through crossfade end
    await ctx.advanceAudioTime(CROSSFADE_SEC + 0.1);
    expect(firstSource.buffer).toBeNull();
    expect(firstSource.disconnect).toHaveBeenCalled();
    expect(rotator.getActiveSlotBuffersCount()).toBe(1);

    rotator.dispose();
    clock.dispose();
  });

  it('pre-schedules next track crossfade on the AudioContext clock ahead of transition', async () => {
    const scene = createTestScene();
    const ctx = createMockAudioContext();
    await ctx.resume();
    const clock = new AudioContextClock(ctx as unknown as AudioContext);
    const changed: string[] = [];

    const rotator = new TrackRotator({
      context: ctx as unknown as AudioContext,
      clock,
      destination: ctx.destination as unknown as AudioNode,
      tracks: scene.music,
      initialUserGain: 0.3,
      initialDriftGain: 1.0,
      onTrackChange: (spec) => changed.push(spec.id),
      rng: () => 0,
    });

    await rotator.start(0);
    // Track 1 has L=48s -> planned fadeStart = 42s -> preload fires at 22s via AudioClock
    await ctx.advanceAudioTime(22);

    expect(ctx.sources).toHaveLength(2);
    expect(ctx.sources[1].startedAt).toBe(42);
    expect(ctx.sources[0].stoppedAt).toBe(42 + CROSSFADE_SEC);

    // Advance to t=48s -> old track ends, track 2 promoted, track 1 buffer freed
    await ctx.advanceAudioTime(26.1);
    expect(changed).toEqual(['rain-window-m1', 'rain-window-m2']);
    expect(ctx.sources[0].buffer).toBeNull();

    rotator.dispose();
    clock.dispose();
  });
});
