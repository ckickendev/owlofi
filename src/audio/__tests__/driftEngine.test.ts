import { AudioEngine } from '../AudioEngine';
import type {
  BackgroundCallbacks,
  BackgroundSessionController,
} from '../backgroundSession';
import { getDriftGains } from '../drift';
import { sliderToGain } from '../levels';
import { SessionLogger } from '../sessionLog';
import type { LayerName, PlaybackMode } from '../types';
import {
  type MockAudioContextInstance,
  type MockAudioParam,
  createMockAudioContext as mockCreateAudioContext,
  createTestScene,
} from './mockAudioApi';

let mockContexts: MockAudioContextInstance[] = [];
let mockFailDecode: ((asset: number) => boolean) | null = null;

jest.mock('react-native-audio-api', () => ({
  AudioContext: jest.fn().mockImplementation(() => {
    const ctx = mockCreateAudioContext(async (asset) => {
      if (mockFailDecode?.(asset)) {
        throw new Error('decode failed');
      }
      return {
        id: `buf-${asset}`,
        duration: 62,
        sampleRate: 48000,
        numberOfChannels: 2,
        length: 62 * 48000,
      };
    });
    mockContexts.push(ctx);
    return ctx;
  }),
}));

const T = 30 * 60;

async function setup(mode: PlaybackMode = 'chill') {
  const callbacks: { current: BackgroundCallbacks | null } = { current: null };
  const background: BackgroundSessionController = {
    attach: (cb) => {
      callbacks.current = cb;
    },
    detach: jest.fn(),
    activateSession: jest.fn(async () => undefined),
    deactivateSession: jest.fn(async () => undefined),
    showNotification: jest.fn(async () => undefined),
    hideNotification: jest.fn(async () => undefined),
    checkNotificationPermission: jest.fn(async () => 'Granted' as const),
    requestNotificationPermission: jest.fn(async () => 'Granted' as const),
  };
  let wallMs = 1_700_000_000_000;
  const stored = new Map<string, string>();
  const engine = new AudioEngine({
    resolveScene: () => createTestScene(),
    backgroundSession: background,
    sessionLogger: new SessionLogger({
      now: () => wallMs,
      storage: {
        getItem: async (k) => stored.get(k) ?? null,
        setItem: async (k, v) => {
          stored.set(k, v);
        },
      },
    }),
    now: () => wallMs,
    rng: () => 0,
  });
  await engine.start('rain-window', mode);
  const ctx = mockContexts[0];

  // Creation order: clock sink, timer, master, pad, ambience, music (user, drift).
  const timer = ctx.gains[1].gain;
  const master = ctx.gains[2].gain;
  const musicUser = ctx.gains[7].gain;
  const drift: Record<LayerName, MockAudioParam> = {
    pad: ctx.gains[4].gain,
    ambience: ctx.gains[6].gain,
    music: ctx.gains[8].gain,
  };
  const advance = (seconds: number) =>
    ctx.advanceAudioTime(seconds, (_t, delta) => {
      wallMs += delta * 1000;
    });
  const levels = (at = ctx.currentTime) => ({
    music: drift.music.valueAt(at),
    pad: drift.pad.valueAt(at),
    ambience: drift.ambience.valueAt(at),
  });
  const pause = async () => {
    const pausing = engine.pause();
    await advance(1.1);
    await pausing;
  };
  return {
    engine, ctx, callbacks, background, timer, master, musicUser, drift,
    advance, levels, pause,
    passWallTime: (ms: number) => {
      wallMs += ms;
    },
  };
}

async function flush() {
  for (let i = 0; i < 20; i++) {
    await Promise.resolve();
  }
}

function maxStep(param: MockAudioParam, from: number, to: number): number {
  let max = 0;
  for (let t = from; t < to; t += 0.05) {
    max = Math.max(max, Math.abs(param.valueAt(t + 0.05) - param.valueAt(t)));
  }
  return max;
}

function expectClose(
  actual: Record<LayerName, number>,
  expected: Record<LayerName, number>
) {
  for (const layer of ['music', 'pad', 'ambience'] as const) {
    expect(Math.abs(actual[layer] - expected[layer])).toBeLessThan(0.01);
  }
}

