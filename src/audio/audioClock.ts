import type {
  AudioContext,
  ConstantSourceNode,
  GainNode,
} from 'react-native-audio-api';

export interface AudioTimerHandle {
  cancel(): void;
}

export interface AudioClock {
  readonly currentTime: number;
  readonly isRunning: boolean;
  scheduleAt(targetCtxTime: number, callback: () => void): AudioTimerHandle;
  scheduleAfter(delaySec: number, callback: () => void): AudioTimerHandle;
  scheduleInterval(intervalSec: number, callback: () => void): AudioTimerHandle;
  waitFor(delaySec: number): Promise<void>;
  cancelAll(): void;
  dispose(): void;
}

const MIN_SCHEDULE_LEAD_SEC = 0.005;

interface ActiveTimerEntry {
  cancel: () => void;
  resolveWait?: () => void;
}

/**
 * Background-safe scheduler driven by the native AudioContext render clock.
 *
 * On Android (React Native 0.88), JavaTimerManager pauses setTimeout/setInterval
 * whenever the Activity pauses (e.g. screen locked). By scheduling a silent
 * ConstantSourceNode with stop(t) and listening to its native `onended` event
 * (dispatched via JSI CallInvoker directly to the JS thread), callbacks keep
 * firing accurately while the AudioContext is running in a foreground service.
 */
export class AudioContextClock implements AudioClock {
  private readonly silentSink: GainNode;
  private readonly entries = new Set<ActiveTimerEntry>();
  private disposed = false;

  constructor(private readonly context: AudioContext) {
    this.silentSink = context.createGain();
    this.silentSink.gain.setValueAtTime(0, context.currentTime);
    this.silentSink.connect(context.destination);
  }

  public get currentTime(): number {
    return this.context.currentTime;
  }

  public get isRunning(): boolean {
    return !this.disposed && this.context.state === 'running';
  }

  public scheduleAt(
    targetCtxTime: number,
    callback: () => void
  ): AudioTimerHandle {
    if (this.disposed || this.context.state === 'closed') {
      return { cancel: () => {} };
    }

    const now = this.context.currentTime;
    const stopAt = Math.max(now + MIN_SCHEDULE_LEAD_SEC, targetCtxTime);

    let settled = false;
    let source: ConstantSourceNode | null = null;

    const cleanupSource = (alreadyEnded: boolean) => {
      if (!source) {
        return;
      }
      const node = source;
      source = null;
      node.onended = null;
      if (!alreadyEnded) {
        try {
          node.stop(this.context.currentTime);
        } catch {
          // Ignore if already stopped or finished
        }
      }
      try {
        node.disconnect();
      } catch {
        // Ignore if already disconnected
      }
    };

    const entry: ActiveTimerEntry = {
      cancel: () => {
        if (settled) {
          return;
        }
        settled = true;
        this.entries.delete(entry);
        cleanupSource(false);
      },
    };

    source = this.context.createConstantSource();
    source.offset.setValueAtTime(0, now);
    source.connect(this.silentSink);
    source.onended = () => {
      if (settled) {
        return;
      }
      settled = true;
      this.entries.delete(entry);
      cleanupSource(true);
      if (!this.disposed) {
        callback();
      }
    };

    this.entries.add(entry);
    source.start(now);
    source.stop(stopAt);

    return {
      cancel: entry.cancel,
    };
  }

  public scheduleAfter(
    delaySec: number,
    callback: () => void
  ): AudioTimerHandle {
    const safeDelay = Number.isFinite(delaySec) ? Math.max(0, delaySec) : 0;
    return this.scheduleAt(this.context.currentTime + safeDelay, callback);
  }

  public scheduleInterval(
    intervalSec: number,
    callback: () => void
  ): AudioTimerHandle {
    const safeInterval = Math.max(MIN_SCHEDULE_LEAD_SEC, intervalSec);
    let cancelled = false;
    let currentHandle: AudioTimerHandle | null = null;

    const armNext = () => {
      if (cancelled || this.disposed || this.context.state === 'closed') {
        return;
      }
      currentHandle = this.scheduleAfter(safeInterval, () => {
        if (cancelled || this.disposed) {
          return;
        }
        callback();
        armNext();
      });
    };

    armNext();

    return {
      cancel: () => {
        cancelled = true;
        currentHandle?.cancel();
        currentHandle = null;
      },
    };
  }

  public waitFor(delaySec: number): Promise<void> {
    if (
      delaySec <= 0 ||
      this.disposed ||
      this.context.state !== 'running'
    ) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      let resolved = false;
      const done = () => {
        if (resolved) {
          return;
        }
        resolved = true;
        this.entries.delete(waitEntry);
        resolve();
      };

      const handle = this.scheduleAfter(delaySec, done);
      const waitEntry: ActiveTimerEntry = {
        cancel: () => {
          handle.cancel();
          done();
        },
        resolveWait: done,
      };
      this.entries.add(waitEntry);
    });
  }

  public cancelAll(): void {
    const snapshot = Array.from(this.entries);
    this.entries.clear();
    for (const entry of snapshot) {
      entry.cancel();
      entry.resolveWait?.();
    }
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.cancelAll();
    try {
      this.silentSink.disconnect();
    } catch {
      // Ignore disconnect errors during teardown
    }
  }
}
