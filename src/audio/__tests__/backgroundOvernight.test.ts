import type { PermissionStatus } from 'react-native-audio-api';
import { AudioEngine } from '../AudioEngine';
import type {
  BackgroundCallbacks,
  BackgroundSessionController,
  InterruptionEvent,
  RouteChangeEvent,
} from '../backgroundSession';
import { type KeyValueStorage, SessionLogger } from '../sessionLog';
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

describe('AudioEngine Sprint 2 (background, interruptions, routeChange, sleep timer)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockContexts = [];
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('resumes after interruption only when shouldResume is true', async () => {
    const bg = createFakeBackgroundSession();
    const engine = new AudioEngine({
      resolveScene: () => createTestScene(),
      backgroundSession: bg,
      sessionLogger: new SessionLogger({ storage: createMemoryStorage() }),
      fadeDurations: { startSec: 0, stopSec: 0 },
    });

    await engine.start('rain-window', 'chill');
    expect(engine.getSnapshot().state).toBe('playing');

    // Interruption begins -> interrupted
    bg.triggerInterruption({ type: 'began', shouldResume: false });
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('interrupted');

    // Interruption ends with shouldResume=false -> MUST NOT resume
    bg.triggerInterruption({ type: 'ended', shouldResume: false });
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('interrupted');

    // Interruption ends with shouldResume=true -> resumes playing
    bg.triggerInterruption({ type: 'ended', shouldResume: true });
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('playing');

    await engine.stop();
  });

  it('does not auto-resume if user pressed pause or stop during interruption', async () => {
    const bg = createFakeBackgroundSession();
    const engine = new AudioEngine({
      resolveScene: () => createTestScene(),
      backgroundSession: bg,
      sessionLogger: new SessionLogger({ storage: createMemoryStorage() }),
      fadeDurations: { startSec: 0, stopSec: 0 },
    });

    // Case 1: user pauses during interruption
    await engine.start('rain-window', 'chill');
    bg.triggerInterruption({ type: 'began', shouldResume: false });
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('interrupted');

    await engine.pause();
    expect(engine.getSnapshot().state).toBe('paused');

    bg.triggerInterruption({ type: 'ended', shouldResume: true });
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('paused');

    // Case 2: user stops during interruption
    await engine.resume();
    bg.triggerInterruption({ type: 'began', shouldResume: false });
    await flushMicrotasks();
    await engine.stop();
    expect(engine.getSnapshot().state).toBe('idle');

    bg.triggerInterruption({ type: 'ended', shouldResume: true });
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('idle');
  });

  it('immediately pauses when headphones are unplugged (OldDeviceUnavailable)', async () => {
    const bg = createFakeBackgroundSession();
    const engine = new AudioEngine({
      resolveScene: () => createTestScene(),
      backgroundSession: bg,
      sessionLogger: new SessionLogger({ storage: createMemoryStorage() }),
      fadeDurations: { startSec: 0, stopSec: 0 },
    });

    await engine.start('rain-window', 'chill');
    expect(engine.getSnapshot().state).toBe('playing');

    bg.triggerRouteChange({ reason: 'OldDeviceUnavailable' });
    await flushMicrotasks();

    expect(engine.getSnapshot().state).toBe('paused');
    expect(mockContexts[0].suspend).toHaveBeenCalled();
    expect(bg.showCalls[bg.showCalls.length - 1]?.state).toBe('paused');

    await engine.stop();
  });

  it('keeps original endAt after a 10-minute interruption on a 1h sleep timer', async () => {
    let wallClockMs = 1_700_000_000_000;
    const bg = createFakeBackgroundSession();
    const logger = new SessionLogger({
      storage: createMemoryStorage(),
      now: () => wallClockMs,
    });
    const engine = new AudioEngine({
      resolveScene: () => createTestScene(),
      backgroundSession: bg,
      sessionLogger: logger,
      now: () => wallClockMs,
      fadeDurations: { startSec: 0, stopSec: 0 },
    });

    engine.setSleepTimer(1);
    await engine.start('rain-window', 'sleep');

    const expectedEndAt = wallClockMs + 3_600_000;
    expect(engine.getSnapshot().sleepTimerEndAtMs).toBe(expectedEndAt);

    // 10 minutes pass, interruption begins
    wallClockMs += 10 * 60_000;
    mockContexts[0].currentTime = 600;
    bg.triggerInterruption({ type: 'began', shouldResume: false });
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('interrupted');

    // 10-minute interruption ends -> 40 minutes (2400s) left until original endAt
    wallClockMs += 10 * 60_000;
    bg.triggerInterruption({ type: 'ended', shouldResume: true });
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('playing');
    expect(engine.getSnapshot().sleepTimerEndAtMs).toBe(expectedEndAt);

    // timerGain is gains[0] (created first in AudioEngine.start)
    const timerGain = mockContexts[0].gains[0].gain;
    expect(timerGain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      0.0,
      600 + 2400
    );

    // Advance wall clock and timers to original endAt -> stops cleanly & hides notification
    wallClockMs = expectedEndAt;
    jest.advanceTimersByTime(2400 * 1000);
    await flushMicrotasks();

    expect(engine.getSnapshot().state).toBe('idle');
    expect(bg.hideCount).toBeGreaterThanOrEqual(1);
    const logs = await logger.getSessions();
    expect(logs[0]?.reason).toBe('timer');
  });

  it('does not resume when sleep timer endAt has already passed during interruption', async () => {
    let wallClockMs = 1_700_000_000_000;
    const bg = createFakeBackgroundSession();
    const logger = new SessionLogger({
      storage: createMemoryStorage(),
      now: () => wallClockMs,
    });
    const engine = new AudioEngine({
      resolveScene: () => createTestScene(),
      backgroundSession: bg,
      sessionLogger: logger,
      now: () => wallClockMs,
      fadeDurations: { startSec: 0, stopSec: 0 },
    });

    engine.setSleepTimer(1);
    await engine.start('rain-window', 'sleep');

    // Interruption begins at 50m
    wallClockMs += 50 * 60_000;
    bg.triggerInterruption({ type: 'began', shouldResume: false });
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('interrupted');

    // Interruption ends at 65m (5m past endAt) with shouldResume=true
    wallClockMs += 15 * 60_000;
    bg.triggerInterruption({ type: 'ended', shouldResume: true });
    await flushMicrotasks();

    expect(engine.getSnapshot().state).toBe('idle');
    expect(bg.hideCount).toBeGreaterThanOrEqual(1);
    const logs = await logger.getSessions();
    expect(logs[0]?.reason).toBe('timer');
  });

  it('syncs media notification play/pause actions back into engine state', async () => {
    const bg = createFakeBackgroundSession();
    const engine = new AudioEngine({
      resolveScene: () => createTestScene(),
      backgroundSession: bg,
      sessionLogger: new SessionLogger({ storage: createMemoryStorage() }),
      fadeDurations: { startSec: 0, stopSec: 0 },
    });

    await engine.start('rain-window', 'chill');
    expect(bg.showCalls[bg.showCalls.length - 1]).toEqual({
      sceneName: 'Rain on the Window',
      mode: 'chill',
      state: 'playing',
    });

    bg.callbacks?.onPause();
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('paused');
    expect(bg.showCalls[bg.showCalls.length - 1]?.state).toBe('paused');

    bg.callbacks?.onPlay();
    await flushMicrotasks();
    expect(engine.getSnapshot().state).toBe('playing');
    expect(bg.showCalls[bg.showCalls.length - 1]?.state).toBe('playing');

    await engine.stop();
  });
});