describe('Drift in the engine', () => {
  beforeEach(() => {
    mockContexts = [];
    mockFailDecode = null;
    jest.spyOn(console, 'info').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps the pad silent in Chill', async () => {
    const { engine, levels, advance } = await setup();
    await advance(600);
    expect(levels()).toEqual({ music: 1, pad: 0, ambience: 1 });
    expect(engine.getSnapshot().driftProgress).toBe(0);
  });

  it('follows the PROJECT.md table and never jumps', async () => {
    const { engine, ctx, drift, levels, advance } = await setup();
    await advance(1000);
    engine.goToSleep(30);
    const start = ctx.currentTime;

    for (const ratio of [0.1, 0.4, 0.55, 0.7, 0.85, 1]) {
      expectClose(levels(start + ratio * T), getDriftGains(ratio, 1));
    }
    for (const param of Object.values(drift)) {
      expect(maxStep(param, start - 1, start + T + 60)).toBeLessThan(0.002);
      // The native queue silently drops anything past 256 events.
      expect(param.pendingEventsAfter(start)).toBeLessThan(200);
    }
    expect(engine.getSnapshot().state).toBe('playing');
  });

  it('starts drifting straight away when started in Sleep', async () => {
    const { engine, advance } = await setup('sleep');
    await advance(0.5 * T);
    expect(engine.getSnapshot().driftProgress).toBeCloseTo(0.5, 3);
  });

  it('releases music, stops rotating, then releases the pad and keeps rain', async () => {
    const { engine, ctx, levels, advance } = await setup();
    engine.goToSleep(30);
    await advance(0.72 * T);

    const live = () =>
      ctx.sources.filter((s) => s.buffer !== null).map((s) => s.buffer?.id);
    expect(live()).toEqual(['buf-201', 'buf-301']);
    expect(engine.getSnapshot().currentTrackId).toBeNull();
    const { trackSwitchCount } = engine.getSnapshot();

    await advance(0.35 * T);
    expect(live()).toEqual(['buf-301']);
    expect(engine.getSnapshot().driftProgress).toBe(1);

    await advance(7 * 3600);
    expect(live()).toEqual(['buf-301']);
    expect(levels().ambience).toBeCloseTo(0.8, 6);
    expect(engine.getSnapshot()).toMatchObject({
      state: 'playing',
      trackSwitchCount,
    });
  });

  it('reloads the music and fades it in over 5 seconds', async () => {
    const { engine, ctx, levels, advance } = await setup();
    engine.goToSleep(30);
    await advance(1.1 * T);
    const gainsBefore = ctx.gains.length;

    engine.backToMusic();
    await advance(0.01);
    const music = ctx.gains[gainsBefore + 1].gain;
    const pressed = ctx.currentTime;
    expect(music.valueAt(pressed)).toBeLessThan(0.01);
    expect(music.valueAt(pressed + 2.5)).toBeCloseTo(0.5, 1);
    expect(music.valueAt(pressed + 5)).toBeCloseTo(1, 2);
    expect(levels(pressed + 6).ambience).toBeCloseTo(1, 6);
    expect(engine.getSnapshot()).toMatchObject({
      mode: 'chill',
      driftProgress: 0,
      currentTrackId: 'rain-window-m1',
    });

    const switches = engine.getSnapshot().trackSwitchCount;
    await advance(120);
    expect(engine.getSnapshot().trackSwitchCount).toBeGreaterThan(switches);
  });

  it('keeps rain playing and allows a retry when music cannot be reloaded', async () => {
    const { engine, advance } = await setup();
    engine.goToSleep(30);
    await advance(1.1 * T);
    mockFailDecode = (asset) => asset < 200;
    engine.backToMusic();
    await advance(1);
    expect(engine.getSnapshot().state).toBe('playing');
    expect(engine.getSnapshot().errorMessage).toContain('music');

    mockFailDecode = null;
    engine.backToMusic();
    await advance(1);
    expect(engine.getSnapshot()).toMatchObject({
      currentTrackId: 'rain-window-m1',
      errorMessage: null,
    });
  });

  it('is not disturbed by the sliders', async () => {
    const { engine, ctx, drift, musicUser, advance } = await setup();
    engine.goToSleep(30);
    const start = ctx.currentTime;
    await advance(300);
    const expected = drift.music.valueAt(start + 600);
    engine.setLevel('music', 0.2);
    engine.setLevel('pad', 1);
    expect(drift.music.valueAt(start + 600)).toBe(expected);
    await advance(1);
    expect(musicUser.valueAt(ctx.currentTime)).toBeCloseTo(
      sliderToGain('music', 0.2),
      6
    );
  });

  it('leaves no old schedule after switching modes many times', async () => {
    const { engine, ctx, drift, levels, advance } = await setup();
    const begin = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      engine.goToSleep(30);
      await advance(400);
      engine.backToMusic();
      await advance(i % 2 === 0 ? 2 : 30);
    }
    await advance(10);
    for (const param of Object.values(drift)) {
      expect(param.pendingEventsAfter(ctx.currentTime)).toBe(0);
      expect(maxStep(param, begin, ctx.currentTime)).toBeLessThan(0.02);
    }
    await advance(2 * T);
    expect(levels()).toEqual({ music: 1, pad: 0, ambience: 1 });
    expect(engine.getSnapshot().currentTrackId).not.toBeNull();
  });

  it('continues from the same place after a 10 minute pause', async () => {
    const { engine, ctx, levels, advance, pause, passWallTime, drift } =
      await setup();
    engine.goToSleep(30);
    await advance(0.5 * T);
    await pause();
    const before = engine.getSnapshot().driftProgress;
    passWallTime(10 * 60_000);
    await engine.resume();

    expect(engine.getSnapshot().driftProgress).toBeCloseTo(before, 6);
    const resumed = ctx.currentTime;
    expect(maxStep(drift.music, resumed - 2, resumed + 60)).toBeLessThan(0.002);
    await advance(0.1 * T);
    expectClose(levels(), getDriftGains(0.6, 1));
    await advance(0.15 * T);
    expect(engine.getSnapshot().currentTrackId).toBeNull();
  });

  it('continues after an interruption and after headphones are unplugged', async () => {
    const { engine, callbacks, advance } = await setup();
    engine.goToSleep(30);
    await advance(0.3 * T);
    callbacks.current?.onInterruption({ type: 'began', shouldResume: false });
    await flush();
    expect(engine.getSnapshot().state).toBe('interrupted');
    callbacks.current?.onInterruption({ type: 'ended', shouldResume: true });
    await flush();
    await advance(0.1 * T);
    expect(engine.getSnapshot().driftProgress).toBeCloseTo(0.4, 2);

    callbacks.current?.onRouteChange({ reason: 'OldDeviceUnavailable' });
    await flush();
    expect(engine.getSnapshot().state).toBe('paused');
    await engine.resume();
    await advance(0.1 * T);
    expect(engine.getSnapshot().driftProgress).toBeCloseTo(0.5, 2);
  });

  it('applies a mode chosen while paused once playback resumes', async () => {
    const { engine, advance, pause } = await setup();
    await advance(60);
    await pause();
    engine.goToSleep(45);
    expect(engine.getSnapshot()).toMatchObject({ mode: 'sleep', driftProgress: 0 });
    await engine.resume();
    await advance(0.2 * 45 * 60);
    expect(engine.getSnapshot().driftProgress).toBeCloseTo(0.2, 3);
  });

  it('changes duration mid-drift without a jump', async () => {
    const { engine, ctx, drift, levels, advance } = await setup();
    engine.goToSleep(30);
    await advance(0.5 * T);
    engine.setDriftMinutes(60);
    const changed = ctx.currentTime;
    expect(engine.getSnapshot().driftProgress).toBeCloseTo(0.5, 6);
    for (const param of Object.values(drift)) {
      expect(maxStep(param, changed - 5, changed + 600)).toBeLessThan(0.002);
    }
    await advance(0.1 * 3600);
    expectClose(levels(), getDriftGains(0.6, 1));
  });

  it('still fades out and stops when the sleep timer ends before Drift', async () => {
    const { engine, ctx, timer, advance } = await setup();
    engine.setSleepTimer(1);
    const start = ctx.currentTime;
    await advance(1800);
    engine.goToSleep(60);
    await advance(1770);
    expect(engine.getSnapshot().driftProgress).toBeLessThan(0.7);
    expect(timer.valueAt(start + 3570)).toBeCloseTo(0.5, 2);
    expect(maxStep(timer, start + 3500, start + 3600)).toBeLessThan(0.002);
    await advance(40);
    expect(engine.getSnapshot().state).toBe('idle');
    expect((await engine.getSessionLogs())[0].reason).toBe('timer');
    expect(ctx.sources.every((s) => s.buffer === null)).toBe(true);
  });

  it('plays a 30 minute Drift in 60 seconds in preview', async () => {
    const { engine, ctx, levels, advance } = await setup();
    engine.setDriftPreview(true);
    engine.goToSleep(30);
    const start = ctx.currentTime;
    expectClose(levels(start + 24), getDriftGains(0.4, 1));
    await advance(62);
    expect(engine.getSnapshot().driftProgress).toBe(1);
    expect(ctx.sources.filter((s) => s.buffer !== null)).toHaveLength(1);
  });

  it('fades out over a full second even after hours of playback', async () => {
    const { ctx, master, advance, pause } = await setup();
    await advance(3 * 3600);
    const pressed = ctx.currentTime;
    await pause();
    expect(master.valueAt(pressed)).toBeCloseTo(1, 6);
    expect(master.valueAt(pressed + 0.5)).toBeCloseTo(0.5, 6);
    expect(master.valueAt(pressed + 1)).toBe(0);
  });
});
