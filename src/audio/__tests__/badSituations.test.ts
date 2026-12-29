import type {
  BackgroundCallbacks,
  InterruptionEvent,
  RouteChangeEvent,
} from '../backgroundSession';
import { AudioEngine } from '../AudioEngine';
import { SESSION_LOG_STORAGE_KEY, SessionLogger } from '../sessionLog';
import type { NightSessionLog, SceneId, SceneSpec } from '../types';
import {
  type MockAudioBuffer,
  type MockAudioContextInstance,
  createMockAudioContext as mockCreateAudioContext,
  createTestScene,
} from './mockAudioApi';

interface PendingDecode {
  asset: number;
  finish: () => void;
  fail: () => void;
}

const mockContexts: MockAudioContextInstance[] = [];
const mockPending: PendingDecode[] = [];
let mockSlow = false;

jest.mock('react-native-audio-api', () => ({
  AudioContext: jest.fn().mockImplementation(() => {
    const ctx = mockCreateAudioContext((asset) => {
      const buffer: MockAudioBuffer = {
        id: `buf-${asset}`,
        duration: 62,
        sampleRate: 48000,
        numberOfChannels: 2,
        length: 62 * 48000,
      };
      if (!mockSlow) {
        return Promise.resolve(buffer);
      }
      return new Promise((resolve, reject) => {
        mockPending.push({
          asset,
          finish: () => resolve(buffer),
          fail: () => reject(new Error('decode failed')),
        });
      });
    });
    mockContexts.push(ctx);
    return ctx;
  }),
}));

const SCENE_ORDER: SceneId[] = ['rain-window', 'last-train', 'campfire', 'city-2am'];

/** Asset ids 1xx..4xx show which window a decode belongs to. */
function sceneFor(id: SceneId): SceneSpec {
  const base = createTestScene();
  const n = (SCENE_ORDER.indexOf(id) + 1) * 100;
  const own = <T extends { id: string }>(file: T, i: number) => ({
    ...file,
    id: `${id}-${i}`,
    sceneId: id,
    assetModule: n + i,
  });
  return {
    ...base,
    id,
    name: id,
    music: base.music.map((file, i) => own(file, i)),
    pad: own(base.pad, 10),
    ambience: own(base.ambience, 20),
  };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 60; i++) {
    await Promise.resolve();
  }
}

async function finishDecodes(match: (asset: number) => boolean = () => true) {
  for (let i = mockPending.length - 1; i >= 0; i--) {
    if (match(mockPending[i].asset)) {
      mockPending.splice(i, 1)[0].finish();
    }
  }
  await flush();
}

const CALL_BEGAN: InterruptionEvent = { type: 'began', shouldResume: false };
const CALL_ENDED: InterruptionEvent = { type: 'ended', shouldResume: true };
const UNPLUGGED: RouteChangeEvent = { reason: 'OldDeviceUnavailable' };

function setup(options: { fades?: boolean; now?: () => number } = {}) {
  const stored = new Map<string, string>();
  const calls: string[] = [];
  let callbacks!: BackgroundCallbacks;
  let releaseHide: (() => void) | null = null;
  const control = { holdHide: false, finishHide: () => releaseHide?.() };
  const fade = options.fades ? undefined : 0;
  const engine = new AudioEngine({
    resolveScene: sceneFor,
    now: options.now,
    rng: () => 0,
    backgroundSession: {
      attach: (cb) => {
        callbacks = cb;
      },
      detach: jest.fn(),
      activateSession: async () => {
        calls.push('activate');
      },
      deactivateSession: async () => {
        calls.push('deactivate');
      },
      showNotification: async ({ sceneName, state }) => {
        calls.push(`show:${sceneName}:${state}`);
      },
      hideNotification: () => {
        calls.push('hide');
        return control.holdHide
          ? new Promise<void>((resolve) => {
              releaseHide = resolve;
            })
          : Promise.resolve();
      },
      checkNotificationPermission: async () => 'Granted',
      requestNotificationPermission: async () => 'Granted',
    },
    sessionLogger: new SessionLogger({
      now: options.now,
      storage: {
        getItem: async (key) => stored.get(key) ?? null,
        setItem: async (key, value) => {
          stored.set(key, value);
        },
      },
    }),
    fadeDurations: {
      startSec: fade,
      stopSec: fade,
      sceneSwitchOutSec: fade,
      sceneSwitchInSec: fade,
    },
  });
  const logs = (): NightSessionLog[] =>
    JSON.parse(stored.get(SESSION_LOG_STORAGE_KEY) ?? '[]');
  return { engine, calls, control, logs, phone: () => callbacks };
}

