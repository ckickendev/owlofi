import type { PermissionStatus } from 'react-native-audio-api';
import { AudioEngine } from '../AudioEngine';
import type {
  BackgroundCallbacks,
  BackgroundSessionController,
  InterruptionEvent,
  RouteChangeEvent,
} from '../backgroundSession';
import {
  HEARTBEAT_INTERVAL_SEC,
  type KeyValueStorage,
  SessionLogger,
} from '../sessionLog';
import {
  type MockAudioContextInstance,
  createMockAudioContext as mockCreateAudioContext,
  createTestScene,
} from './mockAudioApi';

let mockContexts: MockAudioContextInstance[] = [];

jest.mock('react-native-audio-api', () => ({
  AudioContext: jest.fn().mockImplementation(() => {
    const ctx = mockCreateAudioContext();
    mockContexts.push(ctx);
    return ctx;
  }),
  AudioManager: {
    setSystemOptions: jest.fn(),
    observeAudioInterruptions: jest.fn(),
    addSystemEventListener: jest.fn(() => ({ remove: jest.fn() })),
    setAudioSessionActivity: jest.fn(async () => undefined),
    checkNotificationPermissions: jest.fn(async () => 'Granted'),
    requestNotificationPermissions: jest.fn(async () => 'Granted'),
  },
  PlaybackNotificationManager: {
    show: jest.fn(async () => undefined),
    hide: jest.fn(async () => undefined),
    enableControl: jest.fn(async () => undefined),
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

function createFakeBackgroundSession(
  permission: PermissionStatus = 'Granted'
): BackgroundSessionController & {
  callbacks: BackgroundCallbacks | null;
  showCalls: { sceneName: string; mode: string; state: string }[];
  hideCount: number;
  triggerInterruption: (e: InterruptionEvent) => void;
  triggerRouteChange: (e: RouteChangeEvent) => void;
} {
  const controller = {
    callbacks: null as BackgroundCallbacks | null,
    showCalls: [] as { sceneName: string; mode: string; state: string }[],
    hideCount: 0,
    attach(cb: BackgroundCallbacks) {
      controller.callbacks = cb;
    },
    detach() {
      controller.callbacks = null;
    },
    activateSession: jest.fn(async () => undefined),
    deactivateSession: jest.fn(async () => undefined),
    showNotification: jest.fn(async (info) => {
      controller.showCalls.push(info);
    }),
    hideNotification: jest.fn(async () => {
      controller.hideCount += 1;
    }),
    checkNotificationPermission: jest.fn(async () => permission),
    requestNotificationPermission: jest.fn(async () => permission),
    triggerInterruption(e: InterruptionEvent) {
      controller.callbacks?.onInterruption(e);
    },
    triggerRouteChange(e: RouteChangeEvent) {
      controller.callbacks?.onRouteChange(e);
    },
  };
  return controller;
}

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => {
      map.set(k, v);
    },
  };
}

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 20; i++) {
    await Promise.resolve();
  }
}

