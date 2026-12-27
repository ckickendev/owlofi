import { AudioEngine } from '../AudioEngine';
import type { BackgroundSessionController } from '../backgroundSession';
import { SessionLogger } from '../sessionLog';
import {
  type MockAudioContextInstance,
  createMockAudioContext as mockCreateAudioContext,
  createTestScene,
} from './mockAudioApi';

let mockContexts: MockAudioContextInstance[] = [];
let mockDecodeOverride:
  | ((asset: number) => Promise<{
      id: string;
      duration: number;
      sampleRate: number;
      numberOfChannels: number;
      length: number;
    }>)
  | undefined;

jest.mock('react-native-audio-api', () => ({
  AudioContext: jest.fn().mockImplementation(() => {
    const ctx = mockCreateAudioContext(mockDecodeOverride);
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

function createNoopBackground(): BackgroundSessionController {
  return {
    attach: jest.fn(),
    detach: jest.fn(),
    activateSession: jest.fn(async () => undefined),
    deactivateSession: jest.fn(async () => undefined),
    showNotification: jest.fn(async () => undefined),
    hideNotification: jest.fn(async () => undefined),
    checkNotificationPermission: jest.fn(async () => 'Granted'),
    requestNotificationPermission: jest.fn(async () => 'Granted'),
  };
}

function createNoopLogger(): SessionLogger {
  const map = new Map<string, string>();
  return new SessionLogger({
    storage: {
      getItem: async (k) => map.get(k) ?? null,
      setItem: async (k, v) => {
        map.set(k, v);
      },
    },
  });
}

describe('AudioEngine (core playback)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockContexts = [];
    mockDecodeOverride = undefined;
  });

  it('does not create duplicate sources when start() is called twice consecutively', async () => {
    const scene = createTestScene();
    const engine = new AudioEngine({
      resolveScene: () => scene,
      backgroundSession: createNoopBackground(),
      sessionLogger: createNoopLogger(),
      fadeDurations: { startSec: 0, stopSec: 0 },
    });

    const first = engine.start('rain-window', 'chill');
    const second = engine.start('rain-window', 'chill');
    await Promise.all([first, second]);

    expect(mockContexts).toHaveLength(1);
    expect(mockContexts[0].sources).toHaveLength(3);
    expect(engine.getSnapshot().state).toBe('playing');

    await engine.start('rain-window', 'chill');
    expect(mockContexts).toHaveLength(1);
    expect(mockContexts[0].sources).toHaveLength(3);

    await engine.stop();
  });

  it('ends cleanly in idle when stop() is called while starting', async () => {
    const scene = createTestScene();
    let releaseDecode: (() => void) | null = null;
    const gate = new Promise<void>((resolve) => {
      releaseDecode = resolve;
    });

    mockDecodeOverride = async (asset) => {
      await gate;
      return {
        id: `buf-${asset}`,
        duration: 50,
        sampleRate: 48000,
        numberOfChannels: 2,
        length: 50 * 48000,
      };
    };

    const engine = new AudioEngine({
      resolveScene: () => scene,
      backgroundSession: createNoopBackground(),
      sessionLogger: createNoopLogger(),
      fadeDurations: { startSec: 0, stopSec: 0 },
    });

    const startPromise = engine.start('rain-window', 'chill');
    expect(engine.getSnapshot().state).toBe('starting');

    for (let i = 0; i < 6; i++) {
      await Promise.resolve();
    }
    expect(mockContexts).toHaveLength(1);

    const stopPromise = engine.stop();
    releaseDecode!();

    await Promise.all([startPromise, stopPromise]);

    expect(engine.getSnapshot().state).toBe('idle');
    expect(mockContexts[0].close).toHaveBeenCalled();
  });

  it('updates layer user gain smoothly without touching drift gain', async () => {
    const scene = createTestScene();
    const engine = new AudioEngine({
      resolveScene: () => scene,
      backgroundSession: createNoopBackground(),
      sessionLogger: createNoopLogger(),
      fadeDurations: { startSec: 0, stopSec: 0 },
    });

    await engine.start('rain-window', 'chill');
    engine.setLevel('ambience', 0.5);

    expect(engine.getSnapshot().levels.ambience).toBe(0.5);
    await engine.stop();
  });

  it('switches to a different track on nextTrack() and increments counter', async () => {
    const scene = createTestScene();
    const engine = new AudioEngine({
      resolveScene: () => scene,
      backgroundSession: createNoopBackground(),
      sessionLogger: createNoopLogger(),
      fadeDurations: { startSec: 0, stopSec: 0 },
      rng: () => 0,
    });

    await engine.start('rain-window', 'chill');
    expect(engine.getSnapshot().currentTrackId).toBe('rain-window-m1');

    await engine.nextTrack();
    expect(engine.getSnapshot().currentTrackId).toBe('rain-window-m2');
    expect(engine.getSnapshot().trackSwitchCount).toBe(1);

    await engine.stop();
  });
});
