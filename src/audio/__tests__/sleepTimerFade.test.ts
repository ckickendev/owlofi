import type { PermissionStatus } from 'react-native-audio-api';
import { AudioEngine } from '../AudioEngine';
import type {
  BackgroundCallbacks,
  BackgroundSessionController,
  InterruptionEvent,
  RouteChangeEvent,
} from '../backgroundSession';
import {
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

interface GainCall {
  method: string;
  value: number;
  now: number;
}

async function startWithTimer(audioFasterBy = 0) {
  let wallClockMs = 1_700_000_000_000;
  let exactMs = wallClockMs;
  const bg = createFakeBackgroundSession();
  const logger = new SessionLogger({
    storage: createMemoryStorage(),
    now: () => wallClockMs,
  });
  const engine = new AudioEngine({
    resolveScene: () => createTestScene('rain-window'),
    backgroundSession: bg,
    sessionLogger: logger,
    now: () => wallClockMs,
  });
  engine.setSleepTimer(1);
  await engine.start('rain-window', 'sleep');

  const ctx = mockContexts[0];
  const timerGain = ctx.gains.find((g) =>
    g.gain.linearRampToValueAtTime.mock.calls.some(
      ([value, at]) => value === 0 && at > 3000
    )
  );
  if (!timerGain) {
    throw new Error('timerGain not found');
  }
  const calls: GainCall[] = [];
  for (const method of [
    'setValueAtTime',
    'linearRampToValueAtTime',
  ] as const) {
    const original = timerGain.gain[method].getMockImplementation();
    timerGain.gain[method].mockImplementation((value: number, at: number) => {
      calls.push({ method, value, now: ctx.currentTime });
      return original?.(value, at);
    });
  }
  const advance = (seconds: number) =>
    ctx.advanceAudioTime(seconds, (_now, delta) => {
      exactMs += delta * 1000 * (1 - audioFasterBy);
      wallClockMs = Math.round(exactMs);
    });
  return { engine, bg, logger, ctx, calls, advance };
}

describe('sleep timer final fade', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockContexts = [];
  });

  it.each([0, 0.00005])(
    'never raises the gain when the timer ends (audio clock faster by %s)',
    async (audioFasterBy) => {
      const { engine, bg, logger, calls, advance } =
        await startWithTimer(audioFasterBy);

      await advance(3601);

      expect(engine.getSnapshot().state).toBe('idle');
      expect(calls.filter((c) => c.value > 0)).toEqual([]);
      expect(bg.hideCount).toBeGreaterThanOrEqual(1);
      expect((await logger.getSessions())[0]?.reason).toBe('timer');
    }
  );

  it('does not raise the gain when paused during the final minute', async () => {
    const { engine, calls, advance } = await startWithTimer();
    await advance(3570);

    const pausing = engine.pause();
    await advance(1.5);
    await pausing;

    expect(engine.getSnapshot().state).toBe('paused');
    expect(calls.filter((c) => c.value > 0)).toEqual([]);
    await engine.stop();
  });

  it('restores the volume when the timer is turned off during the final minute', async () => {
    const { engine, calls, advance } = await startWithTimer();
    await advance(3570);

    engine.setSleepTimer(0);

    expect(calls[calls.length - 1]).toMatchObject({
      method: 'linearRampToValueAtTime',
      value: 1,
    });
    await advance(60);
    expect(engine.getSnapshot().state).toBe('playing');

    const stopping = engine.stop();
    await advance(1.5);
    await stopping;
  });
});
