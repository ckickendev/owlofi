import type {
  AudioBuffer,
  AudioBufferSourceNode,
  AudioContext,
  AudioNode,
  GainNode,
} from 'react-native-audio-api';
import type { AudioClock, AudioTimerHandle } from './audioClock';
import { decodeAsset } from './decodeAsset';
import { rampParamSmoothly, releaseSourceNode } from './layers';
import { SLIDER_RAMP_SEC } from './levels';
import type { AudioAssetSpec } from './types';

export const PRELOAD_LEAD_SEC = 20;
export const CROSSFADE_SEC = 6;

const CURVE_STEPS = 32;

function createEqualPowerCurve(direction: 'in' | 'out'): Float32Array {
  const curve = new Float32Array(CURVE_STEPS);
  for (let i = 0; i < CURVE_STEPS; i++) {
    const u = i / (CURVE_STEPS - 1);
    curve[i] =
      direction === 'in'
        ? Math.sin(u * Math.PI * 0.5)
        : Math.cos(u * Math.PI * 0.5);
  }
  return curve;
}

const FADE_IN_CURVE = createEqualPowerCurve('in');
const FADE_OUT_CURVE = createEqualPowerCurve('out');

export function pickNextTrackIndex(
  trackCount: number,
  currentIndex: number,
  rng: () => number = Math.random
): number {
  if (trackCount <= 1) {
    return 0;
  }
  const offset = Math.floor(rng() * (trackCount - 1)) % (trackCount - 1);
  return offset >= currentIndex ? offset + 1 : offset;
}

interface ActiveSlot {
  trackIndex: number;
  spec: AudioAssetSpec;
  source: AudioBufferSourceNode;
  fadeGain: GainNode;
  buffer: AudioBuffer;
  startedAtCtxTime: number;
}

interface PreloadedTrack {
  trackIndex: number;
  spec: AudioAssetSpec;
  buffer: AudioBuffer;
}

interface ScheduledCrossfade {
  oldSlot: ActiveSlot;
  newSlot: ActiveSlot;
  fadeStartCtxTime: number;
  fadeEndCtxTime: number;
}

export interface TrackRotatorOptions {
  context: AudioContext;
  clock: AudioClock;
  destination: AudioNode;
  tracks: AudioAssetSpec[];
  initialUserGain: number;
  initialDriftGain: number;
  onTrackChange: (spec: AudioAssetSpec) => void;
  rng?: () => number;
}

export class TrackRotator {
  public readonly userGain: GainNode;
  public readonly driftGain: GainNode;

  private readonly context: AudioContext;
  private readonly clock: AudioClock;
  private readonly tracks: AudioAssetSpec[];
  private readonly onTrackChange: (spec: AudioAssetSpec) => void;
  private readonly rng: () => number;

  private activeSlot: ActiveSlot | null = null;
  private scheduled: ScheduledCrossfade | null = null;
  private preloaded: PreloadedTrack | null = null;
  private preloadInFlight: Promise<PreloadedTrack | null> | null = null;
  private transitionInFlight = false;
  private paused = false;
  private disposed = false;

  private preloadHandle: AudioTimerHandle | null = null;
  private fallbackCompleteHandle: AudioTimerHandle | null = null;
  private plannedFadeStartCtxTime = 0;

  constructor(options: TrackRotatorOptions) {
    this.context = options.context;
    this.clock = options.clock;
    this.tracks = options.tracks;
    this.onTrackChange = options.onTrackChange;
    this.rng = options.rng ?? Math.random;

    const now = this.context.currentTime;
    this.userGain = this.context.createGain();
    this.userGain.gain.setValueAtTime(options.initialUserGain, now);

    this.driftGain = this.context.createGain();
    this.driftGain.gain.setValueAtTime(options.initialDriftGain, now);

    this.userGain.connect(this.driftGain);
    this.driftGain.connect(options.destination);
  }

