import Storage from 'expo-sqlite/kv-store';
import type { AudioClock, AudioTimerHandle } from './audioClock';
import type {
  NightSessionLog,
  PlaybackMode,
  SceneId,
  SessionEndReason,
} from './types';

export const SESSION_LOG_STORAGE_KEY = 'owlofi.overnight_sessions.v1';
export const HEARTBEAT_INTERVAL_SEC = 60;
/** Every change of window is one entry, so a week needs far more than seven. */
const MAX_STORED_SESSIONS = 100;

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export class SessionLogger {
  private readonly storage: KeyValueStorage;
  private readonly now: () => number;
  private activeSessionId: string | null = null;
  private heartbeatHandle: AudioTimerHandle | null = null;
  private getTrackSwitchCount: () => number = () => 0;
  private lastWrite: Promise<void> = Promise.resolve();

  constructor(options?: { storage?: KeyValueStorage; now?: () => number }) {
    this.storage = options?.storage ?? Storage;
    this.now = options?.now ?? (() => Date.now());
  }

  public async getSessions(): Promise<NightSessionLog[]> {
    try {
      const raw = await this.storage.getItem(SESSION_LOG_STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as NightSessionLog[]) : [];
    } catch {
      return [];
    }
  }

  public async recoverIncompleteSessions(): Promise<NightSessionLog[]> {
    await this.update((sessions) =>
      sessions.some((session) => session.endedAt === null)
        ? sessions.map((session) =>
            session.endedAt === null
              ? {
                  ...session,
                  endedAt: session.lastHeartbeatAt,
                  reason: 'unknown' as SessionEndReason,
                }
              : session
          )
        : null
    );
    return this.getSessions();
  }

  public async startSession(
    sceneId: SceneId,
    mode: PlaybackMode,
    getTrackSwitchCount: () => number,
    clock?: AudioClock
  ): Promise<NightSessionLog> {
    this.stopHeartbeat();
    this.getTrackSwitchCount = getTrackSwitchCount;

    const timestamp = this.now();
    const id = `session-${timestamp}-${Math.floor(Math.random() * 10_000)}`;
    const entry: NightSessionLog = {
      id,
      sceneId,
      mode,
      startedAt: timestamp,
      endedAt: null,
      lastHeartbeatAt: timestamp,
      reason: null,
      trackSwitches: 0,
    };

    // Set before saving, so a stop that comes meanwhile can close this entry.
    this.activeSessionId = id;
    if (clock) {
      this.startHeartbeat(clock);
    }
    await this.update((existing) =>
      [entry, ...existing].slice(0, MAX_STORED_SESSIONS)
    );

    return entry;
  }

  public startHeartbeat(clock: AudioClock): void {
    this.stopHeartbeat();
    if (!this.activeSessionId || !clock.isRunning) {
      return;
    }
    this.heartbeatHandle = clock.scheduleInterval(
      HEARTBEAT_INTERVAL_SEC,
      () => {
        void this.recordHeartbeat();
      }
    );
  }

  public async recordHeartbeat(): Promise<void> {
    if (!this.activeSessionId) {
      return;
    }
    const targetId = this.activeSessionId;
    const timestamp = this.now();
    const switches = this.getTrackSwitchCount();

    let found = false;
    await this.update((sessions) => {
      const updated = sessions.map((session) => {
        if (session.id === targetId && session.endedAt === null) {
          found = true;
          return {
            ...session,
            lastHeartbeatAt: timestamp,
            trackSwitches: switches,
          };
        }
        return session;
      });
      return found ? updated : null;
    });

    if (found) {
      console.info(
        `[Owlofi] heartbeat: switches=${switches} at=${new Date(timestamp).toISOString()}`
      );
    }
  }

  public async endSession(
    reason: SessionEndReason,
    trackSwitches?: number
  ): Promise<void> {
    this.stopHeartbeat();
    const targetId = this.activeSessionId;
    this.activeSessionId = null;
    if (!targetId) {
      return;
    }

    const timestamp = this.now();
    const switches = trackSwitches ?? this.getTrackSwitchCount();

    await this.update((sessions) =>
      sessions.map((session) =>
        session.id === targetId && session.endedAt === null
          ? {
              ...session,
              endedAt: timestamp,
              lastHeartbeatAt: timestamp,
              reason,
              trackSwitches: switches,
            }
          : session
      )
    );
  }

  public stopHeartbeat(): void {
    this.heartbeatHandle?.cancel();
    this.heartbeatHandle = null;
  }

  /** One change at a time: two at once would overwrite each other's result. */
  private update(
    change: (sessions: NightSessionLog[]) => NightSessionLog[] | null
  ): Promise<void> {
    this.lastWrite = this.lastWrite.then(async () => {
      const next = change(await this.getSessions());
      if (next) {
        await this.saveSessions(next);
      }
    });
    return this.lastWrite;
  }

  private async saveSessions(sessions: NightSessionLog[]): Promise<void> {
    try {
      await this.storage.setItem(
        SESSION_LOG_STORAGE_KEY,
        JSON.stringify(sessions)
      );
    } catch {
      // Never crash audio playback if local storage write fails
    }
  }
}
