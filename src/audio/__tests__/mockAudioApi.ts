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
  gains: MockGainNode[];
  resume: jest.Mock;
  suspend: jest.Mock;
  close: jest.Mock;
  createGain: jest.Mock;
  createBufferSource: jest.Mock;
  decodeAudioData: jest.Mock;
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

export function createMockAudioContext(
  decodeImpl?: (asset: number) => Promise<MockAudioBuffer>
): MockAudioContextInstance {
  const sources: MockBufferSourceNode[] = [];
  const gains: MockGainNode[] = [];

  const ctx: MockAudioContextInstance = {
    state: 'suspended',
    currentTime: 0,
    sampleRate: 48000,
    destination: { id: 'destination' },
    sources,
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
  };

  return ctx;
}

export function createTestScene(): SceneSpec {
  const mk = (
    id: string,
    role: 'music' | 'pad' | 'ambience',
    name: string,
    assetModule: number,
    loopLengthSec = 48
  ): AudioAssetSpec => ({
    id,
    sceneId: 'rain-window',
    role,
    name,
    file: `rain-window/${id}.m4a`,
    loopLengthSec,
    loopStartSec: 1,
    loopEndSec: 1 + loopLengthSec,
    source: 'test',
    license: 'MIT',
    assetModule,
  });

  return {
    id: 'rain-window',
    name: 'Rain on the Window',
    music: [
      mk('m1', 'music', 'Track 1', 101, 48),
      mk('m2', 'music', 'Track 2', 102, 52),
      mk('m3', 'music', 'Track 3', 103, 46),
    ],
    pad: mk('pad', 'pad', 'Pad', 201, 40),
    ambience: mk('amb', 'ambience', 'Rain', 301, 60),
  };
}
