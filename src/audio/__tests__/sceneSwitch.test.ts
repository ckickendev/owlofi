import { SCENE_IDS } from '../../scenes/sceneInfo';
import { getSceneById } from '../../scenes/scenes';
import { AudioEngine } from '../AudioEngine';
import { SessionLogger } from '../sessionLog';
import type { SceneSpec } from '../types';
import {
  type MockAudioContextInstance,
  createMockAudioContext as mockCreateAudioContext,
} from './mockAudioApi';

const mockContexts: MockAudioContextInstance[] = [];
const mockBroken = new Set<number>();

jest.mock('react-native-audio-api', () => ({
  AudioContext: jest.fn().mockImplementation(() => {
    const ctx = mockCreateAudioContext(async (asset) => {
      if (mockBroken.has(asset)) {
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

// Jest gives every asset the same module id, so each file gets its own here.
function distinctScene(id: (typeof SCENE_IDS)[number]): SceneSpec {
  const scene = getSceneById(id);
  const base = (SCENE_IDS.indexOf(id) + 1) * 100;
  return {
    ...scene,
    music: scene.music.map((file, i) => ({ ...file, assetModule: base + i })),
    pad: { ...scene.pad, assetModule: base + 10 },
    ambience: { ...scene.ambience, assetModule: base + 20 },
  };
}

function createEngine(): AudioEngine {
  const map = new Map<string, string>();
  return new AudioEngine({
    resolveScene: distinctScene,
    backgroundSession: {
      attach: jest.fn(),
      detach: jest.fn(),
      activateSession: jest.fn(async () => undefined),
      deactivateSession: jest.fn(async () => undefined),
      showNotification: jest.fn(async () => undefined),
      hideNotification: jest.fn(async () => undefined),
      checkNotificationPermission: jest.fn(async () => 'Granted' as const),
      requestNotificationPermission: jest.fn(async () => 'Granted' as const),
    },
    sessionLogger: new SessionLogger({
      storage: {
        getItem: async (key) => map.get(key) ?? null,
        setItem: async (key, value) => {
          map.set(key, value);
        },
      },
    }),
    fadeDurations: {
      startSec: 0,
      stopSec: 0,
      sceneSwitchOutSec: 0,
      sceneSwitchInSec: 0,
    },
  });
}

const openContexts = () => mockContexts.filter((c) => c.state !== 'closed');
const heldBuffers = () =>
  mockContexts.flatMap((c) => c.sources).filter((s) => s.buffer !== null);

describe('switching windows', () => {
  beforeEach(() => {
    mockContexts.length = 0;
    mockBroken.clear();
  });

  it('has three tracks, a pad and an ambience for every window', () => {
    for (const id of SCENE_IDS) {
      const scene = getSceneById(id);
      expect(scene.music).toHaveLength(3);
      for (const file of [...scene.music, scene.pad, scene.ambience]) {
        expect(file.sceneId).toBe(id);
        expect(file.source).not.toBe('');
        expect(file.license).not.toBe('');
      }
    }
  });

  it('keeps only one window in memory over 20 switches', async () => {
    const engine = createEngine();
    for (let i = 0; i < 20; i++) {
      const id = SCENE_IDS[i % SCENE_IDS.length];
      await engine.start(id, 'chill');
      expect(engine.getSnapshot()).toMatchObject({ state: 'playing', sceneId: id });
      expect(openContexts()).toHaveLength(1);
      expect(heldBuffers()).toHaveLength(3);
    }
    await engine.stop();
    expect(openContexts()).toHaveLength(0);
    expect(heldBuffers()).toHaveLength(0);
  });

  it('ends on the last window when switched faster than files load', async () => {
    const engine = createEngine();
    await Promise.all(SCENE_IDS.map((id) => engine.start(id, 'chill')));
    expect(engine.getSnapshot()).toMatchObject({
      state: 'playing',
      sceneId: 'city-2am',
    });
    expect(openContexts()).toHaveLength(1);
    expect(heldBuffers()).toHaveLength(3);
    await engine.stop();
  });

  it('reports a window with a broken file and still plays the others', async () => {
    mockBroken.add(distinctScene('campfire').ambience.assetModule);
    const engine = createEngine();
    await engine.start('rain-window', 'chill');
    await engine.start('campfire', 'chill');
    expect(engine.getSnapshot().state).toBe('error');
    expect(openContexts()).toHaveLength(0);
    expect(heldBuffers()).toHaveLength(0);

    await engine.start('last-train', 'chill');
    expect(engine.getSnapshot()).toMatchObject({
      state: 'playing',
      sceneId: 'last-train',
      errorMessage: null,
    });
    await engine.stop();
  });
});
