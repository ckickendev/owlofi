import type { AudioAssetSpec, SceneSpec } from '../types';

export interface MockAudioParam {
  value: number;
  setValueAtTime: jest.Mock;
  linearRampToValueAtTime: jest.Mock;
  setValueCurveAtTime: jest.Mock;
  cancelScheduledValues: jest.Mock;
  cancelAndHoldAtTime: jest.Mock;
}

export interface MockGainNode {
  gain: MockAudioParam;
  connect: jest.Mock;
  disconnect: jest.Mock;
}

export interface MockBufferSourceNode {
  buffer: MockAudioBuffer | null;
  loop: boolean;
  loopStart: number;
  loopEnd: number;
  onended: (() => void) | null;
  onloopended: (() => void) | null;
  connect: jest.Mock;
  disconnect: jest.Mock;
  start: jest.Mock;
  stop: jest.Mock;
  startedAt: number | null;
  stoppedAt: number | null;
  ended: boolean;
}

export interface MockConstantSourceNode {
  offset: MockAudioParam;
  onended: (() => void) | null;
  connect: jest.Mock;
  disconnect: jest.Mock;
  start: jest.Mock;
  stop: jest.Mock;
  startedAt: number | null;
  stoppedAt: number | null;
  ended: boolean;
}

export interface MockAudioBuffer {
  id: string;
  duration: number;
  sampleRate: number;
  numberOfChannels: number;
  length: number;
}

export interface MockAudioContextInstance {
  state: 'suspended' | 'running' | 'closed';
  currentTime: number;
  sampleRate: number;
  destination: { id: string };
  sources: MockBufferSourceNode[];
  constantSources: MockConstantSourceNode[];
  gains: MockGainNode[];
  resume: jest.Mock;
  suspend: jest.Mock;
  close: jest.Mock;
  createGain: jest.Mock;
  createBufferSource: jest.Mock;
  createConstantSource: jest.Mock;
  decodeAudioData: jest.Mock;
  advanceAudioTime: (
    deltaSec: number,
    onTick?: (newCtxTime: number, deltaAdvanced: number) => void
  ) => Promise<void>;
}

export function createMockAudioParam(initial = 1): MockAudioParam {
  const param: MockAudioParam = {
    value: initial,
    setValueAtTime: jest.fn((val: number) => {
      param.value = val;
      return param;
    }),
    linearRampToValueAtTime: jest.fn((val: number) => {
      param.value = val;
      return param;
    }),
    setValueCurveAtTime: jest.fn((curve: Float32Array) => {
      if (curve.length > 0) {
        param.value = curve[curve.length - 1];
      }
      return param;
    }),
    cancelScheduledValues: jest.fn(() => param),
    cancelAndHoldAtTime: jest.fn(() => param),
  };
  return param;
}

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 20; i++) {
    await Promise.resolve();
  }
}