describe('Background playback when Android JavaTimerManager freezes setTimeout/setInterval', () => {
  const realSetTimeout = globalThis.setTimeout;
  const realClearTimeout = globalThis.clearTimeout;
  const realSetInterval = globalThis.setInterval;
  const realClearInterval = globalThis.clearInterval;

  let frozenTimeoutCalls = 0;
  let frozenIntervalCalls = 0;

  beforeEach(() => {
    jest.clearAllMocks();
    mockContexts = [];
    frozenTimeoutCalls = 0;
    frozenIntervalCalls = 0;

    // Simulate Android Activity pause: setTimeout and setInterval NEVER fire
    globalThis.setTimeout = jest.fn(() => {
      frozenTimeoutCalls += 1;
      return 1 as unknown as ReturnType<typeof setTimeout>;
    }) as unknown as typeof setTimeout;
    globalThis.clearTimeout = jest.fn() as unknown as typeof clearTimeout;
    globalThis.setInterval = jest.fn(() => {
      frozenIntervalCalls += 1;
      return 1 as unknown as ReturnType<typeof setInterval>;
    }) as unknown as typeof setInterval;
    globalThis.clearInterval = jest.fn() as unknown as typeof clearInterval;
  });

  afterEach(() => {
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
    globalThis.setInterval = realSetInterval;
    globalThis.clearInterval = realClearInterval;
  });

  it('rotates at least 5 tracks and records heartbeats with JS timers completely frozen', async () => {
    let wallClockMs = 1_700_000_000_000;
    const bg = createFakeBackgroundSession();
    const logger = new SessionLogger({
      storage: createMemoryStorage(),
      now: () => wallClockMs,
    });

    const trackHistory: string[] = [];
    let rngStep = 0;
    const engine = new AudioEngine({
      resolveScene: (id) => createTestScene(id === 'campfire' ? 'campfire' : 'rain-window'),
      backgroundSession: bg,
      sessionLogger: logger,
      now: () => wallClockMs,
      rng: () => {
        const val = (rngStep % 2) * 0.5;
        rngStep += 1;
        return val;
      },
    });

    engine.subscribe((snap) => {
      if (
        snap.currentTrackId &&
        trackHistory[trackHistory.length - 1] !== snap.currentTrackId
      ) {
        trackHistory.push(snap.currentTrackId);
      }
    });

    await engine.start('rain-window', 'chill');
    const ctx = mockContexts[0];
    expect(ctx.state).toBe('running');

    // Advance 320 seconds strictly on AudioContext clock (zero JS timers run)
    await ctx.advanceAudioTime(320, (_newTime, delta) => {
      wallClockMs += Math.round(delta * 1000);
    });

    expect(engine.getSnapshot().trackSwitchCount).toBeGreaterThanOrEqual(5);
    expect(trackHistory.length).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < trackHistory.length; i++) {
      expect(trackHistory[i]).not.toBe(trackHistory[i - 1]);
    }

    // Verify heartbeats were recorded every 60s
    const logs = await logger.getSessions();
    expect(logs).toHaveLength(1);
    expect(logs[0].endedAt).toBeNull();
    expect(logs[0].lastHeartbeatAt).toBeGreaterThanOrEqual(
      1_700_000_000_000 + HEARTBEAT_INTERVAL_SEC * 5 * 1000 - 1000
    );
    expect(logs[0].trackSwitches).toBeGreaterThanOrEqual(5);

    // Zero JS timers were even scheduled by AudioEngine / TrackRotator / SessionLogger
    expect(frozenTimeoutCalls).toBe(0);
    expect(frozenIntervalCalls).toBe(0);

    // Stop fades out via AudioContext clock (1s) and cleans up
    const stopPromise = engine.stop();
    await ctx.advanceAudioTime(1.5, (_newTime, delta) => {
      wallClockMs += Math.round(delta * 1000);
    });
    await stopPromise;

    expect(engine.getSnapshot().state).toBe('idle');
    expect(
      ctx.constantSources.every((src) => src.onended === null)
    ).toBe(true);
  });

  it('handles notification Pause/Play with 1s fade and never blocks stop() when suspended', async () => {
    let wallClockMs = 1_700_000_000_000;
    const bg = createFakeBackgroundSession();
    const logger = new SessionLogger({
      storage: createMemoryStorage(),
      now: () => wallClockMs,
    });

    const engine = new AudioEngine({
      resolveScene: (id) => createTestScene(id === 'campfire' ? 'campfire' : 'rain-window'),
      backgroundSession: bg,
      sessionLogger: logger,
      now: () => wallClockMs,
      fadeDurations: { startSec: 3, stopSec: 1 },
    });

    await engine.start('rain-window', 'chill');
    const ctx = mockContexts[0];
    expect(engine.getSnapshot().state).toBe('playing');

    // Trigger Pause from media notification while JS timers are frozen
    bg.callbacks?.onPause();
    await flushMicrotasks();

    // Advance 1s on AudioContext clock to complete fadeMasterAndWait(0, 1.0)
    await ctx.advanceAudioTime(1.1, (_newTime, delta) => {
      wallClockMs += Math.round(delta * 1000);
    });

    expect(engine.getSnapshot().state).toBe('paused');
    expect(ctx.state).toBe('suspended');
    expect(bg.showCalls[bg.showCalls.length - 1]?.state).toBe('paused');
    // All pending audio-clock timers cancelled when paused
    expect(ctx.constantSources.every((src) => src.onended === null)).toBe(true);

    // Trigger Play from media notification while JS timers are frozen
    bg.callbacks?.onPlay();
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('playing');
    expect(ctx.state).toBe('running');
    expect(bg.showCalls[bg.showCalls.length - 1]?.state).toBe('playing');

    // Verify playback continues rotating tracks and recording heartbeats after resume
    await ctx.advanceAudioTime(130, (_newTime, delta) => {
      wallClockMs += Math.round(delta * 1000);
    });
    expect(engine.getSnapshot().trackSwitchCount).toBeGreaterThanOrEqual(2);
    const logsWhileRunning = await logger.getSessions();
    expect(logsWhileRunning[0].lastHeartbeatAt).toBeGreaterThan(
      1_700_000_060_000
    );

    // Pause again, then call stop() while context is already suspended ->
    // MUST NOT wait on AudioClock (returns immediately!)
    bg.callbacks?.onPause();
    await ctx.advanceAudioTime(1.1);
    expect(ctx.state).toBe('suspended');

    await engine.stop();
    expect(engine.getSnapshot().state).toBe('idle');
    expect(bg.hideCount).toBeGreaterThanOrEqual(1);
    expect(frozenTimeoutCalls).toBe(0);
    expect(frozenIntervalCalls).toBe(0);
  });

  it('completes 1h sleep timer to idle, hides notification, and logs reason timer with JS timers frozen', async () => {
    let wallClockMs = 1_700_000_000_000;
    const bg = createFakeBackgroundSession();
    const logger = new SessionLogger({
      storage: createMemoryStorage(),
      now: () => wallClockMs,
    });

    const engine = new AudioEngine({
      resolveScene: (id) => createTestScene(id === 'campfire' ? 'campfire' : 'rain-window'),
      backgroundSession: bg,
      sessionLogger: logger,
      now: () => wallClockMs,
      fadeDurations: { startSec: 3, stopSec: 1 },
    });

    engine.setSleepTimer(1);
    await engine.start('rain-window', 'sleep');
    const ctx = mockContexts[0];

    // Advance full 1 hour on AudioContext clock while JS timers never fire
    await ctx.advanceAudioTime(3605, (_newTime, delta) => {
      wallClockMs += Math.round(delta * 1000);
    });

    expect(engine.getSnapshot().state).toBe('idle');
    expect(bg.hideCount).toBeGreaterThanOrEqual(1);
    expect(ctx.state).toBe('closed');

    const logs = await logger.getSessions();
    expect(logs[0]?.reason).toBe('timer');
    expect(logs[0]?.trackSwitches).toBeGreaterThanOrEqual(5);
    expect(frozenTimeoutCalls).toBe(0);
    expect(frozenIntervalCalls).toBe(0);
  });

  it('cleans up old AudioClock sources on scene switch while JS timers are frozen', async () => {
    let wallClockMs = 1_700_000_000_000;
    const bg = createFakeBackgroundSession();
    const logger = new SessionLogger({
      storage: createMemoryStorage(),
      now: () => wallClockMs,
    });

    const engine = new AudioEngine({
      resolveScene: (id) => createTestScene(id === 'campfire' ? 'campfire' : 'rain-window'),
      backgroundSession: bg,
      sessionLogger: logger,
      now: () => wallClockMs,
      fadeDurations: {
        startSec: 3,
        stopSec: 1,
        sceneSwitchOutSec: 0.8,
        sceneSwitchInSec: 1.5,
      },
    });

    await engine.start('rain-window', 'chill');
    const firstCtx = mockContexts[0];

    const switchPromise = engine.start('campfire', 'chill');
    await firstCtx.advanceAudioTime(1.0, (_t, delta) => {
      wallClockMs += Math.round(delta * 1000);
    });
    await switchPromise;

    expect(mockContexts).toHaveLength(2);
    expect(firstCtx.state).toBe('closed');
    expect(firstCtx.constantSources.every((src) => src.onended === null)).toBe(
      true
    );
    expect(engine.getSnapshot().sceneId).toBe('campfire');
    expect(engine.getSnapshot().state).toBe('playing');

    const stopPromise = engine.stop();
    await mockContexts[1].advanceAudioTime(1.2);
    await stopPromise;
    expect(engine.getSnapshot().state).toBe('idle');
  });
});
