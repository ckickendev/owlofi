import type { AudioAssetSpec, SceneSpec } from '../types';

export interface MockAudioParam {
  value: number;
  setValueAtTime: jest.Mock;
  linearRampToValueAtTime: jest.Mock;
  setValueCurveAtTime: jest.Mock;
  cancelScheduledValues: jest.Mock;
  cancelAndHoldAtTime: jest.Mock;
  setTargetAtTime: jest.Mock;
  /** Value the native library would render at `time`. */
  valueAt: (time: number) => number;
  pendingEventsAfter: (time: number) => number;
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

type TimelineEvent =
  | { type: 'set'; time: number; value: number }
  | { type: 'ramp'; time: number; value: number }
  | { type: 'target'; time: number; value: number; timeConstant: number }
  | { type: 'curve'; time: number; duration: number; values: Float32Array };

/**
 * Mirrors ParamRenderQueue.cpp in react-native-audio-api 1.0.3: a ramp starts at
 * the previous event's end, however long ago that was, and cancelAndHold leaves
 * no new event behind when nothing is in progress.
 */
function renderTimeline(
  events: TimelineEvent[],
  initial: number,
  time: number
): number {
  let fromTime = 0;
  let value = initial;
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    if (event.type === 'ramp') {
      if (time < event.time) {
        const u = (time - fromTime) / (event.time - fromTime);
        return value + (event.value - value) * Math.max(0, u);
      }
      value = event.value;
      fromTime = event.time;
      continue;
    }
    if (time < event.time) {
      return value;
    }
    if (event.type === 'set') {
      value = event.value;
      fromTime = event.time;
    } else if (event.type === 'target') {
      const next = events[i + 1];
      fromTime = event.time;
      if (next?.type !== 'ramp') {
        const until = Math.min(time, next?.time ?? time);
        const decay = Math.exp(-(until - event.time) / event.timeConstant);
        value = event.value + (value - event.value) * decay;
      }
    } else {
      const last = event.values.length - 1;
      const at = Math.min(
        last,
        ((time - event.time) / event.duration) * last
      );
      const k = Math.floor(at);
      const a = event.values[k];
      const b = event.values[Math.min(last, k + 1)];
      value = a + (b - a) * (at - k);
      fromTime = event.time + event.duration;
    }
  }
  return value;
}

export function createMockAudioParam(initial = 1): MockAudioParam {
  let events: TimelineEvent[] = [];
  const insert = (event: TimelineEvent) => {
    const at = events.findIndex((e) => e.time > event.time);
    events.splice(at === -1 ? events.length : at, 0, event);
  };

  const param: MockAudioParam = {
    value: initial,
    valueAt: (time) => renderTimeline(events, initial, time),
    pendingEventsAfter: (time) => events.filter((e) => e.time > time).length,
    setValueAtTime: jest.fn((val: number, time: number) => {
      param.value = val;
      insert({ type: 'set', time, value: val });
      return param;
    }),
    linearRampToValueAtTime: jest.fn((val: number, time: number) => {
      param.value = val;
      insert({ type: 'ramp', time, value: val });
      return param;
    }),
    setTargetAtTime: jest.fn(
      (val: number, time: number, timeConstant: number) => {
        insert({ type: 'target', time, value: val, timeConstant });
        return param;
      }
    ),
    setValueCurveAtTime: jest.fn(
      (curve: Float32Array, time: number, duration: number) => {
        if (curve.length > 0) {
          param.value = curve[curve.length - 1];
        }
        insert({ type: 'curve', time, duration, values: curve });
        return param;
      }
    ),
    cancelScheduledValues: jest.fn((time: number) => {
      events = events.filter((e) => e.time < time);
      return param;
    }),
    cancelAndHoldAtTime: jest.fn((time: number) => {
      const held = param.valueAt(time);
      const next = events.find((e) => e.time > time);
      events = events.filter((e) => e.time <= time);
      if (next?.type === 'ramp') {
        insert({ type: 'ramp', time, value: held });
      }
      return param;
    }),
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
