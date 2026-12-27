import type {
  AudioBuffer,
  AudioBufferSourceNode,
  AudioContext,
  AudioNode,
  GainNode,
} from 'react-native-audio-api';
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
  const candidate = offset >= currentIndex ? offset + 1 : offset;
  return candidate;
}

interface ActiveSlot {
  trackIndex: number;
  spec: AudioAssetSpec;
  source: AudioBufferSourceNode;
  fadeGain: GainNode;
  buffer: AudioBuffer;
}

interface PreloadedTrack {
  trackIndex: number;
  spec: AudioAssetSpec;
  buffer: AudioBuffer;
}

export interface TrackRotatorOptions {
  context: AudioContext;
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
  private readonly tracks: AudioAssetSpec[];
  private readonly onTrackChange: (spec: AudioAssetSpec) => void;
  private readonly rng: () => number;

  private activeSlot: ActiveSlot | null = null;
  private fadingOutSlot: ActiveSlot | null = null;
  private preloaded: PreloadedTrack | null = null;
  private preloadInFlight: Promise<PreloadedTrack | null> | null = null;
  private transitionInFlight = false;
  private paused = false;
  private disposed = false;

  private preloadTimer: ReturnType<typeof setTimeout> | null = null;
  private crossfadeTimer: ReturnType<typeof setTimeout> | null = null;
  private cleanupTimer: ReturnType<typeof setTimeout> | null = null;
  private remainingToTransitionMs = 0;
  private cycleStartedWallMs = 0;

  constructor(options: TrackRotatorOptions) {
    this.context = options.context;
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

    const firstIndex = 0;
    const spec = this.tracks[firstIndex];
    const buffer = await this.context.decodeAudioData(spec.assetModule);
    if (this.disposed) {
      return spec;
    }

    const when = startTime ?? this.context.currentTime;
    this.activeSlot = this.createAndStartSlot(firstIndex, spec, buffer, when, 1);
    this.onTrackChange(spec);
    this.scheduleNextCycle(spec.loopLengthSec);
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
    const elapsedMs = Date.now() - this.cycleStartedWallMs;
    this.remainingToTransitionMs = Math.max(
      1000,
      this.remainingToTransitionMs - elapsedMs
    );
    this.clearCycleTimers();
  }

