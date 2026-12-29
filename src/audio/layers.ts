import type {
  AudioBuffer,
  AudioBufferSourceNode,
  AudioContext,
  AudioNode,
  AudioParam,
  GainNode,
} from 'react-native-audio-api';
import { decodeAsset } from './decodeAsset';
import { SLIDER_RAMP_SEC } from './levels';
import type { AudioAssetSpec } from './types';

/** Cancels future automation and keeps the param at its current value. */
export function holdParam(param: AudioParam, now: number): void {
  if (typeof param.cancelAndHoldAtTime === 'function') {
    param.cancelAndHoldAtTime(now);
  } else {
    const current = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
  }
}

/** Long enough that a SetTarget event never moves the value on its own. */
const ANCHOR_TIME_CONSTANT_SEC = 1e9;

/**
 * Ramps from the value the param has right now.
 *
 * A linear ramp starts at the previous event, which may be hours old, so on its
 * own it would jump almost straight to the target. A SetTarget event at `now`
 * starts from the live value on the audio thread and gives the ramp its origin.
 */
export function rampParamSmoothly(
  param: AudioParam,
  targetValue: number,
  now: number,
  rampSec: number
): void {
  holdParam(param, now);
  if (rampSec <= 0) {
    param.setValueAtTime(targetValue, now);
  } else {
    param.setTargetAtTime(targetValue, now, ANCHOR_TIME_CONSTANT_SEC);
    param.linearRampToValueAtTime(targetValue, now + rampSec);
  }
}

export function releaseSourceNode(source: AudioBufferSourceNode | null): void {
  if (!source) {
    return;
  }
  source.onended = null;
  source.onloopended = null;
  try {
    source.stop();
  } catch {
    // Source may not have started or may already have ended
  }
  try {
    source.disconnect();
  } catch {
    // Ignore if already disconnected
  }
  try {
    source.buffer = null;
  } catch {
    // Some mocks or closed contexts may ignore buffer reset
  }
}

export class LoopingLayer {
  public readonly userGain: GainNode;
  public readonly driftGain: GainNode;

  private source: AudioBufferSourceNode | null = null;
  private buffer: AudioBuffer | null = null;
  private disposed = false;

  constructor(
    private readonly context: AudioContext,
    destination: AudioNode,
    initialUserGain: number,
    initialDriftGain: number
  ) {
    const now = context.currentTime;
    this.userGain = context.createGain();
    this.userGain.gain.setValueAtTime(initialUserGain, now);

    this.driftGain = context.createGain();
    this.driftGain.gain.setValueAtTime(initialDriftGain, now);

    this.userGain.connect(this.driftGain);
    this.driftGain.connect(destination);
  }

  public async loadAndStart(
    spec: AudioAssetSpec,
    startTime?: number
  ): Promise<void> {
    const decoded = await decodeAsset(
      this.context,
      spec.assetModule,
      () => !this.disposed
    );
    if (!decoded) {
      return;
    }

    const source = this.context.createBufferSource();
    source.buffer = decoded;
    source.loop = true;
    source.loopStart = spec.loopStartSec;
    source.loopEnd = Math.min(spec.loopEndSec, decoded.duration);
    source.connect(this.userGain);

    const when = startTime ?? this.context.currentTime;
    source.start(when, spec.loopStartSec);

    this.buffer = decoded;
    this.source = source;
  }

  public setUserGain(targetGain: number, rampSec: number = SLIDER_RAMP_SEC): void {
    if (this.disposed) {
      return;
    }
    rampParamSmoothly(
      this.userGain.gain,
      targetGain,
      this.context.currentTime,
      rampSec
    );
  }

  public setDriftGain(targetGain: number, rampSec: number = 0): void {
    if (this.disposed) {
      return;
    }
    rampParamSmoothly(
      this.driftGain.gain,
      targetGain,
      this.context.currentTime,
      rampSec
    );
  }

  public getBuffer(): AudioBuffer | null {
    return this.buffer;
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    releaseSourceNode(this.source);
    this.source = null;
    this.buffer = null;
    try {
      this.userGain.disconnect();
      this.driftGain.disconnect();
    } catch {
      // Ignore disconnect errors during teardown
    }
  }
}