  public async start(startTime?: number): Promise<AudioAssetSpec> {
    if (this.tracks.length === 0) {
      throw new Error('Cannot start TrackRotator with zero tracks.');
    }

    const spec = this.tracks[0];
    const buffer = await decodeAsset(
      this.context,
      spec.assetModule,
      () => !this.disposed
    );
    if (!buffer) {
      return spec;
    }

    const when = startTime ?? this.context.currentTime;
    this.activeSlot = this.createAndStartSlot(0, spec, buffer, when, 1);
    this.onTrackChange(spec);
    this.planNextRotation(when, spec.loopLengthSec);
    return spec;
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

  public pause(): void {
    if (this.disposed || this.paused) {
      return;
    }
    this.paused = true;
    this.clearTimers();

    if (
      this.scheduled &&
      this.context.currentTime < this.scheduled.fadeStartCtxTime
    ) {
      this.cancelPendingScheduledCrossfade();
    }
  }

  public resume(): void {
    if (this.disposed || !this.paused) {
      return;
    }
    this.paused = false;
    if (!this.activeSlot || this.tracks.length <= 1) {
      return;
    }
    const remainingSec = Math.max(
      CROSSFADE_SEC + 1,
      this.plannedFadeStartCtxTime - this.context.currentTime
    );
    this.planNextRotation(this.context.currentTime, remainingSec + CROSSFADE_SEC);
  }

  public async triggerNextTrack(): Promise<boolean> {
    if (
      this.disposed ||
      this.paused ||
      !this.activeSlot ||
      this.tracks.length <= 1 ||
      this.transitionInFlight
    ) {
      return false;
    }

    this.transitionInFlight = true;
    this.clearTimers();

    try {
      if (this.scheduled) {
        if (this.context.currentTime < this.scheduled.fadeStartCtxTime) {
          this.cancelPendingScheduledCrossfade();
        } else {
          return false;
        }
      }

      const next = await this.ensurePreloaded();
      if (this.disposed || this.paused || !this.activeSlot) {
        return false;
      }

      if (!next) {
        this.planNextRotation(
          this.context.currentTime,
          this.activeSlot.spec.loopLengthSec
        );
        return false;
      }

      this.preloaded = null;
      this.scheduleCrossfadeAt(next, this.context.currentTime, true);
      return true;
    } finally {
      this.transitionInFlight = false;
    }
  }

  public getCurrentTrack(): AudioAssetSpec | null {
    return this.activeSlot?.spec ?? null;
  }

  public getActiveSlotBuffersCount(): number {
    let count = 0;
    if (this.activeSlot) count++;
    if (this.scheduled) count++;
    if (this.preloaded) count++;
    return count;
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.clearTimers();
    if (this.scheduled) {
      this.disposeSlot(this.scheduled.oldSlot);
      this.disposeSlot(this.scheduled.newSlot);
      this.scheduled = null;
    }
    this.disposeSlot(this.activeSlot);
    this.activeSlot = null;
    this.preloaded = null;
    this.preloadInFlight = null;

    try {
      this.userGain.disconnect();
      this.driftGain.disconnect();
    } catch {
      // Ignore disconnect errors during teardown
    }
  }

  private planNextRotation(fromCtxTime: number, trackDurationSec: number): void {
    if (this.disposed || this.tracks.length <= 1) {
      return;
    }
    this.clearTimers();

    const transitionOffsetSec = Math.max(
      CROSSFADE_SEC + 1,
      trackDurationSec - CROSSFADE_SEC
    );
    this.plannedFadeStartCtxTime = fromCtxTime + transitionOffsetSec;
    if (this.paused) {
      return; // resume() re-arms from plannedFadeStartCtxTime
    }

    const preloadCtxTime = Math.max(
      this.context.currentTime,
      this.plannedFadeStartCtxTime - PRELOAD_LEAD_SEC
    );

    this.preloadHandle = this.clock.scheduleAt(preloadCtxTime, () => {
      void this.prepareAndPreschedule();
    });
  }

  private async prepareAndPreschedule(): Promise<void> {
    if (this.disposed || this.paused || !this.activeSlot || this.scheduled) {
      return;
    }

    const next = await this.ensurePreloaded();
    if (this.disposed || this.paused || !this.activeSlot || this.scheduled) {
      return;
    }

    if (!next) {
      this.planNextRotation(
        this.context.currentTime,
        this.activeSlot.spec.loopLengthSec
      );
      return;
    }

    this.preloaded = null;
    const fadeStart = Math.max(
      this.context.currentTime + 0.05,
      this.plannedFadeStartCtxTime
    );
    this.scheduleCrossfadeAt(next, fadeStart, false);
  }

  private scheduleCrossfadeAt(
    next: PreloadedTrack,
    fadeStartCtxTime: number,
    notifyImmediately: boolean
  ): void {
    const oldSlot = this.activeSlot;
    if (!oldSlot) {
      return;
    }

    const fadeEndCtxTime = fadeStartCtxTime + CROSSFADE_SEC;
    const newSlot = this.createAndStartSlot(
      next.trackIndex,
      next.spec,
      next.buffer,
      fadeStartCtxTime,
      0
    );

    this.applyCrossfadeCurve(
      oldSlot.fadeGain,
      'out',
      fadeStartCtxTime,
      CROSSFADE_SEC
    );
    this.applyCrossfadeCurve(
      newSlot.fadeGain,
      'in',
      fadeStartCtxTime,
      CROSSFADE_SEC
    );

    const pending: ScheduledCrossfade = {
      oldSlot,
      newSlot,
      fadeStartCtxTime,
      fadeEndCtxTime,
    };
    this.scheduled = pending;

    if (notifyImmediately) {
      this.activeSlot = newSlot;
      this.onTrackChange(next.spec);
    }

    const finalize = () => {
      this.fallbackCompleteHandle?.cancel();
      this.fallbackCompleteHandle = null;
      if (this.scheduled !== pending) {
        return;
      }
      this.scheduled = null;
      this.disposeSlot(oldSlot);

      if (this.activeSlot !== newSlot) {
        this.activeSlot = newSlot;
        this.onTrackChange(newSlot.spec);
      }
      if (!this.disposed && !this.paused) {
        this.planNextRotation(
          Math.max(fadeStartCtxTime, this.context.currentTime),
          newSlot.spec.loopLengthSec
        );
      }
    };

    oldSlot.source.onended = finalize;
    try {
      oldSlot.source.stop(fadeEndCtxTime);
    } catch {
      finalize();
      return;
    }

    this.fallbackCompleteHandle = this.clock.scheduleAt(
      fadeEndCtxTime + 0.25,
      finalize
    );
  }

  private cancelPendingScheduledCrossfade(): void {
    const pending = this.scheduled;
    if (!pending) {
      return;
    }
    this.scheduled = null;
    this.clearTimers();

    const now = this.context.currentTime;
    const old = pending.oldSlot;
    const elapsed = Math.max(0, now - old.startedAtCtxTime);
    const phaseOffset =
      old.spec.loopStartSec + (elapsed % Math.max(0.1, old.spec.loopLengthSec));

    this.disposeSlot(old);
    const replacement = this.createAndStartSlot(
      old.trackIndex,
      old.spec,
      old.buffer,
      now,
      1,
      phaseOffset
    );

    const cached: PreloadedTrack = {
      trackIndex: pending.newSlot.trackIndex,
      spec: pending.newSlot.spec,
      buffer: pending.newSlot.buffer,
    };
    this.disposeSlot(pending.newSlot);
    this.preloaded = cached;
    this.activeSlot = replacement;
  }

  private createAndStartSlot(
    trackIndex: number,
    spec: AudioAssetSpec,
    buffer: AudioBuffer,
    when: number,
    initialFadeGain: number,
    offsetSec: number = spec.loopStartSec
  ): ActiveSlot {
    const fadeGain = this.context.createGain();
    fadeGain.gain.setValueAtTime(
      initialFadeGain,
      Math.min(when, this.context.currentTime)
    );
    fadeGain.connect(this.userGain);

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = spec.loopStartSec;
    source.loopEnd = Math.min(spec.loopEndSec, buffer.duration);
    source.connect(fadeGain);
    source.start(when, offsetSec);

    return {
      trackIndex,
      spec,
      source,
      fadeGain,
      buffer,
      // Counted from the loop start, so a restarted slot keeps its real phase.
      startedAtCtxTime: when - (offsetSec - spec.loopStartSec),
    };
  }

  private async ensurePreloaded(): Promise<PreloadedTrack | null> {
    if (this.preloaded) {
      return this.preloaded;
    }
    if (this.preloadInFlight) {
      return this.preloadInFlight;
    }
    if (!this.activeSlot || this.tracks.length <= 1) {
      return null;
    }

    const nextIndex = pickNextTrackIndex(
      this.tracks.length,
      this.activeSlot.trackIndex,
      this.rng
    );
    const nextSpec = this.tracks[nextIndex];

    const job = decodeAsset(
      this.context,
      nextSpec.assetModule,
      () => !this.disposed
    )
      .then((buffer): PreloadedTrack | null => {
        if (!buffer) {
          return null;
        }
        const item: PreloadedTrack = {
          trackIndex: nextIndex,
          spec: nextSpec,
          buffer,
        };
        this.preloaded = item;
        return item;
      })
      .catch((error: unknown) => {
        // The current track keeps looping and another one is tried later.
        console.warn(`[Owlofi] could not load ${nextSpec.id}`, error);
        return null;
      })
      .finally(() => {
        if (this.preloadInFlight === job) {
          this.preloadInFlight = null;
        }
      });

    this.preloadInFlight = job;
    return job;
  }

  private applyCrossfadeCurve(
    gainNode: GainNode,
    direction: 'in' | 'out',
    startTime: number,
    durationSec: number
  ): void {
    const param = gainNode.gain;
    param.cancelScheduledValues(startTime);
    param.setValueAtTime(direction === 'in' ? 0 : 1, startTime);
    if (typeof param.setValueCurveAtTime === 'function') {
      param.setValueCurveAtTime(
        direction === 'in' ? FADE_IN_CURVE : FADE_OUT_CURVE,
        startTime,
        durationSec
      );
    } else {
      param.linearRampToValueAtTime(
        direction === 'in' ? 1 : 0,
        startTime + durationSec
      );
    }
  }

  private disposeSlot(slot: ActiveSlot | null): void {
    if (!slot) {
      return;
    }
    releaseSourceNode(slot.source);
    try {
      slot.fadeGain.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }

  private clearTimers(): void {
    this.preloadHandle?.cancel();
    this.preloadHandle = null;
    this.fallbackCompleteHandle?.cancel();
    this.fallbackCompleteHandle = null;
  }
}