const openContexts = () => mockContexts.filter((c) => c.state !== 'closed');
const heldBuffers = () =>
  mockContexts.flatMap((c) => c.sources).filter((s) => s.buffer !== null);
const lastContext = () => mockContexts[mockContexts.length - 1];

describe('bad situations', () => {
  beforeEach(() => {
    mockContexts.length = 0;
    mockPending.length = 0;
    mockSlow = false;
    jest.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(async () => {
    await finishDecodes();
    jest.restoreAllMocks();
  });

  describe('changing windows while files are loading', () => {
    it('keeps the new window when the old one finishes loading late', async () => {
      mockSlow = true;
      const { engine } = setup();
      void engine.start('rain-window');
      await flush();
      void engine.start('campfire');
      await flush();
      await finishDecodes((asset) => asset < 200);
      await finishDecodes();

      expect(engine.getSnapshot()).toMatchObject({
        state: 'playing',
        sceneId: 'campfire',
      });
      expect(openContexts()).toHaveLength(1);
      expect(heldBuffers()).toHaveLength(3);
    });

    it('never loads more than one window worth of files at once', async () => {
      mockSlow = true;
      const { engine } = setup();
      for (let i = 0; i < 12; i++) {
        void engine.start(SCENE_ORDER[i % 4]);
        await flush();
        expect(mockPending.length).toBeLessThanOrEqual(3);
      }
      for (let i = 0; i < 5; i++) {
        await finishDecodes();
      }
      expect(engine.getSnapshot()).toMatchObject({
        state: 'playing',
        sceneId: 'city-2am',
      });
      expect(heldBuffers()).toHaveLength(3);
    });

    it('ignores repeated taps on the same window', async () => {
      const { engine } = setup();
      await Promise.all(
        Array.from({ length: 10 }, () => engine.start('campfire'))
      );
      expect(mockContexts).toHaveLength(1);
      expect(heldBuffers()).toHaveLength(3);
    });
  });

  describe('a 60-second preview', () => {
    const play = (engine: AudioEngine, limit: number | null = 60) =>
      engine.start('campfire', 'chill', undefined, limit);

    it('stops by itself and says why', async () => {
      const { engine, logs, calls } = setup();
      await play(engine);
      await lastContext().advanceAudioTime(58);
      expect(engine.getSnapshot()).toMatchObject({
        state: 'playing',
        previewing: true,
      });
      await lastContext().advanceAudioTime(3);
      await flush();
      expect(engine.getSnapshot()).toMatchObject({
        state: 'idle',
        previewing: false,
        previewEnded: true,
      });
      expect(openContexts()).toHaveLength(0);
      expect(logs()[0].reason).toBe('preview');
      expect(calls).toContain('hide');
      await engine.start('rain-window');
      expect(engine.getSnapshot().previewEnded).toBe(false);
    });

    it('does not count paused time or a phone call', async () => {
      const { engine, phone } = setup();
      await play(engine);
      const ctx = lastContext();
      await ctx.advanceAudioTime(40);
      await engine.pause();
      await engine.resume();
      await ctx.advanceAudioTime(10);
      phone().onInterruption(CALL_BEGAN);
      await flush();
      phone().onInterruption(CALL_ENDED);
      await flush();
      await ctx.advanceAudioTime(8);
      expect(engine.getSnapshot().state).toBe('playing');
      await ctx.advanceAudioTime(4);
      await flush();
      expect(engine.getSnapshot().state).toBe('idle');
    });

    it('plays on in the same session when Pro is bought', async () => {
      const { engine } = setup();
      await play(engine);
      const ctx = lastContext();
      await ctx.advanceAudioTime(50);
      engine.endPreviewLimit();
      await ctx.advanceAudioTime(600);
      expect(engine.getSnapshot()).toMatchObject({
        state: 'playing',
        previewing: false,
      });
      expect(mockContexts).toHaveLength(1);
    });

    it('never cuts short a night that already plays in full', async () => {
      const { engine } = setup();
      await play(engine, null);
      await play(engine, 60);
      await lastContext().advanceAudioTime(600);
      expect(engine.getSnapshot().state).toBe('playing');
    });

    it('does not follow into the next window', async () => {
      const { engine } = setup();
      await play(engine);
      await lastContext().advanceAudioTime(55);
      await engine.start('rain-window');
      await lastContext().advanceAudioTime(600);
      expect(engine.getSnapshot()).toMatchObject({
        state: 'playing',
        sceneId: 'rain-window',
      });
    });
  });

  describe('stopping at an awkward moment', () => {
    it('plays the new window when it is picked while the old one is stopping', async () => {
      const { engine, calls, control } = setup();
      await engine.start('rain-window');
      control.holdHide = true;
      const stopping = engine.stop();
      await flush();
      const starting = engine.start('campfire');
      await flush();
      control.finishHide();
      await Promise.all([stopping, starting]);
      await flush();

      expect(engine.getSnapshot()).toMatchObject({
        state: 'playing',
        sceneId: 'campfire',
      });
      expect(calls.lastIndexOf('activate')).toBeGreaterThan(
        calls.lastIndexOf('deactivate')
      );
    });

    it('leaves no notification or open log when stopped as playback begins', async () => {
      const { engine, calls, logs } = setup();
      let stopped: Promise<void> | null = null;
      const originalInfo = engine.start('rain-window');
      while (engine.getSnapshot().state !== 'playing') {
        await Promise.resolve();
      }
      stopped = engine.stop();
      await Promise.all([originalInfo, stopped]);
      await flush();

      expect(engine.getSnapshot().state).toBe('idle');
      const lastShow = calls.reduce((at, c, i) => (c.startsWith('show') ? i : at), -1);
      expect(calls.lastIndexOf('hide')).toBeGreaterThan(lastShow);
      expect(logs().every((log) => log.endedAt !== null)).toBe(true);
    });
  });

  it('starts again when the same window is picked while it is stopping', async () => {
    const { engine } = setup({ fades: true });
    await engine.start('rain-window');
    const stopping = engine.stop();
    await flush();
    const starting = engine.start('rain-window');
    await flush();
    await mockContexts[0].advanceAudioTime(3);
    await Promise.all([stopping, starting]);
    await flush();
    expect(engine.getSnapshot().state).toBe('playing');
    expect(openContexts()).toHaveLength(1);
  });

  it('keeps the place in the track when paused twice before a track change', async () => {
    const { engine } = setup();
    await engine.start('rain-window');
    const ctx = lastContext();
    const lastOffset = () =>
      ctx.sources
        .filter((s) => s.buffer?.id === 'buf-100')
        .at(-1)?.start.mock.calls[0][1];

    await ctx.advanceAudioTime(30);
    await engine.pause();
    expect(lastOffset()).toBeCloseTo(31, 1);
    await engine.resume();
    await ctx.advanceAudioTime(5);
    await engine.pause();
    expect(lastOffset()).toBeCloseTo(36, 1);
  });

  describe('phone calls and headphones', () => {
    it('waits for the call to end when it arrives while loading', async () => {
      mockSlow = true;
      const { engine, phone } = setup();
      void engine.start('rain-window');
      await flush();
      phone().onInterruption(CALL_BEGAN);
      await flush();
      await finishDecodes();
      expect(engine.getSnapshot().state).toBe('interrupted');
      expect(lastContext().state).toBe('suspended');

      phone().onInterruption(CALL_ENDED);
      await flush();
      expect(engine.getSnapshot().state).toBe('playing');
      expect(lastContext().state).toBe('running');
    });

    it('starts normally when a call begins and ends while loading', async () => {
      mockSlow = true;
      const { engine, phone } = setup();
      void engine.start('rain-window');
      await flush();
      phone().onInterruption(CALL_BEGAN);
      await flush();
      phone().onInterruption(CALL_ENDED);
      await flush();
      await finishDecodes();
      expect(engine.getSnapshot().state).toBe('playing');
      expect(lastContext().state).toBe('running');
    });

    it('stays silent and paused when headphones are unplugged while loading', async () => {
      mockSlow = true;
      const { engine, phone } = setup();
      void engine.start('rain-window');
      await flush();
      phone().onRouteChange(UNPLUGGED);
      await flush();
      await finishDecodes();
      expect(engine.getSnapshot().state).toBe('paused');
      expect(lastContext().state).toBe('suspended');

      await engine.resume();
      expect(engine.getSnapshot().state).toBe('playing');
      expect(lastContext().state).toBe('running');
    });

    it('does not start again after a call that arrived while pausing', async () => {
      const { engine, phone } = setup({ fades: true });
      await engine.start('rain-window');
      const pausing = engine.pause();
      await flush();
      phone().onInterruption(CALL_BEGAN);
      await flush();
      await lastContext().advanceAudioTime(2);
      await pausing;
      phone().onInterruption(CALL_ENDED);
      await flush();
      expect(engine.getSnapshot().state).toBe('paused');
    });

    it('ends idle when a call arrives while stopping', async () => {
      const { engine, phone } = setup({ fades: true });
      await engine.start('rain-window');
      const stopping = engine.stop();
      await flush();
      phone().onInterruption(CALL_BEGAN);
      await flush();
      await lastContext().advanceAudioTime(2);
      await stopping;
      await flush();
      expect(engine.getSnapshot().state).toBe('idle');
    });
  });

  describe('going to bed', () => {
    it('drifts through a track change and still releases the music', async () => {
      const { engine } = setup();
      await engine.start('rain-window');
      const ctx = lastContext();
      await ctx.advanceAudioTime(20);
      await engine.nextTrack();
      await ctx.advanceAudioTime(2);
      engine.goToSleep(30);
      await ctx.advanceAudioTime(30 * 60 + 60);
      const { state, driftProgress, currentTrackId } = engine.getSnapshot();
      expect({ state, driftProgress, currentTrackId }).toEqual({
        state: 'playing',
        driftProgress: 1,
        currentTrackId: null,
      });
      expect(heldBuffers()).toHaveLength(1);
    });

    it.each([
      ['jumps back an hour', -3_600_000],
      ['jumps ahead an hour', 3_600_000],
    ])(
      'stops after the chosen hours when the phone clock %s',
      async (_name, jump) => {
        let wall = Date.UTC(2026, 9, 25, 0, 30);
        const { engine } = setup({ now: () => wall });
        engine.setSleepTimer(1);
        await engine.start('rain-window');
        const ctx = lastContext();
        const tick = (_t: number, delta: number) => {
          wall += delta * 1000;
        };
        await ctx.advanceAudioTime(1800, tick);
        wall += jump;
        await ctx.advanceAudioTime(1700, tick);
        expect(engine.getSnapshot().state).toBe('playing');
        await ctx.advanceAudioTime(110, tick);
        await flush();
        expect(engine.getSnapshot().state).toBe('idle');
      }
    );
  });

  describe('playback log', () => {
    it('keeps the track count of a window that was switched away', async () => {
      const { engine, logs } = setup();
      await engine.start('rain-window');
      await lastContext().advanceAudioTime(20);
      await engine.nextTrack();
      await lastContext().advanceAudioTime(8);
      expect(engine.getSnapshot().trackSwitchCount).toBe(1);
      await engine.start('campfire');
      expect(logs()[1]).toMatchObject({
        sceneId: 'rain-window',
        reason: 'user',
        trackSwitches: 1,
      });
    });

    it('records a window that could not start', async () => {
      mockSlow = true;
      const { engine, logs } = setup();
      const starting = engine.start('campfire');
      await flush();
      mockPending.splice(0).forEach((job) => job.fail());
      await starting;
      expect(engine.getSnapshot().state).toBe('error');
      expect(logs()[0]).toMatchObject({ sceneId: 'campfire', reason: 'error' });
      expect(logs()[0].endedAt).not.toBeNull();
    });
  });
});