  public resume(): void {
    if (this.disposed || !this.paused) {
      return;
    }
    this.paused = false;
    if (this.activeSlot && this.tracks.length > 1) {
      this.scheduleTimersForRemaining(this.remainingToTransitionMs);
    }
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
    this.clearCycleTimers();

    try {
      const next = await this.ensurePreloaded();
      if (this.disposed || this.paused || !this.activeSlot) {
        return false;
      }

      if (!next) {
        // Decode failed: keep current track looping seamlessly — never silence!
        this.scheduleNextCycle(this.activeSlot.spec.loopLengthSec);
        return false;
      }

      this.preloaded = null;
      this.performCrossfade(next);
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
    if (this.fadingOutSlot) count++;
    if (this.preloaded) count++;
    return count;
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.clearCycleTimers();
    if (this.cleanupTimer) {
      clearTimeout(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.disposeSlot(this.activeSlot);
    this.activeSlot = null;
    this.disposeSlot(this.fadingOutSlot);
    this.fadingOutSlot = null;
    this.preloaded = null;
    this.preloadInFlight = null;

    try {
      this.userGain.disconnect();
      this.driftGain.disconnect();
    } catch {
      // Ignore disconnect errors during teardown
    }
  }

  private createAndStartSlot(
    trackIndex: number,
    spec: AudioAssetSpec,
    buffer: AudioBuffer,
    when: number,
    initialFadeGain: number
  ): ActiveSlot {
    const fadeGain = this.context.createGain();
    fadeGain.gain.setValueAtTime(initialFadeGain, when);
    fadeGain.connect(this.userGain);

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = spec.loopStartSec;
    source.loopEnd = Math.min(spec.loopEndSec, buffer.duration);
    source.connect(fadeGain);
    source.start(when, spec.loopStartSec);

    return { trackIndex, spec, source, fadeGain, buffer };
  }

  private scheduleNextCycle(loopLengthSec: number): void {
    if (this.disposed || this.paused || this.tracks.length <= 1) {
      return;
    }
    const transitionDelaySec = Math.max(CROSSFADE_SEC + 1, loopLengthSec - CROSSFADE_SEC);
    this.scheduleTimersForRemaining(transitionDelaySec * 1000);
  }

  private scheduleTimersForRemaining(remainingMs: number): void {
    this.clearCycleTimers();
    this.remainingToTransitionMs = remainingMs;
    this.cycleStartedWallMs = Date.now();

    const preloadDelayMs = Math.max(0, remainingMs - PRELOAD_LEAD_SEC * 1000);
    this.preloadTimer = setTimeout(() => {
      void this.ensurePreloaded();
    }, preloadDelayMs);

    this.crossfadeTimer = setTimeout(() => {
      void this.triggerNextTrack();
    }, remainingMs);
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

    const job = this.context
      .decodeAudioData(nextSpec.assetModule)
      .then((buffer): PreloadedTrack | null => {
        if (this.disposed) {
          return null;
        }
        const item: PreloadedTrack = { trackIndex: nextIndex, spec: nextSpec, buffer };
        this.preloaded = item;
        return item;
      })
      .catch(() => null)
      .finally(() => {
        if (this.preloadInFlight === job) {
          this.preloadInFlight = null;
        }
      });

    this.preloadInFlight = job;
    return job;
  }

  private performCrossfade(next: PreloadedTrack): void {
    const oldSlot = this.activeSlot;
    if (!oldSlot) {
      return;
    }

    // Release any previous fading-out slot immediately to cap memory
    if (this.fadingOutSlot) {
      this.disposeSlot(this.fadingOutSlot);
      this.fadingOutSlot = null;
    }

    const now = this.context.currentTime;
    const fadeEnd = now + CROSSFADE_SEC;
    const newSlot = this.createAndStartSlot(
      next.trackIndex,
      next.spec,
      next.buffer,
      now,
      0
    );

    this.applyCrossfadeCurve(oldSlot.fadeGain, 'out', now, CROSSFADE_SEC);
    this.applyCrossfadeCurve(newSlot.fadeGain, 'in', now, CROSSFADE_SEC);

    this.fadingOutSlot = oldSlot;
    this.activeSlot = newSlot;

    const finalizeOld = () => {
      if (this.cleanupTimer) {
        clearTimeout(this.cleanupTimer);
        this.cleanupTimer = null;
      }
      if (this.fadingOutSlot === oldSlot) {
        this.disposeSlot(oldSlot);
        this.fadingOutSlot = null;
      }
    };

    oldSlot.source.onended = finalizeOld;
    try {
      oldSlot.source.stop(fadeEnd);
    } catch {
      finalizeOld();
    }

    this.cleanupTimer = setTimeout(
      finalizeOld,
      Math.ceil((CROSSFADE_SEC + 0.2) * 1000)
    );

    this.onTrackChange(next.spec);
    this.scheduleNextCycle(next.spec.loopLengthSec);
  }

  private applyCrossfadeCurve(
    gainNode: GainNode,
    direction: 'in' | 'out',
    startTime: number,
    durationSec: number
  ): void {
    const param = gainNode.gain;
    param.cancelScheduledValues(startTime);
    if (typeof param.setValueCurveAtTime === 'function') {
      param.setValueCurveAtTime(
        direction === 'in' ? FADE_IN_CURVE : FADE_OUT_CURVE,
        startTime,
        durationSec
      );
    } else {
      param.setValueAtTime(direction === 'in' ? 0 : 1, startTime);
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

  private clearCycleTimers(): void {
    if (this.preloadTimer) {
      clearTimeout(this.preloadTimer);
      this.preloadTimer = null;
    }
    if (this.crossfadeTimer) {
      clearTimeout(this.crossfadeTimer);
      this.crossfadeTimer = null;
    }
  }
}