export function createMockAudioContext(
  decodeImpl?: (asset: number) => Promise<MockAudioBuffer>
): MockAudioContextInstance {
  const sources: MockBufferSourceNode[] = [];
  const constantSources: MockConstantSourceNode[] = [];
  const gains: MockGainNode[] = [];

  const ctx: MockAudioContextInstance = {
    state: 'suspended',
    currentTime: 0,
    sampleRate: 48000,
    destination: { id: 'destination' },
    sources,
    constantSources,
    gains,
    resume: jest.fn(async () => {
      ctx.state = 'running';
    }),
    suspend: jest.fn(async () => {
      ctx.state = 'suspended';
    }),
    close: jest.fn(async () => {
      ctx.state = 'closed';
    }),
    createGain: jest.fn(() => {
      const node: MockGainNode = {
        gain: createMockAudioParam(1),
        connect: jest.fn(),
        disconnect: jest.fn(),
      };
      gains.push(node);
      return node;
    }),
    createBufferSource: jest.fn(() => {
      const node: MockBufferSourceNode = {
        buffer: null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        onended: null,
        onloopended: null,
        connect: jest.fn(),
        disconnect: jest.fn(),
        startedAt: null,
        stoppedAt: null,
        ended: false,
        start: jest.fn((when = 0) => {
          node.startedAt = when;
        }),
        stop: jest.fn((when = 0) => {
          node.stoppedAt = when;
        }),
      };
      sources.push(node);
      return node;
    }),
    createConstantSource: jest.fn(() => {
      const node: MockConstantSourceNode = {
        offset: createMockAudioParam(1),
        onended: null,
        connect: jest.fn(),
        disconnect: jest.fn(),
        startedAt: null,
        stoppedAt: null,
        ended: false,
        start: jest.fn((when = 0) => {
          node.startedAt = when;
        }),
        stop: jest.fn((when = 0) => {
          node.stoppedAt = when;
        }),
      };
      constantSources.push(node);
      return node;
    }),
    decodeAudioData: jest.fn(async (asset: number) => {
      if (decodeImpl) {
        return decodeImpl(asset);
      }
      return {
        id: `buf-${asset}`,
        duration: 50,
        sampleRate: 48000,
        numberOfChannels: 2,
        length: 50 * 48000,
      };
    }),
    advanceAudioTime: async (
      deltaSec: number,
      onTick?: (newCtxTime: number, deltaAdvanced: number) => void
    ) => {
      const targetTime = ctx.currentTime + deltaSec;

      while (ctx.state === 'running' && ctx.currentTime < targetTime) {
        type DueNode = {
          stoppedAt: number;
          fire: () => void;
        };

        let nextDue: DueNode | null = null;

        for (const node of [...sources, ...constantSources]) {
          if (
            node.ended ||
            node.startedAt === null ||
            node.stoppedAt === null
          ) {
            continue;
          }
          if (node.stoppedAt <= targetTime) {
            if (!nextDue || node.stoppedAt < nextDue.stoppedAt) {
              const captured = node;
              const dueTime = node.stoppedAt;
              nextDue = {
                stoppedAt: dueTime,
                fire: () => {
                  captured.ended = true;
                  captured.onended?.();
                },
              };
            }
          }
        }

        if (!nextDue) {
          const step = targetTime - ctx.currentTime;
          ctx.currentTime = targetTime;
          onTick?.(ctx.currentTime, step);
          await flushMicrotasks();
          break;
        }

        const nextTime = Math.max(ctx.currentTime, nextDue.stoppedAt);
        const step = nextTime - ctx.currentTime;
        ctx.currentTime = nextTime;
        onTick?.(ctx.currentTime, step);
        nextDue.fire();
        await flushMicrotasks();
      }
    },
  };

  return ctx;
}

export function createTestScene(sceneId: 'rain-window' | 'campfire' = 'rain-window'): SceneSpec {
  const mk = (
    id: string,
    role: 'music' | 'pad' | 'ambience',
    name: string,
    assetModule: number,
    loopLengthSec = 48
  ): AudioAssetSpec => ({
    id,
    sceneId,
    role,
    name,
    file: `${sceneId}/${id}.m4a`,
    loopLengthSec,
    loopStartSec: 1,
    loopEndSec: 1 + loopLengthSec,
    source: 'test',
    license: 'MIT',
    assetModule,
  });

  return {
    id: sceneId,
    name: sceneId === 'campfire' ? 'Campfire' : 'Rain on the Window',
    music: [
      mk(`${sceneId}-m1`, 'music', 'Track 1', 101, 48),
      mk(`${sceneId}-m2`, 'music', 'Track 2', 102, 52),
      mk(`${sceneId}-m3`, 'music', 'Track 3', 103, 46),
    ],
    pad: mk(`${sceneId}-pad`, 'pad', 'Pad', 201, 40),
    ambience: mk(`${sceneId}-amb`, 'ambience', 'Rain', 301, 60),
  };
}
