import type { AudioParam } from 'react-native-audio-api';
import type { AudioClock, AudioTimerHandle } from './audioClock';
import { getDriftGains, sampleDriftCurve } from './drift';
import { rampParamSmoothly } from './layers';
import type { LayerName } from './types';

/** Time to glide from wherever a layer is now onto its new course. */
export const DRIFT_BLEND_SEC = 5;
export const MUSIC_SILENT_PROGRESS = 0.7;

/** The native queue silently drops events past 256 per param, so stay well below. */
const SEGMENTS_PER_LAYER = 64;
const MIN_PROGRESS_TICK_SEC = 0.5;
const MAX_PROGRESS_TICK_SEC = 5;

export interface DriftControllerOptions {
  clock: AudioClock;
  /** Music (or pad) has reached zero and its buffers can be released. */
  onLayerSilent: (layer: 'music' | 'pad') => void;
  onProgress: () => void;
}

/**
 * Drives the per-layer drift gains on the AudioContext clock.
 *
 * Position is kept as a 0..1 progress plus the clock time it was measured at,
 * so pausing, resuming or changing the duration continues from the same place.
 */
export class DriftController {
  private readonly params = new Map<LayerName, AudioParam>();
  private readonly handles: AudioTimerHandle[] = [];
  private drifting = false;
  private paused = false;
  private baseProgress = 0;
  private baseTime = 0;
  private durationSec = 0;

  constructor(private readonly options: DriftControllerOptions) {}

  public get isPaused(): boolean {
    return this.paused;
  }

  public getProgress(): number {
    if (!this.drifting) {
      return 0;
    }
    if (this.paused) {
      return this.baseProgress;
    }
    return this.progressAt(this.options.clock.currentTime);
  }

  /** Adds a layer and glides it onto the current course. */
  public attach(layer: LayerName, param: AudioParam): void {
    this.params.set(layer, param);
    if (!this.paused) {
      this.scheduleLayer(layer, param);
    }
  }

  public detach(layer: LayerName): void {
    this.params.delete(layer);
  }

  public startDrift(durationSec: number): void {
    this.drifting = true;
    this.paused = false;
    this.durationSec = durationSec;
    this.baseProgress = 0;
    this.baseTime = this.options.clock.currentTime;
    this.reschedule();
  }

  public returnToChill(): void {
    this.drifting = false;
    this.paused = false;
    this.baseProgress = 0;
    this.reschedule();
  }

  /** Keeps the progress and only changes how fast the rest of it goes. */
  public setDuration(durationSec: number): void {
    if (!this.drifting || durationSec === this.durationSec) {
      return;
    }
    this.rebase();
    this.durationSec = durationSec;
    if (!this.paused) {
      this.reschedule();
    }
  }

  public pause(): void {
    if (this.paused) {
      return;
    }
    this.rebase();
    this.paused = true;
    this.cancelHandles();
  }

  public resume(): void {
    if (!this.paused) {
      return;
    }
    this.paused = false;
    this.baseTime = this.options.clock.currentTime;
    this.reschedule();
  }

  public dispose(): void {
    this.cancelHandles();
    this.params.clear();
    this.drifting = false;
  }

  private progressAt(time: number): number {
    if (this.durationSec <= 0) {
      return 1;
    }
    const elapsed = Math.max(0, time - this.baseTime);
    return Math.min(1, this.baseProgress + elapsed / this.durationSec);
  }

  private rebase(): void {
    this.baseProgress = this.getProgress();
    this.baseTime = this.options.clock.currentTime;
  }

  private reschedule(): void {
    this.cancelHandles();
    for (const [layer, param] of this.params) {
      this.scheduleLayer(layer, param);
    }
    if (this.drifting) {
      this.armCallbacks();
    }
  }

  private scheduleLayer(layer: LayerName, param: AudioParam): void {
    const now = this.options.clock.currentTime;
    if (!this.drifting) {
      const target = getDriftGains(0, 1, 'chill')[layer];
      rampParamSmoothly(param, target, now, DRIFT_BLEND_SEC);
      return;
    }

    const blendEnd = now + DRIFT_BLEND_SEC;
    const progress = this.progressAt(blendEnd);
    const target = getDriftGains(progress, 1)[layer];
    rampParamSmoothly(param, target, now, DRIFT_BLEND_SEC);
    if (progress >= 1) {
      return;
    }

    const curve = sampleDriftCurve(layer, progress, 1, SEGMENTS_PER_LAYER + 1);
    const segmentSec =
      ((1 - progress) * this.durationSec) / SEGMENTS_PER_LAYER;
    for (let i = 1; i < curve.length; i++) {
      param.linearRampToValueAtTime(curve[i], blendEnd + i * segmentSec);
    }
  }

  private armCallbacks(): void {
    const { clock, onLayerSilent, onProgress } = this.options;
    const now = clock.currentTime;
    // One segment of margin guarantees the ramp to zero has fully finished.
    const margin = this.durationSec / SEGMENTS_PER_LAYER;
    const silentAt = (progress: number) => {
      const reachedAt =
        this.baseTime + (progress - this.baseProgress) * this.durationSec;
      return Math.max(reachedAt, now + DRIFT_BLEND_SEC) + margin;
    };

    this.handles.push(
      clock.scheduleAt(silentAt(MUSIC_SILENT_PROGRESS), () =>
        onLayerSilent('music')
      ),
      clock.scheduleAt(silentAt(1), () => {
        onLayerSilent('pad');
        this.cancelHandles();
      })
    );

    if (this.getProgress() < 1) {
      const tickSec = Math.max(
        MIN_PROGRESS_TICK_SEC,
        Math.min(MAX_PROGRESS_TICK_SEC, this.durationSec / 100)
      );
      this.handles.push(clock.scheduleInterval(tickSec, onProgress));
    }
  }

  private cancelHandles(): void {
    for (const handle of this.handles) {
      handle.cancel();
    }
    this.handles.length = 0;
  }
}
